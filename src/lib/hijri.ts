import { getHolidays } from "./content";
import type { Localized } from "./i18n";

// Kalender Hijriah untuk halaman /calendar (tab "التَّقْوِيم الهِجْرِي") dan kartu Surat Pengumuman.
//
// Dasar: kalender Umm al-Qura (Intl, "islamic-umalqura"). Penetapan resmi Indonesia (sidang isbat / SKB) sering berbeda
// sehari, jadi tiap bulan Hijriah bisa digeser k hari: bila content/holidays.json (kalender publik Hari Libur di Indonesia)
// memuat tanggal resmi sebuah hari besar (1 Ramadan, Idul Fitri, Idul Adha, 1 Muharram, Isra Mikraj, Maulid), selisihnya
// dengan Umm al-Qura menjadi geseran bulan itu. Tahun tanpa data resmi → murni Umm al-Qura.
//
// Semua tanggal = tengah malam UTC dari tanggal WIB (sama dengan CalendarPage & agenda.ts).

const DAY = 86_400_000;
export type HDate = { y: number; m: number; d: number };

const UQ = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", { timeZone: "UTC", year: "numeric", month: "numeric", day: "numeric" });
const uqCache = new Map<number, HDate>();

/** Tanggal Umm al-Qura murni dari tengah malam UTC. */
function uq(t: number): HDate {
  const hit = uqCache.get(t);
  if (hit) return hit;
  const p = UQ.formatToParts(t);
  const n = (type: string) => Number(p.find((x) => x.type === type)?.value);
  const r = { y: n("year"), m: n("month"), d: n("day") };
  uqCache.set(t, r);
  return r;
}

/** Tanggal Masehi (tengah malam UTC) untuk tanggal Umm al-Qura murni. */
function uqToTime(y: number, m: number, d: number): number {
  // perkiraan dari epoch Hijriah (16 Juli 622 M, Julian ≈ 19 Juli 622 Gregorian), lalu dikoreksi
  let t = Date.UTC(622, 6, 19) + Math.round((y - 1) * 354.36707 + (m - 1) * 29.530589 + (d - 1)) * DAY;
  for (let i = 0; i < 12; i++) {
    const p = uq(t);
    const diff = (y - p.y) * 354 + (m - p.m) * 29.5 + (d - p.d);
    if (p.y === y && p.m === m && p.d === d) return t;
    t += Math.round(diff || Math.sign(diff)) * DAY || DAY;
  }
  // cadangan: cari di sekitar ±3 hari
  for (let k = -3; k <= 3; k++) {
    const p = uq(t + k * DAY);
    if (p.y === y && p.m === m && p.d === d) return t + k * DAY;
  }
  return t;
}

// ── Geseran per bulan dari tanggal resmi Indonesia ──
const keyYM = (y: number, m: number) => y * 12 + (m - 1);
const ANCHORS: { re: RegExp; m: number; d: number; holidayOnly?: boolean }[] = [
  { re: /^1 Ramadan/i, m: 9, d: 1 },
  { re: /^Hari Idul Fitri/i, m: 10, d: 1 },
  { re: /^Idul Adha/i, m: 12, d: 10 },
  { re: /Muharr?am/i, m: 1, d: 1, holidayOnly: true },
  { re: /^Isra Mi.?raj/i, m: 7, d: 27 },
  { re: /^Maulid/i, m: 3, d: 12 },
];
/** Geseran resmi yang terbaca dari holidays.json: indeks bulan → k hari (tanggal Indonesia = Umm al-Qura + k). */
const ANCHORED = (() => {
  const map = new Map<number, number>();
  for (const h of getHolidays()) {
    const title = typeof h.title === "string" ? h.title : (h.title.id ?? h.title.en ?? "");
    const a = ANCHORS.find((x) => x.re.test(title) && (!x.holidayOnly || h.kind === "holiday"));
    if (!a) continue;
    const [y, mo, d] = h.date.split("-").map(Number);
    const t = Date.UTC(y, mo - 1, d);
    for (let k = -2; k <= 2; k++) {
      const p = uq(t - k * DAY);
      if (p.m === a.m && p.d === a.d) {
        if (!map.has(keyYM(p.y, a.m))) map.set(keyYM(p.y, a.m), k);
        break;
      }
    }
  }
  return map;
})();

const uqStart = (i: number) => uqToTime(Math.floor(i / 12), (i % 12) + 1, 1);
const uqLen = (i: number) => Math.round((uqStart(i + 1) - uqStart(i)) / DAY);

/**
 * Geseran tiap bulan (indeks y*12+m−1). Bulan tanpa data resmi mewarisi geseran bulan sebelumnya. Saat geseran berubah
 * di bulan resmi (selisih δ), perubahan itu "diserap" oleh satu bulan di depannya yang panjangnya tetap 29–30 hari
 * setelah ditambah δ — supaya tidak ada bulan 28 atau 31 hari. Sesudah data resmi terakhir: kembali ke Umm al-Qura
 * di awal tahun Hijriah berikutnya (diserap dengan cara yang sama).
 */
