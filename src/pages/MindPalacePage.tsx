import { Fragment, useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate } from "react-router";
import { adminApi } from "@/lib/admin-api";
import { usePageTitle } from "@/lib/meta";
import { startGammaVeil } from "@/lib/gamma-veil";
import type { MindNote, MindSource } from "@/lib/mind-palace";
import { MindGraph } from "@/components/MindGraph";
import { MindBrain } from "@/components/MindBrain";
import {
  IconBrain,
  IconCaret,
  IconCollapseAll,
  IconExpandAll,
  IconFolder,
  IconFolderPlus,
  IconGraph,
  IconMoon,
  IconSun,
  IconNotePlus,
  IconPanelLeft,
  IconPanelRight,
  IconSearch,
  IconSort,
  IconSplit,
} from "@/components/MindIcons";

// The Mind Palace (/gamma/mind-palace) — PRIVAT, hanya dev. Halaman penuh (tanpa navbar/masthead, lihat App.tsx), gaya Obsidian:
// - Panel kiri: daftar catatan (pohon folder) + toolbar ikon. Bisa disembunyikan; area utama melebar otomatis.
// - Area utama: tab per pane. Pisah (split) = dua pane berdampingan; setiap pane punya tab sendiri.
// - Panel kanan: tautan & backlink untuk catatan aktif di pane yang sedang difokus. Bisa disembunyikan.
// Catatan manual = private/mind-palace/<folder>/*.md; otomatis dari Reading & Writing; tautan [[judul]] dua arah.

const SECTIONS: { source: MindSource; label: string }[] = [
  { source: "manual", label: "Catatan Sendiri" },
  { source: "reading", label: "Reading · bab yang dibaca" },
  { source: "writing", label: "Writing · tulisan sendiri" },
];
const SECTION_LABEL = Object.fromEntries(SECTIONS.map((s) => [s.source, s.label])) as Record<MindSource, string>;
const GRAPH = "__graph__"; // tab khusus: peta tautan 2D
const BRAIN = "__brain__"; // tab khusus: peta otak 3D (hologram)
const isSpecial = (id: string | null) => id === GRAPH || id === BRAIN;
const LINK = /(\[\[[^\]\n]+\]\])/g;
const UI_KEY = "mind-palace-ui"; // folder terbuka + arah urutan + panel (disimpan di browser)

type Pane = { tabs: string[]; active: string | null };
type Editor = { pane: number; id: string | null; draft: { title: string; body: string; folder: string } };

/** Isi catatan: paragraf, judul (# ), daftar (- ), dan tautan [[judul]] yang bisa diklik (data-link = id tujuan). */
function Body({ text, resolve }: { text: string; resolve: (title: string) => string | undefined }) {
  return (
    <>
      {text.split("\n").map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-3" />;
        const isHead = line.startsWith("# ");
        const isItem = line.startsWith("- ");
        const content = isHead || isItem ? line.slice(2) : line;
        const parts = content.split(LINK).map((part, j) => {
          if (!part.startsWith("[[")) return <Fragment key={j}>{part}</Fragment>;
          const title = part.slice(2, -2).trim();
          const id = resolve(title);
          return id ? (
            <button key={j} type="button" className="text-brass underline decoration-dotted" data-link={id}>
              {title}
            </button>
          ) : (
            <span key={j} className="italic text-umber">[[{title}]]</span>
          );
        });
        if (isHead) return <h3 key={i} className="type-subsection mt-4 font-display">{parts}</h3>;
        if (isItem) return <p key={i} className="-indent-3 pl-5 leading-relaxed">• {parts}</p>;
        return <p key={i} className="leading-relaxed">{parts}</p>;
      })}
    </>
  );
}

/** Tombol toolbar berbentuk ikon (title + aria-label = tooltip). */
function Tool({ label, onClick, active, children }: { label: string; onClick: () => void; active?: boolean; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={active}
      onClick={onClick}
      className={`grid h-8 w-8 shrink-0 place-items-center border transition-colors hover:border-brass/60 hover:text-ink ${
        active ? "border-brass/60 text-ink" : "border-transparent text-brass"
      }`}
    >
      {children}
    </button>
  );
}

type TreeNode = { name: string; path: string; folders: Map<string, TreeNode>; notes: MindNote[] };

