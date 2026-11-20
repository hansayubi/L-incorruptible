import { prefStore } from "./pref-store";

// Habit Tracker (/habits): laporan harian disimpan di browser (localStorage "habit-tracker").
// Pribadi: TIDAK masuk repo/JSON publik dan tidak ikut Publish. Kunci hari = "YYYY-MM-DD" (WIB).

export const PRAYERS = ["Subuh", "Dzuhur", "Ashar", "Maghrib", "Isya"] as const;
/** Lima status sholat (kode 1–5; 0 = belum diisi). Nama & warna ditentukan pemilik. Terlaksana = kode 1–4; Bolos (5) tidak. */
export const PRAYER_STATUS = [
  { code: 1, label: "Di Masjid", color: "#d4ebc0" },
  { code: 2, label: "Telat", color: "#ffc9a3" },
  { code: 3, label: "Tepat Waktu", color: "#bcdff5" },
  { code: 4, label: "Qada", color: "#fbcfcf" },
  { code: 5, label: "Bolos", color: "#b30000" },
] as const;
/** s[i] untuk sholat ke-i (Subuh…Isya) = kode status, 0 = belum diisi. */
export type PrayerDay = { s: number[]; note: string };
export const emptyPrayerDay = (): PrayerDay => ({ s: PRAYERS.map(() => 0), note: "" });
/** Kategori laporan pengendalian diri (kode 1–4; 0 = belum diisi). 1 = Held Firm (aman); 2–4 = terlewat dengan rincian. */
export const RESTRAINT_STATUS = [
  { code: 1, label: "Held Firm (Safe)", color: "#d4ebc0" },
  { code: 2, label: "Only Watch", color: "#ffe29a" },
  { code: 3, label: "Only Nut", color: "#ffc9a3" },
  { code: 4, label: "Both", color: "#b30000" },
] as const;
/** when = kapan terjadinya (teks bebas, mis. "Sebelum Tidur"); diisi bila c ≥ 2. */
export type RestraintDay = { c: number; note: string; when: string };
type State = { prayer: Record<string, PrayerDay>; restraint: Record<string, RestraintDay> };

const KEY = /^\d{4}-\d{2}-\d{2}$/;
const note = (v: unknown) => (typeof v === "string" ? v.slice(0, 500) : "");

function sanitize(raw: Partial<State>): State {
  const prayer: State["prayer"] = {};
  const restraint: State["restraint"] = {};
  for (const [k, v] of Object.entries(raw.prayer ?? {})) {
    if (!KEY.test(k) || !v || typeof v !== "object") continue;
    // format lama ikut dimigrasi: {p:[1=sudah,2=terlewat]} → Tepat Waktu/Bolos; {done:[indeks]} → Tepat Waktu
    const old = v as { s?: unknown; p?: unknown; done?: unknown };
    const sArr = PRAYERS.map((_, i) => {
      if (Array.isArray(old.s)) return Number.isInteger(old.s[i]) && old.s[i] >= 1 && old.s[i] <= 5 ? (old.s[i] as number) : 0;
      if (Array.isArray(old.p)) return old.p[i] === 1 ? 3 : old.p[i] === 2 ? 5 : 0;
      return Array.isArray(old.done) && old.done.includes(i) ? 3 : 0;
    });
    if (sArr.some(Boolean) || note(v.note)) prayer[k] = { s: sArr, note: note(v.note) };
  }
  for (const [k, v] of Object.entries(raw.restraint ?? {})) {
    if (!KEY.test(k) || !v || typeof v !== "object") continue;
    // format lama {status:"clean"|"slip"} ikut dimigrasi: clean → Held Firm, slip (tanpa rincian) → Both
    const old = v as { c?: unknown; status?: unknown };
    const c = Number.isInteger(old.c) && (old.c as number) >= 1 && (old.c as number) <= 4 ? (old.c as number) : old.status === "clean" ? 1 : old.status === "slip" ? 4 : 0;
    if (c) restraint[k] = { c, note: note(v.note), when: typeof (v as { when?: unknown }).when === "string" ? (v as { when: string }).when.slice(0, 100) : "" };
  }
  return { prayer, restraint };
}

export const habits = prefStore<State>("habit-tracker", { prayer: {}, restraint: {} }, sanitize);

/** Tengah malam UTC (tanggal kalender) → "YYYY-MM-DD". */
export const dayKey = (t: number) => new Date(t).toISOString().slice(0, 10);

const DAY = 86_400_000;

