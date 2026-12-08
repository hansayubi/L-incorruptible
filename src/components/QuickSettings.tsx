import { useEffect, useRef, useState } from "react";
import { Link } from "@/components/SiteLink";
import { useLang } from "@/components/i18n/lang-context";
import { setBare, useBare } from "@/lib/bare-store";
import { DICT, type DictKey } from "@/lib/i18n";
import { setMuteAll, useMuteAll } from "@/lib/mute-store";
import { setAutoplay, useAutoplay } from "@/lib/autoplay-store";

// Roda gigi + popover "Quick Settings": Hide UI (menyembunyikan SELURUH tampilan termasuk navbar → hanya jam latar), Mute every sound,
// dan tombol teks "More Settings →" di paling bawah menuju /settings.
// Dipakai di navbar (NavIcons) dan sebagai tombol mengambang di pojok kanan atas SAAT Hide UI aktif (BareGear) supaya
// tampilan bisa dikembalikan lewat mouse/sentuhan (selain tombol Escape).
// Popover ditutup lewat klik di luar, Escape, atau saat pindah ke /settings.

// Roda gigi bergaya klasik: 12 gigi trapesium, cincin dalam berjeruji 6 dengan lubang hias, poros berlubang.
const GEAR_D = (() => {
  const n = 12;
  const a = (Math.PI * 2) / n;
  const pt = (r: number, t: number) => `${(12 + r * Math.sin(t)).toFixed(2)} ${(12 - r * Math.cos(t)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < n; i++) {
    const t = i * a;
    d += `${i ? "L" : "M"}${pt(8.6, t - 0.3 * a)}L${pt(11.2, t - 0.16 * a)}L${pt(11.2, t + 0.16 * a)}L${pt(8.6, t + 0.3 * a)}`;
  }
  return `${d}Z`;
})();

function GearIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-[1.35rem] transition-transform duration-700 group-hover:rotate-90">
      <path fillRule="evenodd" fill="currentColor" d={`${GEAR_D}M12 5.6a6.4 6.4 0 1 0 0 12.8a6.4 6.4 0 1 0 0-12.8Z`} />
      <circle cx="12" cy="12" r="6.4" fill="none" stroke="currentColor" strokeWidth="0.8" />
      {Array.from({ length: 6 }, (_, i) => (
        <line key={i} x1="12" y1="12" x2="12" y2="6" stroke="currentColor" strokeWidth="1.3" transform={`rotate(${i * 60} 12 12)`} />
      ))}
      <circle cx="12" cy="12" r="2.4" fill="currentColor" />
      <circle cx="12" cy="12" r="0.9" className="fill-moss" />
    </svg>
  );
}

/** Sakelar tuas kuningan (sama dengan halaman Settings). */
function QuickToggle({ label, note, on, onChange }: { label: DictKey; note: DictKey; on: boolean; onChange: (v: boolean) => void }) {
  const { lang } = useLang();
  const t = DICT[lang];
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="flex w-full items-start gap-3 text-left">
      <span aria-hidden className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full border border-ink transition-colors ${on ? "bg-brass" : "bg-fog/60"}`}>
        <span className={`absolute top-0.5 size-[1.125rem] rounded-full border border-ink bg-paper shadow-sm transition-transform ${on ? "translate-x-[1.3rem]" : "translate-x-0.5"}`} />
      </span>
      <span>
        <span className="block text-sm font-bold">
          {t[label]} <span className="ml-1 text-[0.62rem] uppercase tracking-[0.14em] text-umber">{t[on ? "settings.on" : "settings.off"]}</span>
        </span>
        <span className="block text-xs italic text-umber">{t[note]}</span>
      </span>
    </button>
  );
}

/** Roda gigi + popover. `triggerClass` = gaya tombol (navbar: ikon putih · mengambang: bulat gelap). */
export function QuickSettingsMenu({ triggerClass }: { triggerClass: string }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const bare = useBare();
  const muted = useMuteAll();
  const autoplay = useAutoplay();
  const [open, setOpen] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={wrap} className="relative flex items-center">
      <button
        type="button"
        title={t["qs.title"]}
        aria-label={t["qs.title"]}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls="quick-settings"
        onClick={() => setOpen((v) => !v)}
        className={`group grid size-8 place-items-center rounded-full transition-colors ${triggerClass} ${open ? "bg-white/15 text-white" : ""}`}
      >
        <GearIcon />
      </button>

      {open && (
        <div
          id="quick-settings"
          role="dialog"
          aria-label={t["qs.title"]}
          className="absolute right-0 top-full z-50 mt-2 w-[min(19rem,92vw)] border-2 border-ink bg-paper p-4 text-ink shadow-xl"
        >
          <p className="kicker text-center">{t["qs.title"]}</p>
          <div className="rule-double mt-2 mb-4" />
          <div className="space-y-4">
            <QuickToggle label="qs.hideUI" note="qs.hideUI.note" on={bare} onChange={setBare} />
            <QuickToggle label="qs.mute" note="qs.mute.note" on={muted} onChange={setMuteAll} />
            <QuickToggle label="qs.autoplay" note="qs.autoplay.note" on={autoplay} onChange={setAutoplay} />
          </div>
          <div className="rule-thin mt-5 mb-3" />
          <Link
            to="/settings"
            onClick={() => {
              setBare(false);
              setOpen(false);
            }}
            className="text-btn w-full justify-center"
          >
            {t["qs.more"]}
          </Link>
        </div>
      )}
    </div>
  );
}

/** Roda gigi mengambang (pojok kanan atas) — HANYA saat Hide UI aktif, karena navbar ikut tersembunyi. Tidak ikut tercetak/terfoto. */
export function BareGear() {
  const bare = useBare();
  if (!bare) return null;
  return (
    <div data-snapshot-skip className="fixed right-3 top-3 z-[80] print:hidden">
      <QuickSettingsMenu triggerClass="bg-moss/70 text-white/85 hover:bg-moss hover:text-white" />
    </div>
  );
}
