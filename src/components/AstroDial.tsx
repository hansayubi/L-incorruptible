// Model jam "astro" (Settings → Jam Dinding): jam astronomi bergaya Orloj Praha — GAMBAR SENDIRI (bukan salinan foto), mengikuti cara kerjanya:
// - cincin luar 24 jam (angka Romawi emas, XII di atas = tengah hari WIB, XII di bawah = tengah malam)
// - cakram astrolab: langit siang (atas), pita fajar/senja keemasan, lingkaran malam gelap EKSENTRIK di bawah, garis horizon ORTVS/OCCASVS,
//   lingkaran tropis (Cancer, ekuator, Capricorn) & berkas lingkaran "jam Babilonia" melalui kedua titik horizon
// - cincin ZODIAK eksentrik (pusatnya digeser dari pusat cakram) dengan 12 lambang, skala derajat, dan jendela berpetak ekliptika;
//   berputar sidereal. Tangan Matahari & Bulan berporos di pusat cakram; ujungnya jatuh di perpotongan arah tangan dengan lingkaran
//   ekliptika — makanya panjang tangan berubah-ubah, persis seperti jam aslinya — dan tanda zodiak di bawahnya selalu benar.
// - Matahari bersinar emas; bola Bulan menampilkan fase sebenarnya.
// - Gaya klasik dipertahankan: jarum menit tetesan Breguet, jarum detik berbobot, bingkai ornamen (digambar BackgroundClock), palet sepia + emas.
// Posisi Matahari/Bulan: rumus astronomi ringkas (Meeus, akurasi ≈ 1°) dari waktu server. Prerender (p = null) → tanpa jarum.
// Warna garis/cincin mengikuti pengaturan jam (--clock-face dst.); emas = token --color-gold; langit = biru kusam (tint antik).

import { GammaHand } from "./GammaHand";
import { HandRot } from "@/components/HandRot";
import { DialImage } from "@/components/DialImage";
import { handAngles } from "@/lib/hand-motion";
import type { ReactNode } from "react";
import { wibParts } from "@/lib/server-time";

const RAD = Math.PI / 180;
const ROMAN = ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"];
// Lambang zodiak (U+FE0E = paksa tampilan teks, bukan emoji berwarna). Urutan: Aries … Pisces.
const SIGNS = "♈♉♊♋♌♍♎♏♐♑♒♓".split("").map((c) => c + "︎");
const SYMBOL_FONT = '"Segoe UI Symbol","Apple Symbols","Noto Sans Symbols","Noto Sans Symbols 2","DejaVu Sans",serif';

const INK = "#2c2b21"; // pengganti emas/kuning: angka, lambang, tepi, sisi terang bulan, matahari
const PARCH = "#ebdfc4"; // Parchment: pengganti hitam, putih lingkaran dalam, dan biru langit

const R_OUT = 480; // tepi luar cincin 24 jam
const R_RING = 405; // tepi dalam cincin 24 jam = tepi cakram
const R_MID_RING = (R_OUT + R_RING) / 2;
const R_NUM = 371; // angka jam klasik 12 jam (Romawi, IIII) di antara cincin zodiak dan garis menit

// Cincin zodiak eksentrik: pusat C, jari-jari tengah ρm (lintasan Matahari/Bulan), tepi luar ρo, tepi dalam ρi.
const C = { x: -22, y: -70 };
const RHO_M = 232;
const RHO_O = 266;
const RHO_I = 198;

const norm = (d: number) => ((d % 360) + 360) % 360;
const deg = (r: number) => r / RAD;

