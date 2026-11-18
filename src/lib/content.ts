import groupJson from "../../content/alayyubi-group.json";
import familyJson from "../../content/alayyubi.json";
import profileJson from "../../content/profile.json";
import hobbiesJson from "../../content/hobbies.json";
import learningJson from "../../content/learning.json";
import portfolioJson from "../../content/portfolio.json";
import certificatesJson from "../../content/certificates.json";
import articlesJson from "../../content/articles.json";
import hallOfFameJson from "../../content/hall-of-fame.json";
import timelineJson from "../../content/timeline.json";
import { DEFAULT_LANG, pick } from "./i18n";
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