/** Hari beruntun "Held Firm (Safe)" (kode 1): berakhir hari ini, atau kemarin bila hari ini belum dilaporkan. Terbaik = rentetan terpanjang. */
export function restraintStreaks(data: State["restraint"], today: number) {
  let cur = 0;
  let t = data[dayKey(today)] ? today : today - DAY;
  while (data[dayKey(t)]?.c === 1) {
    cur++;
    t -= DAY;
  }
  let best = 0;
  let run = 0;
  let prev = 0;
  for (const k of Object.keys(data).filter((x) => data[x].c === 1).sort()) {
    const d = Date.parse(k);
    run = prev && d - prev === DAY ? run + 1 : 1;
    prev = d;
    best = Math.max(best, run);
  }
  return { cur, best };
}

/** Statistik tracker pengendalian diri satu tahun (hitungan HARI). */
export function restraintStats(data: State["restraint"], year: number, today: number) {
  const start = Date.UTC(year, 0, 1);
  const daysInYear = (Date.UTC(year + 1, 0, 1) - start) / DAY;
  const curYear = new Date(today).getUTCFullYear();
  const daysPassed = year < curYear ? daysInYear : year === curYear ? Math.floor((today - start) / DAY) + 1 : 0;
  const counts = [0, 0, 0, 0, 0];
  for (const [k, d] of Object.entries(data)) if (k.startsWith(year + "-")) counts[d.c]++;
  const recorded = counts[1] + counts[2] + counts[3] + counts[4];
  return { counts, safe: counts[1], recorded, unreported: Math.max(0, daysPassed - recorded), daysPassed, daysInYear };
}

/** Per bulan (1–12): jumlah hari tiap kategori [kode 1..4]. */
export function monthlyRestraint(data: State["restraint"], year: number) {
  const out = Array.from({ length: 12 }, () => [0, 0, 0, 0, 0]);
  for (const [k, d] of Object.entries(data)) if (k.startsWith(year + "-")) out[Number(k.slice(5, 7)) - 1][d.c]++;
  return out;
}

/** Persentase hari "Held Firm" rata-rata bergulir 7 hari untuk tiap hari dalam tahun; null bila jendela tanpa data. */
export function rollingSafe(data: State["restraint"], year: number, today: number): (number | null)[] {
  const start = Date.UTC(year, 0, 1);
  const days = (Date.UTC(year + 1, 0, 1) - start) / DAY;
  const out: (number | null)[] = [];
  for (let i = 0; i < days; i++) {
    const t = start + i * DAY;
    if (t > today) {
      out.push(null);
      continue;
    }
    let rec = 0;
    let safe = 0;
    for (let j = 0; j < 7; j++) {
      const d = data[dayKey(t - j * DAY)];
      if (!d) continue;
      rec++;
      if (d.c === 1) safe++;
    }
    out.push(rec ? (safe / rec) * 100 : null);
  }
  return out;
}

/** Statistik sholat satu tahun. dueToday = jumlah sholat hari ini yang waktunya sudah masuk. */
export function prayerStats(data: State["prayer"], year: number, today: number, dueToday: number) {
  const start = Date.UTC(year, 0, 1);
  const daysInYear = (Date.UTC(year + 1, 0, 1) - start) / DAY;
  const curYear = new Date(today).getUTCFullYear();
  const daysPassed = year < curYear ? daysInYear : year === curYear ? Math.floor((today - start) / DAY) + 1 : 0;
  // slot sholat yang sudah jatuh tempo: hari lalu × 5 + sholat hari ini yang sudah masuk waktunya
  const slotsDue = year === curYear ? (daysPassed - 1) * PRAYERS.length + dueToday : daysPassed * PRAYERS.length;
  const counts = [0, 0, 0, 0, 0, 0];
  for (const [k, d] of Object.entries(data)) if (k.startsWith(year + "-")) for (const c of d.s) counts[c]++;
  const performed = counts[1] + counts[2] + counts[3] + counts[4];
  const total = daysInYear * PRAYERS.length;
  return { counts, performed, slotsDue, unreported: Math.max(0, slotsDue - (performed + counts[5])), daysPassed, daysInYear, total };
}

/** Mode admin: data dari berkas server menjadi sumber utama. Server kosong tapi browser berisi → biarkan (akan tersimpan ke server). */
export function applyServer(raw: unknown) {
  const next = sanitize((raw ?? {}) as Partial<State>);
  if (Object.keys(next.prayer).length || Object.keys(next.restraint).length) habits.set(next);
}

const csvCell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

