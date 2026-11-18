import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { setBigBenHidden, setBigBenMuted, useBigBenHidden, useBigBenMuted } from "@/lib/bigben-store";
import { ringHour, unlockAudio } from "@/lib/chime";
import { DICT } from "@/lib/i18n";
import { useServerNow, wibParts } from "@/lib/server-time";

// Hiasan: Menara Elizabeth (Big Ben) melayang di pojok kanan bawah (layar md ke atas).
// Jarum jam/menit/detik real-time mengikuti waktu server WIB (src/lib/server-time.ts).
// Tiap jam pas (menit 00) berbunyi: Westminster Quarters + dentang sebanyak jamnya (src/lib/chime.ts).
// Klik menara = matikan/nyalakan lonceng. Tombol × = sembunyikan menara saja (lonceng tetap berbunyi kecuali di-mute);
// tampilkan lagi lewat klik jam di masthead (LiveClock). Keduanya disimpan di localStorage (src/lib/bigben-store.ts).

// Tanda jam angka Romawi tipis pada piringan (12 garis).
const TICKS = Array.from({ length: 12 }, (_, i) => i * 30);

export function BigBen() {
  const now = useServerNow();
  const muted = useBigBenMuted();
  const hidden = useBigBenHidden();
  const [chiming, setChiming] = useState(false);
  const lastRung = useRef<number | null>(null);
  const { lang } = useLang();
  const t = DICT[lang];

  // Izinkan audio pada interaksi pertama pengunjung (aturan autoplay browser).
  useEffect(() => {
    const unlock = () => unlockAudio();
    window.addEventListener("pointerdown", unlock, { once: true });
    window.addEventListener("keydown", unlock, { once: true });
    return () => {
      window.removeEventListener("pointerdown", unlock);
      window.removeEventListener("keydown", unlock);
    };
  }, []);

  const p = now != null ? wibParts(now) : null;
  const h = p?.h ?? -1;
  const m = p?.m ?? -1;
  const s = p?.s ?? -1;
  const hourKey = now != null ? Math.floor(now / 3_600_000) : -1; // unik per jam

  // Berdentang saat menit 00 (toleransi 5 detik bila tab sempat tertidur), tepat sekali per jam.
  useEffect(() => {
    if (m !== 0 || s < 0 || s > 5 || lastRung.current === hourKey) return;
    lastRung.current = hourKey;
    if (muted) return; // hanya mute yang mendiamkan lonceng — menara ditutup pun tetap berbunyi
    const secs = ringHour(h % 12 || 12);
    if (secs <= 0) return; // audio belum diizinkan (belum ada interaksi)
    // timer sengaja tidak dibatalkan saat detik berganti — animasi berjalan sampai dentang terakhir
    window.setTimeout(() => setChiming(true), 0);
    window.setTimeout(() => setChiming(false), secs * 1000);
  }, [h, m, s, hourKey, muted]);

  const hourDeg = p ? (p.h % 12) * 30 + p.m * 0.5 : 0;
  const minDeg = p ? p.m * 6 + p.s * 0.1 : 0;
  const secDeg = p ? p.s * 6 : 0;
  const label = `${t["bigben.label"]} · ${muted ? t["bigben.unmute"] : t["bigben.mute"]}`;

  if (hidden) return null;

  return (
    <div
      data-snapshot-skip
      className={`bigben hidden md:block fixed bottom-3 right-6 z-30 w-28 lg:w-32 opacity-90 hover:opacity-100 transition-opacity ${
        chiming ? "is-chiming" : ""
      }`}
    >
      <button
        type="button"
        onClick={() => {
          unlockAudio();
          setBigBenMuted(!muted);
        }}
        title={label}
        aria-label={label}
        aria-pressed={!muted}
        className="block w-full"
      >
      <svg viewBox="0 0 60 170" className="w-full h-auto drop-shadow-[2px_2px_0_rgb(31_30_24/0.15)]" aria-hidden>
        <defs>
          <linearGradient id="bb-stone" x1="0" x2="1">
            <stop offset="0" stopColor="#d9c08a" />
            <stop offset="0.55" stopColor="#b8995f" />
            <stop offset="1" stopColor="#8a6d40" />
          </linearGradient>
        </defs>

        {/* menara (batang) */}
        <rect x="17" y="86" width="26" height="84" fill="url(#bb-stone)" stroke="#2d2c22" strokeWidth="1" />
        {[96, 112, 128, 144, 160].map((y) => (
          <line key={y} x1="17" x2="43" y1={y} y2={y} stroke="#2d2c22" strokeOpacity="0.35" strokeWidth="0.6" />
        ))}
        {[22.5, 30, 37.5].map((x) => (
          <rect key={x} x={x - 1.6} y="90" width="3.2" height="74" fill="#2d2c22" fillOpacity="0.28" rx="1.6" />
        ))}

        {/* kotak jam */}
        <rect x="13" y="48" width="34" height="38" fill="url(#bb-stone)" stroke="#2d2c22" strokeWidth="1" />
        <rect x="11.5" y="46" width="37" height="3" fill="#775735" stroke="#2d2c22" strokeWidth="0.6" />
        <rect x="11.5" y="85" width="37" height="3" fill="#775735" stroke="#2d2c22" strokeWidth="0.6" />

        {/* piringan jam */}
        <circle cx="30" cy="67" r="13.5" fill="#2d2c22" />
        <circle cx="30" cy="67" r="12.2" fill="#f5eedc" stroke="#775735" strokeWidth="1" />
        {TICKS.map((deg) => (
          <line
            key={deg}
            x1="30"
            y1="56.2"
            x2="30"
            y2={deg % 90 === 0 ? 58.4 : 57.6}
            stroke="#1f1e18"
            strokeWidth={deg % 90 === 0 ? 1 : 0.6}
            transform={`rotate(${deg} 30 67)`}
          />
        ))}
        {p && (
          <g strokeLinecap="round">
            <line x1="30" y1="67" x2="30" y2="60.5" stroke="#1f1e18" strokeWidth="1.6" transform={`rotate(${hourDeg} 30 67)`} />
            <line x1="30" y1="67" x2="30" y2="57.3" stroke="#1f1e18" strokeWidth="1.1" transform={`rotate(${minDeg} 30 67)`} />
            <line x1="30" y1="69" x2="30" y2="56.6" stroke="#9b2c1f" strokeWidth="0.5" transform={`rotate(${secDeg} 30 67)`} />
          </g>
        )}
        <circle cx="30" cy="67" r="1" fill="#775735" />

        {/* belfry (ruang lonceng) */}
        <rect x="16" y="30" width="28" height="16" fill="url(#bb-stone)" stroke="#2d2c22" strokeWidth="1" />
        {[21, 27, 33, 39].map((x) => (
          <path key={x} d={`M${x - 2} 44 V36 a2 2 0 0 1 4 0 V44 Z`} fill="#2d2c22" fillOpacity="0.55" />
        ))}

        {/* atap & menara runcing */}
        <path d="M14 30 L30 14 L46 30 Z" fill="#454d32" stroke="#2d2c22" strokeWidth="1" />
        <path d="M26 16 L30 3 L34 16 Z" fill="#775735" stroke="#2d2c22" strokeWidth="0.8" />
        <line x1="30" y1="0.5" x2="30" y2="4" stroke="#2d2c22" strokeWidth="0.8" />
        <circle cx="30" cy="0.8" r="0.8" fill="#d4a72c" />
        {[20, 26, 34, 40].map((x) => (
          <line key={x} x1={x} y1="30" x2={x} y2="27" stroke="#d4a72c" strokeWidth="0.8" />
        ))}

        {/* tanda lonceng dimatikan */}
        {muted && (
          <g transform="translate(44 150)">
            <circle r="7" fill="#f5eedc" stroke="#2d2c22" strokeWidth="0.8" />
            <path d="M-3 1.5 h6 l-1-1.3 v-2 a2 2 0 0 0-4 0 v2 Z" fill="#544b3d" />
            <line x1="-4.5" y1="4.5" x2="4.5" y2="-4.5" stroke="#9b2c1f" strokeWidth="1" />
          </g>
        )}
      </svg>
      </button>

      {/* tombol tutup — tampilkan lagi dengan klik jam di masthead */}
      <button
        type="button"
        onClick={() => setBigBenHidden(true)}
        aria-label={t["bigben.close"]}
        title={t["bigben.close"]}
        className="absolute -top-1 -right-2 grid place-items-center size-6 rounded-full bg-paper border border-ink text-umber text-sm leading-none shadow-[1px_1px_0_var(--color-ink)] hover:bg-ink hover:text-paper transition-colors"
      >
        ×
      </button>
    </div>
  );
}
