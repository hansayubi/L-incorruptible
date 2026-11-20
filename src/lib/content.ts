import groupJson from "../../content/alayyubi-group.json";
import familyJson from "../../content/alayyubi.json";
import profileJson from "../../content/profile.json";
import hobbiesJson from "../../content/hobbies.json";
import learningJson from "../../content/learning.json";
import portfolioJson from "../../content/portfolio.json";
import certificatesJson from "../../content/certificates.json";
import articlesJson from "../../content/articles.json";
import hallOfFameJson from "../../content/hall-of-fame.json";
import holidaysJson from "../../content/holidays.json";
import timelineJson from "../../content/timeline.json";
import creditsJson from "../../content/credits.json";
import quranJson from "../../content/quran-surahs.json";
import readingNotesJson from "../../content/reading-notes.json";
import { DEFAULT_LANG, pick, type Localized } from "./i18n";
import type { Article, Hobby, HobbyEntry, Profile, TimelineYear } from "./types";

// Konten publik: ikut di-commit ke git, dibundel saat build, dan tampil di website online.
// Saat dev, menyimpan dari halaman admin menulis ulang file JSON → Vite memuat ulang otomatis.
const profile = profileJson as Profile;
const timeline = [...(timelineJson as TimelineYear[])].sort((a, b) => a.year - b.year);

export function getProfile(): Profile {
  return profile;
}

export function getTimeline(): TimelineYear[] {
  return timeline;
}

const hobbies = hobbiesJson as Hobby[];

export function getHobbies(): Hobby[] {
  return hobbies;
}

export function getHobby(slug: string | undefined): Hobby | undefined {
  return hobbies.find((h) => h.slug === slug);
}

// Artikel orang lain yang dimuat ulang (/articles/:slug), ditautkan dari The Socionics Reader di halaman Reading.
const articles = articlesJson as Article[];
export function getArticles(): Article[] {
  return articles;
}
/** Hari libur & perayaan Indonesia (kalender publik Google, scripts/fetch-holidays.mjs), urut tanggal. */
export type Holiday = { date: string; kind: "holiday" | "observance"; title: Localized };
const holidays = holidaysJson as Holiday[];
export function getHolidays(): Holiday[] {
  return holidays;
}

/** Halaman Kredit (/credits): semua yang dipinjam situs + pembuat & lisensinya (content/credits.json). */
export type CreditEntry = { name: Localized; by?: Localized; license?: Localized; href?: string; note?: Localized };
export type Credits = { intro: Localized; sections: { heading: Localized; pending?: boolean; entries: CreditEntry[] }[] };
export function getCredits(): Credits {
  return creditsJson as Credits;
}

/** Publikasi sendiri (kind "own" + category + date), terbaru di atas. */
export function getPublications(): Article[] {
  return articles
    .filter((a) => a.kind === "own" && a.category && a.date)
    .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}
export function getArticle(slug: string | undefined): Article | undefined {
  return articles.find((a) => a.slug === slug);
}

// Halaman Hall of Fame (/hall-of-fame): sorotan pencapaian, struktur Hobby. Tautan di bawah judul masthead.
const hallOfFamePage = hallOfFameJson as unknown as Hobby;
export function getHallOfFamePage(): Hobby {
  return hallOfFamePage;
}

// Halaman sertifikat (/certificates): ijazah & sertifikasi, struktur Hobby (layout gallery).
const certificatesPage = certificatesJson as unknown as Hobby;
export function getCertificatesPage(): Hobby {
  return certificatesPage;
}

// Halaman portofolio (/portfolio/:slug), satu per bidang; /portfolio = bidang pertama.
const portfolio = portfolioJson as unknown as Hobby[];
export function getPortfolios(): Hobby[] {
  return portfolio;
}
export function getPortfolio(slug: string | undefined): Hobby | undefined {
  return slug === undefined ? portfolio[0] : portfolio.find((h) => h.slug === slug);
}

