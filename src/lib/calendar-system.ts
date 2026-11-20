import { useMemo } from "react";
import {
  AR_MONTHS,
  AR_WEEKDAYS,
  AR_WEEKDAYS_NARROW,
  arDate,
  arNum,
  arYear,
  fromHijri,
  hijriMonthLength,
  hijriMonthStart,
  toHijri,
} from "./hijri";
import { LANG_HTML, type Lang } from "./i18n";

// Adaptor sistem kalender + helper tanggal, dipakai bersama /calendar dan Habit Tracker (/habits).
// Semua tanggal = tengah malam UTC (Date.UTC) + formatter timeZone "UTC" → bebas zona perangkat.

export type SystemId = "gregorian" | "hijri";

export const DAY = 86_400_000;
export const utc = (y: number, m: number, d: number) => Date.UTC(y, m, d);
export const parts = (t: number) => {
  const x = new Date(t);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), dow: (x.getUTCDay() + 6) % 7 }; // Senin = 0
};
export const startOfWeek = (t: number) => t - parts(t).dow * DAY;

function locale(lang: Lang) {
  return LANG_HTML[lang] === "en" ? "en-GB" : LANG_HTML[lang];
}

/** Adaptor sistem kalender: semua tampilan memakai ini, jadi Masehi & Hijriah berbagi tata letak yang sama. */
export type CalSystem = {
  id: SystemId;
  /** teks Arab (kanan-ke-kiri, huruf Amiri) */
  arabic: boolean;
  /** identitas bulan yang memuat t (tahun, bulan 1-based) */
  ym: (t: number) => { y: number; m: number };
  monthStart: (y: number, m: number) => number;
  /** geser n bulan dari t, tanggal dipertahankan sebisanya */
  addMonths: (t: number, n: number) => number;
  /** angka tanggal di sel */
  dayNum: (t: number) => string;
  /** keterangan kecil (Hijriah: tanggal Masehi), null bila tidak ada */
  sub: (t: number) => string | null;
  monthName: (y: number, m: number) => string;
  monthTitle: (t: number) => string;
  yearTitle: (t: number) => string;
  dayTitle: (t: number) => string;
  rangeTitle: (a: number, b: number) => string;
  wdShort: (t: number) => string;
  wdNarrow: (t: number) => string;
  /** hari libur pekan (diberi warna): Masehi Sabtu–Minggu, Hijriah Jumat */
  isRest: (dow: number) => boolean;
};

export function useSystem(id: SystemId, lang: Lang): CalSystem {
  return useMemo(() => {
    const loc = locale(lang);
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...o });
    const gShort = f({ day: "numeric", month: "short" });
    if (id === "gregorian") {
      const monthYear = f({ month: "long", year: "numeric" });
      const monthName = f({ month: "long" });
      const dayLong = f({ weekday: "long", day: "numeric", month: "long", year: "numeric" });
      const range = f({ day: "numeric", month: "long", year: "numeric" });
      const wdShort = f({ weekday: "short" });
      const wdNarrow = f({ weekday: "narrow" });
      return {
        id,
        arabic: false,
        ym: (t) => ({ y: parts(t).y, m: parts(t).m + 1 }),
        monthStart: (y, m) => utc(y, m - 1, 1),
        addMonths: (t, n) => {
          const p = parts(t);
          const last = new Date(Date.UTC(p.y, p.m + n + 1, 0)).getUTCDate();
          return utc(p.y, p.m + n, Math.min(p.d, last));
        },
        dayNum: (t) => String(parts(t).d),
        sub: () => null,
        monthName: (y, m) => monthName.format(utc(y, m - 1, 1)),
        monthTitle: (t) => monthYear.format(t),
        yearTitle: (t) => String(parts(t).y),
        dayTitle: (t) => dayLong.format(t),
        rangeTitle: (a, b) => range.formatRange(a, b),
        wdShort: (t) => wdShort.format(t),
        wdNarrow: (t) => wdNarrow.format(t),
        isRest: (dow) => dow > 4,
      };
    }
    const h = toHijri;
    return {
      id,
      arabic: true,
      ym: (t) => ({ y: h(t).y, m: h(t).m }),
      monthStart: hijriMonthStart,
      addMonths: (t, n) => {
        const p = h(t);
        const target = fromHijri(p.y, p.m + n, 1);
        const q = h(target);
        return fromHijri(q.y, q.m, Math.min(p.d, hijriMonthLength(q.y, q.m)));
      },
      dayNum: (t) => arNum(h(t).d),
      sub: (t) => gShort.format(t),
      monthName: (_y, m) => AR_MONTHS[m - 1],
      monthTitle: (t) => `${AR_MONTHS[h(t).m - 1]} ${arYear(h(t).y)}`,
      yearTitle: (t) => arYear(h(t).y),
      dayTitle: (t) => `${AR_WEEKDAYS[parts(t).dow]}، ${arDate(h(t))}`,
      rangeTitle: (a, b) => {
        const x = h(a);
        const y = h(b);
        return x.m === y.m && x.y === y.y
          ? `${arNum(x.d)}–${arNum(y.d)} ${AR_MONTHS[x.m - 1]} ${arYear(x.y)}`
          : `${arDate(x)} – ${arDate(y)}`;
      },
      wdShort: (t) => AR_WEEKDAYS[parts(t).dow],
      wdNarrow: (t) => AR_WEEKDAYS_NARROW[parts(t).dow],
      isRest: (dow) => dow === 4,
    };
  }, [id, lang]);
}

/** 6 minggu (42 hari) yang mencakup bulan (sistem kalender aktif) berisi `t`, mulai Senin. */
export function monthGrid(sys: CalSystem, t: number) {
  const { y, m } = sys.ym(t);
  const start = startOfWeek(sys.monthStart(y, m));
  return Array.from({ length: 42 }, (_, i) => start + i * DAY);
}
