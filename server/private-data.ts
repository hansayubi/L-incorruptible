import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { JournalEntry, TimelineYear } from "../src/lib/types.ts";
import { assertAdmin } from "./guard.ts";

// Data privat: folder `private/` ada di .gitignore,
// jadi tidak pernah ikut ke GitHub maupun ke website online.
// Hanya dibaca lewat API dev server — tidak pernah di-import oleh kode di src/.
const PRIVATE_DIR = path.join(process.cwd(), "private");

function readPrivate<T>(file: string, fallback: T): T {
  assertAdmin();
  const full = path.join(PRIVATE_DIR, file);
  if (!existsSync(full)) return fallback;
  return JSON.parse(readFileSync(full, "utf-8")) as T;
}

function writePrivate(file: string, data: unknown) {
  assertAdmin();
  mkdirSync(PRIVATE_DIR, { recursive: true });
  writeFileSync(path.join(PRIVATE_DIR, file), JSON.stringify(data, null, 2) + "\n");
}

export function getPlans(): TimelineYear[] {
  return [...readPrivate<TimelineYear[]>("plans.json", [])].sort((a, b) => a.year - b.year);
}

export function writePlans(data: TimelineYear[]) {
  writePrivate("plans.json", data);
}

export function getJournal(): JournalEntry[] {
  return [...readPrivate<JournalEntry[]>("journal.json", [])].sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
  );
}

export function writeJournal(entries: JournalEntry[]) {
  writePrivate("journal.json", entries);
}

// Progres baca Al-Qur'an (cadangan dari localStorage browser). updatedAt = penentu mana yang lebih baru saat sinkron.
export type QuranProgressFile = { read: Record<string, number[]>; khatam: number; updatedAt: number };

export function getQuranProgress(): QuranProgressFile {
  return readPrivate<QuranProgressFile>("quran-progress.json", { read: {}, khatam: 0, updatedAt: 0 });
}

export function writeQuranProgress(data: QuranProgressFile) {
  writePrivate("quran-progress.json", data);
}

// Habit Tracker (/habits, mode admin): sumber data utama = private/habit-tracker.json (di laptop, bukan di browser).
// Bila belum ada, dipakai bahan awal private/habit-import.json (riwayat dari Excel).
export function getHabits(): unknown {
  const own = readPrivate<unknown>("habit-tracker.json", null);
  return own ?? readPrivate<unknown>("habit-import.json", { prayer: {}, restraint: {} });
}

export function writeHabits(data: unknown) {
  writePrivate("habit-tracker.json", data);
}

// Keuangan pribadi (/finance, mode admin): private/finance.json = { transactions: [...] }. Tidak pernah ke git/online.
export function getFinance(): unknown {
  return readPrivate<unknown>("finance.json", { transactions: [] });
}

export function writeFinance(data: unknown) {
  writePrivate("finance.json", data);
}

// Halaman Gamma (/gamma, mode admin): private/gamma.json = draf nilai-nilai pemilik. Tidak pernah ke git/online.
export function getGamma(): unknown {
  return readPrivate<unknown>("gamma.json", { heading: { en: "" }, blocks: [] });
}
