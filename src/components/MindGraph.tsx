import { useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import type { MindNote } from "@/lib/mind-palace";

// Graph view Mind Palace — simulasi gaya (force-directed) yang HIDUP, SVG biasa tanpa library.
// - Node saling tolak, garis tautan = pegas, gravitasi ringan ke tengah → peta mengembang lalu tenang sendiri (alpha mendingin).
// - Posisi ditulis langsung ke elemen SVG tiap frame (requestAnimationFrame), BUKAN lewat state React → mulus.
// - Tarik node = menggeser & membangunkan simulasi lagi; klik (tanpa geser) = buka catatan.
// - Hover = node & tetangganya menyala, yang lain meredup. Mode "kurangi gerak" (aksesibilitas) = langsung tenang tanpa animasi.
const W = 720;
const H = 460;
const PAD = 24;
const COLOR: Record<MindNote["source"], string> = { manual: "#775735", reading: "#454d32", writing: "#544b3d" };
const COLOR_DARK: Record<MindNote["source"], string> = { manual: "#f2c75c", reading: "#a9c47f", writing: "#e8a874" };
const SOURCE_LABEL: Record<MindNote["source"], string> = { manual: "Catatan sendiri", reading: "Reading", writing: "Writing" };

type SimNode = { id: string; x: number; y: number; vx: number; vy: number; fx: number | null; fy: number | null; r: number };
type SimEdge = { key: string; a: SimNode; b: SimNode };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export function MindGraph({
  notes,
  selectedId,
  onOpen,
  dark = false,
}: {
  notes: MindNote[];
  selectedId: string | null;
  onOpen: (id: string) => void;
  dark?: boolean;
}) {
  const pal = dark
    ? { line: "#f2c75c", ink: "#f7e9c0", halo: "#0f0d08", ring: "#f7e9c0", col: COLOR_DARK }
    : { line: "#775735", ink: "#2d2c22", halo: "#f5eedc", ring: "#2d2c22", col: COLOR };
  const svgRef = useRef<SVGSVGElement>(null);
  const nodeEls = useRef(new Map<string, SVGGElement>());
  const lineEls = useRef(new Map<string, SVGLineElement>());
  const cache = useRef(new Map<string, { x: number; y: number }>()); // posisi terakhir → catatan lama tidak melompat saat daftar berubah
  const sim = useRef<{ nodes: SimNode[]; edges: SimEdge[]; alpha: number; raf: number; drag: string | null }>({
    nodes: [],
    edges: [],
    alpha: 1,
    raf: 0,
    drag: null,
  });
  const [hover, setHover] = useState<string | null>(null);
  const wake = useRef<() => void>(() => {}); // membangunkan simulasi (dipakai saat node ditarik)

  // Struktur graf (tanpa posisi): daftar tautan unik + derajat tiap node.
  const graph = useMemo(() => {
    const ids = new Set(notes.map((n) => n.id));
    const edges: { key: string; from: string; to: string }[] = [];
    const degree = new Map<string, number>();
    for (const n of notes)
      for (const to of n.links) {
        if (!ids.has(to) || to === n.id) continue;
        edges.push({ key: `${n.id}>${to}`, from: n.id, to });
        degree.set(n.id, (degree.get(n.id) ?? 0) + 1);
        degree.set(to, (degree.get(to) ?? 0) + 1);
      }
    return { edges, degree };
  }, [notes]);

  const neighbors = useMemo(() => {
    const m = new Map<string, Set<string>>();
    for (const e of graph.edges) {
      (m.get(e.from) ?? m.set(e.from, new Set()).get(e.from)!).add(e.to);
      (m.get(e.to) ?? m.set(e.to, new Set()).get(e.to)!).add(e.from);
    }
    return m;
  }, [graph]);

  useLayoutEffect(() => {
    const s = sim.current;
    const reduce = document.documentElement.hasAttribute("data-reduce-motion");

    // Bangun node: posisi lama dipakai ulang; node baru muncul dekat pusat (mengembang mulus).
    s.nodes = notes.map((n, i) => {
      const old = cache.current.get(n.id);
      const a = (i / Math.max(notes.length, 1)) * Math.PI * 2;
      const deg = graph.degree.get(n.id) ?? 0;
      return {
        id: n.id,
        x: old?.x ?? W / 2 + Math.cos(a) * 30,
        y: old?.y ?? H / 2 + Math.sin(a) * 30,
        vx: 0,
        vy: 0,
        fx: null,
        fy: null,
        r: deg ? 5 + Math.min(deg, 8) * 1.1 : 4,
      };
    });
    const byId = new Map(s.nodes.map((n) => [n.id, n]));
    s.edges = graph.edges.map((e) => ({ key: e.key, a: byId.get(e.from)!, b: byId.get(e.to)! }));
    s.alpha = 1;

    const apply = () => {
      for (const n of s.nodes) nodeEls.current.get(n.id)?.setAttribute("transform", `translate(${n.x.toFixed(2)} ${n.y.toFixed(2)})`);
      for (const e of s.edges) {
        const l = lineEls.current.get(e.key);
        if (!l) continue;
        l.setAttribute("x1", e.a.x.toFixed(2));
        l.setAttribute("y1", e.a.y.toFixed(2));
        l.setAttribute("x2", e.b.x.toFixed(2));
        l.setAttribute("y2", e.b.y.toFixed(2));
      }
    };

    const step = () => {
      const { nodes, edges, alpha } = s;
      // tolak antar-node
      for (let i = 0; i < nodes.length; i++)
        for (let j = i + 1; j < nodes.length; j++) {
          const a = nodes[i];
          const b = nodes[j];
          let dx = a.x - b.x;
          let dy = a.y - b.y;
          const d2 = Math.max(dx * dx + dy * dy, 36);
          const d = Math.sqrt(d2);
          const f = (2600 / d2) * alpha;
          dx /= d;
          dy /= d;
          a.vx += dx * f;
          a.vy += dy * f;
          b.vx -= dx * f;
          b.vy -= dy * f;
        }
      // pegas tautan (jarak ideal 90)
      for (const e of edges) {
        const dx = e.b.x - e.a.x;
        const dy = e.b.y - e.a.y;
        const d = Math.max(Math.hypot(dx, dy), 0.01);
        const f = (d - 90) * 0.04 * alpha;
        const fx = (dx / d) * f;
        const fy = (dy / d) * f;
        e.a.vx += fx;
        e.a.vy += fy;
        e.b.vx -= fx;
        e.b.vy -= fy;
      }
      // gravitasi ke tengah + redaman + integrasi
      for (const n of nodes) {
        n.vx += (W / 2 - n.x) * 0.012 * alpha;
        n.vy += (H / 2 - n.y) * 0.012 * alpha;
        n.vx *= 0.82;
        n.vy *= 0.82;
        if (n.fx !== null && n.fy !== null) {
          n.x = n.fx;
          n.y = n.fy;
          n.vx = n.vy = 0;
        } else {
          n.x = clamp(n.x + n.vx, PAD, W - PAD);
          n.y = clamp(n.y + n.vy, PAD, H - PAD);
        }
        cache.current.set(n.id, { x: n.x, y: n.y });
      }
      s.alpha += (0 - s.alpha) * 0.014; // pendinginan
    };

    const loop = () => {
      step();
      apply();
      // lanjut selama masih bergerak atau sedang ditarik
      if (s.alpha > 0.012 || s.drag) s.raf = requestAnimationFrame(loop);
      else s.raf = 0;
    };

    if (reduce) {
      for (let i = 0; i < 400; i++) step();
      apply();
    } else {
      apply();
      s.raf = requestAnimationFrame(loop);
    }
    // bangunkan simulasi lagi (dipakai saat drag)
    wake.current = () => {
      s.alpha = Math.max(s.alpha, 0.35);
      if (reduce) {
        for (let i = 0; i < 40; i++) step();
        apply();
      } else if (!s.raf) s.raf = requestAnimationFrame(loop);
    };
    return () => {
      cancelAnimationFrame(s.raf);
      s.raf = 0;
    };
  }, [notes, graph]);

  // --- tarik node ---
  const toSvg = (e: { clientX: number; clientY: number }) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const pt = svg.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const m = svg.getScreenCTM();
    const p = m ? pt.matrixTransform(m.inverse()) : pt;
    return { x: clamp(p.x, PAD, W - PAD), y: clamp(p.y, PAD, H - PAD) };
  };
  const dragStart = useRef<{ x: number; y: number } | null>(null);

  const onDown = (id: string) => (e: ReactPointerEvent<SVGGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const s = sim.current;
    const n = s.nodes.find((x) => x.id === id);
    if (!n) return;
    s.drag = id;
    dragStart.current = { x: e.clientX, y: e.clientY };
    const p = toSvg(e);
    n.fx = p.x;
    n.fy = p.y;
    wake.current();
  };
  const onMove = (id: string) => (e: ReactPointerEvent<SVGGElement>) => {
    const s = sim.current;
    if (s.drag !== id) return;
    const n = s.nodes.find((x) => x.id === id);
    if (!n) return;
    const p = toSvg(e);
    n.fx = p.x;
    n.fy = p.y;
    wake.current();
  };
  const onUp = (id: string) => (e: ReactPointerEvent<SVGGElement>) => {
    const s = sim.current;
    if (s.drag !== id) return;
    const n = s.nodes.find((x) => x.id === id);
    if (n) {
      n.fx = null;
      n.fy = null;
    }
    s.drag = null;
    wake.current();
    const st = dragStart.current;
    dragStart.current = null;
    // geser < 4 px = klik biasa → buka catatan
    if (st && Math.hypot(e.clientX - st.x, e.clientY - st.y) < 4) onOpen(id);
  };

  if (!notes.length) return <p className="italic text-umber">Belum ada catatan.</p>;

  const near = hover ? neighbors.get(hover) : undefined;
  const lit = (id: string) => !hover || id === hover || !!near?.has(id);

  return (
    <div>
      <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full touch-none select-none" role="img" aria-label="Peta tautan Mind Palace">
        {graph.edges.map((e) => {
          const on = !hover || e.from === hover || e.to === hover;
          return (
            <line
              key={e.key}
              ref={(el) => {
                if (el) lineEls.current.set(e.key, el);
                else lineEls.current.delete(e.key);
              }}
              stroke={pal.line}
              strokeWidth={on && hover ? 1.8 : 1.1}
              style={{ opacity: on ? (hover ? 0.9 : 0.5) : 0.08, transition: "opacity 0.25s, stroke-width 0.25s" }}
            />
          );
        })}
        {notes.map((n) => {
          const deg = graph.degree.get(n.id) ?? 0;
          const active = selectedId === n.id;
          const showLabel = hover ? lit(n.id) : deg > 0 || active;
          const r = deg ? 5 + Math.min(deg, 8) * 1.1 : 4;
          return (
            <g
              key={n.id}
              ref={(el) => {
                if (el) nodeEls.current.set(n.id, el);
                else nodeEls.current.delete(n.id);
              }}
              className="cursor-pointer"
              onPointerDown={onDown(n.id)}
              onPointerMove={onMove(n.id)}
              onPointerUp={onUp(n.id)}
              onPointerEnter={() => setHover(n.id)}
              onPointerLeave={() => setHover((h) => (h === n.id ? null : h))}
              style={{ opacity: lit(n.id) ? 1 : 0.15, transition: "opacity 0.25s" }}
            >
              <title>{n.title}</title>
              <circle r={r + 7} fill="transparent" />
              <circle
                r={r}
                fill={pal.col[n.source]}
                stroke={active ? pal.ring : pal.halo}
                strokeWidth={active ? 2.5 : 1.2}
                style={{ transition: "r 0.25s" }}
              />
              {active && <circle r={r + 5} fill="none" stroke="#d4a72c" strokeWidth={1.4} />}
              <text
                y={-(r + 6)}
                textAnchor="middle"
                fontSize={11}
                fill={pal.ink}
                style={{ opacity: showLabel ? 1 : 0, transition: "opacity 0.25s", paintOrder: "stroke", stroke: pal.halo, strokeWidth: 3 }}
              >
                {n.title.length > 32 ? n.title.slice(0, 31) + "…" : n.title}
              </text>
            </g>
          );
        })}
      </svg>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-umber">
        {(Object.keys(COLOR) as MindNote["source"][]).map((k) => (
          <li key={k} className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLOR[k] }} />
            {SOURCE_LABEL[k]}
          </li>
        ))}
        <li className="italic">Tarik node untuk menggeser · klik untuk membuka</li>
      </ul>
    </div>
  );
}
