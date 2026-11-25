import { createPortal } from "react-dom";
import { useEffect, useLayoutEffect, useRef, useState, type TextareaHTMLAttributes } from "react";
import {
  applyFence,
  applyInline,
  applyLevel,
  insertFootnote,
  insertTable,
  type Edit,
  type InlineId,
  type LevelId,
} from "@/lib/md-format";

// Editor catatan Mind Palace: textarea + menu klik kanan untuk mengatur level/format tulisan (sintaks Markdown, lihat md-format.ts).
type Item = { label: string; hint: string; run: (t: string, s: number, e: number) => Edit; sample?: string; cls?: string };
type Group = { title: string; items: Item[] };

const level = (id: LevelId, label: string, hint: string, cls: string): Item => ({
  label,
  hint,
  cls,
  run: (t, s, e) => applyLevel(t, s, e, id),
});
const inline = (id: InlineId, label: string, hint: string, cls: string): Item => ({
  label,
  hint,
  cls,
  run: (t, s, e) => applyInline(t, s, e, id),
});

const GROUPS: Group[] = [
  {
    title: "Level",
    items: [
      level("title", "Title", "@title", "md-title"),
      level("subtitle", "Subtitle", "@subtitle", "md-subtitle"),
      level("h1", "Heading 1", "#", "md-h1"),
      level("h2", "Heading 2", "##", "md-h2"),
      level("h3", "Heading 3", "###", "md-h3"),
      level("h4", "Heading 4", "####", "md-h4"),
      level("h5", "Heading 5", "#####", "md-h5"),
      level("h6", "Heading 6", "######", "md-h6"),
      level("plain", "Teks biasa", "", ""),
    ],
  },
  {
    title: "Blok",
    items: [
      level("quote", "Quote", ">", ""),
      { label: "Table", hint: "| a | b |", run: insertTable },
      { label: "Math block", hint: "$$", run: (t, s, e) => applyFence(t, s, e, "$$") },
      { label: "Code block", hint: "```", run: (t, s, e) => applyFence(t, s, e, "```") },
      { label: "Footnote", hint: "[^n]", run: insertFootnote },
    ],
  },
  {
    title: "Gaya",
    items: [
      inline("bold", "Bold", "**", "font-bold"),
      inline("italic", "Italic", "*", "italic"),
      inline("strike", "Strikethrough", "~~", "line-through"),
      inline("highlight", "Highlight teks", "==", "md-mark"),
    ],
  },
];

export function MindEditor({
  value,
  onValueChange,
  ...rest
}: { value: string; onValueChange: (v: string) => void } & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange">) {
  const ta = useRef<HTMLTextAreaElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState<{ x: number; y: number; host: Element } | null>(null);
  const pending = useRef<{ start: number; end: number } | null>(null);

  // Terapkan lewat execCommand("insertText") pada bagian yang berubah saja → masuk riwayat undo bawaan browser
  // (Ctrl+Z / Ctrl+Y tetap jalan). Cadangan bila tidak didukung: ganti nilai lewat state.
  const apply = (run: Item["run"]) => {
    const el = ta.current;
    if (!el) return;
    const old = el.value;
    const r = run(old, el.selectionStart, el.selectionEnd);
    setMenu(null);
    if (r.text === old) return;
    let a = 0;
    while (a < old.length && a < r.text.length && old[a] === r.text[a]) a++;
    let bo = old.length;
    let bn = r.text.length;
    while (bo > a && bn > a && old[bo - 1] === r.text[bn - 1]) {
      bo--;
      bn--;
    }
    el.focus();
    el.setSelectionRange(a, bo);
    const ok = document.execCommand("insertText", false, r.text.slice(a, bn));
    if (ok && el.value === r.text) {
      el.setSelectionRange(r.start, r.end);
      return;
    }
    pending.current = { start: r.start, end: r.end };
    onValueChange(r.text);
  };

  // pulihkan seleksi setelah teks berubah
  useLayoutEffect(() => {
    const p = pending.current;
    const el = ta.current;
    if (!p || !el) return;
    pending.current = null;
    el.focus();
    el.setSelectionRange(p.start, p.end);
  }, [value]);

  // jaga menu di dalam layar
  useLayoutEffect(() => {
    const m = menuRef.current;
    if (!menu || !m) return;
    m.style.left = `${Math.max(8, Math.min(menu.x, window.innerWidth - m.offsetWidth - 8))}px`;
    m.style.top = `${Math.max(8, Math.min(menu.y, window.innerHeight - m.offsetHeight - 8))}px`;
    m.style.visibility = "visible";
  }, [menu]);

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      setMenu(null);
    };
    const onDown = (e: PointerEvent) => {
      if (!(e.target as HTMLElement).closest("[data-mind-ctx]")) setMenu(null);
    };
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [menu]);

  return (
    <>
      <textarea
        {...rest}
        ref={ta}
        value={value}
        onChange={(e) => onValueChange(e.target.value)}
        onContextMenu={(e) => {
          e.preventDefault();
          setMenu({ x: e.clientX, y: e.clientY, host: e.currentTarget.closest(".mind-dark") ?? document.body });
        }}
        onKeyDown={(e) => {
          if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
          const k = e.key.toLowerCase();
          if (k === "b" || k === "i") {
            e.preventDefault();
            apply((t, s, en) => applyInline(t, s, en, k === "b" ? "bold" : "italic"));
          }
        }}
      />
      {menu &&
        createPortal(
        <div
          ref={menuRef}
          data-mind-ctx
          role="menu"
          aria-label="Format tulisan"
          className="neural-panel hud-pop mind-ctx pointer-events-auto fixed z-[120] max-h-[calc(100vh-1rem)] w-60 overflow-y-auto py-1"
          style={{ left: menu.x, top: menu.y, visibility: "hidden" }}
          onContextMenu={(e) => e.preventDefault()}
        >
          {GROUPS.map((g) => (
            <div key={g.title} className="border-b border-brass/20 py-1 last:border-b-0">
              <p className="kicker px-3 pb-0.5 pt-1">{g.title}</p>
              {g.items.map((it) => (
                <button
                  key={it.label}
                  type="button"
                  role="menuitem"
                  // mousedown dicegah supaya textarea tidak kehilangan seleksi sebelum diterapkan
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => apply(it.run)}
                  className="mind-ctx-item flex w-full items-baseline justify-between gap-3 px-3 py-1 text-left text-sm hover:bg-brass/15 hover:text-ink"
                >
                  <span className={`truncate ${it.cls ?? ""}`} style={{ fontSize: it.cls?.startsWith("md-h") || it.cls === "md-title" ? "0.95rem" : undefined }}>
                    {it.label}
                  </span>
                  <span className="shrink-0 font-mono text-[0.7rem] text-umber">{it.hint}</span>
                </button>
              ))}
            </div>
          ))}
        </div>,
          menu.host,
        )}
    </>
  );
}
