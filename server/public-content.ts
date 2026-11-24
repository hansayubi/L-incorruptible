import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { LANGS, type Lang, type Localized } from "../src/lib/i18n.ts";
import type { Article, Hobby, TimelineYear } from "../src/lib/types.ts";
import { assertAdmin } from "./guard.ts";

// Konten publik: ikut di-commit ke git dan tampil di website online.
// Dibaca oleh website lewat `import` JSON (src/lib/content.ts); di sini hanya ditulis.
const CONTENT_DIR = path.join(process.cwd(), "content");

export function writeTimeline(data: TimelineYear[]) {
  assertAdmin();
  writeFileSync(path.join(CONTENT_DIR, "timeline.json"), JSON.stringify(data, null, 2) + "\n");
}

// ---- Pencapaian timeline per entri (tombol di /timeline, mode admin) ----
type Entry = TimelineYear["entries"][number];
const TIMELINE_FILE = () => path.join(CONTENT_DIR, "timeline.json");

function readTimelineFile(): TimelineYear[] {
  try {
    return JSON.parse(readFileSync(TIMELINE_FILE(), "utf-8")) as TimelineYear[];
  } catch {
    return [];
  }
}

/** Entri bertanggal diurutkan menurut tanggal; yang tanpa tanggal di belakang (urutan aslinya dipertahankan). Tahun kosong dibuang. */
function writeTimelineFile(data: TimelineYear[]) {
  for (const y of data) {
    y.entries = y.entries
      .map((e, i) => ({ e, i }))
      .sort((p, q) => (p.e.date && q.e.date ? p.e.date.localeCompare(q.e.date) : p.e.date ? -1 : q.e.date ? 1 : 0) || p.i - q.i)
      .map((x) => x.e);
  }
  const out = data.filter((y) => y.entries.length > 0).sort((p, q) => p.year - q.year);
  writeFileSync(TIMELINE_FILE(), JSON.stringify(out, null, 2) + "\n");
}

function insert(data: TimelineYear[], year: number, entry: Entry) {
  const y = data.find((d) => d.year === year);
  if (y) y.entries.push(entry);
  else data.push({ year, entries: [entry] });
}

/** Tambah satu pencapaian ke tahun tertentu (tahun dibuat bila belum ada). */
export function addTimelineEntry(year: number, entry: Entry) {
  assertAdmin();
  const data = readTimelineFile();
  insert(data, year, entry);
  writeTimelineFile(data);
}

/** Ganti pencapaian ke-`index` di tahun `year`. Bila tanggal baru jatuh di tahun lain → entri PINDAH ke tahun itu. */
export function updateTimelineEntry(year: number, index: number, entry: Entry, newYear: number) {
  assertAdmin();
  const data = readTimelineFile();
  const y = data.find((d) => d.year === year);
  if (!y || !y.entries[index]) throw new Error("Pencapaian tidak ditemukan (mungkin sudah berubah). Muat ulang halaman.");
  y.entries.splice(index, 1);
  insert(data, newYear, entry);
  writeTimelineFile(data);
}

export function deleteTimelineEntry(year: number, index: number) {
  assertAdmin();
  const data = readTimelineFile();
  const y = data.find((d) => d.year === year);
  if (!y || !y.entries[index]) throw new Error("Pencapaian tidak ditemukan (mungkin sudah berubah). Muat ulang halaman.");
  y.entries.splice(index, 1);
  writeTimelineFile(data);
}

export type ReadingNotesFile = Record<string, { read: number[]; notes: Record<string, string> }>;

export function readReadingNotes(): ReadingNotesFile {
  try {
    return JSON.parse(readFileSync(path.join(CONTENT_DIR, "reading-notes.json"), "utf-8")) as ReadingNotesFile;
  } catch {
    return {};
  }
}

export function writeReadingNotes(data: ReadingNotesFile) {
  assertAdmin();
  writeFileSync(path.join(CONTENT_DIR, "reading-notes.json"), JSON.stringify(data, null, 2) + "\n");
}

// ---------- Tambah entri dari frontend (tombol "+" di halaman Reading & Writing, mode admin) ----------