/** Progres sebuah learning path dari bagian roadmap-nya: topik dicentang / semua topik, plus tahap yang sedang berjalan. */
export function learningProgress(slug: string): { pct: number; current?: HobbyEntry } | undefined {
  const roadmap = getLearningPage(slug)?.sections.find((s) => s.layout === "roadmap");
  if (!roadmap) return undefined;
  const status = (e: HobbyEntry) => {
    const topics = e.topics ?? [];
    const checked = topics.filter((tp) => tp.done).length;
    if (topics.length > 0 && checked === topics.length) return "done";
    if (checked > 0) return "progress";
    return e.status ?? "planned";
  };
  const all = roadmap.entries.flatMap((e) => e.topics ?? []);
  const pct = all.length ? Math.round((all.filter((tp) => tp.done).length / all.length) * 100) : 0;
  const current = roadmap.entries.find((e) => status(e) === "progress") ?? roadmap.entries.find((e) => status(e) === "planned");
  return { pct, current };
}

// Halaman belajar (/learning/:slug), struktur sama dengan halaman hobi.
const learning = learningJson as Hobby[];

export function getLearningPages(): Hobby[] {
  return learning;
}

export function getLearningPage(slug: string | undefined): Hobby | undefined {
  return learning.find((h) => h.slug === slug);
}

// Halaman Alayyubi Group (/alayyubi-group): content/alayyubi-group.json (struktur sama dengan halaman hobi).
// Bagian bertanda `fromProfile` diisi otomatis dari proyek komersial milik grup di profile.json,
// jadi usaha baru cukup ditambahkan di "Commercial Projects" halaman depan.
function venturesOf(org: string): HobbyEntry[] {
  const section = profile.projects.sections.find((s) => s.org && pick(s.org, DEFAULT_LANG) === org);
  if (!section) return [];
  return section.groups.flatMap((g) =>
    g.items.map((it) => ({ title: it.title, note: it.tagline, body: it.body, points: it.points })),
  );
}

const groupPage = groupJson as unknown as Hobby;

export function getGroupPage(): Hobby {
  return {
    ...groupPage,
    sections: groupPage.sections.map((s) => (s.fromProfile ? { ...s, entries: venturesOf(s.fromProfile) } : s)),
  };
}

// Halaman marga Alayyubi (/alayyubi): content/alayyubi.json (struktur sama dengan halaman hobi).
const familyPage = familyJson as unknown as Hobby;

export function getFamilyPage(): Hobby {
  return familyPage;
}

/** Daftar 114 surat Al-Qur'an (content/quran-surahs.json, dibuat scripts/fetch-quran.mjs). Teks ayat: public/quran/<n>.json. */
export type Surah = { n: number; ar: string; name: string; meaning: string; ayahs: number; place: "Makkiyah" | "Madaniyah" };
const surahs = quranJson as Surah[];
export function getSurahs(): Surah[] {
  return surahs;
}
export function getSurah(n: string | number | undefined): Surah | undefined {
  return surahs.find((s) => String(s.n) === String(n));
}

/** Catatan baca per buku (content/reading-notes.json, diedit di mode admin): bab yang sudah dibaca + intisari per bab. */
export type BookNotes = { read: number[]; notes: Record<string, string> };
const readingNotes = readingNotesJson as Record<string, BookNotes>;
/** Slug buku = judul (EN) huruf kecil bertanda hubung; dipakai di /books/:slug dan kunci reading-notes.json. */
export const bookSlug = (e: HobbyEntry): string =>
  pick(e.title, DEFAULT_LANG).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
/** Buku di rak (Reading, layout books) yang punya jumlah bab — masing-masing punya halaman /books/:slug. */
export function getBooks(): { slug: string; entry: HobbyEntry }[] {
  const reading = getHobby("reading");
  return (reading?.sections ?? [])
    .filter((s) => s.layout === "books")
    .flatMap((s) => s.entries)
    .filter((e) => e.chapters && !e.live)
    .map((entry) => ({ slug: bookSlug(entry), entry }));
}
export function getBook(slug: string | undefined) {
  return getBooks().find((b) => b.slug === slug);
}
export function getBookNotes(slug: string): BookNotes {
  return readingNotes[slug] ?? { read: [], notes: {} };
}
/** Bab dibaca untuk bar di rak: dari reading-notes.json bila ada, selain itu `chaptersRead` lama. */
export function bookChaptersRead(e: HobbyEntry): number | undefined {
  const n = readingNotes[bookSlug(e)];
  return n ? n.read.length : e.chaptersRead;
}
