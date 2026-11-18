// Mengambil hari libur & perayaan Indonesia dari kalender PUBLIK Google (versi Indonesia + Inggris)
// lalu menulis content/holidays.json untuk panel "Surat Pengumuman" di halaman depan.
// Jalankan sesekali (mis. awal tahun): node scripts/fetch-holidays.mjs
// Hanya kalender publik "Hari Libur di Indonesia" — kalender pribadi TIDAK pernah dibaca di sini.
import { writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const FROM = "20260101";
const TO = "20280101";
const url = (lang) =>
  `https://calendar.google.com/calendar/ical/${lang}.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics`;

async function load(lang) {
  const res = await fetch(url(lang));
  if (!res.ok) throw new Error(`${lang}: HTTP ${res.status}`);
  const text = (await res.text()).replace(/\r?\n[ \t]/g, "");
  return text
    .split("BEGIN:VEVENT")
    .slice(1)
    .map((b) => ({
      uid: (b.match(/\nUID:(.*)/) || [])[1]?.trim(),
      date: (b.match(/DTSTART[^:]*:(\d{8})/) || [])[1],
      title: (b.match(/\nSUMMARY:(.*)/) || [])[1]?.trim().replace(/\\,/g, ","),
      desc: (b.match(/\nDESCRIPTION:(.*)/) || [])[1] ?? "",
    }))
    .filter((e) => e.date && e.date >= FROM && e.date < TO);
}

const [id, en] = await Promise.all([load("id"), load("en")]);
const enByKey = new Map(en.map((e) => [e.uid ?? e.date, e]));
const iso = (d) => `${d.slice(0, 4)}-${d.slice(4, 6)}-${d.slice(6, 8)}`;
const out = id
  .map((e) => {
    const twin = enByKey.get(e.uid) ?? en.find((x) => x.date === e.date);
    return {
      date: iso(e.date),
      // "Hari libur nasional" = libur resmi; selain itu (mis. "Perayaan") = perayaan/peringatan
      kind: /hari libur nasional/i.test(e.desc) ? "holiday" : "observance",
      title: { id: e.title, en: twin?.title ?? e.title },
    };
  })
  .sort((a, b) => a.date.localeCompare(b.date));

await writeFile(path.join(root, "content/holidays.json"), JSON.stringify(out, null, 2) + "\n");
console.log(`content/holidays.json: ${out.length} entri (${FROM}–${TO})`);
