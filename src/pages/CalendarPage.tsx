import { useEffect, useMemo, useRef, useState } from "react";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { DICT, LANG_HTML, type DictKey, type Lang } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import { useServerNow, wibDate, wibParts } from "@/lib/server-time";

// "The Almanac" — kalender (/calendar), dibuka dari "Anno MMXXVI" di masthead.
// Tampilan: tahun · bulan · minggu · 3 hari · 1 hari. Hari ini & garis waktu sekarang mengikuti WIB (jam server).
// Semua tanggal disimpan sebagai tengah malam UTC (Date.UTC) supaya bebas zona waktu perangkat;
// formatter juga memakai timeZone "UTC". Saat prerender jam belum ada → bingkai kosong, diisi di browser.

type View = "year" | "month" | "week" | "3day" | "day";
const VIEWS: { v: View; key: DictKey }[] = [
  { v: "year", key: "calendar.year" },
  { v: "month", key: "calendar.month" },
  { v: "week", key: "calendar.week" },
  { v: "3day", key: "calendar.3day" },
  { v: "day", key: "calendar.day" },
];

const DAY = 86_400_000;
const utc = (y: number, m: number, d: number) => Date.UTC(y, m, d);
const parts = (t: number) => {
  const x = new Date(t);
  return { y: x.getUTCFullYear(), m: x.getUTCMonth(), d: x.getUTCDate(), dow: (x.getUTCDay() + 6) % 7 }; // Senin = 0
};
const startOfWeek = (t: number) => t - parts(t).dow * DAY;
const addMonths = (t: number, n: number) => {
  const p = parts(t);
  const last = new Date(Date.UTC(p.y, p.m + n + 1, 0)).getUTCDate();
  return utc(p.y, p.m + n, Math.min(p.d, last));
};

function locale(lang: Lang) {
  return LANG_HTML[lang] === "en" ? "en-GB" : LANG_HTML[lang];
}

function useFormatters(lang: Lang) {
  return useMemo(() => {
    const loc = locale(lang);
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...o });
    return {
      monthYear: f({ month: "long", year: "numeric" }),
      monthName: f({ month: "long" }),
      dayLong: f({ weekday: "long", day: "numeric", month: "long", year: "numeric" }),
      range: f({ day: "numeric", month: "long", year: "numeric" }),
      wdShort: f({ weekday: "short" }),
      wdNarrow: f({ weekday: "narrow" }),
      dayNum: f({ day: "numeric" }),
    };
  }, [lang]);
}

/** 6 minggu (42 hari) yang mencakup bulan berisi `t`, mulai Senin. */
function monthGrid(t: number) {
  const p = parts(t);
  const first = utc(p.y, p.m, 1);
  const start = startOfWeek(first);
  return Array.from({ length: 42 }, (_, i) => start + i * DAY);
}

