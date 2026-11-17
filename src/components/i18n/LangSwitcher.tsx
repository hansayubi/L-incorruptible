import { useEffect, useRef, useState } from "react";
import { DICT, LANG_NAMES, LANGS, nextLang } from "@/lib/i18n";
import { useLang } from "./lang-context";

const LONG_PRESS_MS = 450;

// Klik kiri / tap        → langsung ganti ke bahasa berikutnya (EN → ID → FR → EN)
// Klik kanan / tekan lama → dropdown pilihan bahasa
export function LangSwitcher() {
  const { lang, setLang } = useLang();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressed = useRef(false);

  const cancelPress = () => {
    if (pressTimer.current) clearTimeout(pressTimer.current);
    pressTimer.current = null;
  };

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        title={DICT[lang]["lang.hint"]}
        aria-label={`${DICT[lang]["lang.label"]}: ${LANG_NAMES[lang]}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onPointerDown={(e) => {
          longPressed.current = false;
          if (e.pointerType !== "touch") return;
          cancelPress();
          pressTimer.current = setTimeout(() => {
            longPressed.current = true;
            setOpen(true);
            navigator.vibrate?.(10);
          }, LONG_PRESS_MS);
        }}
        onPointerUp={cancelPress}
        onPointerLeave={cancelPress}
        onPointerCancel={cancelPress}
        onClick={() => {
          // Tekan lama sudah membuka dropdown — jangan ikut ganti bahasa.
          if (longPressed.current) return;
          setLang(nextLang(lang));
          setOpen(false);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          if (longPressed.current) return; // Android memicu contextmenu saat tekan lama
          setOpen((v) => !v);
        }}
        style={{ WebkitTouchCallout: "none" }}
        className="flex items-center gap-1.5 py-2 underline decoration-brass decoration-2 underline-offset-4 sm:no-underline sm:border sm:border-white/40 sm:px-2.5 sm:py-1.5 text-xs tracking-[0.2em] sm:hover:border-brass sm:hover:bg-brass hover:text-fog sm:hover:text-white transition-colors select-none touch-manipulation"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
        </svg>
        {lang.toUpperCase()}
      </button>

      {open && (
        <ul
          role="listbox"
          aria-label={DICT[lang]["lang.label"]}
          className="absolute right-0 top-full mt-2 z-50 min-w-48 bg-paper text-ink border border-ink shadow-[4px_4px_0_var(--color-ink)]"
        >
          <li className="kicker px-3 pt-2 pb-1">{DICT[lang]["lang.label"]}</li>
          {LANGS.map((l) => (
            <li key={l}>
              <button
                type="button"
                role="option"
                aria-selected={l === lang}
                onClick={() => {
                  setLang(l);
                  setOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-3 sm:py-2 text-left text-sm hover:bg-fog/60 ${
                  l === lang ? "font-bold" : ""
                }`}
              >
                <span className="w-6 text-xs tracking-[0.15em] text-brass">{l.toUpperCase()}</span>
                <span className="flex-1">{LANG_NAMES[l]}</span>
                {l === lang && <span aria-hidden>✓</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
