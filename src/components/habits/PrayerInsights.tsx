import { T } from "@/components/i18n/LangProvider";
import { ChartBox, MonthLines, StreakCard, TrendLine, type Line } from "@/components/habits/charts";
import { isKept, isOnTime, monthlyCounts, PRAYER_STATUS, prayerStreak, rollingOnTime } from "@/lib/habit-store";
import type { habits } from "@/lib/habit-store";

// Streak + grafik garis perkembangan sholat. Warna garis = versi lebih tua dari warna status buatan pemilik.

type Data = ReturnType<typeof habits.use>["prayer"];

const LINE: Record<number, string> = { 1: "#5a9e3a", 2: "#e08a3c", 3: "#3f7fae", 4: "#d9777d", 5: "#b30000" };

export default function PrayerInsights({ data, year, today, dueToday }: { data: Data; year: number; today: number; dueToday: number }) {
  const onTime = prayerStreak(data, today, dueToday, isOnTime);
  const kept = prayerStreak(data, today, dueToday, isKept);
  const hasData = Object.keys(data).some((k) => k.startsWith(year + "-"));
  const counts = monthlyCounts(data, year);
  const lines: Line[] = PRAYER_STATUS.map((st) => ({
    key: st.code,
    label: st.label,
    color: LINE[st.code],
    values: counts.map((c) => {
      const total = c.reduce((a, b) => a + b, 0);
      return total ? (c[st.code] / total) * 100 : null;
    }),
    hint: (m, v) => `${st.label}: ${counts[m][st.code]} (${Math.round(v)}%)`,
  }));
  const unit = <T k="habits.unitPrayers" />;
  return (
    <div className="mb-6 space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <StreakCard title={<T k="habits.streakOnTime" />} hint={<T k="habits.hintOnTime" />} s={onTime} unit={unit} />
        <StreakCard title={<T k="habits.streakKept" />} hint={<T k="habits.hintKept" />} s={kept} unit={unit} />
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartBox
          title={<><T k="habits.chartMonthly" /> · {year}</>}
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
        <ChartBox title={<><T k="habits.chartTrend" /> · {year}</>} empty={!hasData} note={<span className="italic text-umber"><T k="habits.trendNote" /></span>}>
          <TrendLine year={year} values={rollingOnTime(data, year, today)} />
        </ChartBox>
      </div>
    </div>
  );
}