const SHIFT = (() => {
  const shift = new Map<number, number>();
  if (!ANCHORED.size) return shift;
  const keys = [...ANCHORED.keys()].sort((a, b) => a - b);
  const anchors = new Map(ANCHORED);
  const lastYear = Math.floor(keys[keys.length - 1] / 12);
  anchors.set((lastYear + 1) * 12, 0); // 1 Muharram tahun sesudahnya: kembali ke Umm al-Qura
  const first = Math.floor(keys[0] / 12) * 12 - 12;
  const last = (lastYear + 2) * 12;
  let runStart = first; // bulan pertama yang boleh menyerap perubahan
  let k = 0;
  for (let i = first; i < last; i++) {
    const a = anchors.get(i);
    if (a !== undefined && a !== k) {
      const delta = a - k;
      // cari j (runStart < j ≤ i): bulan j..i−1 ikut geseran baru, bulan j−1 berubah panjang δ
      const fits = (x: number) => uqLen(x - 1) + delta >= 29 && uqLen(x - 1) + delta <= 30;
      let j = i;
      while (j > runStart && !fits(j)) j--;
      // Tidak ada yang muat (dua tanggal resmi saling bertentangan, biasanya salah satunya "belum pasti"):
      // mundur melewati tanggal resmi sebelumnya (maks. 4 bulan) — tanggal itu ikut bergeser sehari.
      if (!fits(j)) {
        let j2 = runStart - 1;
        while (j2 > runStart - 5 && !fits(j2)) j2--;
        if (fits(j2)) j = j2;
      }
      for (let x = j; x < i; x++) shift.set(x, a);
      k = a;
    }
    shift.set(i, k);
    if (a !== undefined) runStart = i + 1;
  }
  return shift;
})();
const shiftOf = (i: number) => SHIFT.get(i) ?? 0;

const startCache = new Map<number, number>();
/** Tengah malam UTC tanggal 1 bulan Hijriah (versi Indonesia) berindeks i. */
function monthStartIdx(i: number): number {
  let s = startCache.get(i);
  if (s === undefined) {
    s = uqStart(i) + shiftOf(i) * DAY;
    startCache.set(i, s);
  }
  return s;
}

/** Tanggal Hijriah (versi Indonesia bila ada penetapan resmi) dari tengah malam UTC. */
export function toHijri(t: number): HDate {
  const p0 = uq(t);
  let i = keyYM(p0.y, p0.m);
  // geseran hanya beberapa hari → bulan sebenarnya paling jauh satu bulan dari bulan Umm al-Qura
  while (t < monthStartIdx(i)) i--;
  while (t >= monthStartIdx(i + 1)) i++;
  return { y: Math.floor(i / 12), m: (i % 12) + 1, d: Math.round((t - monthStartIdx(i)) / DAY) + 1 };
}

/** Tengah malam UTC untuk tanggal Hijriah (versi Indonesia bila ada). Bulan boleh di luar 1–12 (dinormalkan). */
export function fromHijri(y: number, m: number, d: number): number {
  return monthStartIdx(keyYM(y, 1) + (m - 1)) + (d - 1) * DAY;
}

export const hijriMonthStart = (y: number, m: number) => fromHijri(y, m, 1);
export const hijriMonthLength = (y: number, m: number) => Math.round((fromHijri(y, m + 1, 1) - fromHijri(y, m, 1)) / DAY);

// ── Teks Arab ──
export const AR_MONTHS = [
  "مُحَرَّم",
  "صَفَر",
  "رَبِيع الأَوَّل",
  "رَبِيع الآخِر",
  "جُمَادَى الأُولَى",
  "جُمَادَى الآخِرَة",
  "رَجَب",
  "شَعْبَان",
  "رَمَضَان",
  "شَوَّال",
  "ذُو القَعْدَة",
  "ذُو الحِجَّة",
];
/** Senin = 0 */
export const AR_WEEKDAYS = ["الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"];
export const AR_WEEKDAYS_NARROW = ["ن", "ث", "ر", "خ", "ج", "س", "ح"];
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
export const arNum = (n: number) => String(n).replace(/\d/g, (c) => AR_DIGITS[Number(c)]);
export const arYear = (y: number) => `${arNum(y)} هـ`;
export const arDate = (h: HDate) => `${arNum(h.d)} ${AR_MONTHS[h.m - 1]} ${arYear(h.y)}`;

// ── Hari besar Islam ──
export type IslamicEvent = {
  id: string;
  m: number;
  d: number;
  ar: string;
  title: Localized;
  /** hari raya & Ramadan: hitung mundur selalu ditampilkan */
  major?: boolean;
  /** hari libur nasional di Indonesia */
  holiday?: boolean;
};

const L = (en: string, id: string, fr: string, ja: string, shk: string): Localized => ({ en, id, fr, ja, shk });