function buildTree(notes: MindNote[], extraFolders: string[]): TreeNode {
  const root: TreeNode = { name: "", path: "", folders: new Map(), notes: [] };
  const ensure = (p: string) => {
    let cur = root;
    let acc = "";
    for (const seg of p.split("/").filter(Boolean)) {
      acc = acc ? `${acc}/${seg}` : seg;
      let next = cur.folders.get(seg);
      if (!next) {
        next = { name: seg, path: acc, folders: new Map(), notes: [] };
        cur.folders.set(seg, next);
      }
      cur = next;
    }
    return cur;
  };
  for (const f of extraFolders) ensure(f);
  for (const n of notes) ensure(n.folder).notes.push(n);
  return root;
}

const countNotes = (n: TreeNode): number => n.notes.length + [...n.folders.values()].reduce((s, f) => s + countNotes(f), 0);

function collectKeys(section: MindSource, node: TreeNode, acc: string[]) {
  for (const f of node.folders.values()) {
    acc.push(`${section}:${f.path}`);
    collectKeys(section, f, acc);
  }
}

type Ui = { open: string[]; asc: boolean; left: boolean; right: boolean; dark: boolean };
function loadUi(): Ui {
  try {
    const v = JSON.parse(localStorage.getItem(UI_KEY) ?? "{}") as Partial<Ui>;
    return {
      open: Array.isArray(v.open) ? v.open : [],
      asc: v.asc !== false,
      left: v.left !== false,
      right: v.right !== false,
      dark: v.dark === true,
    };
  } catch {
    return { open: [], asc: true, left: true, right: true, dark: false };
  }
}

