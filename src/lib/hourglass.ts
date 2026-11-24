// Jam pasir 3D hologram yang PERLAHAN LENYAP JADI PARTIKEL (gambar sendiri, tanpa aset) untuk transisi The Vanishing Hourglass.
// Model murni data: tiap titik punya posisi dasar + parameter lenyap; `frame(t, out)` menghitung posisi & terang tiap titik pada waktu t.
// Satuan ≈ jari-jari terlebar kaca 0,7; tinggi total ≈ ±1,2. Sumbu: x kanan, y atas, z menuju penonton.
// Urutan waktu: titik muncul bertahap (0–0,8 dtk) → pasir mengalir (atas menyusut, bawah menumpuk) → mulai T0 titik terlepas satu per satu
// dari ATAS ke bawah, melayang naik berputar & memudar menjadi debu selama DUR dtk. Garis penghubung lenyap lebih dulu (saat titik mulai lepas).
const TAU = Math.PI * 2;

export const T0 = 1.0; // detik: mulai terlepas
export const DUR = 2.3; // detik: lama seluruh jam pasir menjadi debu

export const KIND_GLASS = 0;
export const KIND_FRAME = 1;
export const KIND_SAND = 2; // pasir atas, bawah, dan aliran

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);
const easeInOut = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
const smooth = (x: number) => {
  const t = clamp(x, 0, 1);
  return t * t * (3 - 2 * t);
};

// Profil kaca: leher sempit di tengah, menggembung, lalu menutup membulat di ujung.
const R = 0.7;
const NECK = 0.07;
const SPLIT = 0.62;
const radius = (u: number) =>
  u < SPLIT ? NECK + (R - NECK) * Math.pow(Math.sin((u / SPLIT) * (Math.PI / 2)), 1.3) : R * Math.sqrt(Math.max(0, 1 - Math.pow((u - SPLIT) / (1 - SPLIT), 2)));

type Model = {
  n: number;
  bx: Float32Array;
  by: Float32Array;
  bz: Float32Array;
  kind: Uint8Array;
  start: Float32Array; // kapan (0…1 dari jendela lenyap) titik mulai terlepas
  dx: Float32Array; // vektor arah & jarak lepas
  dy: Float32Array;
  dz: Float32Array;
  appear: Float32Array; // detik: kapan titik mulai muncul
  rank: Float32Array; // pasir: peringkat ketinggian 0…1
  role: Uint8Array; // pasir: 0 atas, 1 bawah, 2 aliran
  phase: Float32Array; // aliran: fase
  edges: Uint32Array; // pasangan titik (a,b) berurutan
};

let cache: Model | null = null;

