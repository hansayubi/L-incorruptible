import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync } from "node:fs";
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
export type QuranProgressFile = { read: Record<string, number[]>; khatam: number; updatedAt: number; daily?: Record<string, number> };

export function getQuranProgress(): QuranProgressFile {
  return readPrivate<QuranProgressFile>("quran-progress.json", { read: {}, khatam: 0, updatedAt: 0, daily: {} });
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

/** Sidik isi berkas finance.json saat ini — penanda versi untuk mencegah tab lama menimpa perubahan dari luar. */
export function financeRev(): string {
  assertAdmin();
  const full = path.join(PRIVATE_DIR, "finance.json");
  return existsSync(full) ? createHash("sha1").update(readFileSync(full)).digest("hex") : "";
}

// Halaman Gamma (/gamma, mode admin): private/gamma.json = draf nilai-nilai pemilik. Tidak pernah ke git/online.
export function getGamma(): unknown {
  return readPrivate<unknown>("gamma.json", { heading: { en: "" }, blocks: [] });
}

// Mind Palace (mode admin): catatan manual = private/mind-palace/<folder>/<judul>.md (gaya vault Obsidian; folder ini gitignored).
// Folder boleh bersarang. "Jalur" = jalur relatif tanpa ekstensi, mis. "Ide/Bisnis/Catatan A".
const VAULT_DIR = path.join(PRIVATE_DIR, "mind-palace");

/** Jalur penuh di dalam vault, atau null bila tidak valid (kosong, ".", "..", berkas tersembunyi, keluar dari vault). */
function vaultPath(rel: string, ext = ""): string | null {
  const parts = rel.split("/").filter(Boolean);
  if (!parts.length || parts.some((p) => p.startsWith("."))) return null;
  const full = path.resolve(VAULT_DIR, ...parts) + ext;
  return full.startsWith(VAULT_DIR + path.sep) ? full : null;
}

/** Semua catatan (.md) & semua folder (termasuk yang kosong) di vault. Folder/berkas berawalan titik (.obsidian) dilewati. */
export function listVault(): { notes: { path: string; body: string }[]; folders: string[] } {
  assertAdmin();
  const notes: { path: string; body: string }[] = [];
  const folders: string[] = [];
  const walk = (rel: string) => {
    for (const ent of readdirSync(rel ? path.join(VAULT_DIR, rel) : VAULT_DIR, { withFileTypes: true })) {
      if (ent.name.startsWith(".")) continue;
      const r = rel ? rel + "/" + ent.name : ent.name;
      if (ent.isDirectory()) {
        folders.push(r);
        walk(r);
      } else if (ent.isFile() && ent.name.toLowerCase().endsWith(".md")) {
        notes.push({ path: r.slice(0, -3), body: readFileSync(path.join(VAULT_DIR, r), "utf-8") });
      }
    }
  };
  if (existsSync(VAULT_DIR)) walk("");
  return { notes, folders };
}

export function writeVaultNote(rel: string, body: string, previousRel?: string) {
  assertAdmin();
  const full = vaultPath(rel, ".md");
  if (!full) throw new Error("Jalur catatan tidak valid.");
  mkdirSync(path.dirname(full), { recursive: true });
  writeFileSync(full, body);
  if (previousRel && previousRel !== rel) {
    const old = vaultPath(previousRel, ".md");
    if (old && existsSync(old)) unlinkSync(old);
  }
}

export function deleteVaultNote(rel: string) {
  assertAdmin();
  const full = vaultPath(rel, ".md");
  if (full && existsSync(full)) unlinkSync(full);
}

export function createVaultFolder(rel: string) {
  assertAdmin();
  const full = vaultPath(rel);
  if (!full) throw new Error("Jalur folder tidak valid.");
  mkdirSync(full, { recursive: true });
}

/** Hapus folder KOSONG (rmdir menolak bila masih ada isinya). */
export function deleteVaultFolder(rel: string) {
  assertAdmin();
  const full = vaultPath(rel);
  if (!full) throw new Error("Jalur folder tidak valid.");
  rmdirSync(full);
}

// Kabar kemajuan (widget Daily Chores): private/activity.json = { snapshot, events }. Disusun server/activity.ts. Tidak pernah ke git/online.
export type ActivityEvent = { ts: string; kind: "reading" | "learning" | "writing"; text: string };
export type ActivityStore = { snapshot: unknown | null; events: ActivityEvent[] };

export function getActivityStore(): ActivityStore {
  return readPrivate<ActivityStore>("activity.json", { snapshot: null, events: [] });
}

export function writeActivityStore(data: ActivityStore) {
  writePrivate("activity.json", data);
}
