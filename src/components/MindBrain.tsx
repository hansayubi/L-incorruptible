import { useEffect, useMemo, useRef, useState } from "react";
import type { MindNote } from "@/lib/mind-palace";
import { assignNotePoints, getBrain, visibleDots } from "@/lib/brain-shape";

// Graph 3D Mind Palace: hologram otak (titik + garis terhubung) di kanvas 2D dengan proyeksi perspektif buatan sendiri.
// - Setiap catatan = satu titik terang di permukaan otak; tautan [[...]] = garis terang antar catatan dengan denyut cahaya mengalir.
// - Titik latar (jaring otak) makin banyak & terang seiring jumlah catatan → bentuk otak makin jelas.
// - TIDAK berputar sendiri. Tarik = putar, gulir = zoom, klik titik = buka catatan, klik ganda = kembalikan tampilan, hover = nama.
// - Semua gerakan DIHALUSKAN: sudut/zoom mengejar target dengan redaman eksponensial (tak bergantung frame rate), kelembaman
//   setelah dilepas, hover/label memudar halus, titik bernapas, gelombang cahaya menyapu otak, otak "tumbuh" saat tab dibuka.
// - `intro` = animasi transisi layar penuh: titik muncul bertahap, garis tersambung, otak berputar (tanpa interaksi/catatan).
const COLORS: Record<MindNote["source"], string> = { manual: "#f2c75c", reading: "#a9c47f", writing: "#e8a874" };
const LINE_RGB = "242,199,92";
const CAM = 3.4; // jarak kamera (perspektif)
const TAU = Math.PI * 2;
const HOME = { yaw: -0.9, pitch: 0.2, zoom: 1 };
const EDGE_ALPHA = [0.04, 0.08, 0.13, 0.2, 0.28, 0.36]; // 6 lapis kedalaman → gradasi mulus
const DOT_ALPHA = [0.2, 0.5, 0.9];
const DOT_R = [0.7, 1.0, 1.4];

