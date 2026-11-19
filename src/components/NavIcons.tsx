import { NavLink } from "react-router";
import { useLang } from "@/components/i18n/lang-context";
import { setBare, useBare } from "@/lib/bare-store";
import { DICT } from "@/lib/i18n";

// Dua ikon di pojok PALING KANAN navbar (absolute, seperti tombol musik di pojok kiri): mata (sembunyikan seluruh UI →
// lihat jam latar saja; navbar tetap) dan roda gigi klasik (→ /settings). Cetak & Quiller Realm ada di baris kecil
// di atas masthead.

const iconBtn =
  "grid size-8 place-items-center rounded-full text-white/85 transition-colors hover:text-white hover:bg-white/10";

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

function EyeIcon({ closed }: { closed: boolean }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <path d="M2 12c2.8-4.6 6.1-7 10-7s7.2 2.4 10 7c-2.8 4.6-6.1 7-10 7s-7.2-2.4-10-7Z" />
      <circle cx="12" cy="12" r="3.2" fill={closed ? "none" : "currentColor"} />
      {closed && <path d="M4 4l16 16" />}
    </svg>
  );
}

export function NavIcons() {
  const { lang } = useLang();
  const t = DICT[lang];
  const bare = useBare();
  return (
    <div className="flex items-center gap-1">
      <button
        type="button"
        className={`${iconBtn} ${bare ? "bg-white/15 text-white" : ""}`}
        aria-pressed={bare}
        title={bare ? t["nav.bare.off"] : t["nav.bare.on"]}
        aria-label={bare ? t["nav.bare.off"] : t["nav.bare.on"]}
        onClick={() => setBare(!bare)}
      >
        <EyeIcon closed={bare} />
      </button>
      <NavLink
        to="/settings"
        title={t["nav.settings"]}
        aria-label={t["nav.settings"]}
        onClick={() => setBare(false)}
        className={({ isActive }) => `group ${iconBtn} ${isActive ? "bg-white/15 text-white" : ""}`}
      >
        <GearIcon />
      </NavLink>
    </div>
  );
}
