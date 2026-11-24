import type { TimelineEntry, TimelineYear } from "./types";

// Ringkasan "Planning" (ke depan) & "Event" (ke belakang) di bawah legenda /timeline (TimelineGlance.tsx). Memakai tanggal asli
// tiap catatan; tiap item masuk TEPAT SATU rentang, dihitung dari "hari ini" (WIB):
//   ke depan ("ahead", Planning):  week = hari ini … +7 hari · month = setelah itu … +1 bulan · year = setelah itu … +12 bulan
//   ke belakang ("ago", Event):    week = −7 hari … hari ini · month = sebelum itu … −1 bulan · year = sebelum itu … −12 bulan
// Lebih jauh dari setahun / tanpa tanggal / di arah yang salah → tidak tampil.
export const DAY = 86_400_000;
export type Horizon = "year" | "month" | "week";
export type GlanceEntry = { entry: TimelineEntry; t: number; year: number; index: number };

/** Tambah n bulan (boleh negatif) ke tengah malam UTC; hari dipotong ke akhir bulan tujuan (31 Jan + 1 bulan = 28/29 Feb). */
export function addMonthsUtc(t: number, n: number): number {
  const d = new Date(t);
  const total = d.getUTCFullYear() * 12 + d.getUTCMonth() + n;
  const y = Math.floor(total / 12);
  const m = ((total % 12) + 12) % 12;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d.getUTCDate(), last));
}

/** `kind` = "planning" atau "canon" (Canon Event = "Event"); `dir` = "ahead" (mendatang) atau "ago" (yang sudah lewat). */
export function glance(years: TimelineYear[], kind: "planning" | "canon", today: number, dir: "ahead" | "ago"): Record<Horizon, GlanceEntry[]> {
  const s = dir === "ahead" ? 1 : -1;
  const week = today + s * 7 * DAY;
  const month = dir === "ahead" ? Math.max(addMonthsUtc(today, 1), week) : Math.min(addMonthsUtc(today, -1), week);
  const year = addMonthsUtc(today, s * 12);
  const out: Record<Horizon, GlanceEntry[]> = { year: [], month: [], week: [] };
  for (const y of years)
    y.entries.forEach((e, index) => {
      if (e.kind !== kind || !e.date) return;
      const t = Date.parse(`${e.date}T00:00:00Z`);
      if (!Number.isFinite(t)) return;
      const d = s * (t - today); // jarak searah (≥ 0 bila di arah yang benar)
      if (d < 0) return;
      const h: Horizon | null = d <= s * (week - today) ? "week" : d <= s * (month - today) ? "month" : d <= s * (year - today) ? "year" : null;
      if (h) out[h].push({ entry: e, t, year: y.year, index });
    });
  // terdekat dulu
  for (const h of Object.keys(out) as Horizon[]) out[h].sort((a, b) => s * (a.t - b.t));
  return out;
}