const SOURCE_LABEL: Record<MindNote["source"], string> = { manual: "Catatan Sendiri", reading: "Reading", writing: "Writing" };
/** Pratinjau isi: buang penanda # / - / [[ ]], gabung jadi satu paragraf pendek. */
const previewOf = (body: string) => {
  const t = body
    .split("\n")
    .map((l) => l.replace(/^(#\s+|-\s+)/, "").replace(/\[\[([^\]]+)\]\]/g, "$1").trim())
    .filter(Boolean)
    .join(" ");
  return t.length > 140 ? t.slice(0, 139) + "…" : t;
};

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

export function MindBrain({
  notes,
  selectedId = null,
  onOpen,
  intro = false,
  ambient = false,
  labelFont = "'Google Sans', system-ui, sans-serif",
  inset,
}: {
  notes: MindNote[];
  selectedId?: string | null;
  onOpen?: (id: string) => void;
  intro?: boolean;
  /** Latar layar penuh di belakang UI melayang: tanpa warna dasar & teks petunjuk, ditambah efek gyro (parallax). */
  ambient?: boolean;
  /** Font label nama catatan di kanvas (mengikuti tema font halaman). */
  labelFont?: string;
  /** Lebar (px) yang tertutup panel kiri/kanan; otak dipusatkan di ruang bebas di antaranya (digeser halus). */
  inset?: { left: number; right: number };
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onOpenRef = useRef(onOpen);
  // gyro: tx/ty = target (−1…1) dari kursor / sensor gerak; x/y = nilai yang dihaluskan
  const tilt = useRef({ x: 0, y: 0, tx: 0, ty: 0 });
  const insetT = useRef({ left: 0, right: 0, l: -1, r: -1 }); // target dari props; l/r = nilai tergambar (−1 = belum diinisialisasi)
  useEffect(() => {
    insetT.current.left = inset?.left ?? 0;
    insetT.current.right = inset?.right ?? 0;
  }, [inset?.left, inset?.right]);
  // kartu pratinjau saat hover: id lewat state (berubah jarang), posisi lewat ref (ditulis tiap frame)
  const [peekId, setPeekId] = useState<string | null>(null);
  const peekRef = useRef<HTMLDivElement>(null);
  const peekNote = peekId ? notes.find((n) => n.id === peekId) : undefined;
  // yaw/pitch/zoom = nilai yang digambar; …T = target yang dikejar secara halus; vyaw/vpitch = kelembaman (rad/dtk)
  const view = useRef({ ...HOME, yawT: HOME.yaw, pitchT: HOME.pitch, zoomT: HOME.zoom, vyaw: 0, vpitch: 0, dragging: false });

  useEffect(() => {
    onOpenRef.current = onOpen;
  }, [onOpen]);

  // Data tetap (tidak berubah tiap frame): penempatan catatan, garis tautan antar catatan.
  const data = useMemo(() => {
    const brain = getBrain();
    const place = assignNotePoints(notes.map((n) => n.id));
    const noted = new Set(place.values());
    const list = notes.filter((n) => place.has(n.id));
    const links: [number, number][] = [];
    for (const n of list)
      for (const to of n.links) {
        const a = place.get(n.id);
        const b = place.get(to);
        if (a !== undefined && b !== undefined) links.push([a, b]);
      }
    const degree = new Map<string, number>();
    for (const n of list) degree.set(n.id, n.links.length + n.backlinks.length);
    return { brain, place, noted, list, links, degree };
  }, [notes]);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;
    const { brain, place, noted, list, links, degree } = data;
    const { points, rank, edges } = brain;
    const P = points.length;
    const reduce = document.documentElement.hasAttribute("data-reduce-motion");
    const v = view.current;
    const start = performance.now();
    const base = intro ? 0.85 : 0.35 + 0.5 * Math.min(1, notes.length / 50); // terang jaring latar
    const nodeCount = Math.min(P, intro ? P : visibleDots(notes.length));

    let w = 1;
    let h = 1;
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const X = new Float32Array(P);
    const Y = new Float32Array(P);
    const Z = new Float32Array(P);
    const K = new Float32Array(P);
    const dotBuckets: number[][] = Array.from({ length: 12 }, () => []); // 3 kedalaman × 4 tingkat gelombang cahaya
    const edgeBuckets: number[][] = Array.from({ length: EDGE_ALPHA.length }, () => []);
    const hoverAmt = new Map<string, number>(); // 0…1 per catatan → hover memudar halus
    let hover: string | null = null;
    let hits: { id: string; x: number; y: number; r: number }[] = [];
    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); // detik; dibatasi supaya tab yang tertidur tidak melompat
      last = now;
      const t = (now - start) / 1000;

      // --- gerak halus: target → nilai tergambar (redaman eksponensial, tak bergantung frame rate) ---
      if (intro) {
        if (!reduce) v.yawT += 0.8 * dt;
      } else if (!v.dragging) {
        v.yawT += v.vyaw * dt; // kelembaman setelah dilepas
        v.pitchT = clamp(v.pitchT + v.vpitch * dt, -1.3, 1.3);
        const decay = Math.exp(-dt * 2.6);
        v.vyaw *= decay;
        v.vpitch *= decay;
      }
      const tl = tilt.current;
      const tf = 1 - Math.exp(-dt * 3.2);
      tl.x += (tl.tx - tl.x) * tf;
      tl.y += (tl.ty - tl.y) * tf;
      const sway = reduce || intro ? 0 : Math.sin(t * 0.35) * 0.03;
      const follow = 1 - Math.exp(-dt * (v.dragging ? 24 : 13));
      v.yaw += (v.yawT - v.yaw) * follow;
      v.pitch += (v.pitchT - v.pitch) * follow;
      v.zoom += (v.zoomT - v.zoom) * (1 - Math.exp(-dt * 9));

      // --- masuk: otak "tumbuh" (skala + titik muncul bertahap) ---
      const enter = intro ? 1 : easeOut(clamp(t / 1.5, 0, 1));
      const reveal = intro ? Math.floor(P * easeOut(clamp(t / 1.6, 0, 1))) : Math.floor(nodeCount * enter);
      const visible = (i: number) => rank[i] < reveal || noted.has(i);

      // --- proyeksi perspektif ---
      const gy = v.yaw + tl.x * 0.1 + sway;
      const gp = v.pitch + tl.y * 0.07 + sway * 0.5;
      const cy = Math.cos(gy);
      const sy = Math.sin(gy);
      const cp = Math.cos(gp);
      const sp = Math.sin(gp);
      const ins = insetT.current;
      if (ins.l < 0 || reduce) {
        ins.l = ins.left;
        ins.r = ins.right;
      } else {
        const k = 1 - Math.exp(-dt * 9);
        ins.l += (ins.left - ins.l) * k;
        ins.r += (ins.right - ins.r) * k;
      }
      const freeW = Math.max(120, w - ins.l - ins.r);
      const ox = w / 2 + (ins.l - ins.r) / 2 - tl.x * 12;
      const oy = h / 2 - tl.y * 9;
      const S = Math.min(freeW, h) * (intro ? 0.34 : 0.4) * v.zoom * (0.88 + 0.12 * enter);
      for (let i = 0; i < P; i++) {
        const [x, y, z] = points[i];
        const x1 = x * cy + z * sy;
        const z1 = -x * sy + z * cy;
        const y2 = y * cp - z1 * sp;
        const z2 = y * sp + z1 * cp;
        const k = CAM / (CAM - z2);
        X[i] = ox + x1 * k * S;
        Y[i] = oy - y2 * k * S;
        Z[i] = z2;
        K[i] = k;
      }

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter"; // cahaya hologram: lapisan saling menambah terang
      const breath = reduce ? 1 : 0.92 + 0.08 * Math.sin(t * 0.9); // napas halus seluruh jaring

      // garis jaring (6 lapis kedalaman, tiap lapis satu path)
      for (const b of edgeBuckets) b.length = 0;
      for (let ei = 0; ei < edges.length; ei++) {
        const [a, b] = edges[ei];
        if (!visible(a) || !visible(b)) continue;
        const d = clamp(((Z[a] + Z[b]) / 2 + 1) / 2, 0, 0.999);
        edgeBuckets[Math.floor(d * edgeBuckets.length)].push(ei);
      }
      ctx.lineWidth = 0.8;
      edgeBuckets.forEach((bk, bi) => {
        if (!bk.length) return;
        ctx.strokeStyle = `rgba(${LINE_RGB},${EDGE_ALPHA[bi] * base * breath})`;
        ctx.beginPath();
        for (const ei of bk) {
          const [a, b] = edges[ei];
          ctx.moveTo(X[a], Y[a]);
          ctx.lineTo(X[b], Y[b]);
        }
        ctx.stroke();
      });

      // titik latar: bulat halus; gelombang cahaya menyapu otak dari depan ke belakang (4 tingkat × 3 kedalaman)
      for (const b of dotBuckets) b.length = 0;
      for (let i = 0; i < P; i++) {
        if (noted.has(i) || !visible(i)) continue;
        const z = Z[i];
        const db = z < -0.33 ? 0 : z < 0.33 ? 1 : 2;
        const wave = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(points[i][2] * 3.2 - t * 1.4);
        dotBuckets[db * 4 + Math.min(3, Math.floor(wave * 4))].push(i);
      }
      dotBuckets.forEach((bk, bi) => {
        if (!bk.length) return;
        const db = Math.floor(bi / 4);
        const wb = bi % 4;
        ctx.fillStyle = `rgba(${LINE_RGB},${DOT_ALPHA[db] * (0.55 + 0.45 * (wb / 3)) * base * breath})`;
        ctx.beginPath();
        for (const i of bk) {
          const r = DOT_R[db] * K[i];
          ctx.moveTo(X[i] + r, Y[i]);
          ctx.arc(X[i], Y[i], r, 0, TAU);
        }
        ctx.fill();
      });

      // tautan antar catatan + denyut cahaya yang mengalir sepanjang garis
      if (links.length) {
        ctx.lineWidth = 1.3;
        ctx.strokeStyle = "rgba(255,226,140,0.5)";
        ctx.beginPath();
        for (const [a, b] of links) {
          ctx.moveTo(X[a], Y[a]);
          ctx.lineTo(X[b], Y[b]);
        }
        ctx.stroke();
        if (!reduce) {
          ctx.fillStyle = "rgb(255,240,170)";
          links.slice(0, 160).forEach(([a, b], li) => {
            const u = (t * 0.3 + li * 0.381) % 1;
            ctx.globalAlpha = Math.sin(Math.PI * u) * 0.9;
            ctx.beginPath();
            ctx.arc(X[a] + (X[b] - X[a]) * u, Y[a] + (Y[b] - Y[a]) * u, 2.1 * ((K[a] + K[b]) / 2), 0, TAU);
            ctx.fill();
          });
          ctx.globalAlpha = 1;
        }
      }

      // titik catatan: bercahaya, berdenyut pelan; membesar halus saat hover
      hits = [];
      const hoverFollow = 1 - Math.exp(-dt * 14);
      list.forEach((n, idx) => {
        const i = place.get(n.id)!;
        const cur = hoverAmt.get(n.id) ?? 0;
        const amt = cur + ((hover === n.id ? 1 : 0) - cur) * hoverFollow;
        hoverAmt.set(n.id, amt);
        const depth = clamp((Z[i] + 1) / 2, 0, 1);
        const pulse = reduce ? 1 : 1 + 0.1 * Math.sin(t * 2 + idx * 1.7);
        const r = (3.2 + Math.min(degree.get(n.id) ?? 0, 6) * 0.55 + amt * 2.5) * K[i] * pulse * enter;
        const color = COLORS[n.source];
        ctx.shadowColor = color;
        ctx.shadowBlur = 8 + amt * 12;
        ctx.globalAlpha = 0.45 + 0.55 * depth;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(X[i], Y[i], r, 0, TAU);
        ctx.fill();
        hits.push({ id: n.id, x: X[i], y: Y[i], r: r + 8 });
      });
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";

      // cincin & label (memudar halus mengikuti hover; terpilih berdenyut pelan)
      ctx.font = `12px ${labelFont}`;
      ctx.textAlign = "center";
      for (const n of list) {
        const i = place.get(n.id)!;
        const amt = hoverAmt.get(n.id) ?? 0;
        const sel = n.id === selectedId;
        const a = Math.max(amt, sel ? 1 : 0);
        if (a < 0.02) continue;
        const showLabel = sel && !(hover === n.id); // yang di-hover memakai kartu pratinjau
        ctx.globalAlpha = a;
        ctx.strokeStyle = sel ? "#ffe28a" : "rgba(255,226,140,0.8)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(X[i], Y[i], (sel ? 9 + (reduce ? 0 : 1.2 * Math.sin(t * 3)) : 8 + amt * 3) * K[i], 0, TAU);
        ctx.stroke();
        if (!showLabel) continue;
        const label = n.title.length > 38 ? n.title.slice(0, 37) + "…" : n.title;
        const ly = Y[i] - 14 - amt * 3;
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(15,13,8,0.85)";
        ctx.strokeText(label, X[i], ly);
        ctx.fillStyle = "#f7e9c0";
        ctx.fillText(label, X[i], ly);
      }
      ctx.globalAlpha = 1;

      // kartu pratinjau mengikuti titik yang di-hover; membalik sisi bila dekat tepi
      const pk = peekRef.current;
      const hi = hover ? place.get(hover) : undefined;
      if (pk && hi !== undefined) {
        pk.style.transform = `translate(${X[hi]}px,${Y[hi]}px)`;
        pk.dataset.x = X[hi] > w - 300 ? "l" : "r";
        pk.dataset.y = Y[hi] < 190 ? "b" : "t";
      }
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    // --- interaksi (dilewati pada intro) ---
    const cleanups: (() => void)[] = [];
    if (!intro && !reduce) {
      const onPtr = (e: PointerEvent) => {
        tilt.current.tx = (e.clientX / window.innerWidth - 0.5) * 2;
        tilt.current.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      };
      const onOri = (e: DeviceOrientationEvent) => {
        if (e.gamma == null || e.beta == null) return;
        tilt.current.tx = clamp(e.gamma / 30, -1, 1);
        tilt.current.ty = clamp((e.beta - 45) / 30, -1, 1);
      };
      window.addEventListener("pointermove", onPtr);
      window.addEventListener("deviceorientation", onOri);
      cleanups.push(() => {
        window.removeEventListener("pointermove", onPtr);
        window.removeEventListener("deviceorientation", onOri);
      });
    }
    if (!intro) {
      let lastX = 0;
      let lastY = 0;
      let lastT = 0;
      let moved = 0;
      const pickAt = (cx: number, cy2: number) => {
        const r = canvas.getBoundingClientRect();
        const x = cx - r.left;
        const y = cy2 - r.top;
        let best: string | null = null;
        let bd = Infinity;
        for (const hit of hits) {
          const d = Math.hypot(hit.x - x, hit.y - y);
          if (d <= hit.r && d < bd) {
            bd = d;
            best = hit.id;
          }
        }
        return best;
      };
      const down = (e: PointerEvent) => {
        v.dragging = true;
        lastX = e.clientX;
        lastY = e.clientY;
        lastT = e.timeStamp;
        moved = 0;
        v.vyaw = 0;
        v.vpitch = 0;
        canvas.style.cursor = "grabbing";
        canvas.setPointerCapture(e.pointerId);
      };
      const move = (e: PointerEvent) => {
        if (v.dragging) {
          const dx = e.clientX - lastX;
          const dy = e.clientY - lastY;
          const dts = Math.max((e.timeStamp - lastT) / 1000, 1 / 240);
          lastX = e.clientX;
          lastY = e.clientY;
          lastT = e.timeStamp;
          moved += Math.abs(dx) + Math.abs(dy);
          // target digeser; yang tergambar mengejarnya dengan halus. Kecepatan dihaluskan (rata-rata bergerak) untuk kelembaman.
          v.yawT += dx * 0.008;
          v.pitchT = clamp(v.pitchT + dy * 0.006, -1.3, 1.3);
          v.vyaw += (clamp((dx * 0.008) / dts, -9, 9) - v.vyaw) * 0.4;
          v.vpitch += (clamp((dy * 0.006) / dts, -9, 9) - v.vpitch) * 0.4;
        } else {
          const prev = hover;
          hover = pickAt(e.clientX, e.clientY);
          canvas.style.cursor = hover ? "pointer" : "grab";
          if (hover !== prev) setPeekId(hover);
        }
      };
      const up = (e: PointerEvent) => {
        v.dragging = false;
        if (e.timeStamp - lastT > 90) {
          // berhenti dulu sebelum dilepas → tidak meluncur
          v.vyaw = 0;
          v.vpitch = 0;
        }
        if (canvas.hasPointerCapture(e.pointerId)) canvas.releasePointerCapture(e.pointerId);
        canvas.style.cursor = pickAt(e.clientX, e.clientY) ? "pointer" : "grab";
        if (moved < 4) {
          const id = pickAt(e.clientX, e.clientY);
          if (id) onOpenRef.current?.(id);
        }
      };
      const leave = () => {
        hover = null;
        setPeekId(null);
      };
      const wheel = (e: WheelEvent) => {
        e.preventDefault();
        v.zoomT = clamp(v.zoomT * Math.exp(-e.deltaY * 0.0012), 0.6, 2.4);
      };
      const dbl = () => {
        // kembali ke tampilan awal lewat jalur terpendek (tanpa berputar banyak kali)
        const diff = ((((v.yaw - HOME.yaw) % TAU) + 3 * Math.PI) % TAU) - Math.PI;
        v.yawT = v.yaw - diff;
        v.pitchT = HOME.pitch;
        v.zoomT = HOME.zoom;
        v.vyaw = 0;
        v.vpitch = 0;
      };
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      canvas.addEventListener("pointerup", up);
      canvas.addEventListener("pointerleave", leave);
      canvas.addEventListener("wheel", wheel, { passive: false });
      canvas.addEventListener("dblclick", dbl);
      cleanups.push(() => {
        canvas.removeEventListener("pointerdown", down);
        canvas.removeEventListener("pointermove", move);
        canvas.removeEventListener("pointerup", up);
        canvas.removeEventListener("pointerleave", leave);
        canvas.removeEventListener("wheel", wheel);
        canvas.removeEventListener("dblclick", dbl);
      });
    }

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      cleanups.forEach((fn) => fn());
    };
  }, [data, selectedId, intro, notes.length, labelFont]);

  return (
    <div ref={wrapRef} className={`relative h-full w-full overflow-hidden ${intro || ambient ? "" : "bg-[#120f09]"}`}>
      <canvas ref={canvasRef} className="block h-full w-full touch-none select-none" style={{ cursor: intro ? "default" : "grab" }} />
      {!intro && (
        <div ref={peekRef} className="peek-anchor" data-x="r" data-y="t" style={{ transform: "translate(-999px,-999px)" }}>
          {peekNote && (
            <div key={peekNote.id} className="peek-card">
              <i className="peek-line" />
              <i className="peek-scan" />
              <p className="peek-kicker">
                {SOURCE_LABEL[peekNote.source]}
                {peekNote.folder ? ` · ${peekNote.folder}` : ""}
              </p>
              <p className="peek-title">{peekNote.title}</p>
              <p className="peek-text">{previewOf(peekNote.body) || "Belum ada isi."}</p>
              <p className="peek-meta">
                ← {peekNote.backlinks.length} · {peekNote.links.length} →
              </p>
            </div>
          )}
        </div>
      )}
      {!intro && !ambient && (
        <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center text-[0.7rem] italic text-[#f2c75c]/60">
          Tarik untuk memutar · gulir untuk zoom · klik ganda untuk mengembalikan · klik titik untuk membuka · {data.list.length} catatan
        </p>
      )}
    </div>
  );
}
