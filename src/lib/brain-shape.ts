// Bentuk otak manusia PROSEDURAL (gambar sendiri, tanpa aset) untuk graph 3D & animasi transisi Mind Palace.
// Awan titik di permukaan: dua belahan otak besar (elipsoid dengan celah tengah, tonjolan lobus temporal, dasar rata, lipatan korteks),
// otak kecil (belahan bergaris) dan batang otak. Sumbu: x = kiri-kanan, y = atas, z = depan(+)-belakang(−). Ukuran ≈ ±1 satuan.
// Deterministik (tanpa acak) → bentuk & penempatan catatan selalu sama.
export type Vec3 = [number, number, number];

const GOLDEN = Math.PI * (3 - Math.sqrt(5));
/** Titik ke-i dari n titik tersebar merata di bola satuan (spiral Fibonacci). */
const fib = (n: number, i: number): Vec3 => {
  const y = 1 - (2 * (i + 0.5)) / n;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const t = i * GOLDEN;
  return [Math.cos(t) * r, y, Math.sin(t) * r];
};

// Pola lipatan korteks (gyri & sulci): jumlah gelombang sinus bertingkat; hasil ≈ −1.6…1.6.
const fold = (x: number, y: number, z: number) =>
  Math.sin(8.5 * x + 2.1 * Math.sin(5.3 * z + 1.7)) * Math.sin(7.3 * y + 2.4 * Math.sin(4.1 * x)) + 0.6 * Math.sin(11 * z + 3 * Math.sin(6 * y));

function generate(): Vec3[] {
  const pts: Vec3[] = [];

  // Otak besar: dua belahan (s = −1 kiri, +1 kanan)
  const CX = 0.27; // pusat tiap belahan
  const RX = 0.56;
  const RY = 0.72;
  const RZ = 1.0;
  for (const s of [-1, 1]) {
    const N = 800;
    for (let i = 0; i < N; i++) {
      const d = fib(N, i);
      const u = s * d[0]; // + = sisi luar, − = sisi tengah
      if (u < -0.43) continue; // sisi tengah dipotong → celah memanjang antara dua belahan
      // tonjolan lobus temporal (samping-bawah-depan)
      const bulge = 1 + 0.16 * Math.exp(-(((u - 0.9) ** 2) / 0.25 + ((d[1] + 0.5) ** 2) / 0.3 + ((d[2] - 0.2) ** 2) / 0.4));
      // lobus oksipital (belakang) meruncing, lobus frontal (depan) sedikit menyempit
      const taper = 1 - 0.2 * Math.max(0, -d[2]) ** 1.5;
      const narrow = 1 - 0.1 * Math.max(0, d[2]) ** 2;
      let px = RX * d[0] * bulge * taper * narrow;
      let py = RY * d[1] * bulge * taper;
      const pz = RZ * d[2] * bulge;
      if (py < 0) py *= 0.62; // dasar lebih rata
      // normal ≈ gradien elipsoid → lipatan menonjol/masuk searah permukaan
      const gx = px / (RX * RX);
      const gy = py / (RY * RY);
      const gz = pz / (RZ * RZ);
      const gl = Math.hypot(gx, gy, gz) || 1;
      const disp = 0.05 * fold(px + s * CX, py, pz);
      px += (gx / gl) * disp;
      py += (gy / gl) * disp;
      let x = s * CX + px;
      if (Math.abs(x) < 0.035) x = s * 0.035; // celah tengah tidak tertutup
      pts.push([x, py, pz + (gz / gl) * disp]);
    }
  }

  // Otak kecil: elipsoid di belakang-bawah, bergaris halus (folia)
  for (let i = 0, n = 170; i < n; i++) {
    const d = fib(n, i);
    if (d[1] > 0.5) continue;
    let y = -0.4 + 0.19 * d[1];
    y += 0.012 * Math.sin(34 * y);
    pts.push([0.36 * d[0], y, -0.7 + 0.26 * d[2]]);
  }

  // Batang otak: tabung pendek ke bawah
  for (let r = 0; r < 6; r++) {
    const t = r / 5;
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      pts.push([0.085 * Math.cos(a), -0.4 - 0.55 * t, -0.22 - 0.14 * t + 0.085 * Math.sin(a)]);
    }
  }
  return pts;
}

/** Urutan "terjauh-dulu": k titik pertama selalu tersebar merata → makin banyak titik tampil, makin jelas bentuknya. */
function farthestOrder(pts: Vec3[]): number[] {
  const n = pts.length;
  const order = [0];
  const dist = new Float64Array(n).fill(Infinity);
  let last = 0;
  for (let k = 1; k < n; k++) {
    let best = 0;
    let bd = -1;
    for (let i = 0; i < n; i++) {
      const dx = pts[i][0] - pts[last][0];
      const dy = pts[i][1] - pts[last][1];
      const dz = pts[i][2] - pts[last][2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < dist[i]) dist[i] = d;
      if (dist[i] > bd) {
        bd = dist[i];
        best = i;
      }
    }
    order.push(best);
    last = best;
  }
  return order;
}

/** Garis jaring: tiap titik terhubung ke 4 tetangga terdekat (selama cukup dekat). */
function buildEdges(pts: Vec3[]): [number, number][] {
  const n = pts.length;
  const seen = new Set<number>();
  const edges: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const near: { j: number; d: number }[] = [];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const dx = pts[i][0] - pts[j][0];
      const dy = pts[i][1] - pts[j][1];
      const dz = pts[i][2] - pts[j][2];
      const d = dx * dx + dy * dy + dz * dz;
      if (d < 0.06) near.push({ j, d }); // ≈ jarak < 0,245
    }
    near.sort((a, b) => a.d - b.d);
    for (const { j } of near.slice(0, 4)) {
      const a = Math.min(i, j);
      const b = Math.max(i, j);
      const key = a * n + b;
      if (!seen.has(key)) {
        seen.add(key);
        edges.push([a, b]);
      }
    }
  }
  return edges;
}

export type Brain = { points: Vec3[]; order: number[]; rank: Int32Array; edges: [number, number][] };
let cache: Brain | null = null;

/** Otak (dibuat sekali, lalu disimpan): titik, urutan tampil, peringkat tiap titik, dan garis jaring. */
export function getBrain(): Brain {
  if (cache) return cache;
  const points = generate();
  const order = farthestOrder(points);
  const rank = new Int32Array(points.length);
  order.forEach((p, k) => (rank[p] = k));
  cache = { points, order, rank, edges: buildEdges(points) };
  return cache;
}

/** Banyak titik latar yang tampil: sedikit saat catatan sedikit, makin banyak makin jelas (penuh ≈ 55 catatan). */
export const visibleDots = (noteCount: number): number => Math.min(getBrain().points.length, 240 + noteCount * 18);

const hash = (s: string): number => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
};

/** Tiap catatan → satu titik di permukaan otak (berdasarkan hash id; stabil, tabrakan digeser ke titik berikutnya). */
export function assignNotePoints(ids: string[]): Map<string, number> {
  const n = getBrain().points.length;
  const taken = new Set<number>();
  const out = new Map<string, number>();
  for (const id of [...ids].sort()) {
    if (taken.size >= n) break;
    let j = hash(id) % n;
    while (taken.has(j)) j = (j + 1) % n;
    taken.add(j);
    out.set(id, j);
  }
  return out;
}