export type NewEntryInput = {
  hobby: string; // slug hobi: "reading" | "writing"
  section: string; // judul bagian (en), mis. "The Socionics Reader"
  title: string;
  author: string;
  year?: number;
  source?: string; // URL sumber (wajib untuk tulisan orang lain)
  sourceLang: Lang;
  text: Partial<Record<Lang, string>>;
};

const slugify = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/, "");

const excerpt = (s: string) => {
  const flat = s.replace(/\s+/g, " ").trim();
  return flat.length > 280 ? flat.slice(0, 277).replace(/\s+\S*$/, "") + "…" : flat;
};

const BACK_LABEL = { en: "Back", id: "Kembali", fr: "Retour", ja: "戻る", shk: "Back" } satisfies Record<Lang, string>;

/** Buat artikel di content/articles.json + baris di bagian (layout list) hobbies.json. Mengembalikan slug artikel. */
export function addEntry(input: NewEntryInput): string {
  assertAdmin();
  const hobbiesFile = path.join(CONTENT_DIR, "hobbies.json");
  const articlesFile = path.join(CONTENT_DIR, "articles.json");
  const hobbies = JSON.parse(readFileSync(hobbiesFile, "utf-8")) as Hobby[];
  const articles = JSON.parse(readFileSync(articlesFile, "utf-8")) as Article[];

  const hobby = hobbies.find((h) => h.slug === input.hobby);
  if (!hobby || !["reading", "writing"].includes(hobby.slug)) throw new Error("Halaman tidak dikenal.");
  const heading = (h: Localized) => (typeof h === "string" ? h : h.en ?? "");
  const section = hobby.sections.find((s) => heading(s.heading) === input.section);
  if (!section || section.layout !== "list") throw new Error("Bagian tidak ditemukan (harus bertipe daftar).");

  const own = hobby.slug === "writing";
  if (!own && !/^https?:\/\//i.test(input.source ?? "")) throw new Error("Tulisan orang lain wajib punya URL sumber (http/https).");

  // paragraf per bahasa (dipisah baris kosong)
  const paras: Partial<Record<Lang, string[]>> = {};
  for (const l of LANGS) {
    const t = input.text[l]?.trim();
    if (t) paras[l] = t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  }
  const have = LANGS.filter((l) => paras[l]);
  if (have.length === 0) throw new Error("Isi teks minimal satu bahasa.");
  const sourceLang = paras[input.sourceLang] ? input.sourceLang : have[0];
  const count = Math.max(...have.map((l) => paras[l]!.length));
  const blocks = Array.from({ length: count }, (_, i) => {
    const p: Partial<Record<Lang, string>> = {};
    for (const l of have) if (paras[l]![i]) p[l] = paras[l]![i];
    return { p };
  });

  let slug = slugify(input.title) || "entri";
  const base = slug;
  for (let n = 2; articles.some((a) => a.slug === slug); n++) slug = `${base}-${n}`;

  const article: Article = {
    slug,
    kind: own ? "own" : "reprint",
    sourceLang,
    kicker: section.heading,
    back: { to: `/hobbies/${hobby.slug}`, label: BACK_LABEL },
    title: input.title,
    author: input.author,
    ...(input.year ? { year: input.year } : {}),
    ...(!own && input.source ? { source: { name: new URL(input.source).hostname.replace(/^www\./, ""), href: input.source } } : {}),
    sections: [{ blocks }],
  };
  articles.push(article);

  const body: Partial<Record<Lang, string>> = {};
  for (const l of have) body[l] = excerpt(paras[l]!.join(" "));
  section.entries.push({
    title: input.title,
    note: [input.author, input.year].filter(Boolean).join(" · "),
    to: `/articles/${slug}`,
    read: `/articles/${slug}`,
    ...(!own && input.source
      ? { credit: { author: input.author, source: article.source!.name, href: input.source, summary: true } }
      : {}),
    body,
  });

  writeFileSync(articlesFile, JSON.stringify(articles, null, 2) + "\n");
  writeFileSync(hobbiesFile, JSON.stringify(hobbies, null, 2) + "\n");
  return slug;
}
