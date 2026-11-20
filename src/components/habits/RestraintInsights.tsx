import { T } from "@/components/i18n/LangProvider";
import { ChartBox, MonthLines, StreakCard, TrendLine, type Line } from "@/components/habits/charts";
import { monthlyRestraint, RESTRAINT_STATUS, restraintStreaks, rollingSafe } from "@/lib/habit-store";
import type { habits } from "@/lib/habit-store";

// Streak + grafik garis Pelacak Pengendalian Diri (struktur sama dengan PrayerInsights).

type Data = ReturnType<typeof habits.use>["restraint"];

const LINE: Record<number, string> = { 1: "#5a9e3a", 2: "#d4a72c", 3: "#e08a3c", 4: "#b30000" };

export default function RestraintInsights({ data, year, today }: { data: Data; year: number; today: number }) {
  const streak = restraintStreaks(data, today);
  const hasData = Object.keys(data).some((k) => k.startsWith(year + "-"));
  const counts = monthlyRestraint(data, year);
  const lines: Line[] = RESTRAINT_STATUS.map((st) => ({
    key: st.code,
    label: st.label,
    color: LINE[st.code],
    values: counts.map((c) => {
      const total = c[1] + c[2] + c[3] + c[4];
      return total ? (c[st.code] / total) * 100 : null;
    }),
    hint: (m, v) => `${st.label}: ${counts[m][st.code]} (${Math.round(v)}%)`,
  }));
  return (
    <div className="mb-6 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <StreakCard title={<T k="habits.streakSafe" />} hint={<T k="habits.hintSafe" />} s={streak} unit={<T k="habits.days" />} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartBox
          title={<><T k="habits.chartMonthlyR" /> · {year}</>}
          empty={!hasData}
          note={
            <div className="flex flex-wrap gap-x-3 gap-y-1">
              {lines.map((l) => (
                <span key={l.key} className="flex items-center gap-1">
                  <span aria-hidden className="inline-block h-0.5 w-4" style={{ background: l.color }} />
                  {l.label}
                </span>
              ))}
            </div>
          }
        >
          <MonthLines year={year} lines={lines} />
        </ChartBox>
        <ChartBox title={<><T k="habits.chartTrendR" /> · {year}</>} empty={!hasData} note={<span className="italic text-umber"><T k="habits.trendNoteR" /></span>}>
          <TrendLine year={year} values={rollingSafe(data, year, today)} color="#5a9e3a" />
        </ChartBox>
      </div>
    </div>
  );
}