function build(): Model {
  const rnd = mulberry32(7);
  const P: { x: number; y: number; z: number; kind: number; rank?: number; role?: number; phase?: number }[] = [];
  const E: number[] = [];
  const add = (x: number, y: number, z: number, kind: number, extra: { rank?: number; role?: number; phase?: number } = {}) => {
    P.push({ x, y, z, kind, ...extra });
    return P.length - 1;
  };

  // --- kaca: cincin horizontal × meridian ---
  const K = 36;
  const M = 30;
  const glass: number[][] = [];
  for (let k = 0; k < K; k++) {
    const y = -1 + (2 * k) / (K - 1);
    const r = radius(Math.abs(y));
    const row: number[] = [];
    for (let j = 0; j < M; j++) row.push(add(r * Math.cos((j / M) * TAU), y, r * Math.sin((j / M) * TAU), KIND_GLASS));
    glass.push(row);
  }
  for (let k = 0; k < K; k++)
    for (let j = 0; j < M; j++) {
      E.push(glass[k][j], glass[k][(j + 1) % M]);
      if (k < K - 1 && j % 2 === 0) E.push(glass[k][j], glass[k + 1][j]);
    }

  // --- rangka: dua pelat (atas & bawah, dua lapis) + 4 tiang bubutan ---
  for (const sy of [1, -1]) {
    for (const [dy] of [[0.12], [0.2]] as const) {
      const y = sy * (1 + dy);
      for (const [rr, m] of [[0.88, 56], [0.62, 40], [0.36, 24]] as const) {
        const ring = Array.from({ length: m }, (_, j) => add(rr * Math.cos((j / m) * TAU), y, rr * Math.sin((j / m) * TAU), KIND_FRAME));
        for (let j = 0; j < m; j++) E.push(ring[j], ring[(j + 1) % m]);
      }
    }
  }
  for (let q = 0; q < 4; q++) {
    const a = Math.PI / 4 + (q * Math.PI) / 2;
    let prev = -1;
    for (let s = 0; s < 26; s++) {
      const y = -1.12 + (2.24 * s) / 25;
      const bead = 1 + 0.07 * Math.sin((s / 25) * TAU * 3); // tiang bubutan: tonjolan berulang
      const id = add(0.8 * bead * Math.cos(a), y, 0.8 * bead * Math.sin(a), KIND_FRAME);
      if (prev >= 0) E.push(prev, id);
      prev = id;
    }
  }

  // --- pasir: atas (menyusut), bawah (menumpuk), aliran di leher ---
  for (let i = 0; i < 260; i++) {
    const rank = rnd();
    const y = 0.06 + rank * 0.54;
    const rr = radius(y) * 0.82 * Math.sqrt(rnd());
    const th = rnd() * TAU;
    add(rr * Math.cos(th), y, rr * Math.sin(th), KIND_SAND, { rank, role: 0 });
  }
  for (let i = 0; i < 200; i++) {
    const rank = rnd();
    const y = -0.96 + rank * 0.56;
    const rr = radius(Math.abs(y)) * 0.82 * (1 - rank * 0.75) * Math.sqrt(rnd());
    const th = rnd() * TAU;
    add(rr * Math.cos(th), y, rr * Math.sin(th), KIND_SAND, { rank, role: 1 });
  }
  for (let i = 0; i < 40; i++) add((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.03, KIND_SAND, { role: 2, phase: rnd() });

  const n = P.length;
  const m: Model = {
    n,
    bx: new Float32Array(n),
    by: new Float32Array(n),
    bz: new Float32Array(n),
    kind: new Uint8Array(n),
    start: new Float32Array(n),
    dx: new Float32Array(n),
    dy: new Float32Array(n),
    dz: new Float32Array(n),
    appear: new Float32Array(n),
    rank: new Float32Array(n),
    role: new Uint8Array(n),
    phase: new Float32Array(n),
    edges: Uint32Array.from(E),
  };
  for (let i = 0; i < n; i++) {
    const p = P[i];
    m.bx[i] = p.x;
    m.by[i] = p.y;
    m.bz[i] = p.z;
    m.kind[i] = p.kind;
    m.rank[i] = p.rank ?? 0;
    m.role[i] = p.role ?? 0;
    m.phase[i] = p.phase ?? 0;
    m.appear[i] = rnd() * 0.5;
    // terlepas dari ATAS ke bawah (acak sedikit supaya organik)
    const top = clamp((1.2 - p.y) / 2.4, 0, 1);
    m.start[i] = 0.7 * top + 0.3 * rnd();
    // arah lepas: naik, keluar, berputar, + gangguan acak
    const rl = Math.hypot(p.x, p.z) || 1;
    const up = 0.5 + 0.9 * rnd();
    const out = 0.25 + 0.6 * rnd();
    const sw = (rnd() - 0.5) * 1.1;
    const dist = 0.7 + rnd() * 1.3;
    m.dx[i] = ((p.x / rl) * out + (-p.z / rl) * sw + (rnd() - 0.5) * 0.4) * dist;
    m.dy[i] = up * dist;
    m.dz[i] = ((p.z / rl) * out + (p.x / rl) * sw + (rnd() - 0.5) * 0.4) * dist;
  }
  return m;
}

export function getHourglass(): Model {
  if (!cache) cache = build();
  return cache;
}

export type FrameOut = {
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  a: Float32Array; // terang titik 0…1 (sudah termasuk muncul, pasir, dan memudar)
  l: Float32Array; // faktor garis 0…1 (hilang lebih dulu saat titik mulai lepas)
  s: Float32Array; // skala ukuran titik 0…1
};

export function makeFrameOut(n: number): FrameOut {
  return { x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), a: new Float32Array(n), l: new Float32Array(n), s: new Float32Array(n) };
}

/** Hitung posisi & terang semua titik pada waktu `t` (detik sejak mulai). */
export function frame(t: number, out: FrameOut): void {
  const m = getHourglass();
  const p = easeInOut(clamp((t - T0) / DUR, 0, 1)); // kemajuan lenyap, mulai pelan
  const flow = clamp(t / 3.2, 0, 1);
  const topFrac = 0.92 - 0.5 * flow; // pasir atas menyusut
  const botFrac = 0.12 + 0.6 * flow; // pasir bawah menumpuk
  for (let i = 0; i < m.n; i++) {
    let x = m.bx[i];
    let y = m.by[i];
    let z = m.bz[i];
    let a = clamp((t - m.appear[i]) / 0.5, 0, 1); // muncul bertahap
    const kind = m.kind[i];
    if (kind === KIND_SAND) {
      const role = m.role[i];
      if (role === 0) a *= smooth((topFrac - m.rank[i]) / 0.05);
      else if (role === 1) a *= smooth((botFrac - m.rank[i]) / 0.05);
      else {
        // aliran: butir jatuh dari leher ke tumpukan, berulang selama pasir atas masih ada
        const u = (t * 0.9 + m.phase[i]) % 1;
        y = 0.1 - u * 0.62;
        a *= smooth((topFrac - 0.1) / 0.1);
      }
    }
    // lenyap menjadi partikel
    const tau = clamp((p - m.start[i]) / 0.3, 0, 1);
    let l = a * (1 - clamp(tau * 5, 0, 1));
    let s = 1;
    if (tau > 0) {
      const e = easeOut(tau);
      x += m.dx[i] * e + Math.sin(tau * 5 + i) * 0.04 * tau;
      y += m.dy[i] * e;
      z += m.dz[i] * e + Math.cos(tau * 5 + i * 1.7) * 0.04 * tau;
      a *= Math.pow(1 - tau, 1.3);
      s = 1 - 0.55 * tau;
    }
    if (kind !== KIND_SAND && tau === 0) l = a;
    out.x[i] = x;
    out.y[i] = y;
    out.z[i] = z;
    out.a[i] = a;
    out.l[i] = l;
    out.s[i] = s;
  }
}
