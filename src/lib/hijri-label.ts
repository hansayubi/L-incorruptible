import type { Lang } from "./i18n";
import type { HDate } from "./hijri";

// Nama bulan Hijriah (Latin) untuk teks tanggal "4 Jumadil Akhir 1448 H" — dipakai kalender timeline & daftar mendatang.
// Bahasa Indonesia memakai ejaan baku; bahasa lain memakai transliterasi Inggris.
const HIJRI_ID = ["Muharam", "Safar", "Rabiul Awal", "Rabiul Akhir", "Jumadil Awal", "Jumadil Akhir", "Rajab", "Syakban", "Ramadan", "Syawal", "Zulkaidah", "Zulhijah"];
const HIJRI_EN = ["Muharram", "Safar", "Rabiʻ al-awwal", "Rabiʻ al-thani", "Jumada al-awwal", "Jumada al-thani", "Rajab", "Shaʻban", "Ramadan", "Shawwal", "Dhu al-Qadah", "Dhu al-Hijjah"];

export const hijriName = (lang: Lang, m: number): string => (lang === "id" ? HIJRI_ID : HIJRI_EN)[m - 1];
export const hijriFull = (lang: Lang, h: HDate): string => `${h.d} ${hijriName(lang, h.m)} ${h.y} H`;
