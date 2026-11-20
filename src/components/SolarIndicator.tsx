const RAD = Math.PI / 180;
const norm = (d: number) => ((d % 360) + 360) % 360;

const SUN_GOLD = "#b29650"; // gold #d4a72c dengan saturasi dikurangi 40%
// Patokan XII: geser 245° → XII ≈ 15 Januari (permintaan user: 20 Nov 2026 harus di jam 10 lewat sedikit, searah jarum jam). Bumi & Bulan ikut bergeser.
const FRAME = 245;
const R_EARTH = 300; // panjang jarum Matahari → Bumi (di dalam cincin angka)
const R_MOON = 62; // panjang jarum tipis Bumi → Bulan

/** Bujur ekliptika Matahari & Bulan (geosentris), derajat — rumus ringkas, akurasi ≈ 1°. */
function longitudes(now: number) {
  const n = now / 86_400_000 + 2_440_587.5 - 2_451_545.0; // hari sejak J2000
  const g = (357.528 + 0.9856003 * n) * RAD;
  const sun = norm(280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g));
  const mm = (134.963 + 13.064993 * n) * RAD;
  const moon = norm(218.316 + 13.176396 * n + 6.289 * Math.sin(mm));
  return { sun, moon };
}

/**
 * Indikator tata surya (gambar SVG sendiri): Matahari di poros jam; jarum jam yang ujungnya Bumi menunjuk arah Bumi mengitari Matahari
 * (bujur Bumi = bujur Matahari + 180°, 0° = atas, searah jarum jam); dari Bumi, jarum tipis menunjuk arah Bulan.
 */
export function SolarIndicator({ now }: { now: number | null }) {
  if (now == null) return null;
  const { sun, moon } = longitudes(now);
  const earthDeg = norm(sun + 180 + FRAME); // searah jarum jam (permintaan user)
  const ex = R_EARTH * Math.sin(earthDeg * RAD);
  const ey = -R_EARTH * Math.cos(earthDeg * RAD);
  return (
    <g className="text-[var(--clock-hour,#6f5c49)]">
      {/* orbit Bumi (garis putus-putus tipis) */}
      <circle r={R_EARTH} fill="none" className="stroke-current" strokeWidth="1.5" strokeDasharray="3 9" opacity="0.7" />
      {/* jarum Matahari → Bumi */}
      <line x1="0" y1="0" x2={ex} y2={ey} className="stroke-current" strokeWidth="6" strokeLinecap="round" />
      {/* Bumi + jarum tipis ke Bulan */}
      <g transform={`translate(${ex.toFixed(2)} ${ey.toFixed(2)})`}>
        <circle r={R_MOON} fill="none" className="stroke-current" strokeWidth="1" strokeDasharray="2 6" opacity="0.6" />
        <g transform={`rotate(${(moon + FRAME).toFixed(2)})`}>
          <line x1="0" y1="0" x2="0" y2={-(R_MOON - 8)} className="stroke-current" strokeWidth="1.6" />
          <circle cy={-R_MOON} r="9" className="fill-paper stroke-current" strokeWidth="2.5" />
          <path d={`M0 ${-R_MOON - 9}A9 9 0 0 1 0 ${-R_MOON + 9}A5 9 0 0 0 0 ${-R_MOON - 9}Z`} className="fill-current" />
        </g>
        {/* Bumi: bola dengan benua sederhana */}
        <circle r="26" className="fill-paper stroke-current" strokeWidth="3.5" />
        <g className="fill-current" opacity="0.85">
          <path d="M-14 -12C-8 -20 2 -18 4 -12C6 -6 -2 -4 -4 2C-6 8 -12 6 -14 -2Z" />
          <path d="M8 2C14 0 20 6 17 13C14 19 8 20 6 14C4 9 5 4 8 2Z" />
        </g>
        <ellipse rx="26" ry="9" fill="none" className="stroke-current" strokeWidth="1" opacity="0.6" />
      </g>
      {/* Matahari di poros: cakram + 12 sinar (3× ukuran semula; warna emas dengan saturasi −40%) */}
      <g>
        {Array.from({ length: 12 }, (_, i) => (
          <path key={i} d="M-18 -90L0 -138L18 -90Z" transform={`rotate(${i * 30})`} fill={SUN_GOLD} className="stroke-current" strokeWidth="3" strokeLinejoin="round" />
        ))}
        <circle r="90" fill={SUN_GOLD} className="stroke-current" strokeWidth="5" />
        <circle r="57" fill="none" className="stroke-current" strokeWidth="2" opacity="0.6" />
      </g>
    </g>
  );
}
