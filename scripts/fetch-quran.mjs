// Mengunduh teks Al-Qur'an (Uthmani, Tanzil) + terjemahan EN (Saheeh International) & ID (Kemenag RI) lewat api.alquran.cloud.
// Hasil: content/quran-surahs.json (daftar 114 surat) + public/quran/<n>.json (a = Arab, en, id). Jalankan: node scripts/fetch-quran.mjs
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const get = async (ed) => (await (await fetch(`https://api.alquran.cloud/v1/quran/${ed}`)).json()).data.surahs;
const [ar, en, id] = await Promise.all([get("quran-uthmani"), get("en.sahih"), get("id.indonesian")]);
const BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";
const clean = (s) => s.replace(/^\uFEFF/, "").trim();
const norm = (s) => s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/[ٱأإآ]/g, "ا").replace(/ٰ/g, "");

await mkdir(path.join(root, "public/quran"), { recursive: true });
const meta = [];
let total = 0;
for (let i = 0; i < 114; i++) {
  const n = ar[i].number;
  let a = ar[i].ayahs.map((x) => clean(x.text));
  // Sumber menempelkan basmalah di ayat 1 tiap surat (kecuali Al-Fatihah & At-Taubah) → dibuang; basmalah ditampilkan terpisah.
  if (n !== 1 && n !== 9) {
    const b = norm(BASMALA).split(" ").length;
    const words = a[0].split(/\s+/);
    if (norm(words.slice(0, b).join(" ")) !== norm(BASMALA)) throw new Error("basmalah tidak ditemukan di surat " + n);
    a[0] = words.slice(b).join(" ");
  }
  const e = en[i].ayahs.map((x) => clean(x.text));
  const d = id[i].ayahs.map((x) => clean(x.text));
  if (a.length !== e.length || a.length !== d.length) throw new Error("jumlah ayat beda di surat " + n);
  total += a.length;
  await writeFile(path.join(root, "public/quran", `${n}.json`), JSON.stringify({ a, en: e, id: d }));
  meta.push({
    n,
    ar: ar[i].name.replace(/^سُورَةُ\s*/, ""),
    name: ar[i].englishName,
    meaning: ar[i].englishNameTranslation,
    ayahs: a.length,
    place: ar[i].revelationType === "Meccan" ? "Makkiyah" : "Madaniyah",
  });
}
if (total !== 6236) throw new Error("total ayat " + total);
await writeFile(path.join(root, "content/quran-surahs.json"), JSON.stringify(meta, null, 1));
console.log("OK 114 surat,", total, "ayat");
