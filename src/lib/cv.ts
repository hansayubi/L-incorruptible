import { asset } from "@/lib/asset";
import cvJson from "../../content/cv.json";
import { pick, type Lang, type Localized } from "./i18n";
import type { SocialPlatform } from "./social-icons";

// Data CV + halaman kontak (content/cv.json). Dipakai oleh preview di halaman /contact
// dan oleh generator PDF (src/lib/cv-pdf.ts) — keduanya membaca data yang sama.
//
// Bagian bersama: nama, kontak, pendidikan, bahasa.
// Per versi (`variants`): headline, ringkasan, pengalaman, proyek, keahlian.

export type CvContact = {
  email: string;
  phone?: string;
  /** Nomor WhatsApp format internasional tanpa + (mis. 6281234567890). */
  whatsapp?: string;
  linkedin?: string;
  portfolio?: string;
  location: Localized;
  openTo: Localized[];
  /** Akun media sosial (tombol logo + teks di halaman /contact; tidak masuk CV). */
  socials?: { platform: SocialPlatform; label: string; handle: string; url: string }[];
};

export type CvEntry = {
  role: Localized;
  org: Localized;
  place?: Localized;
  period: Localized;
  bullets: Localized[];
};

export type CvProject = { title: Localized; period?: Localized; bullets: Localized[] };

export type CvVariant = {
  id: string;
  /** false = belum siap: tombol unduh jadi "Not Ready Yet" dan PDF-nya tidak dibuat. Default true. */
  ready?: boolean;
  /** Nama versi di tab, mis. "HR Analytics". Versi EN juga dipakai di nama file PDF. */
  label: Localized;
  /** Portofolio khusus versi ini: kosong = pakai contact.portfolio, null = tanpa portofolio. */
  portfolio?: string | null;
  headline: Localized;
  summary: Localized;
  experience: CvEntry[];
  projects?: CvProject[];
  skills: { group: Localized; items: Localized }[];
};

export type Cv = {
  name: string;
  contact: CvContact;
  education: { degree: Localized; school: string; period: Localized; notes?: Localized[] }[];
  languages: { name: Localized; level: Localized }[];
  variants: CvVariant[];
};

export const cv = cvJson as Cv;
export const CV_VARIANTS = cv.variants;

export const isCvReady = (v: CvVariant) => v.ready !== false;

/** Versi yang dibuka pertama kali: versi siap pertama (atau versi pertama bila belum ada yang siap). */
export const DEFAULT_CV_VARIANT = CV_VARIANTS.find(isCvReady) ?? CV_VARIANTS[0];

export function cvVariant(id: string): CvVariant {
  return CV_VARIANTS.find((v) => v.id === id) ?? DEFAULT_CV_VARIANT;
}

// CV tersedia dalam EN & ID. Website berbahasa FR → CV EN.
export const CV_LANGS = ["en", "id"] as const;
export type CvLang = (typeof CV_LANGS)[number];
export const cvLangFor = (lang: Lang): CvLang => (lang === "id" ? "id" : "en");

export const CV_LANG_NAMES: Record<CvLang, string> = { en: "English", id: "Bahasa Indonesia" };

type HeadingKey = "summary" | "experience" | "projects" | "education" | "skills" | "languages";

// Judul bagian memakai istilah standar yang dikenali sistem ATS.
export const CV_HEADINGS: Record<CvLang, Record<HeadingKey, string>> = {
  en: {
    summary: "Summary",
    experience: "Work Experience",
    projects: "Projects",
    education: "Education",
    skills: "Skills",
    languages: "Languages",
  },
  id: {
    summary: "Ringkasan",
    experience: "Pengalaman Kerja",
    projects: "Proyek",
    education: "Pendidikan",
    skills: "Keahlian",
    languages: "Bahasa",
  },
};

export const cvText = (v: Localized | undefined, lang: CvLang) => pick(v, lang);

/** True bila nilainya masih placeholder "[...]" yang belum diisi. */
export const isPlaceholder = (text?: string) => !!text && /^\[[^\]]+\]$/.test(text.trim());

/** Portofolio yang dipakai suatu versi CV (bisa beda per versi, null = tidak ada). */
export const cvPortfolio = (variant: CvVariant) =>
  variant.portfolio === undefined ? cv.contact.portfolio : (variant.portfolio ?? undefined);

/** Baris kontak di kepala CV: lokasi | email | telepon | LinkedIn | portofolio. */
export function cvContactLine(lang: CvLang, variant: CvVariant): string[] {
  const c = cv.contact;
  return [cvText(c.location, lang), c.email, c.phone, c.linkedin, cvPortfolio(variant)].filter(
    (s): s is string => !!s && s.trim() !== "",
  );
}

const slug = (s: string) => s.trim().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");

/** Nama file PDF, mis. "Nurhanif-Shiddiq-Agustian-Ayubinata-CV-HR-Analytics-EN.pdf". */
export function cvFileName(variant: CvVariant, lang: CvLang): string {
  return `${slug(cv.name)}-CV-${slug(pick(variant.label, "en"))}-${lang.toUpperCase()}.pdf`;
}

/** URL PDF yang bisa diunduh (dibuat saat build; saat dev dilayani langsung oleh Vite). */
export const cvUrl = (variant: CvVariant, lang: CvLang) => asset(`/cv/${cvFileName(variant, lang)}`);

/** Semua kombinasi versi × bahasa yang dibuatkan PDF-nya (hanya versi yang sudah siap). */
export function cvFiles(): { variant: CvVariant; lang: CvLang; file: string }[] {
  return CV_VARIANTS.filter(isCvReady).flatMap((variant) =>
    CV_LANGS.map((lang) => ({ variant, lang, file: cvFileName(variant, lang) })),
  );
}
