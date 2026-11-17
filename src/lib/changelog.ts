import changelogJson from "../../content/changelog.json";
import { toRoman } from "./format";
import type { Lang, Localized } from "./i18n";

// Catatan Edisi (patch notes ala surat kabar).
// Setiap pembaruan website = satu nomor baru (`number` +1). `volume` naik hanya saat perombakan besar
// (nomor kembali ke 1). Edisi terbaru tampil di masthead: "Vol. I · No. III".
export type Issue = {
  volume: number;
  number: number;
  /** YYYY-MM-DD */
  date: string;
  headline: Localized;
  items: Localized[];
};

const issues = [...(changelogJson as Issue[])].sort((a, b) => b.volume - a.volume || b.number - a.number);

/** Terbaru lebih dulu. */
export function getChangelog(): Issue[] {
  return issues;
}

export function latestIssue(): Issue | undefined {
  return issues[0];
}

export function issueLabel(issue: Pick<Issue, "volume" | "number">): string {
  return `Vol. ${toRoman(issue.volume)} · No. ${toRoman(issue.number)}`;
}

const DATE_LOCALE: Record<Lang, string> = { en: "en-GB", id: "id-ID", fr: "fr-FR", ja: "ja-JP", shk: "en-GB" };

/** Tanggal panjang sesuai bahasa. Zona waktu UTC → hasil sama di server (prerender) & browser. */
export function formatIssueDate(date: string, lang: Lang): string {
  const d = new Date(`${date}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return date;
  return new Intl.DateTimeFormat(DATE_LOCALE[lang], { dateStyle: "long", timeZone: "UTC" }).format(d);
}
