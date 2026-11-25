import { useEffect } from "react";
import { isAdmin } from "@/lib/admin";
import { adminApi } from "@/lib/admin-api";
import { getSurahs } from "@/lib/content";
import { prefStore } from "@/lib/pref-store";

// Progres baca Al-Qur'an per pengunjung (localStorage "quran-progress"): ayat yang sudah dibaca per surat + jumlah khatam.
// Dibaca di halaman /quran (tanda per ayat, tombol Khatam) dan di rak "The Holy Book" (Reading) sebagai bar surat.
// Snapshot server = kosong → aman untuk prerender & hidrasi.
//
// CADANGAN (hanya mode admin = laptop pemilik): tiap perubahan juga ditulis ke private/quran-progress.json lewat API dev server
// (folder proyek ada di OneDrive, tidak ikut ke GitHub). Saat dibuka, `updatedAt` yang lebih baru menang: profil browser terhapus /
// ganti browser → progres dipulihkan dari file; localStorage berisi data tapi file kosong → file diisi. Di website online tidak ada.

// `daily` = jumlah ayat yang DITANDAI dibaca per hari (kunci "YYYY-MM-DD" WIB) → target harian "Daily Chores" (widget margin kiri halaman depan).
export type QuranProgress = { read: Record<string, number[]>; khatam: number; updatedAt: number; daily: Record<string, number> };

const defaults: QuranProgress = { read: {}, khatam: 0, updatedAt: 0, daily: {} };

/** Target membaca per hari (ayat). */
export const DAILY_AYAH_GOAL = 10;
/** Kunci hari "YYYY-MM-DD" menurut WIB (UTC+7, tanpa DST). */
export const wibKey = (t: number = Date.now()) => new Date(t + 7 * 3_600_000).toISOString().slice(0, 10);

function sanitize(raw: Partial<QuranProgress>): QuranProgress {
  const counts = new Map(getSurahs().map((s) => [String(s.n), s.ayahs]));
  const read: Record<string, number[]> = {};
  if (raw.read && typeof raw.read === "object") {
    for (const [k, v] of Object.entries(raw.read)) {
      const max = counts.get(k);
      if (!max || !Array.isArray(v)) continue;
      const set = [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= max))].sort((a, b) => a - b);
      if (set.length) read[k] = set;
    }
  }
  const khatam = typeof raw.khatam === "number" && raw.khatam >= 0 ? Math.floor(raw.khatam) : 0;
  const updatedAt = typeof raw.updatedAt === "number" && raw.updatedAt > 0 ? raw.updatedAt : 0;
  const daily: Record<string, number> = {};
  if (raw.daily && typeof raw.daily === "object") {
    // simpan 400 hari terakhir saja
    for (const [k, v] of Object.entries(raw.daily).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 400)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "number" && Number.isFinite(v) && v > 0) daily[k] = Math.min(TOTAL_AYAHS, Math.floor(v));
    }
  }
  return { read, khatam, updatedAt, daily };
}

const store = prefStore<QuranProgress>("quran-progress", defaults, sanitize);

export const TOTAL_AYAHS = 6236;
export const TOTAL_SURAHS = 114;

export const ayahsRead = (p: QuranProgress, surah: number) => p.read[String(surah)]?.length ?? 0;
/** Ayat yang ditandai dibaca pada hari `key` (YYYY-MM-DD WIB). */
export const ayahsReadOn = (p: QuranProgress, key: string) => p.daily[key] ?? 0;
export const isAyahRead = (p: QuranProgress, surah: number, ayah: number) => p.read[String(surah)]?.includes(ayah) ?? false;
export const totalAyahsRead = (p: QuranProgress) => Object.values(p.read).reduce((n, a) => n + a.length, 0);
const hasData = (p: QuranProgress) => totalAyahsRead(p) > 0 || p.khatam > 0;

// ---------- cadangan ke file (mode admin) ----------

let pushTimer: ReturnType<typeof setTimeout> | undefined;
function pushSoon() {
  if (!isAdmin) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => {
    const { read, khatam, updatedAt, daily } = store.get();
    void adminApi.saveQuranProgress({ read, khatam, updatedAt, daily }).catch(() => {});
  }, 400);
}

/** Setiap perubahan: cap waktu → simpan ke localStorage → cadangkan ke file. */
function commit(patch: Partial<QuranProgress>) {
  store.set({ ...patch, updatedAt: Date.now() });
  pushSoon();
}

let synced = false;
async function syncWithDisk() {
  if (!isAdmin || synced) return;
  synced = true;
  try {
    const disk = await adminApi.getQuranProgress();
    const local = store.get();
    if (disk.updatedAt > local.updatedAt) {
      store.set(disk); // file lebih baru (mis. localStorage terhapus) → pulihkan
    } else if (local.updatedAt > disk.updatedAt || (hasData(local) && !hasData({ ...disk, daily: disk.daily ?? {} }))) {
      if (local.updatedAt === 0) commit({}); // data lama sebelum ada cap waktu → beri cap lalu cadangkan
      else pushSoon();
    }
  } catch {
    synced = false; // API belum siap → coba lagi pada pemakaian berikutnya
  }
}

export function useQuranProgress(): QuranProgress {
  useEffect(() => {
    void syncWithDisk();
  }, []);
  return store.use();
}

/** Surat yang seluruh ayatnya sudah dibaca. */
export function surahsDone(p: QuranProgress): number {
  return getSurahs().filter((s) => ayahsRead(p, s.n) === s.ayahs).length;
}

export const isComplete = (p: QuranProgress) => totalAyahsRead(p) === TOTAL_AYAHS;

/** Salinan `daily` dengan hitungan HARI INI diubah sebesar `delta` (tidak pernah di bawah nol). */
function bump(p: QuranProgress, delta: number): Record<string, number> {
  const key = wibKey();
  return { ...p.daily, [key]: Math.max(0, (p.daily[key] ?? 0) + delta) };
}

export function toggleAyah(surah: number, ayah: number) {
  const p = store.get();
  const cur = new Set(p.read[String(surah)] ?? []);
  const removed = cur.delete(ayah);
  if (!removed) cur.add(ayah);
  commit({ read: { ...p.read, [String(surah)]: [...cur] }, daily: bump(p, removed ? -1 : 1) });
}

/** Tandai seluruh ayat satu surat (done) atau hapus tandanya. */
export function setSurah(surah: number, done: boolean) {
  const p = store.get();
  const total = getSurahs().find((s) => s.n === surah)?.ayahs ?? 0;
  const before = p.read[String(surah)]?.length ?? 0;
  commit({
    read: { ...p.read, [String(surah)]: done ? Array.from({ length: total }, (_, i) => i + 1) : [] },
    daily: bump(p, (done ? total : 0) - before),
  });
}

/** Khatam: hitungan +1, tanda baca dikosongkan untuk putaran berikutnya. Hanya jalan bila semua ayat sudah dibaca. */
export function khatam(): boolean {
  const p = store.get();
  if (!isComplete(p)) return false;
  commit({ read: {}, khatam: p.khatam + 1 });
  return true;
}
