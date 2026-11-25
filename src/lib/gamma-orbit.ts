// Geometri huruf γ 3D untuk animasi loading Gamma (gambar sendiri, tanpa font/aset): γ = tiga kurva Bézier (dua lengan + ekor)
// yang "ditiup" menjadi TABUNG (penampang oktagon) → titik & garis seperti kawat hologram. Plus cincin miring tempat Te · Ni · Se · Fi
// mengorbit. Murni data (diuji dengan merender ke gambar); penggambaran di components/GammaOrbit.tsx.
// Satuan: γ ≈ 1,6 tinggi, berpusat di (0,0,0). Sumbu: x kanan, y atas, z menuju penonton.
export type V3 = [number, number, number];
type V2 = [number, number];
type Bez = [V2, V2, V2, V2];

const TAU = Math.PI * 2;
const CY = 0.15; // geser vertikal supaya γ berpusat
// Lengan kiri, lengan kanan (bertemu di simpul), dan ekor yang sedikit melengkung ke kiri-bawah.
const CURVES: Bez[] = [
  [[-0.55, 0.62], [-0.3, 0.6], [-0.12, 0.25], [0, -0.18]],
  [[0.55, 0.62], [0.32, 0.58], [0.14, 0.2], [0, -0.18]],
  [[0, -0.18], [-0.04, -0.46], [-0.16, -0.72], [-0.4, -0.88]],
];
const HALF = 0.085; // setengah tebal tabung
const N = 36; // sampel per kurva
const SIDES = 8; // sisi penampang

const bez = (b: Bez, t: number): V2 => {
  const u = 1 - t;
  const a = u * u * u;
  const c = 3 * u * u * t;
  const d = 3 * u * t * t;
  const e = t * t * t;
  return [a * b[0][0] + c * b[1][0] + d * b[2][0] + e * b[3][0], a * b[0][1] + c * b[1][1] + d * b[2][1] + e * b[3][1]];
};
const bezTan = (b: Bez, t: number): V2 => {
  const u = 1 - t;
  const x = 3 * u * u * (b[1][0] - b[0][0]) + 6 * u * t * (b[2][0] - b[1][0]) + 3 * t * t * (b[3][0] - b[2][0]);
  const y = 3 * u * u * (b[1][1] - b[0][1]) + 6 * u * t * (b[2][1] - b[1][1]) + 3 * t * t * (b[3][1] - b[2][1]);
  const l = Math.hypot(x, y) || 1;
  return [x / l, y / l];
};

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type Gamma = {
  n: number;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  /** vektor sebaran awal (titik "berkumpul" membentuk γ saat masuk) */
  sx: Float32Array;
  sy: Float32Array;
  sz: Float32Array;
  edges: Uint32Array; // pasangan titik berurutan
};

let cache: Gamma | null = null;

export function getGamma(): Gamma {
  if (cache) return cache;
  const rnd = mulberry32(11);
  const pts: V3[] = [];
  const E: number[] = [];
  for (const c of CURVES) {
    const first = pts.length;
    for (let i = 0; i <= N; i++) {
      const t = i / N;
      const [px, py] = bez(c, t);
      const [tx, ty] = bezTan(c, t);
      const nx = -ty;
      const ny = tx;
      for (let s = 0; s < SIDES; s++) {
        const a = (s / SIDES) * TAU;
        pts.push([px + nx * HALF * Math.cos(a), py + CY + ny * HALF * Math.cos(a), HALF * Math.sin(a)]);
      }
    }
    for (let i = 0; i <= N; i++)
      for (let s = 0; s < SIDES; s++) {
        const id = first + i * SIDES + s;
        E.push(id, first + i * SIDES + ((s + 1) % SIDES)); // cincin penampang
        if (i < N && s % 2 === 0) E.push(id, id + SIDES); // rusuk memanjang (4 jalur)
      }
  }
  const n = pts.length;
  const g: Gamma = {
    n,
    x: new Float32Array(n),
    y: new Float32Array(n),
    z: new Float32Array(n),
    sx: new Float32Array(n),
    sy: new Float32Array(n),
    sz: new Float32Array(n),
    edges: Uint32Array.from(E),
  };
  for (let i = 0; i < n; i++) {
    g.x[i] = pts[i][0];
    g.y[i] = pts[i][1];
    g.z[i] = pts[i][2];
    const a = rnd() * TAU;
    const b = Math.acos(2 * rnd() - 1);
    const r = 0.7 + rnd() * 1.1;
    g.sx[i] = Math.sin(b) * Math.cos(a) * r;
    g.sy[i] = Math.cos(b) * r;
    g.sz[i] = Math.sin(b) * Math.sin(a) * r;
  }
  cache = g;
  return g;
}

// --- cincin orbit ---
export const WORDS = ["Te", "Ni", "Se", "Fi"] as const;
export const RING_R = 1.3;
const TILT = 0.42; // kemiringan cincin terhadap bidang datar (rad)

/** Titik di cincin pada sudut φ (rad): dimiringkan sedikit supaya terlihat melingkari γ. */
export function ringPoint(phi: number): V3 {
  const x = RING_R * Math.cos(phi);
  const z0 = RING_R * Math.sin(phi);
  return [x, -z0 * Math.sin(TILT), z0 * Math.cos(TILT)];
}

/** Sudut tiap kata pada waktu t (detik): empat kata berjarak sama, berputar mengelilingi γ. */
export const wordAngle = (k: number, t: number) => (k * TAU) / 4 - 0.7 + 1.35 * t;
