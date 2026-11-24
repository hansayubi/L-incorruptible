// Hitung mundur sisa waktu hidup (halaman /timeline): sampai 4 November 2067, tengah malam WIB (UTC+7).
// Selisih dihitung menurut KALENDER (tahun & bulan penuh dulu — hari terakhir bulan dijaga —, sisanya minggu · hari · jam · menit · detik),
// bukan pembagian rata 365 hari. Semua dalam "bingkai WIB": waktu dikali offset +7 jam lalu dibaca dengan getter UTC → sama di perangkat mana pun.
export const LIFE_END = { year: 2067, month: 11, day: 4 };
const WIB_OFFSET = 7 * 3_600_000;

export type Remaining = { years: number; months: number; weeks: number; days: number; hours: number; minutes: number; seconds: number };

/** Tambah `n` bulan ke tanggal UTC; hari dipotong ke akhir bulan tujuan (31 Jan + 1 bulan = 28/29 Feb). */
function addMonths(t: number, n: number): number {
  const d = new Date(t);
  const total = d.getUTCFullYear() * 12 + d.getUTCMonth() + n;
  const y = Math.floor(total / 12);
  const m = total % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d.getUTCDate(), last), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds());
}

export function remainingUntilEnd(nowMs: number): Remaining {
  const target = Date.UTC(LIFE_END.year, LIFE_END.month - 1, LIFE_END.day);
  let cur = nowMs + WIB_OFFSET;
  if (cur >= target) return { years: 0, months: 0, weeks: 0, days: 0, hours: 0, minutes: 0, seconds: 0 };

  // bulan penuh terbanyak yang masih ≤ target (dari selisih kasar, lalu dikoreksi)
  const a = new Date(cur);
  const b = new Date(target);
  let months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  while (months > 0 && addMonths(cur, months) > target) months--;
  cur = addMonths(cur, months);

  let rest = Math.floor((target - cur) / 1000);
  const days = Math.floor(rest / 86_400);
  rest -= days * 86_400;
  const hours = Math.floor(rest / 3_600);
  rest -= hours * 3_600;
  const minutes = Math.floor(rest / 60);
  return {
    years: Math.floor(months / 12),
    months: months % 12,
    weeks: Math.floor(days / 7),
    days: days % 7,
    hours,
    minutes,
    seconds: rest - minutes * 60,
  };
}
