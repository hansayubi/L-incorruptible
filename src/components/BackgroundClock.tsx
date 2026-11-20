import { useEffect, useRef, useState } from "react";
import { AstroDial } from "@/components/AstroDial";
import { useBigBenHidden, useBigBenMuted } from "@/lib/bigben-store";
import { clockTick, ringHour, unlockAudio } from "@/lib/chime";
import { useClockModel } from "@/lib/clock-model";
import { HandRot } from "@/components/HandRot";
import { SolarIndicator } from "@/components/SolarIndicator";
import { DialImage } from "@/components/DialImage";
import { useSolarIndicator } from "@/lib/solar-indicator";
import { handAngles, useHandMotion } from "@/lib/hand-motion";
import { dialFillFor, useDialFill, zodiacFillFor } from "@/lib/dial-fill";
import { type GearId, gearTone, useGearSettings } from "@/lib/gear-settings";
import { useClockFrame, useOrnaments } from "@/lib/display-settings";
import { useServerNow, wibParts } from "@/lib/server-time";

// Latar website: jam dinding besar (angka Romawi, cincin menit, jarum jam/menit/detik WIB) seukuran layar,
// ditambah ornamen sulur di keempat sudut. Semuanya fixed di belakang lembar koran, tidak menangkap klik/scroll,
// tidak ikut dicetak/dipotret. Warna jam dipilih pengunjung di Settings → Jam Dinding (clock-settings.ts → CSS var
// --clock-face, --clock-hour, --clock-minute, --clock-second; bawaan = CLOCK_DEFAULTS di clock-settings.ts); ornamen sudut tetap brass. Detak tiap detik opsional (chime.ts clockTick).
// Tiap jam pas (menit 00) berbunyi lewat chime.ts — kecuali dimatikan di Settings (bigben-store "muted").
// Jarum: gaya ornamen klasik (jam = sulur hati, menit = tetesan Breguet, detik = jarum tipis berbobot penyeimbang) —
// bentuknya gambar sendiri terinspirasi jarum jam antik. Roda gigi mekanik di bagian dalam piringan berputar mengikuti waktu
// (2 terbesar = jam, 2 sedang = menit, 2 kecil = detik — berputar dengan kecepatan jarumnya, lihat GEARS). Roda gigi
// MELANGKAH tiap pergantian detik (transisi pendek dengan sedikit pantulan mekanis), bukan berputar mulus.
// Sembunyikan/tampilkan jam: klik jam WIB di masthead (LiveClock → bigben-store "hidden"); ornamen tetap tampil.

const NUMERALS = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
const ARABIC_NUMERALS = ["١٢", "١", "٢", "٣", "٤", "٥", "٦", "٧", "٨", "٩", "١٠", "١١"]; // model "arabic"
const R_OUT = 480; // tepi luar cincin menit
const R_MID = 456; // tepi dalam cincin menit
const R_IN = 360; // lingkaran dalam (batas angka)
const R_NUM = 408; // jari-jari pusat angka