export default function MindPalacePage() {
  usePageTitle("The Mind Palace");
  const ui0 = useMemo(() => loadUi(), []);
  const [notes, setNotes] = useState<MindNote[] | null>(null);
  const [folders, setFolders] = useState<string[]>([]);
  const [panes, setPanes] = useState<Pane[]>([{ tabs: [], active: null }]);
  const [split, setSplit] = useState(false);
  const [focus, setFocus] = useState(0);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [leftOpen, setLeftOpen] = useState(ui0.left);
  const [rightOpen, setRightOpen] = useState(ui0.right);
  const [curFolder, setCurFolder] = useState(""); // folder aktif (tujuan catatan/folder baru)
  const [msg, setMsg] = useState("");
  const [q, setQ] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [openSet, setOpenSet] = useState<Set<string>>(() => new Set(ui0.open));
  const [asc, setAsc] = useState(ui0.asc);
  const [dark, setDark] = useState(ui0.dark);
  const navigate = useNavigate();
  // drag tab: sumber yang sedang diseret + zona jatuh yang sedang disorot
  const [dragging, setDragging] = useState<{ from: number; id: string } | null>(null);
  const [drop, setDrop] = useState<{ pane: number; zone: "left" | "right" | "center" } | null>(null);

  const load = () =>
    adminApi
      .getMindPalace()
      .then((d) => {
        setNotes(d.notes);
        setFolders(d.folders);
      })
      .catch(() => setNotes([]));
  useEffect(() => {
    load();
  }, []);
  useEffect(() => {
    localStorage.setItem(UI_KEY, JSON.stringify({ open: [...openSet], asc, left: leftOpen, right: rightOpen, dark }));
  }, [openSet, asc, leftOpen, rightOpen, dark]);

  const byId = useMemo(() => new Map((notes ?? []).map((n) => [n.id, n])), [notes]);
  const byTitle = useMemo(() => {
    const m = new Map<string, string>();
    for (const n of notes ?? []) if (!m.has(n.title.toLowerCase()) || n.source === "manual") m.set(n.title.toLowerCase(), n.id);
    return m;
  }, [notes]);
  const resolve = (title: string) => byTitle.get(title.trim().toLowerCase());
  const label = (n: MindNote) => (n.source === "reading" && n.folder ? n.title.replace(`${n.folder} · `, "") : n.title);
  const tabLabel = (id: string) => (id === GRAPH ? "Peta tautan" : id === BRAIN ? "Peta otak 3D" : byId.get(id)?.title ?? "(terhapus)");

  // Pane yang difokus: sumber untuk panel kanan & tombol "Catatan baru".
  const focusPane = panes[focus] ?? panes[0];
  const focusNote = focusPane.active && !isSpecial(focusPane.active) ? byId.get(focusPane.active) : undefined;

  const allKeys = useMemo(() => {
    const acc: string[] = [];
    for (const s of SECTIONS) {
      const tree = buildTree((notes ?? []).filter((n) => n.source === s.source), s.source === "manual" ? folders : []);
      collectKeys(s.source, tree, acc);
    }
    return acc;
  }, [notes, folders]);
  const allOpen = allKeys.length > 0 && allKeys.every((k) => openSet.has(k));

  // --- tab & pane ---
  const openIn = (pane: number, id: string) => {
    setPanes((ps) => ps.map((p, i) => (i !== pane ? p : { tabs: p.tabs.includes(id) ? p.tabs : [...p.tabs, id], active: id })));
    setFocus(pane);
    const n = byId.get(id);
    if (n?.source === "manual") setCurFolder(n.folder);
    setMsg("");
  };
  const openNote = (id: string) => openIn(focus, id);
  const closeTab = (pane: number, id: string) => {
    setPanes((ps) =>
      ps.map((p, i) => {
        if (i !== pane) return p;
        const idx = p.tabs.indexOf(id);
        const tabs = p.tabs.filter((t) => t !== id);
        const active = p.active !== id ? p.active : tabs[Math.min(idx, tabs.length - 1)] ?? null;
        return { tabs, active };
      }),
    );
  };
  const doSplit = () => {
    if (split) {
      // gabungkan kembali: semua tab ke pane 1
      setPanes((ps) => {
        const tabs = [...new Set(ps.flatMap((p) => p.tabs))];
        return [{ tabs, active: ps[focus]?.active ?? ps[0].active ?? tabs[0] ?? null }];
      });
      setSplit(false);
      setFocus(0);
      return;
    }
    // pisah: pane kedua memuat catatan aktif yang sama
    setPanes((ps) => [ps[0], { tabs: ps[0].active ? [ps[0].active] : [], active: ps[0].active }]);
    setSplit(true);
    setFocus(1);
  };
  const toggleGraph = () => openIn(focus, GRAPH);
  const openBrain = () => openIn(focus, BRAIN);

  /** Pindahkan tab `id` dari pane `from` ke pane `target`, atau buat split baru di sisi kiri/kanan (hanya bila belum split). */
  const moveTab = (from: number, id: string, target: number | "left" | "right") => {
    if (!panes[from]?.tabs.includes(id)) return;
    if (target === from) return;
    const next: Pane[] = panes.map((p) => ({ tabs: [...p.tabs], active: p.active }));
    const s = next[from];
    const idx = s.tabs.indexOf(id);
    s.tabs.splice(idx, 1);
    if (s.active === id) s.active = s.tabs[Math.min(idx, s.tabs.length - 1)] ?? null;

    let focusTo: number;
    let nextSplit = split;
    let panesOut: Pane[];
    if (target === "left" || target === "right") {
      if (split || s.tabs.length === 0) return; // split baru hanya dari pane tunggal, dan pane asal harus tetap punya tab
      const moved: Pane = { tabs: [id], active: id };
      panesOut = target === "left" ? [moved, next[0]] : [next[0], moved];
      focusTo = target === "left" ? 0 : 1;
      nextSplit = true;
    } else {
      panesOut = next;
      panesOut[target].tabs.push(id);
      panesOut[target].active = id;
      focusTo = target;
    }
    // pane kosong sisa pindah → gabung kembali ke satu pane
    if (nextSplit) {
      const filled = panesOut.filter((p) => p.tabs.length);
      if (filled.length === 1) {
        panesOut = [{ tabs: filled[0].tabs, active: filled[0].active ?? filled[0].tabs[0] ?? null }];
        nextSplit = false;
        focusTo = 0;
      }
    }
    setPanes(panesOut);
    setSplit(nextSplit);
    setFocus(focusTo);
    setDrop(null);
    setDragging(null);
  };

  // --- editor ---
  const startNew = () => {
    setEditor({ pane: focus, id: null, draft: { title: "", body: "", folder: curFolder } });
    setMsg("");
  };
  const startEdit = (pane: number, n: MindNote) => {
    setEditor({ pane, id: n.id, draft: { title: n.title, body: n.body, folder: n.folder } });
    setMsg("");
  };
  const save = async () => {
    if (!editor) return;
    const prevId = editor.id && editor.id.startsWith("m:") ? editor.id : undefined;
    const r = await adminApi.saveMindNote({ previousId: prevId, title: editor.draft.title, folder: editor.draft.folder, body: editor.draft.body });
    if (!r.ok) return setMsg(r.message);
    await load();
    const pane = editor.pane;
    setCurFolder(editor.draft.folder);
    setEditor(null);
    if (r.id) {
      if (prevId && prevId !== r.id) // judul/folder berubah: ganti tab lama
        setPanes((ps) => ps.map((p) => ({ tabs: p.tabs.map((t) => (t === prevId ? r.id! : t)), active: p.active === prevId ? r.id! : p.active })));
      openIn(pane, r.id);
    }
  };
  const remove = async (n: MindNote) => {
    if (n.source !== "manual" || !confirm(`Hapus catatan "${n.title}"?`)) return;
    const r = await adminApi.deleteMindNote(n.id);
    if (!r.ok) return setMsg(r.message);
    setPanes((ps) => ps.map((p) => ({ tabs: p.tabs.filter((t) => t !== n.id), active: p.active === n.id ? null : p.active })));
    setEditor(null);
    await load();
  };

  // --- folder ---
  const newFolder = async () => {
    const name = prompt(curFolder ? `Nama folder baru di "${curFolder}":` : "Nama folder baru:");
    if (!name?.trim()) return;
    const path = [curFolder, name.trim()].filter(Boolean).join("/");
    const r = await adminApi.createMindFolder(path);
    if (!r.ok) return setMsg(r.message);
    await load();
    setOpenSet((prev) => new Set(prev).add(`manual:${curFolder}`));
    setMsg("");
  };
  const removeFolder = async (path: string) => {
    if (!confirm(`Hapus folder "${path}"? (hanya bisa bila kosong)`)) return;
    const r = await adminApi.deleteMindFolder(path);
    if (!r.ok) return setMsg(r.message);
    if (curFolder === path || curFolder.startsWith(path + "/")) setCurFolder("");
    await load();
    setMsg("");
  };
  const toggleFolder = (key: string, manualPath?: string) => {
    setOpenSet((prev) => {
      const next = new Set(prev);
      if (!next.delete(key)) next.add(key);
      return next;
    });
    if (manualPath !== undefined) setCurFolder(manualPath);
  };
  const toggleAll = () => setOpenSet(allOpen ? new Set() : new Set(allKeys));
  const toggleSearch = () => {
    if (searchOpen) setQ("");
    setSearchOpen((v) => !v);
  };

  const filter = q.trim().toLowerCase();
  const cmp = (a: string, b: string) => a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" }) * (asc ? 1 : -1);

  const renderTree = (section: MindSource, node: TreeNode, depth: number): ReactNode => {
    const subs = [...node.folders.values()].sort((a, b) => cmp(a.name, b.name));
    const items = [...node.notes].sort((a, b) => cmp(label(a), label(b)));
    const pad = (extra: number) => ({ paddingLeft: `${depth * 0.85 + extra}rem` });
    return (
      <>
        {subs.map((f) => {
          const key = `${section}:${f.path}`;
          const isOpen = !!filter || openSet.has(key);
          const manual = section === "manual";
          return (
            <div key={key}>
              <div className="group flex items-center" style={pad(0)}>
                <button
                  type="button"
                  onClick={() => toggleFolder(key, manual ? f.path : undefined)}
                  className={`flex min-w-0 flex-1 items-center gap-1 py-0.5 text-left text-sm hover:text-brass ${
                    manual && curFolder === f.path ? "text-brass" : ""
                  }`}
                >
                  <IconCaret open={isOpen} />
                  <IconFolder open={isOpen} />
                  <span className="truncate">{f.name}</span>
                  <span className="ml-1 text-xs text-umber">{countNotes(f)}</span>
                </button>
                {manual && (
                  <button
                    type="button"
                    title="Hapus folder (harus kosong)"
                    aria-label={`Hapus folder ${f.name}`}
                    onClick={() => removeFolder(f.path)}
                    className="px-1 text-umber opacity-0 hover:text-brass focus:opacity-100 group-hover:opacity-100"
                  >
                    ×
                  </button>
                )}
              </div>
              {isOpen && renderTree(section, f, depth + 1)}
            </div>
          );
        })}
        {items.map((n) => (
          <div key={n.id} style={pad(depth ? 1.35 : 0.25)}>
            <button
              type="button"
              onClick={() => openNote(n.id)}
              className={`block w-full truncate py-0.5 text-left text-sm hover:text-brass ${focusPane.active === n.id ? "font-semibold text-brass" : ""}`}
            >
              {label(n)}
            </button>
          </div>
        ))}
      </>
    );
  };

  // --- panel kiri ---
  const leftPanel = (
    <>
      <div className="flex flex-wrap items-center gap-0.5">
        <Tool label="Cari catatan" active={searchOpen} onClick={toggleSearch}>
          <IconSearch />
        </Tool>
        <Tool label="Catatan baru (di pane aktif)" onClick={startNew}>
          <IconNotePlus />
        </Tool>
        <Tool label="Folder baru" onClick={newFolder}>
          <IconFolderPlus />
        </Tool>
        <Tool label={asc ? "Urutan A → Z (klik: Z → A)" : "Urutan Z → A (klik: A → Z)"} onClick={() => setAsc((v) => !v)}>
          <IconSort desc={!asc} />
        </Tool>
        <Tool label={allOpen ? "Tutup semua folder" : "Buka semua folder"} onClick={toggleAll}>
          {allOpen ? <IconCollapseAll /> : <IconExpandAll />}
        </Tool>
        <Tool label="Peta tautan 2D (tab)" active={focusPane.active === GRAPH} onClick={toggleGraph}>
          <IconGraph />
        </Tool>
        <Tool label="Peta otak 3D (tab)" active={focusPane.active === BRAIN} onClick={openBrain}>
          <IconBrain />
        </Tool>
      </div>
      {searchOpen && (
        <input
          autoFocus
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Cari judul catatan…"
          className="mt-2 w-full border-b border-brass bg-transparent py-1 text-sm outline-none"
        />
      )}
      {curFolder && (
        <p className="mt-2 text-xs text-umber">
          Folder aktif: <span className="text-brass">{curFolder}</span>{" "}
          <button type="button" title="Kembali ke akar" aria-label="Kembali ke akar" onClick={() => setCurFolder("")} className="px-1 hover:text-brass">
            ×
          </button>
        </p>
      )}
      {SECTIONS.map((s) => {
        const sectionNotes = (notes ?? []).filter((n) => n.source === s.source && (!filter || n.title.toLowerCase().includes(filter)));
        if (!sectionNotes.length && (s.source !== "manual" || filter)) return null;
        const tree = buildTree(sectionNotes, s.source === "manual" && !filter ? folders : []);
        return (
          <div key={s.source} className="mt-4">
            <p className="kicker">{s.label}</p>
            <div className="mt-1">{renderTree(s.source, tree, 0)}</div>
          </div>
        );
      })}
    </>
  );

  // --- isi satu pane ---
  const renderPane = (i: number) => {
    const p = panes[i];
    const note = p.active && !isSpecial(p.active) ? byId.get(p.active) : undefined;
    const isFocus = focus === i;
    const onEditor = editor && editor.pane === i;
    return (
      <section
        key={i}
        onMouseDown={() => setFocus(i)}
        onDragOver={(e) => {
          if (!dragging) return;
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          const x = (e.clientX - r.left) / r.width;
          const zone = !split && x < 0.2 ? "left" : !split && x > 0.8 ? "right" : "center";
          if (drop?.pane !== i || drop.zone !== zone) setDrop({ pane: i, zone });
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrop((d) => (d?.pane === i ? null : d));
        }}
        onDrop={(e) => {
          const d = dragging;
          if (!d) return;
          e.preventDefault();
          const zone = drop?.pane === i ? drop.zone : "center";
          moveTab(d.from, d.id, zone === "center" ? i : zone);
        }}
        className={`relative flex min-h-0 min-w-0 flex-1 flex-col ${split && i === 0 ? "border-r border-brass/40" : ""} ${
          split && isFocus ? "shadow-[inset_0_2px_0_var(--color-brass)]" : ""
        }`}
      >
        {/* Sorotan zona jatuh saat tab diseret */}
        {drop?.pane === i && (
          <div
            aria-hidden
            className={`pointer-events-none absolute inset-y-0 z-10 border-2 border-dashed border-brass/70 bg-brass/10 ${
              drop.zone === "left" ? "left-0 w-1/2" : drop.zone === "right" ? "right-0 w-1/2" : "inset-x-0"
            }`}
          />
        )}
        {/* Bilah tab pane */}
        <div className="flex min-h-9 shrink-0 items-stretch overflow-x-auto border-b border-brass/40 bg-paper/70">
          {p.tabs.map((t) => (
            <div
              key={t}
              draggable
              onDragStart={(e) => {
                setDragging({ from: i, id: t });
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("text/plain", t); // Firefox butuh data agar drag berjalan
              }}
              onDragEnd={() => {
                setDragging(null);
                setDrop(null);
              }}
              className={`group flex max-w-[14rem] shrink-0 cursor-grab items-center gap-2 border-r border-brass/30 px-3 text-sm active:cursor-grabbing ${
                p.active === t ? "bg-paper text-ink" : "text-umber hover:text-ink"
              }`}
            >
              <button type="button" onClick={() => setPanes((ps) => ps.map((x, j) => (j === i ? { ...x, active: t } : x)))} className="truncate py-1.5 text-left">
                {tabLabel(t)}
              </button>
              <button type="button" aria-label="Tutup tab" title="Tutup tab" onClick={() => closeTab(i, t)} className="text-umber hover:text-brass">
                ×
              </button>
            </div>
          ))}
        </div>

        {/* Isi */}
        <div className="min-h-0 flex-1 overflow-y-auto p-6 md:p-10">
          {onEditor && editor ? (
            <div className="mx-auto max-w-3xl space-y-3">
              <input
                value={editor.draft.title}
                onChange={(e) => setEditor({ ...editor, draft: { ...editor.draft, title: e.target.value } })}
                placeholder="Judul catatan"
                className="w-full border-b border-brass bg-transparent py-1 font-display text-2xl outline-none"
              />
              <label className="flex items-center gap-2 text-sm text-umber">
                Folder
                <select
                  value={editor.draft.folder}
                  onChange={(e) => setEditor({ ...editor, draft: { ...editor.draft, folder: e.target.value } })}
                  className="border-b border-brass bg-transparent py-0.5 text-ink outline-none"
                >
                  <option value="">(akar)</option>
                  {[...new Set([...folders, editor.draft.folder].filter(Boolean))]
                    .sort((a, b) => a.localeCompare(b))
                    .map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                </select>
              </label>
              <textarea
                value={editor.draft.body}
                onChange={(e) => setEditor({ ...editor, draft: { ...editor.draft, body: e.target.value } })}
                rows={22}
                placeholder="Tulis di sini. Tautkan catatan lain dengan [[judul]]. Awali baris dengan # untuk judul, - untuk daftar."
                className="w-full border border-brass/60 bg-transparent p-3 font-mono text-sm outline-none"
              />
              <div className="flex gap-4">
                <button type="button" onClick={save} className="text-btn">Simpan</button>
                <button type="button" onClick={() => setEditor(null)} className="text-btn text-btn-muted">Batal</button>
              </div>
            </div>
          ) : p.active === BRAIN ? (
            <div className="h-full min-h-[24rem] border border-brass/40">
              {notes && <MindBrain notes={notes} selectedId={focusNote?.id ?? null} onOpen={(id) => openIn(i, id)} />}
            </div>
          ) : p.active === GRAPH ? (
            <div className="mx-auto max-w-4xl">
              {notes && <MindGraph notes={notes} selectedId={null} onOpen={(id) => openIn(i, id)} dark={dark} />}
            </div>
          ) : note ? (
            <div
              className="mx-auto max-w-3xl"
              onClick={(e) => {
                const id = (e.target as HTMLElement).closest("[data-link]")?.getAttribute("data-link");
                if (id) openIn(i, id);
              }}
            >
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="type-section font-display">{note.title}</h2>
                {note.source === "manual" && (
                  <div className="flex shrink-0 gap-4">
                    <button type="button" onClick={() => startEdit(i, note)} className="text-btn">Ubah</button>
                    <button type="button" onClick={() => remove(note)} className="text-btn text-btn-danger">Hapus</button>
                  </div>
                )}
              </div>
              <p className="kicker mt-1">
                {SECTION_LABEL[note.source]}
                {note.folder ? ` · ${note.folder}` : ""}
              </p>
              <div className="rule-thin mb-4 mt-3" />
              {note.body ? <Body text={note.body} resolve={resolve} /> : <p className="italic text-umber">Belum ada isi.</p>}
            </div>
          ) : (
            <p className="italic text-umber">Pilih catatan di panel kiri, atau buka tab baru.</p>
          )}
        </div>
      </section>
    );
  };

  return (
    <div className={`fixed inset-0 z-[90] flex flex-col bg-paper text-ink ${dark ? "mind-dark" : ""}`}>
      {/* Bilah atas: label di pojok kiri atas + kontrol panel */}
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-brass/40 px-3 py-1.5">
        <div className="flex min-w-0 items-baseline gap-3">
          <span className="font-display text-lg">The Mind Palace</span>
          <button
            type="button"
            onClick={() => startGammaVeil(() => (window.history.length > 1 ? navigate(-1) : navigate("/")))}
            className="text-xs uppercase tracking-[0.2em] text-umber hover:text-brass"
          >
            ← Kembali
          </button>
          {msg && <span className="truncate text-sm text-brass">{msg}</span>}
        </div>
        <div className="flex items-center gap-0.5">
          <Tool label={dark ? "Mode terang" : "Mode gelap"} active={dark} onClick={() => setDark((v) => !v)}>
            {dark ? <IconSun /> : <IconMoon />}
          </Tool>
          <Tool label={leftOpen ? "Sembunyikan panel kiri" : "Tampilkan panel kiri"} active={leftOpen} onClick={() => setLeftOpen((v) => !v)}>
            <IconPanelLeft open={leftOpen} />
          </Tool>
          <Tool label={split ? "Gabung pane" : "Pisah pane"} active={split} onClick={doSplit}>
            <IconSplit on={split} />
          </Tool>
          <Tool label={rightOpen ? "Sembunyikan panel kanan" : "Tampilkan panel kanan"} active={rightOpen} onClick={() => setRightOpen((v) => !v)}>
            <IconPanelRight open={rightOpen} />
          </Tool>
        </div>
      </header>

      {notes === null ? (
        <p className="p-6 italic text-umber">Memuat…</p>
      ) : (
        <div className="flex min-h-0 flex-1">
          {/* Panel kiri */}
          <aside
            className={`min-h-0 shrink-0 overflow-hidden border-r border-brass/40 transition-[width] duration-300 ease-out ${
              leftOpen ? "w-72" : "w-0 border-r-0"
            }`}
          >
            <div className="h-full w-72 overflow-y-auto p-3">{leftPanel}</div>
          </aside>

          {/* Area utama: pane (1 atau 2) */}
          <main className="flex min-h-0 min-w-0 flex-1">{split ? [0, 1].map(renderPane) : renderPane(0)}</main>

          {/* Panel kanan: tautan & backlink untuk catatan aktif di pane fokus */}
          <aside
            className={`min-h-0 shrink-0 overflow-hidden border-l border-brass/40 transition-[width] duration-300 ease-out ${
              rightOpen ? "w-64" : "w-0 border-l-0"
            }`}
          >
            <div className="h-full w-64 overflow-y-auto p-4 text-sm">
              {focusNote ? (
                <>
                  <p className="kicker">Tertaut dari</p>
                  <ul className="mt-1 space-y-1">
                    {focusNote.backlinks.length ? (
                      focusNote.backlinks.map((id) => (
                        <li key={id}>
                          <button type="button" onClick={() => openNote(id)} className="text-left hover:text-brass">{byId.get(id)?.title}</button>
                        </li>
                      ))
                    ) : (
                      <li className="italic text-umber">—</li>
                    )}
                  </ul>
                  <p className="kicker mt-5">Menautkan ke</p>
                  <ul className="mt-1 space-y-1">
                    {focusNote.links.length ? (
                      focusNote.links.map((id) => (
                        <li key={id}>
                          <button type="button" onClick={() => openNote(id)} className="text-left hover:text-brass">{byId.get(id)?.title}</button>
                        </li>
                      ))
                    ) : (
                      <li className="italic text-umber">—</li>
                    )}
                  </ul>
                </>
              ) : (
                <p className="italic text-umber">Buka catatan untuk melihat tautannya.</p>
              )}
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