export const ISLAMIC_EVENTS: IslamicEvent[] = [
  { id: "new-year", m: 1, d: 1, ar: "رَأْس السَّنَة الهِجْرِيَّة", holiday: true, title: L("Islamic New Year", "Tahun Baru Islam (1 Muharram)", "Nouvel An islamique", "イスラム暦新年", "The Islamic New Year") },
  { id: "ashura", m: 1, d: 10, ar: "يَوْم عَاشُورَاء", title: L("Day of Ashura", "Hari Asyura", "Jour d’Achoura", "アーシューラー", "The Day of Ashura") },
  { id: "mawlid", m: 3, d: 12, ar: "المَوْلِد النَّبَوِي", holiday: true, title: L("Mawlid of the Prophet", "Maulid Nabi Muhammad", "Mawlid du Prophète", "預言者生誕祭", "The Mawlid of the Prophet") },
  { id: "isra-miraj", m: 7, d: 27, ar: "الإِسْرَاء وَالمِعْرَاج", holiday: true, title: L("Isra’ and Mi‘raj", "Isra Mikraj", "Isra et Mi‘raj", "イスラー・ミウラージュ", "The Isra’ and Mi‘raj") },
  { id: "nisfu-shaban", m: 8, d: 15, ar: "نِصْف شَعْبَان", title: L("Mid-Sha‘ban", "Nisfu Syakban", "Mi-Cha‘bane", "シャアバーン月半ば", "The Middle of Sha‘ban") },
  { id: "ramadan", m: 9, d: 1, ar: "أَوَّل رَمَضَان", major: true, title: L("First day of Ramadan", "Awal Ramadan", "Premier jour du Ramadan", "ラマダーン開始", "The First Day of Ramadan") },
  { id: "nuzul", m: 9, d: 17, ar: "نُزُول القُرْآن", title: L("Revelation of the Qur’an", "Nuzulul Quran", "Révélation du Coran", "クルアーン啓示の日", "The Descent of the Qur’an") },
  { id: "last-ten", m: 9, d: 21, ar: "العَشْر الأَوَاخِر", title: L("Last ten nights of Ramadan", "Sepuluh malam terakhir Ramadan", "Dix dernières nuits du Ramadan", "ラマダーン最後の十夜", "The last ten nights of Ramadan") },
  { id: "eid-fitr", m: 10, d: 1, ar: "عِيد الفِطْر", major: true, holiday: true, title: L("Eid al-Fitr", "Idul Fitri", "Aïd al-Fitr", "イード・アル＝フィトル", "Eid al-Fitr") },
  { id: "arafah", m: 12, d: 9, ar: "يَوْم عَرَفَة", title: L("Day of Arafah", "Hari Arafah", "Jour d’Arafat", "アラファの日", "The Day of Arafah") },
  { id: "eid-adha", m: 12, d: 10, ar: "عِيد الأَضْحَى", major: true, holiday: true, title: L("Eid al-Adha", "Idul Adha", "Aïd al-Adha", "イード・アル＝アドハー", "Eid al-Adha") },
  { id: "tashriq", m: 12, d: 11, ar: "أَيَّام التَّشْرِيق", title: L("Days of Tashriq (11–13)", "Hari Tasyrik (11–13)", "Jours de Tachrik (11–13)", "タシュリークの日（11〜13日）", "The Days of Tashriq (11–13)") },
];

export type EventOccurrence = { ev: IslamicEvent; t: number; h: HDate };

/** Semua hari besar Islam yang jatuh dalam [from, to) (tengah malam UTC). */
/**
 * Tanggal sebuah hari besar di tahun Hijriah y. Bila hari itu sendiri punya tanggal RESMI Indonesia (hari patokan di
 * holidays.json), tanggal resmi itu yang dipakai apa adanya — walau kalender bulanan terpaksa sedikit berbeda karena dua
 * tanggal resmi yang masih "belum pasti" saling bertentangan.
 */
function eventTime(y: number, ev: IslamicEvent): number {
  const official = ANCHORS.some((a) => a.m === ev.m && a.d === ev.d) ? ANCHORED.get(keyYM(y, ev.m)) : undefined;
  return official !== undefined ? uqToTime(y, ev.m, ev.d) + official * DAY : fromHijri(y, ev.m, ev.d);
}

export function islamicEventsBetween(from: number, to: number): EventOccurrence[] {
  const out: EventOccurrence[] = [];
  const y0 = toHijri(from).y;
  const y1 = toHijri(to - DAY).y;
  for (let y = y0; y <= y1; y++) {
    for (const ev of ISLAMIC_EVENTS) {
      const t = eventTime(y, ev);
      if (t >= from && t < to) out.push({ ev, t, h: { y, m: ev.m, d: ev.d } });
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

/** Kejadian berikutnya (hari ini atau sesudahnya) dari sebuah hari besar. */
export function nextOccurrence(ev: IslamicEvent, today: number): EventOccurrence {
  const y = toHijri(today).y;
  for (let yy = y; yy <= y + 2; yy++) {
    const t = eventTime(yy, ev);
    if (t >= today) return { ev, t, h: { y: yy, m: ev.m, d: ev.d } };
  }
  const t = eventTime(y + 1, ev);
  return { ev, t, h: { y: y + 1, m: ev.m, d: ev.d } };
}

/** Apakah tanggal Hijriah mengikuti penetapan resmi Indonesia (ada geseran tercatat) untuk bulan itu. */
export const hasOfficialDate = (y: number, m: number) => ANCHORED.has(keyYM(y, m));