// ── Roda gigi ──
const MODULE = 8; // jari-jari jarak-bagi = gigi × 4
const gearCache = new Map<number, string>();
/** Jari-jari dalam cincin roda = akar × faktor ini (roda besar di tengah: cincin tipis). Jari-jari harus sampai ke sini. */
const holeFactor = (teeth: number) => (teeth >= 60 ? 0.9 : 0.78);
function gearPath(teeth: number): string {
  const cached = gearCache.get(teeth);
  if (cached) return cached;
  const pitch = (teeth * MODULE) / 2;
  const outer = pitch + 6;
  const root = pitch - 7;
  const a = (Math.PI * 2) / teeth;
  const pt = (r: number, t: number) => `${(r * Math.sin(t)).toFixed(2)} ${(-r * Math.cos(t)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < teeth; i++) {
    const t = i * a;
    d += `${i === 0 ? "M" : "L"}${pt(root, t - 0.28 * a)}L${pt(outer, t - 0.15 * a)}L${pt(outer, t + 0.15 * a)}L${pt(root, t + 0.28 * a)}`;
  }
  d += "Z";
  // lubang dalam → cincin
  const hole = root * holeFactor(teeth);
  d += `M${hole} 0A${hole} ${hole} 0 1 0 ${-hole} 0A${hole} ${hole} 0 1 0 ${hole} 0Z`;
  gearCache.set(teeth, d);
  return d;
}

type Hand = "hour" | "minute" | "second";
type GearSpec = { id: string; x: number; y: number; teeth: number; hand: Hand; dir: 1 | -1 };
// Tiap pasang roda gigi mewakili satu jarum dan berputar dengan KECEPATAN jarum itu:
//   2 terbesar = jam (360°/12 jam) · 2 sedang = menit (360°/jam) · 2 kecil = detik (6°/detik, melangkah tiap detik).
// Roda pertama tiap pasang searah jarum jam dengan sudut = sudut jarumnya; roda kedua berlawanan arah (cermin) dengan
// kecepatan sama. Karena kecepatannya berbeda, roda tidak saling berkait: diberi celah ≥ 6 satuan supaya gigi tak bertabrakan.
const GEARS: GearSpec[] = [
  // roda besar di tengah, ≈ lingkaran dalam (ujung gigi 354 → celah 6 satuan dari garis R_IN = 360, supaya tidak bersinggungan): berputar tepat seperti jarum detik (6°/detik, melangkah tiap detik)
  { id: "center", x: 0, y: 0, teeth: 87, hand: "second", dir: 1 },
  { id: "A", x: -165, y: 110, teeth: 36, hand: "hour", dir: 1 },
  { id: "D", x: 205, y: -125, teeth: 28, hand: "hour", dir: -1 },
  { id: "C", x: -45, y: -250, teeth: 24, hand: "minute", dir: 1 },
  { id: "F", x: 120, y: 175, teeth: 22, hand: "minute", dir: -1 },
  { id: "B", x: 5, y: -62, teeth: 20, hand: "second", dir: 1 },
  { id: "E", x: 262, y: 62, teeth: 16, hand: "second", dir: -1 },
];
/**
 * URUTAN LAPISAN roda gigi (permintaan pemilik), dari paling BAWAH ke paling ATAS: roda besar tengah → roda jam → roda menit → roda detik.
 * Digambar mengikuti urutan ini (yang digambar belakangan menumpuk di atas), bukan urutan di array GEARS.
 */
const gearLayer = (g: GearSpec) => (g.id === "center" ? 0 : { hour: 1, minute: 2, second: 3 }[g.hand]);
const GEARS_BY_LAYER = [...GEARS].sort((a, b) => gearLayer(a) - gearLayer(b));

/** Kecepatan sudut tiap jarum, derajat per detik. */
const HAND_RATE: Record<Hand, number> = { hour: 360 / 43_200, minute: 360 / 3_600, second: 6 };

function Gear({ teeth, x, y, angle, smooth, sweep, tone }: { teeth: number; x: number; y: number; angle: number; smooth: boolean; sweep: boolean; tone?: string }) {
  const root = (teeth * MODULE) / 2 - 7;
  const spokes = teeth >= 60 ? 8 : teeth >= 24 ? 6 : 4;
  return (
    <g transform={`translate(${x} ${y})`}>
      <g style={tone ? { color: tone } : undefined}>
      <g style={{ transform: `rotate(${angle.toFixed(2)}deg)`, transformOrigin: "0px 0px", transition: sweep ? "transform 1s linear" : smooth ? "transform 0.28s cubic-bezier(0.3, 1.5, 0.5, 1)" : undefined }}>
        <path d={gearPath(teeth)} fillRule="evenodd" className="fill-current" />
        {Array.from({ length: spokes }, (_, i) => (
          <line key={i} x1="0" y1="0" x2="0" y2={-(root * holeFactor(teeth) + 3)} transform={`rotate(${(i * 360) / spokes})`} className="stroke-current" strokeWidth={root > 200 ? 14 : root > 80 ? 11 : 8} />
        ))}
        <circle r={root * (teeth >= 60 ? 0.1 : 0.22)} className="fill-current" />
        <circle r={root * (teeth >= 60 ? 0.035 : 0.08)} className="fill-paper" />
      </g>
      </g>
    </g>
  );
}

// ── Bingkai ornamen luar (gambar redaksi sendiri, terinspirasi bingkai jam antik bergaya Victoria) ──
// Pita garis halus + manik-manik di luar cincin menit, dan 6 "jambul" sulur (atas, bawah, 4 diagonal) yang menghadap keluar.
const R_BAND_IN = 490; // pita garis halus
const R_BAND_OUT = 506;
const R_BEADS = 518;
const CREST_ANGLES = [0, 60, 120, 180, 240, 300];

/** Setengah jambul (sisi kanan); sisi kiri = cerminannya. Titik (0,0) = tepi pita, y negatif = keluar. */
function CrestHalf() {
  const leaf = "M0 0C6 -9 17 -11 25 -7C17 -1 8 2 0 0Z";
  return (
    <g>
      {/* sulur C besar yang menggulung ke dalam */}
      <path d="M0 -14C30 -14 58 -32 76 -60C88 -80 72 -100 57 -90C46 -82 53 -66 65 -70" className="fill-none stroke-current" strokeWidth="4.5" strokeLinecap="round" />
      {/* sulur rendah menyusuri cincin */}
      <path d="M14 -4C56 -1 98 -10 132 -30C148 -40 144 -60 128 -56C117 -52 120 -40 129 -42" className="fill-none stroke-current" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M132 -30C150 -22 170 -16 196 -14" className="fill-none stroke-current" strokeWidth="2.5" strokeLinecap="round" />
      {/* daun-daun */}
      <path d={leaf} transform="translate(30 -24) rotate(-40)" className="fill-current" />
      <path d={leaf} transform="translate(52 -46) rotate(-70)" className="fill-current" />
      <path d={leaf} transform="translate(92 -18) rotate(-20)" className="fill-current" />
      <path d={leaf} transform="translate(150 -22) rotate(-8) scale(0.8)" className="fill-current" />
      <path d={leaf} transform="translate(80 -64) rotate(-110) scale(0.8)" className="fill-current" />
      {/* titik ujung */}
      <circle cx="198" cy="-14" r="4" className="fill-current" />
      <circle cx="96" cy="-82" r="3.5" className="fill-current" />
    </g>
  );
}

function Crest({ angle }: { angle: number }) {
  return (
    <g transform={`rotate(${angle}) translate(0 ${-R_BAND_OUT})`}>
      <CrestHalf />
      <g transform="scale(-1 1)">
        <CrestHalf />
      </g>
      {/* palmet tengah: 5 kelopak mengipas keluar, lalu ujung tombak */}
      {[-44, -22, 0, 22, 44].map((r) => (
        <ellipse key={r} cx="0" cy="-48" rx={r === 0 ? 9 : 7} ry={r === 0 ? 30 : 24} transform={`rotate(${r} 0 -20)`} className="fill-current" />
      ))}
      <path d="M-26 -16C-14 -26 14 -26 26 -16C14 -20 -14 -20 -26 -16Z" className="fill-current" />
      <path d="M0 -132L7 -96L0 -84L-7 -96Z" className="fill-current" />
      <circle cy="-80" r="5" className="fill-current" />
      <circle cy="-6" r="9" className="fill-paper stroke-current" strokeWidth="3" />
    </g>
  );
}

function OuterFrame() {
  return (
    <g>
      <circle r={R_BAND_IN} fill="none" className="stroke-current" strokeWidth="1.5" />
      <circle r={R_BAND_OUT} fill="none" className="stroke-current" strokeWidth="3" />
      {Array.from({ length: 240 }, (_, i) => (
        <line key={i} x1="0" y1={-R_BAND_IN} x2="0" y2={-R_BAND_OUT + 2} transform={`rotate(${i * 1.5})`} className="stroke-current" strokeWidth="0.9" />
      ))}
      {/* manik-manik di antara jambul */}
      {Array.from({ length: 72 }, (_, i) => i * 5)
        .filter((a) => CREST_ANGLES.every((c) => Math.abs(((a - c + 540) % 360) - 180) > 17))
        .map((a) => (
          <circle key={a} cy={-R_BEADS} r={a % 15 === 0 ? 4.5 : 2.6} transform={`rotate(${a})`} className="fill-current" />
        ))}
      {CREST_ANGLES.map((a) => (
        <Crest key={a} angle={a} />
      ))}
    </g>
  );
}

function Ornament({ className }: { className: string }) {
  // Sulur sudut (gambar redaksi sendiri, bukan aset pihak ketiga). Digambar untuk sudut kiri atas; sudut lain dicerminkan.
  return (
    <svg viewBox="0 0 140 140" aria-hidden className={`absolute size-28 lg:size-36 ${className}`} fill="none" stroke="currentColor" strokeLinecap="round">
      <path d="M8 8H132M8 8V132" strokeWidth="1.6" />
      <path d="M16 16H96M16 16V96" strokeWidth="0.8" />
      <path d="M24 60C24 38 38 24 60 24C74 24 80 38 70 46C62 52 54 44 60 38" strokeWidth="1.4" />
      <path d="M30 70C34 52 50 40 66 40" strokeWidth="0.9" />
      <path d="M60 24C78 30 88 20 104 26C112 29 116 24 122 18" strokeWidth="1.1" />
      <path d="M24 60C30 78 20 88 26 104C29 112 24 116 18 122" strokeWidth="1.1" />
      <path d="M86 24C92 14 104 12 112 16C104 20 96 24 86 24Z" fill="currentColor" stroke="none" />
      <path d="M24 86C14 92 12 104 16 112C20 104 24 96 24 86Z" fill="currentColor" stroke="none" />
      <path d="M44 30C48 22 56 20 60 22C56 26 50 30 44 30Z" fill="currentColor" stroke="none" />
      <path d="M30 44C22 48 20 56 22 60C26 56 30 50 30 44Z" fill="currentColor" stroke="none" />
      <circle cx="132" cy="8" r="2.4" fill="currentColor" stroke="none" />
      <circle cx="8" cy="132" r="2.4" fill="currentColor" stroke="none" />
      <circle cx="40" cy="40" r="2.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function BackgroundClock() {
  const now = useServerNow();
  const muted = useBigBenMuted();
  const hidden = useBigBenHidden();
  const ornaments = useOrnaments();
  const frame = useClockFrame();
  const gears = useGearSettings();
  const dialFillSettings = useDialFill();
  const sweep = useHandMotion() === "sweep"; // gerak jarum mengalir (suara detak otomatis mati)
  const solarSet = useSolarIndicator();
  const model = useClockModel(); // classic | minimal | arabic (clock-model.ts)
  // Jarum tata surya: lapisan dipilih di Settings (top = di atas semua jarum · between = antara 3 jarum utama & 2 penunjuk astronomi · bottom = di bawah keduanya).
  const solarAt = (l: "top" | "between" | "bottom") => (solarSet.on && solarSet.layer === l ? <SolarIndicator now={now} /> : null);
  const minimal = model === "minimal";
  const fill = dialFillFor(model, dialFillSettings);
  const zodiacFill = zodiacFillFor(dialFillSettings);
  const numerals = model === "arabic" ? ARABIC_NUMERALS : NUMERALS;
  const lastRung = useRef<number | null>(null);
  // Roda gigi: sudut = fase dari waktu pertama + putaran sejak itu (tanpa loncat balik); transisi langkah baru menyala setelah siap.
  const [base, setBase] = useState<number | null>(null);
  if (base == null && now != null) setBase(now); // pola "state turunan saat render" (React) — satu render ulang saja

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
    if (!muted) ringHour(h % 12 || 12);
  }, [h, m, s, hourKey, muted]);

  // Detak tiap detik (Settings → Jam Dinding; bawaan mati). Tik/tok berselang.
  useEffect(() => {
    if (s >= 0 && !sweep) clockTick(s % 2 === 1);
  }, [s, sweep]);

  const { hour: hourDeg, minute: minDeg, second: secDeg } = handAngles(now, p, sweep);

  // Sudut roda gigi = sudut jarumnya saat halaman dibuka + detik yang berlalu × kecepatan jarum.
  // Tidak dibatasi 0–360 supaya transisi tidak berputar balik saat jarum melewati XII.
  const gearAngles: Record<string, number> = {};
  if (now != null) {
    const b = base ?? now;
    const pb = wibParts(b);
    // detik penuh yang berlalu (pakai angka detik, bukan selisih ms: detak pertama jam belum tentu jatuh di pergantian detik)
    const elapsed = Math.floor(now / 1000) - Math.floor(b / 1000);
    const start: Record<Hand, number> = {
      hour: (pb.h % 12) * 30 + pb.m * 0.5 + pb.s / 120,
      minute: pb.m * 6 + pb.s * 0.1,
      second: pb.s * 6,
    };
    for (const g of GEARS) gearAngles[g.id] = g.dir * (start[g.hand] + elapsed * HAND_RATE[g.hand]);
  }

  // Roda gigi: tampil di SEMUA model jam (Settings → Grafis → Roda Gigi). Tanpa warna pilihan → ikut warna piringan.
  const gearsEl = gears.on ? (
    <g style={{ color: gears.color ?? "var(--clock-face, #605548)", opacity: gears.opacity }}>
      {GEARS_BY_LAYER.map((g) => (
        <Gear key={g.id} teeth={g.teeth} x={g.x} y={g.y} angle={gearAngles[g.id] ?? 0} smooth={base != null} sweep={sweep} tone={gearTone(gears.color ?? "var(--clock-face, #605548)", gears.lum[g.id as GearId] ?? 0)} />
      ))}
    </g>
  ) : null;

  return (
    <div data-snapshot-skip aria-hidden className="bg-clock pointer-events-none fixed inset-0 z-0 print:hidden">
      {!hidden && (
        <svg viewBox="-500 -500 1000 1000" className="text-[var(--clock-face,#605548)] bg-clock-face absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 overflow-visible">
          {/* bingkai ornamen luar — digambar di luar viewBox (overflow visible) supaya ukuran piringan tidak mengecil */}
          {frame && <OuterFrame />}
          {model === "astro" ? (
            <AstroDial now={now} p={p} fill={fill} zodiacFill={zodiacFill} sweep={sweep} solarBottom={solarAt("bottom")} solarBetween={solarAt("between")} solarTop={solarAt("top")}>
              {gearsEl}
            </AstroDial>
          ) : (
            <>
          {/* roda gigi mekanik: PALING BAWAH — isi piringan (semi-transparan) menumpuk di atasnya, lalu cincin, angka, dan jarum */}
          {gearsEl}
          {/* piringan (isi) & cincin */}
          <circle r={R_OUT} style={{ fill: fill.color, fillOpacity: fill.opacity }} className="stroke-current" strokeWidth="3" />
          <DialImage r={R_OUT} />
          {!minimal && <circle r={R_MID} fill="none" className="stroke-current" strokeWidth="1.5" />}
          {!minimal && <circle r={R_IN} fill="none" className="stroke-current" strokeWidth="2" />}
          {/* garis menit (60) — tiap 5 menit lebih panjang */}
          {Array.from({ length: 60 }, (_, i) =>
            minimal && i % 5 !== 0 ? null : (
              <line
                key={i}
                x1="0"
                y1={-R_OUT}
                x2="0"
                y2={i % 5 === 0 ? -R_MID + (minimal ? 24 : 12) : -R_MID}
                transform={`rotate(${i * 6})`}
                className="stroke-current"
                strokeWidth={i % 5 === 0 ? (minimal ? 8 : 3) : 1.2}
                strokeLinecap={minimal ? "round" : undefined}
              />
            ),
          )}
          {/* angka Romawi (IIII seperti jam klasik), tegak lurus ke pusat */}
          {!minimal && numerals.map((n, i) => (
            <text
              key={n}
              // Romawi: tegak lurus ke pusat; Arab: tetap tegak supaya terbaca di semua posisi
              transform={
                model === "arabic"
                  ? `translate(${(R_NUM * Math.sin((i * Math.PI) / 6)).toFixed(1)} ${(-R_NUM * Math.cos((i * Math.PI) / 6)).toFixed(1)})`
                  : `rotate(${i * 30}) translate(0 ${-R_NUM})`
              }
              textAnchor="middle"
              dominantBaseline="central"
              className={`fill-current ${model === "arabic" ? "font-arabic" : "font-display"}`}
              fontSize={model === "arabic" ? "76" : "64"}
              fontWeight="700"
              letterSpacing={model === "arabic" ? "0" : "-2"}
            >
              {n}
            </text>
          ))}
          {/* jarum tata surya (Settings): tanpa penunjuk astronomi, bottom = between = tepat di bawah jarum utama */}
          {solarAt("bottom")}
          {solarAt("between")}
          {/* jarum: jam (sulur hati), menit (tetesan Breguet), detik (tipis + bobot penyeimbang) */}
          {p && (
            <g>
              {minimal ? (
                <>
                  <HandRot deg={hourDeg} smooth={sweep} className="text-[var(--clock-hour,#6f5c49)]"><line x1="0" y1="28" x2="0" y2="-230" strokeWidth="18" strokeLinecap="round" className="stroke-current" /></HandRot>
                  <HandRot deg={minDeg} smooth={sweep} className="text-[var(--clock-minute,#433628)]"><line x1="0" y1="28" x2="0" y2="-350" strokeWidth="11" strokeLinecap="round" className="stroke-current" /></HandRot>
                </>
              ) : (
                <>
              <HandRot deg={hourDeg} smooth={sweep} className="fill-current text-[var(--clock-hour,#6f5c49)]">
                <path d="M0 -270L4 -214L-4 -214Z" />
                <ellipse cy="-206" rx="10" ry="5" />
                <path
                  fillRule="evenodd"
                  d="M0 -192C22 -208 54 -186 48 -150C43 -120 22 -108 0 -90C-22 -108 -43 -120 -48 -150C-54 -186 -22 -208 0 -192ZM22 -150m-11 0a11 11 0 1 0 22 0a11 11 0 1 0 -22 0ZM-22 -150m-11 0a11 11 0 1 0 22 0a11 11 0 1 0 -22 0ZM0 -168m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0Z"
                />
                <path d="M48 -152C68 -154 72 -132 60 -122C64 -134 58 -140 48 -138ZM-48 -152C-68 -154 -72 -132 -60 -122C-64 -134 -58 -140 -48 -138Z" />
                <path d="M-9 -92C-5 -80 -14 -72 -6 -62L-6 -34L6 -34L6 -62C14 -72 5 -80 9 -92C4 -86 -4 -86 -9 -92Z" />
                <path fillRule="evenodd" d="M0 -38m-34 0a34 34 0 1 0 68 0a34 34 0 1 0 -68 0ZM0 -38m-11 0a11 11 0 1 0 22 0a11 11 0 1 0 -22 0Z" transform="translate(0 38)" />
              </HandRot>
              <HandRot deg={minDeg} smooth={sweep} className="fill-current text-[var(--clock-minute,#433628)]">
                <path d="M0 -380L3.5 -270L-3.5 -270Z" />
                <circle cy="-262" r="6" />
                <path
                  fillRule="evenodd"
                  d="M0 -250C40 -228 34 -152 20 -112C15 -92 24 -76 20 -40L-20 -40C-24 -76 -15 -92 -20 -112C-34 -152 -40 -228 0 -250ZM0 -214C17 -200 12 -150 8 -122C6 -102 9 -88 0 -76C-9 -88 -6 -102 -8 -122C-12 -150 -17 -200 0 -214Z"
                />
                <path d="M-6 -42L6 -42L8 -6L-8 -6Z" />
                <path fillRule="evenodd" d="M-28 0a28 28 0 1 0 56 0a28 28 0 1 0 -56 0ZM-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0Z" />
              </HandRot>
                </>
              )}
              <HandRot deg={secDeg} smooth={sweep} className="fill-current stroke-current text-[var(--clock-second,#271f16)]">
                <line x1="0" y1="40" x2="0" y2="-390" strokeWidth="3" />
                <circle cy="48" r="15" strokeWidth="0" />
                <path d="M0 135L5 62L-5 62Z" strokeWidth="0" />
              </HandRot>
              <circle r="13" className="fill-paper stroke-current text-[var(--clock-second,#271f16)]" strokeWidth="4" />
            </g>
          )}
          {solarAt("top")}
            </>
          )}
        </svg>
      )}
      {ornaments && (
        <div className="bg-ornaments absolute inset-x-0 bottom-0 top-14 text-brass">
          <Ornament className="left-2 top-2" />
          <Ornament className="right-2 top-2 -scale-x-100" />
          <Ornament className="bottom-2 left-2 -scale-y-100" />
          <Ornament className="bottom-2 right-2 -scale-100" />
        </div>
      )}
    </div>
  );
}