/** CSV (UTF-8 + BOM agar Excel membaca benar). Sholat: satu baris per hari, kolom per waktu sholat berisi nama status. */
export function toCsv(kind: "prayer" | "restraint", data: State): string {
  const rows: string[][] = [];
  if (kind === "prayer") {
    rows.push(["Tanggal", ...PRAYERS, "Catatan"]);
    for (const k of Object.keys(data.prayer).sort()) {
      const d = data.prayer[k];
      rows.push([k, ...PRAYERS.map((_, i) => PRAYER_STATUS.find((x) => x.code === d.s[i])?.label ?? ""), d.note]);
    }
  } else {
    rows.push(["Tanggal", "Status", "Kapan", "Catatan"]);
    for (const k of Object.keys(data.restraint).sort()) rows.push([k, RESTRAINT_STATUS.find((x) => x.code === data.restraint[k].c)?.label ?? "", data.restraint[k].when, data.restraint[k].note]);
  }
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

// ---------- Streak & seri grafik sholat ----------

type PrayerData = State["prayer"];
export type Streak = { cur: number; best: number; curDays: number; bestDays: number };

/**
 * Streak sholat berurutan menurut waktu. `ok(kode)` = status yang menjaga streak.
 * Sholat hari ini yang belum masuk waktunya / belum diisi dilewati (tidak memutus); hari lalu yang kosong memutus.
 * cur/best = jumlah sholat beruntun; curDays/bestDays = jumlah HARI PENUH beruntun (kelima sholat memenuhi syarat).
 */
export function prayerStreak(data: PrayerData, today: number, dueToday: number, ok: (code: number) => boolean): Streak {
  const n = PRAYERS.length;
  // — sekarang: mundur dari sholat terakhir yang sudah jatuh tempo
  let cur = 0;
  walk: for (let t = today; ; t -= DAY) {
    const day = data[dayKey(t)];
    const from = t === today ? dueToday - 1 : n - 1;
    for (let i = from; i >= 0; i--) {
      const c = day?.s[i] ?? 0;
      if (t === today && c === 0) continue; // belum diisi hari ini: masih menunggu
      if (!ok(c)) break walk;
      cur++;
    }
  }
  let curDays = 0;
  for (let t = today; data[dayKey(t)] || t === today; t -= DAY) {
    const s = data[dayKey(t)]?.s ?? Array(n).fill(0);
    const allOk = s.every(ok);
    if (allOk) curDays++;
    else if (t !== today || s.some((c) => c !== 0 && !ok(c))) break; // hari ini yang baru sebagian terisi tidak memutus
    if (!data[dayKey(t - DAY)]) break;
  }
  // — terbaik: seluruh riwayat berurutan; hari yang bolong memutus
  let best = 0;
  let run = 0;
  let bestDays = 0;
  let dayRun = 0;
  let prev = 0;
  for (const k of Object.keys(data).sort()) {
    const d = Date.parse(k);
    if (prev && d - prev !== DAY) {
      run = 0;
      dayRun = 0;
    }
    prev = d;
    const s = data[k].s;
    for (let i = 0; i < n; i++) {
      run = ok(s[i]) ? run + 1 : 0;
      best = Math.max(best, run);
    }
    dayRun = s.every(ok) ? dayRun + 1 : 0;
    bestDays = Math.max(bestDays, dayRun);
  }
  return { cur, best, curDays, bestDays };
}

/** Tepat waktu = Di Masjid atau Tepat Waktu. */
export const isOnTime = (c: number) => c === 1 || c === 3;
/** Sholat terus = terlaksana apa pun kecuali Qada & Bolos (Telat tidak memutus). */
export const isKept = (c: number) => c === 1 || c === 2 || c === 3;

/** Per bulan (1–12): jumlah tiap status [kode 1..5] dari sholat yang sudah diisi. */
export function monthlyCounts(data: PrayerData, year: number) {
  const out = Array.from({ length: 12 }, () => [0, 0, 0, 0, 0, 0]);
  for (const [k, d] of Object.entries(data)) {
    if (!k.startsWith(year + "-")) continue;
    const m = Number(k.slice(5, 7)) - 1;
    for (const c of d.s) if (c) out[m][c]++;
  }
  return out;
}

/** Tingkat tepat waktu (%) rata-rata bergulir 7 hari untuk tiap hari dalam tahun; null bila jendela tanpa data. */
export function rollingOnTime(data: PrayerData, year: number, today: number): (number | null)[] {
  const start = Date.UTC(year, 0, 1);
  const days = (Date.UTC(year + 1, 0, 1) - start) / DAY;
  const out: (number | null)[] = [];
  for (let i = 0; i < days; i++) {
    const t = start + i * DAY;
    if (t > today) {
      out.push(null);
      continue;
    }
    let rec = 0;
    let on = 0;
    for (let j = 0; j < 7; j++) {
      const d = data[dayKey(t - j * DAY)];
      if (!d) continue;
      for (const c of d.s) if (c) {
        rec++;
        if (isOnTime(c)) on++;
      }
    }
    out.push(rec ? (on / rec) * 100 : null);
  }
  return out;
}
