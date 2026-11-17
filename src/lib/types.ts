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
  aliases: string[];
  location: Localized;
  headline: Localized;
  about: Localized;
  hobbies: Localized[];
  interests: Localized[];
  learning: Item[];
  workingOn: Item[];
  nextUp: Item[];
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
