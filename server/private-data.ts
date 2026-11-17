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
