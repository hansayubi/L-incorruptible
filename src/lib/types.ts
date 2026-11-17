import type { Localized } from "./i18n";

export type Item = { title: Localized; note?: Localized };

export type Profile = {
  masthead: string;
  motto: Localized;
  name: string;
  /** Bagian dari `name` yang ditulis dengan huruf tulisan tangan (opsional). */
  nameScript?: string;
  /** Tahun website pertama terbit, untuk baris copyright. */
  since: number;
  /** Pengaturan timeline horizontal di halaman /timeline. */
  timeline: {
    /** Rentang tahun (inklusif): satu titik per tahun. */
    start: number;
    end: number;
    /** Tahun lahir → diberi bendera. */
    birthYear?: number;
    /** Jumlah pencapaian minimal dalam setahun agar titiknya jadi bintang kuning. */
    starMin: number;
  };
  aliases: string[];
  location: Localized;
  headline: Localized;
  /** Path foto profil di folder public/ (mis. "/foto-hans.jpg"). Kosong = placeholder. */
  photo?: string;
  about: Localized;
  hobbies: Localized[];
  interests: Localized[];
  learning: Item[];
  nextUp: Item[];
  projects: Projects;
};

/** Section "Proyek yang Sedang Berjalan" (berita singkat di halaman depan). */
export type Projects = {
  /** Diisi manual, mis. "November 2026" — bukan tanggal otomatis. */
  updated: Localized;
  items: Project[];
};

export type Project = {
  title: Localized;
  body: Localized;
  /** Sub-poin opsional: judul tebal + penjelasan. */
  points?: { title: Localized; body: Localized }[];
};

export type TimelineEntry = { title: Localized; description: Localized };
export type TimelineYear = { year: number; entries: TimelineEntry[] };

export type JournalEntry = {
  id: string;
  date: string; // YYYY-MM-DD
  title: string;
  body: string;
};

export type ActionResult = { ok: boolean; message: string };