/** Bujur ekliptika Matahari (λ) & Bulan (λm), derajat. */
function sunMoon(now: number) {
  const n = now / 86_400_000 + 2_440_587.5 - 2_451_545.0; // hari sejak J2000
  const g = (357.528 + 0.9856003 * n) * RAD;
  const lam = norm(280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const mm = (134.963 + 13.064993 * n) * RAD;
  const lamM = norm(218.316 + 13.176396 * n + 6.289 * Math.sin(mm));
  return { lam, lamM };
}

/** Titik tempat sinar dari pusat cakram (arah phi°, searah jarum jam dari atas) memotong lingkaran tengah cincin zodiak. */
function rayHit(phi: number) {
  const ux = Math.sin(phi * RAD);
  const uy = -Math.cos(phi * RAD);
  const b = ux * C.x + uy * C.y;
  const t = b + Math.sqrt(b * b - (C.x * C.x + C.y * C.y) + RHO_M * RHO_M);
  return { x: t * ux, y: t * uy };
}
/** Titik pada lingkaran tengah cincin zodiak, sudut beta° dari pusat cincin (searah jarum jam dari atas). */
const ringPoint = (beta: number) => ({ x: C.x + RHO_M * Math.sin(beta * RAD), y: C.y - RHO_M * Math.cos(beta * RAD) });

/** Bola bulan dengan fase: elong = bujur Bulan − Matahari (0 = baru, 180 = purnama). Sisi terang emas, di kanan saat menuju purnama. */
function MoonBall({ elong, r }: { elong: number; r: number }) {
  const waxing = elong <= 180;
  const d = waxing ? elong : 360 - elong;
  const c = Math.cos(d * RAD);
  const rx = Math.abs(c) * r;
  const lit = `M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${rx.toFixed(2)} ${r} 0 0 ${c > 0 ? 0 : 1} 0 ${-r}Z`;
  return (
    <g style={{ color: INK }}>
      <circle r={r + 6} fill="none" className="stroke-current" strokeWidth="1.5" />
      <path d={lit} transform={`scale(${waxing ? 1 : -1} 1)`} fill="none" className="stroke-current" strokeWidth="2.5" strokeLinejoin="round" />
      <circle r={r} fill="none" className="stroke-current" strokeWidth="2.5" />
    </g>
  );
}

/** Matahari: cakram emas dengan 16 sinar (lurus & bergelombang bergantian) dan wajah kecil. */
function SunDisc({ r }: { r: number }) {
  return (
    <g style={{ color: INK }}>
      {Array.from({ length: 16 }, (_, i) => (
        <path
          key={i}
          d={i % 2 ? `M-5 ${-r}L0 ${-r - 26}L5 ${-r}Z` : `M-6 ${-r}Q-10 ${-r - 14} 0 ${-r - 14}Q10 ${-r - 14} 6 ${-r}Z`}
          transform={`rotate(${i * 22.5})`}
          fill="none"
          className="stroke-current"
          strokeWidth="1.8"
        />
      ))}
      <circle r={r} fill="none" className="stroke-current" strokeWidth="3" />
      <circle r={r * 0.62} fill="none" className="stroke-current" strokeWidth="1.5" opacity="0.7" />
      <circle cx={-r * 0.22} cy={-r * 0.12} r="2.6" className="fill-current" />
      <circle cx={r * 0.22} cy={-r * 0.12} r="2.6" className="fill-current" />
      <path d={`M${-r * 0.22} ${r * 0.28}Q0 ${r * 0.46} ${r * 0.22} ${r * 0.28}`} fill="none" className="stroke-current" strokeWidth="2" />
    </g>
  );
}

/** Tangan penunjuk runcing berporos di pusat: panjang t, dengan manik hias dan ekor. */
function Pointer({ t, w }: { t: number; w: number }) {
  return (
    <g className="fill-current">
      <path d={`M${-w} 26L${-w * 0.45} ${-(t - 34)}L0 ${-t + 20}L${w * 0.45} ${-(t - 34)}L${w} 26L0 54Z`} />
      <circle cy={-t * 0.4} r={w * 1.6} />
    </g>
  );
}

// Roda gigi mungil (ornamen jarum): n gigi, jari-jari ujung/akar gigi, lubang tengah opsional (evenodd). Pusat di (0,0).
function gearD(n: number, ro: number, rr: number, hole = 0): string {
  const a = (Math.PI * 2) / n;
  const pt = (r: number, t: number) => `${(r * Math.sin(t)).toFixed(2)} ${(-r * Math.cos(t)).toFixed(2)}`;
  let d = "";
  for (let i = 0; i < n; i++) {
    const t = i * a;
    d += `${i === 0 ? "M" : "L"}${pt(rr, t - 0.3 * a)}L${pt(ro, t - 0.16 * a)}L${pt(ro, t + 0.16 * a)}L${pt(rr, t + 0.3 * a)}`;
  }
  d += "Z";
  if (hole > 0) d += `M${hole} 0A${hole} ${hole} 0 1 0 ${-hole} 0A${hole} ${hole} 0 1 0 ${hole} 0Z`;
  return d;
}
const Gear = ({ y, n, ro, hole = 0, outline = false }: { y: number; n: number; ro: number; hole?: number; outline?: boolean }) => (
  <path
    transform={`translate(0 ${y})`}
    fillRule="evenodd"
    d={gearD(n, ro, ro * 0.8, hole)}
    style={outline ? { stroke: PARCH, strokeWidth: 1.5, paintOrder: "stroke" } : undefined}
  />
);

export function AstroDial({
  now,
  p,
  fill,
  zodiacFill,
  sweep = false,
  children,
  solarBottom,
  solarBetween,
  solarTop,
}: {
  solarBottom?: ReactNode; // jarum tata surya (Settings): di bawah 2 penunjuk astronomi & 3 jarum utama (di atas cakram & roda gigi)
  solarBetween?: ReactNode; // di atas 2 penunjuk astronomi, di bawah 3 jarum utama
  solarTop?: ReactNode; // di atas semua jarum
  now: number | null;
  p: ReturnType<typeof wibParts> | null;
  fill?: { color: string; opacity: number };
  zodiacFill?: { color: string; opacity: number };
  sweep?: boolean;
  children?: ReactNode;
}) {
  const hrs = p ? p.h + p.m / 60 + p.s / 3600 : 12;
  const sunA = (hrs - 12) * 15; // skala 24 jam: 0° = tengah hari (atas), searah jarum jam
  const { lam, lamM } = sunMoon(now ?? Date.UTC(2026, 0, 1));

  // Matahari: ujung tangan = perpotongan sinar dengan lingkaran ekliptika → sudut pada cincin → putaran cincin ψ
  const sunP = rayHit(sunA);
  const betaS = deg(Math.atan2(sunP.x - C.x, -(sunP.y - C.y)));
  const psi = betaS + lam;
  // Bulan: berada di bujur λm pada cincin yang sama
  const moonP = ringPoint(psi - lamM);
  const moonA = deg(Math.atan2(moonP.x, -moonP.y));
  const moonT = Math.hypot(moonP.x, moonP.y);
  const sunT = Math.hypot(sunP.x, sunP.y);
  const elong = norm(lamM - lam);
  // jarum jam 12 jam (bersama tangan Matahari = jam hybrid); sweep = mengalir, bukan melangkah
  const { hour: hourDeg, minute: minDeg, second: secDeg } = handAngles(now, p, sweep);

  return (
    <g style={{ color: INK }}>
      <defs>
        <clipPath id="astro-dial-clip">
          <circle r={R_RING} />
        </clipPath>
      </defs>

      {/* roda gigi latar (dari BackgroundClock; Settings → Roda Gigi) — PALING BAWAH */}
      {children}

      {/* isi cakram (Settings → Jam Dinding → Isi piringan; bawaan astro = kosong) — menumpuk DI ATAS roda gigi */}
      {fill && fill.opacity > 0 && <circle r={R_RING} style={{ fill: fill.color, fillOpacity: fill.opacity }} />}
      {/* gambar piringan pilihan pengunjung (Settings → Jam Dinding), di atas isi, di bawah cincin & angka */}
      <DialImage r={R_RING} />

      {/* ── cakram astrolab ── */}
      <g clipPath="url(#astro-dial-clip)">
        {/* langit siang */}
        {/* pita fajar/senja (emas) lalu malam (gelap) — lingkaran eksentrik di bawah */}
        <circle cy="292" r="302" fill="none" className="stroke-current" strokeWidth="2" />
        <circle cy="292" r="246" fill="none" className="stroke-current" strokeWidth="2.5" />
        {/* berkas lingkaran "jam Babilonia": melalui titik terbit & terbenam */}
        {[-440, -270, -130, 130, 270, 440].map((c) => (
          <circle key={c} cy={c} r={Math.hypot(330, c)} fill="none" className="stroke-current" strokeWidth="1.2" opacity="0.4" />
        ))}
        {/* lingkaran tropis (Cancer · ekuator · Capricorn), berpusat di kutub */}
        {[RHO_M - Math.hypot(C.x, C.y), Math.sqrt((RHO_M - Math.hypot(C.x, C.y)) * (RHO_M + Math.hypot(C.x, C.y))), RHO_M + Math.hypot(C.x, C.y)].map((r) => (
          <circle key={r} r={r} fill="none" className="stroke-current" strokeWidth="1.8" opacity="0.65" strokeDasharray={r < 200 ? undefined : "10 6"} />
        ))}
        {/* horizon + sumbu vertikal */}
        <line x1={-R_RING} x2={R_RING} className="stroke-current" strokeWidth="2.5" />
        <line y1={-R_RING} y2={R_RING} className="stroke-current" strokeWidth="1.2" opacity="0.55" />
      </g>
      <text x={-344} y={-38} textAnchor="middle" className="fill-current font-display" fontSize="23" fontWeight="700" letterSpacing="3">ORTVS</text>
      <text x={330} y={-38} textAnchor="middle" className="fill-current font-display" fontSize="23" fontWeight="700" letterSpacing="3">OCCASVS</text>
      <text x={-346} y={42} textAnchor="middle" className="fill-current font-display" fontSize="16" fontStyle="italic" letterSpacing="2">AVRORA</text>
      <text x={334} y={42} textAnchor="middle" className="fill-current font-display" fontSize="16" fontStyle="italic" letterSpacing="1">CREPVSCVLVM</text>
      <circle r={R_RING} fill="none" className="stroke-current" strokeWidth="3" />
      {/* garis menit (60) di tepi cakram */}
      {Array.from({ length: 60 }, (_, i) => (
        <line key={i} y1={-R_RING} y2={-R_RING + (i % 5 === 0 ? 16 : 8)} transform={`rotate(${i * 6})`} className="stroke-current" strokeWidth={i % 5 === 0 ? 3 : 1.2} />
      ))}

      {/* angka jam klasik (12 jam), tegak lurus ke pusat seperti jam dinding klasik */}
      {ROMAN.map((n, i) => (
        <text
          key={n + i}
          transform={`rotate(${i * 30}) translate(0 ${-R_NUM})`}
          textAnchor="middle"
          dominantBaseline="central"
          className="fill-current font-display"
          fontSize="36"
          fontWeight="700"
          letterSpacing="-1"
        >
          {n}
        </text>
      ))}

      {/* ── cincin luar 24 jam (gelap, angka Romawi emas) ── */}
      <circle r={R_OUT} fill="none" className="stroke-current" strokeWidth="3" />
      <circle r={R_OUT - 7} fill="none" style={{ stroke: INK }} strokeWidth="1.8" />
      <circle r={R_RING + 7} fill="none" style={{ stroke: INK }} strokeWidth="1.8" />
      {Array.from({ length: 24 }, (_, i) => (
        <text
          key={i}
          transform={`rotate(${i * 15}) translate(0 ${-R_MID_RING})`}
          textAnchor="middle"
          dominantBaseline="central"
          className="font-display"
          style={{ fill: INK }}
          fontSize="40"
          fontWeight="700"
        >
          {ROMAN[i % 12]}
        </text>
      ))}
      {Array.from({ length: 24 }, (_, i) => (
        <line key={i} y1={-(R_OUT - 7)} y2={-(R_RING + 7)} transform={`rotate(${i * 15 + 7.5})`} style={{ stroke: INK }} strokeWidth="1.2" opacity="0.7" />
      ))}

      {/* ── cincin zodiak eksentrik, berputar sidereal ── */}
      <g transform={`translate(${C.x} ${C.y}) rotate(${psi.toFixed(3)})`}>
        {/* isi cincin zodiak (Settings → Jam Dinding → Isi cincin zodiak; bawaan 20%) */}
        {zodiacFill && zodiacFill.opacity > 0 && (
          <path
            fillRule="evenodd"
            d={`M${-RHO_O} 0a${RHO_O} ${RHO_O} 0 1 0 ${2 * RHO_O} 0a${RHO_O} ${RHO_O} 0 1 0 ${-2 * RHO_O} 0ZM${-RHO_I} 0a${RHO_I} ${RHO_I} 0 1 0 ${2 * RHO_I} 0a${RHO_I} ${RHO_I} 0 1 0 ${-2 * RHO_I} 0Z`}
            style={{ fill: zodiacFill.color, fillOpacity: zodiacFill.opacity }}
          />
        )}
        <circle r={RHO_O} fill="none" className="stroke-current" strokeWidth="3" />
        <circle r={RHO_I} fill="none" className="stroke-current" strokeWidth="3" />
        <circle r={RHO_O - 5} fill="none" style={{ stroke: INK }} strokeWidth="1.6" />
        <circle r={RHO_I + 5} fill="none" style={{ stroke: INK }} strokeWidth="1.6" />
        {/* skala derajat tiap 5° */}
        {Array.from({ length: 72 }, (_, i) => (
          <line key={i} y1={-(RHO_O - 5)} y2={-(RHO_O - (i % 6 === 0 ? 17 : 11))} transform={`rotate(${i * 5})`} style={{ stroke: INK }} strokeWidth={i % 6 === 0 ? 2 : 1.2} />
        ))}
        {/* 12 tanda: pembatas + lambang (berlawanan arah jarum jam) */}
        {SIGNS.map((s, i) => (
          <g key={i}>
            <line y1={-RHO_I} y2={-(RHO_O - 17)} transform={`rotate(${-(i * 30)})`} style={{ stroke: INK }} strokeWidth="2.4" />
            <text
              transform={`rotate(${-(i * 30 + 15)}) translate(0 ${-(RHO_O + RHO_I) / 2 - 2})`}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize="40"
              style={{ fill: INK, fontFamily: SYMBOL_FONT }}
            >
              {s}
            </text>
          </g>
        ))}
        {/* jendela dalam: petak ekliptika */}
        {[0.34, 0.68].map((k) => (
          <circle key={k} r={RHO_I * k} fill="none" className="stroke-current" strokeWidth="1.2" opacity="0.5" />
        ))}
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} y2={-RHO_I} transform={`rotate(${i * 30})`} className="stroke-current" strokeWidth="1.2" opacity="0.5" />
        ))}
      </g>

      {solarBottom}
      {p && (
        <g>
          {/* tangan Bulan */}
          <g transform={`rotate(${moonA.toFixed(3)})`} className="text-[var(--clock-minute,#433628)]">
            <Pointer t={moonT} w={5} />
            <g transform={`translate(0 ${-moonT})`}>
              <g transform={`rotate(${(-moonA).toFixed(3)})`}>
                <MoonBall elong={elong} r={30} />
              </g>
            </g>
          </g>
          {/* tangan Matahari = penunjuk jam 24 jam */}
          <g transform={`rotate(${sunA.toFixed(3)})`} className="text-[var(--clock-hour,#6f5c49)]">
            <Pointer t={sunT} w={7} />
            <g transform={`translate(0 ${-sunT})`}>
              <g transform={`rotate(${(-sunA).toFixed(3)})`}>
                <SunDisc r={25} />
              </g>
            </g>
          </g>
          {solarBetween}
          {/* jarum jam pendek (jam hybrid): menunjuk angka Romawi 12 jam di antara cincin zodiak & garis menit; bentuk tombak lebar, lebih pendek dari jarum menit */}
          <HandRot deg={hourDeg} smooth={sweep} className="fill-current text-[var(--clock-hour,#6f5c49)]">
            <path
              d="M0 -338C8 -318 22 -302 22 -284C22 -270 10 -266 4 -270L4 -250L6 34L-6 34L-4 -250L-4 -270C-10 -266 -22 -270 -22 -284C-22 -302 -8 -318 0 -338Z"
              style={{ stroke: PARCH, strokeWidth: 2, paintOrder: "stroke" }}
            />
            <Gear y={-196} n={12} ro={22} hole={8} outline />
            <Gear y={-120} n={10} ro={16} hole={6} outline />
            <Gear y={22} n={14} ro={26} hole={9} outline />
          </HandRot>
          {/* jarum menit: tetesan Breguet klasik */}
          <HandRot deg={minDeg} smooth={sweep} className="fill-current text-[var(--clock-minute,#433628)]">
            <path d="M0 -392L3.5 -270L-3.5 -270Z" />
            <Gear y={-262} n={8} ro={11} hole={3.5} />
            <path
              fillRule="evenodd"
              d="M0 -250C40 -228 34 -152 20 -112C15 -92 24 -76 20 -40L-20 -40C-24 -76 -15 -92 -20 -112C-34 -152 -40 -228 0 -250ZM0 -214C17 -200 12 -150 8 -122C6 -102 9 -88 0 -76C-9 -88 -6 -102 -8 -122C-12 -150 -17 -200 0 -214Z"
            />
            <path d="M-6 -42L6 -42L8 -6L-8 -6Z" />
            <Gear y={0} n={16} ro={32} hole={9} />
            <Gear y={-150} n={10} ro={13} hole={4.5} />
          </HandRot>
          {/* jarum detik berbobot */}
          <HandRot deg={secDeg} smooth={sweep} className="fill-current stroke-current text-[var(--clock-second,#271f16)]">
            {/* jarum detik = tombol ke /gamma */}
            <GammaHand tip={-440}>
              <line x1="0" y1="40" x2="0" y2="-440" strokeWidth="3" />
              <g strokeWidth="0">
                <Gear y={48} n={10} ro={17} />
                <Gear y={-130} n={8} ro={7} />
                <Gear y={-250} n={8} ro={7} />
                <Gear y={-370} n={8} ro={7} />
              </g>
              <path d="M0 135L5 62L-5 62Z" strokeWidth="0" />
            </GammaHand>
          </HandRot>
          {/* roda gigi bergigi + jari-jari mengelilingi boss tengah; ikut berputar selaras jarum detik */}
          <HandRot deg={secDeg} smooth={sweep} className="fill-current text-[var(--clock-second,#271f16)]">
            <Gear y={0} n={14} ro={58} hole={38} />
            {[0, 60, 120, 180, 240, 300].map((a) => (
              <rect key={a} x={-5} y={-42} width={10} height={28} transform={`rotate(${a})`} />
            ))}
          </HandRot>
          <circle r="14" style={{ fill: PARCH }} className="stroke-current text-[var(--clock-second,#271f16)]" strokeWidth="4" />
        </g>
      )}
      {solarTop}
    </g>
  );
}
