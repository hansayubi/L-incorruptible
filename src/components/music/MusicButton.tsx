import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import { useMusic } from "./music-context";

// Tombol di ujung kiri navbar: buka/tutup panel musik. Ikon piringan ikut berputar saat lagu diputar.
export function MusicButton() {
  const { open, setOpen, playing } = useMusic();
  const { lang } = useLang();
  const label = DICT[lang]["music.open"];

  return (
    <button
      type="button"
      onClick={() => setOpen((v) => !v)}
      aria-expanded={open}
      aria-controls="music-panel"
      aria-label={label}
      title={label}
      className={`relative shrink-0 grid place-items-center size-9 rounded-full border transition-colors ${
        open ? "border-white bg-white/15" : "border-white/40 hover:border-white"
      }`}
    >
      <svg viewBox="0 0 24 24" className={`size-6 tt-icon ${playing ? "is-playing" : ""}`} aria-hidden>
        <circle cx="12" cy="12" r="10.5" fill="#1f1e18" stroke="currentColor" strokeWidth="1" />
        <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="0.6" />
        <circle cx="12" cy="12" r="6" fill="none" stroke="currentColor" strokeOpacity="0.3" strokeWidth="0.6" />
        <circle cx="12" cy="12" r="3.6" fill="#775735" />
        <circle cx="12" cy="9.6" r="0.7" fill="#ecd398" />
        <circle cx="12" cy="12" r="1" fill="#f5eedc" />
      </svg>
      {playing && <span aria-hidden className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-gold ring-2 ring-moss" />}
    </button>
  );
}
