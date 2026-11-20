import { useSecondClock } from "@/lib/second-clock";
import { useServerNow, wibParts } from "@/lib/server-time";

// "Jam ke 2": jam digital WIB (jam : menit : detik) dalam bingkai persegi panjang BERORNAMEN, di tengah layar.
// Lapisan: fixed z-0, dipasang SESUDAH BackgroundClock di App.tsx → di atas jam dinding besar, tetap di bawah lembar koran
// (tembus lewat kertas seperti jam dinding / penuh pada mode mata "lihat latar saja").
// Isi bingkai: warna + opacity pilihan pengunjung (Settings → Jam Dinding → Jam ke 2; opacity 0 = kosong).
// Bingkai (gambar sendiri, hanya garis): garis luar tebal, pita bergaris (tick), baris manik-manik, garis dalam, siku sulur di empat sudut,
// belah ketupat di tengah sisi atas/bawah dan manik di tengah sisi kiri/kanan. Warna garis = piringan jam (--clock-face).
// Huruf = blackletter masthead "L'Incorruptible" (font-masthead). Jam / menit / detik = warna jarum masing-masing.

const two = (n: number) => String(n).padStart(2, "0");
const W = 640;
const H = 220;

// siku sulur: digambar di sudut kiri-atas (koordinat lokal), dicerminkan untuk tiga sudut lain
function Corner() {
  return (
    <g fill="none" className="stroke-current" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 64C2 28 28 2 64 2" strokeWidth="3" />
      <path d="M14 64C14 36 36 14 64 14" strokeWidth="1.6" />
      {/* sulur menggulung */}
      <path d="M26 58C26 42 36 30 50 26C60 23 66 30 62 37C59 42 51 40 52 34" strokeWidth="2" />
      <path d="M58 26C66 14 78 12 88 14" strokeWidth="1.6" />
      <path d="M26 58C14 66 12 78 14 88" strokeWidth="1.6" />
      {/* daun */}
      <path d="M38 22C46 14 56 14 62 20C54 26 44 26 38 22Z" strokeWidth="1.4" />
      <path d="M22 38C14 46 14 56 20 62C26 54 26 44 22 38Z" strokeWidth="1.4" />
      <circle cx="30" cy="30" r="4.5" strokeWidth="1.6" />
      <circle cx="30" cy="30" r="1.4" className="fill-current" strokeWidth="0" />
    </g>
  );
}

export function SecondClock() {
  const s = useSecondClock();
  const now = useServerNow();
  if (!s.on) return null;
  const p = now != null ? wibParts(now) : null;
  const t = p ? [two(p.h), two(p.m), two(p.s)] : ["--", "--", "--"];
  return (
    <div data-snapshot-skip aria-hidden className="pointer-events-none fixed inset-0 z-0 print:hidden">
      {/* titik tengah = titik tengah jam dinding besar: left/top 50% + translate −50% + margin-top 1.75rem (sama dengan .bg-clock-face di globals.css, kompensasi navbar) */}
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ marginTop: "1.75rem" }}
        className="absolute left-1/2 top-1/2 w-[min(78vw,48rem)] -translate-x-1/2 -translate-y-1/2 overflow-visible text-[var(--clock-face,#605548)]"
      >
        {/* isi (warna & opacity dari Settings) */}
        {s.fillOpacity > 0 && <rect x="3" y="3" width={W - 6} height={H - 6} fill={s.fill} fillOpacity={s.fillOpacity} />}

        {/* garis luar tebal */}
        <rect x="3" y="3" width={W - 6} height={H - 6} fill="none" className="stroke-current" strokeWidth="4" />
        {/* pita bergaris (tick) */}
        <rect x="11" y="11" width={W - 22} height={H - 22} fill="none" className="stroke-current" strokeWidth="8" strokeDasharray="1.4 4.2" />
        <rect x="7" y="7" width={W - 14} height={H - 14} fill="none" className="stroke-current" strokeWidth="1" />
        <rect x="15" y="15" width={W - 30} height={H - 30} fill="none" className="stroke-current" strokeWidth="1.4" />
        {/* baris manik-manik */}
        <rect x="21" y="21" width={W - 42} height={H - 42} fill="none" className="stroke-current" strokeWidth="4" strokeDasharray="0 11" strokeLinecap="round" />
        {/* garis dalam */}
        <rect x="27" y="27" width={W - 54} height={H - 54} fill="none" className="stroke-current" strokeWidth="1.6" />

        {/* siku sulur di empat sudut */}
        {[
          [3, 3, 1, 1],
          [W - 3, 3, -1, 1],
          [3, H - 3, 1, -1],
          [W - 3, H - 3, -1, -1],
        ].map(([x, y, sx, sy], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${sx} ${sy})`}>
            <Corner />
          </g>
        ))}
        {/* belah ketupat di tengah sisi atas & bawah, manik di tengah sisi kiri & kanan */}
        {[3, H - 3].map((y, i) => (
          <g key={i} className="stroke-current" fill="none" strokeWidth="2">
            <path d={`M${W / 2} ${y - 10}l22 10l-22 10l-22 -10Z`} className="fill-[var(--clock-face,#605548)]" fillOpacity="0.15" />
            <path d={`M${W / 2} ${y - 5}l11 5l-11 5l-11 -5Z`} />
            <path d={`M${W / 2 - 40} ${y}H${W / 2 - 24}M${W / 2 + 24} ${y}H${W / 2 + 40}`} strokeWidth="3" />
          </g>
        ))}
        {[3, W - 3].map((x, i) => (
          <g key={i} className="stroke-current" fill="none" strokeWidth="2">
            <circle cx={x} cy={H / 2} r="9" />
            <circle cx={x} cy={H / 2} r="3" className="fill-current" />
          </g>
        ))}

        <g className="font-masthead" fontSize="124" textAnchor="middle" dominantBaseline="central" fill="currentColor">
          <text x="125" y="112" className="fill-current text-[var(--clock-hour,#6f5c49)]">{t[0]}</text>
          <text x="236" y="106" className="fill-current">:</text>
          <text x="320" y="112" className="fill-current text-[var(--clock-minute,#433628)]">{t[1]}</text>
          <text x="404" y="106" className="fill-current">:</text>
          <text x="515" y="112" className="fill-current text-[var(--clock-second,#271f16)]">{t[2]}</text>
        </g>
      </svg>
    </div>
  );
}