function MiniMonth({
  y,
  m,
  today,
  fmt,
  onMonth,
  onDay,
}: {
  y: number;
  m: number;
  today: number;
  fmt: ReturnType<typeof useFormatters>;
  onMonth: (t: number) => void;
  onDay: (t: number) => void;
}) {
  const first = utc(y, m, 1);
  const days = monthGrid(first);
  const weekdays = days.slice(0, 7);
  return (
    <div className="border-t border-ink pt-2">
      <button type="button" onClick={() => onMonth(first)} className="font-display font-bold text-lg hover:text-brass">
        {fmt.monthName.format(first)}
      </button>
      <div className="mt-1 grid grid-cols-7 text-center text-[0.62rem] uppercase text-umber">
        {weekdays.map((d) => (
          <span key={d}>{fmt.wdNarrow.format(d)}</span>
        ))}
      </div>
      <div className="grid grid-cols-7 text-center text-xs tabular-nums">
        {days.map((d) => {
          const inMonth = parts(d).m === m;
          const isToday = d === today;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onDay(d)}
              disabled={!inMonth}
              className={`aspect-square grid place-items-center rounded-full ${
                !inMonth ? "invisible" : isToday ? "bg-brass text-paper font-bold" : parts(d).dow > 4 ? "text-brass hover:bg-fog/50" : "hover:bg-fog/50"
              }`}
            >
              {parts(d).d}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MonthView({
  anchor,
  today,
  fmt,
  onDay,
}: {
  anchor: number;
  today: number;
  fmt: ReturnType<typeof useFormatters>;
  onDay: (t: number) => void;
}) {
  const days = monthGrid(anchor);
  const m = parts(anchor).m;
  return (
    <div className="border border-ink">
      <div className="grid grid-cols-7 border-b border-ink bg-fog/30 text-center text-[0.68rem] uppercase tracking-[0.15em] text-umber">
        {days.slice(0, 7).map((d) => (
          <span key={d} className="py-1.5">
            {fmt.wdShort.format(d)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const p = parts(d);
          const inMonth = p.m === m;
          const isToday = d === today;
          return (
            <button
              key={d}
              type="button"
              onClick={() => onDay(d)}
              className={`min-h-20 sm:min-h-24 p-1.5 text-left align-top border-fog hover:bg-fog/30 ${i % 7 !== 6 ? "border-r" : ""} ${
                i < 35 ? "border-b" : ""
              } ${inMonth ? "" : "bg-fog/15 text-umber/50"} ${p.dow > 4 && inMonth ? "bg-brass/5" : ""}`}
            >
              <span
                className={`inline-grid place-items-center size-7 rounded-full text-sm tabular-nums ${
                  isToday ? "bg-brass text-paper font-bold" : ""
                }`}
              >
                {p.d}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

const HOUR_H = 48; // tinggi satu jam (px)

function TimeGrid({
  days,
  today,
  minuteNow,
  fmt,
  onDay,
}: {
  days: number[];
  today: number;
  /** menit sejak tengah malam WIB, null bila belum ada jam */
  minuteNow: number | null;
  fmt: ReturnType<typeof useFormatters>;
  onDay: (t: number) => void;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  // gulir otomatis ke sekitar jam sekarang (atau 07:00) saat tampilan dibuka
  const startHour = minuteNow != null ? Math.max(0, Math.floor(minuteNow / 60) - 2) : 7;
  useEffect(() => {
    if (scroller.current) scroller.current.scrollTop = startHour * HOUR_H;
    // hanya saat jumlah kolom berubah (ganti tampilan), bukan tiap detik
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [days.length]);

  const cols = { gridTemplateColumns: `3.5rem repeat(${days.length}, minmax(0, 1fr))` };
  return (
    <div className="border border-ink">
      <div className="grid border-b border-ink bg-fog/30" style={cols}>
        <span />
        {days.map((d) => {
          const isToday = d === today;
          return (
            <button key={d} type="button" onClick={() => onDay(d)} className="py-2 text-center border-l border-fog hover:bg-fog/40">
              <span className="block text-[0.65rem] uppercase tracking-[0.15em] text-umber">{fmt.wdShort.format(d)}</span>
              <span
                className={`inline-grid place-items-center size-8 mt-0.5 rounded-full font-display font-bold text-lg tabular-nums ${
                  isToday ? "bg-brass text-paper" : ""
                }`}
              >
                {fmt.dayNum.format(d)}
              </span>
            </button>
          );
        })}
      </div>
      <div ref={scroller} className="relative max-h-[65vh] overflow-y-auto">
        <div className="grid relative" style={cols}>
          {/* label jam */}
          <div>
            {Array.from({ length: 24 }, (_, h) => (
              <div key={h} style={{ height: HOUR_H }} className="pr-2 text-right text-[0.65rem] text-umber tabular-nums -translate-y-2">
                {h === 0 ? "" : `${String(h).padStart(2, "0")}:00`}
              </div>
            ))}
          </div>
          {days.map((d) => (
            <div key={d} className={`relative border-l border-fog ${parts(d).dow > 4 ? "bg-brass/5" : ""}`}>
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} style={{ height: HOUR_H }} className="border-t border-fog/70" />
              ))}
              {/* garis waktu sekarang (WIB) */}
              {d === today && minuteNow != null && (
                <div className="absolute inset-x-0 pointer-events-none" style={{ top: (minuteNow / 60) * HOUR_H }}>
                  <div className="h-0.5 bg-[#9b2c1f]" />
                  <div className="absolute -left-1 -top-1 size-2.5 rounded-full bg-[#9b2c1f]" />
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function CalendarPage() {
  usePageTitle("Calendar");
  const { lang } = useLang();
  const t = DICT[lang];
  const fmt = useFormatters(lang);
  const now = useServerNow();
  const [view, setView] = useState<View>("month");
  const [anchorState, setAnchor] = useState<number | null>(null);

  const td = now != null ? wibDate(now) : null;
  const today = td ? utc(td.y, td.m, td.d) : null;
  const anchor = anchorState ?? today;
  const clock = now != null ? wibParts(now) : null;
  const minuteNow = clock ? clock.h * 60 + clock.m + clock.s / 60 : null;

  const step = (dir: 1 | -1) => {
    if (anchor == null) return;
    const next =
      view === "year"
        ? addMonths(anchor, 12 * dir)
        : view === "month"
          ? addMonths(anchor, dir)
          : anchor + dir * DAY * (view === "week" ? 7 : view === "3day" ? 3 : 1);
    setAnchor(next);
  };
  const openDay = (d: number) => {
    setAnchor(d);
    setView("day");
  };

  let title = "—";
  let days: number[] = [];
  if (anchor != null) {
    const p = parts(anchor);
    if (view === "year") title = String(p.y);
    else if (view === "month") title = fmt.monthYear.format(anchor);
    else if (view === "day") title = fmt.dayLong.format(anchor);
    else {
      const start = view === "week" ? startOfWeek(anchor) : anchor;
      days = Array.from({ length: view === "week" ? 7 : 3 }, (_, i) => start + i * DAY);
      title = fmt.range.formatRange(days[0], days[days.length - 1]);
    }
    if (view === "day") days = [anchor];
  }

  return (
    <article>
      <header className="text-center mb-8">
        <p className="kicker">
          <T k="calendar.kicker" />
        </p>
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2">
          <T k="calendar.title" />
        </h1>
        <p className="italic text-olive mt-3">
          <T k="calendar.subtitle" />
        </p>
        <div className="rule-double mt-6" />
      </header>

      {/* bilah kendali: navigasi ‹ Hari ini › · judul periode · pilihan tampilan */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 mb-5">
        <div className="flex items-center gap-2">
          <button type="button" className="btn !px-3" onClick={() => step(-1)} aria-label={t["calendar.prev"]} title={t["calendar.prev"]}>
            ‹
          </button>
          <button type="button" className="btn" onClick={() => setAnchor(null)}>
            {t["calendar.today"]}
          </button>
          <button type="button" className="btn !px-3" onClick={() => step(1)} aria-label={t["calendar.next"]} title={t["calendar.next"]}>
            ›
          </button>
          <h2 className="ml-2 font-display font-bold text-xl sm:text-2xl leading-tight" aria-live="polite">
            {title}
          </h2>
        </div>
        <div className="grid grid-cols-5 border border-ink text-[0.68rem] uppercase tracking-[0.12em]" role="tablist">
          {VIEWS.map(({ v, key }) => (
            <button
              key={v}
              type="button"
              role="tab"
              aria-selected={view === v}
              onClick={() => setView(v)}
              className={`px-3 py-1.5 transition-colors ${view === v ? "bg-ink text-paper" : "hover:bg-fog/50"}`}
            >
              {t[key]}
            </button>
          ))}
        </div>
      </div>

      {anchor == null || today == null ? (
        <div className="min-h-[50vh] border border-ink" />
      ) : view === "year" ? (
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 12 }, (_, m) => (
            <MiniMonth
              key={m}
              y={parts(anchor).y}
              m={m}
              today={today}
              fmt={fmt}
              onMonth={(d) => {
                setAnchor(d);
                setView("month");
              }}
              onDay={openDay}
            />
          ))}
        </div>
      ) : view === "month" ? (
        <MonthView anchor={anchor} today={today} fmt={fmt} onDay={openDay} />
      ) : (
        <TimeGrid days={days} today={today} minuteNow={minuteNow} fmt={fmt} onDay={openDay} />
      )}

      <p className="mt-4 text-xs italic text-umber">
        <T k="calendar.note" />
      </p>
    </article>
  );
}
