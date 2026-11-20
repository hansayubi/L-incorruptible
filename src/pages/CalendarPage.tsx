import { useEffect, useMemo, useRef, useState } from "react";
import { AdminCalendarBar, AgendaBlock, AgendaChip } from "@/components/calendar/Agenda";
import { MiniMonth, MonthView } from "@/components/calendar/month";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { isAdmin } from "@/lib/admin";
import { adminApi } from "@/lib/admin-api";
import { buildAgenda, layoutLanes, rangeToIso, type Agenda } from "@/lib/agenda";
import { islamicEventsBetween } from "@/lib/hijri";
import { DAY, monthGrid, parts, startOfWeek, useSystem, utc, type CalSystem, type SystemId } from "@/lib/calendar-system";
import { DICT, pick, type DictKey, type Lang } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import { useServerNow, wibDate, wibParts } from "@/lib/server-time";
import type { CalendarFeed } from "@/lib/types";

// "The Almanac" — kalender (/calendar), dibuka dari "Anno MMXXVI" di masthead. Dua tab sistem kalender:
//   · Masehi (Gregorian) — mode admin: acara Google Calendar & tugas Google Tasks (src/lib/agenda.ts).
//   · Hijriah ("التَّقْوِيم الهِجْرِي", teks Arab) — agenda hari besar Islam untuk SEMUA pengunjung (src/lib/hijri.ts),
//     tanpa agenda pribadi. Tanggal = Umm al-Qura, digeser mengikuti penetapan resmi Indonesia bila tersedia.
// Tampilan sama untuk keduanya: tahun · bulan · minggu · 3 hari · 1 hari, lewat adaptor `CalSystem`.
// Semua tanggal = tengah malam UTC (Date.UTC) + formatter timeZone "UTC" → bebas zona perangkat. Hari ini = WIB (jam server).
// Saat prerender jam belum ada → bingkai kosong, diisi di browser.

type View = "year" | "month" | "week" | "3day" | "day";
const VIEWS: { v: View; key: DictKey }[] = [
  { v: "year", key: "calendar.year" },
  { v: "month", key: "calendar.month" },
  { v: "week", key: "calendar.week" },
  { v: "3day", key: "calendar.3day" },
  { v: "day", key: "calendar.day" },
];
const HIJRI_LABEL = "التَّقْوِيم الهِجْرِي";


/** Agenda hari besar Islam (tab Hijriah) untuk rentang [from, to). Judul Arab, keterangan sesuai bahasa situs. */
function islamicAgenda(from: number, to: number, lang: Lang): Agenda {
  const map: Agenda = new Map();
  for (const { ev, t } of islamicEventsBetween(from, to)) {
    // Hari Tasyrik = 3 hari berturut-turut
    const span = ev.id === "tashriq" ? 3 : 1;
    for (let i = 0; i < span; i++) {
      const k = t + i * DAY;
      const item = {
        key: `${ev.id}-${k}`,
        kind: "event" as const,
        title: ev.ar,
        allDay: true,
        source: pick(ev.title, lang),
        tone: ev.major || ev.holiday ? ("major" as const) : ("minor" as const),
        rtl: true,
      };
      const list = map.get(k);
      if (list) list.push(item);
      else map.set(k, [item]);
    }
  }
  return map;
}


const HOUR_H = 48; // tinggi satu jam (px)

function TimeGrid({
  sys,
  days,
  today,
  minuteNow,
  agenda,
  onDay,
}: {
  sys: CalSystem;
  days: number[];
  today: number;
  /** menit sejak tengah malam WIB, null bila belum ada jam */
  minuteNow: number | null;
  agenda: Agenda | null;
  onDay: (t: number) => void;
}) {
  const hasAllDay = days.some((d) => agenda?.get(d)?.some((i) => i.allDay));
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
          const sub = sys.sub(d);
          return (
            <button key={d} type="button" onClick={() => onDay(d)} className="py-2 text-center border-l border-fog hover:bg-fog/40">
              <span className={`block uppercase tracking-[0.15em] text-umber ${sys.arabic ? "font-arabic text-sm tracking-normal" : "text-[0.65rem]"}`}>
                {sys.wdShort(d)}
              </span>
              <span
                className={`inline-grid place-items-center size-8 mt-0.5 font-display font-bold text-lg tabular-nums ${
                  sys.arabic ? "font-arabic" : ""
                } ${isToday ? "bg-brass text-paper" : ""}`}
              >
                {sys.dayNum(d)}
              </span>
              {sub && <span className="block text-[0.6rem] tabular-nums text-umber/80">{sub}</span>}
            </button>
          );
        })}
      </div>
      {/* baris "seharian": acara sepanjang hari, hari besar, & tugas */}
      {hasAllDay && (
        <div className="grid border-b border-ink" style={cols}>
          <span className="pr-2 pt-1 text-right text-[0.6rem] uppercase tracking-[0.1em] text-umber">
            <T k="calendar.allDay" />
          </span>
          {days.map((d) => (
            <div key={d} className="border-l border-fog p-0.5 space-y-px min-w-0">
              {(agenda?.get(d) ?? [])
                .filter((i) => i.allDay)
                .map((it) => (
                  <AgendaChip key={it.key} item={it} compact />
                ))}
            </div>
          ))}
        </div>
      )}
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
            <div key={d} className={`relative border-l border-fog ${sys.isRest(parts(d).dow) ? "bg-brass/5" : ""}`}>
              {Array.from({ length: 24 }, (_, h) => (
                <div key={h} style={{ height: HOUR_H }} className="border-t border-fog/70" />
              ))}
              {/* acara berjam: diposisikan menurut jam, yang bertumpuk dibagi ke beberapa lajur */}
              {layoutLanes(agenda?.get(d) ?? []).map(({ item, lane, lanes }) => (
                <AgendaBlock
                  key={item.key}
                  item={item}
                  top={(item.startMin! / 60) * HOUR_H}
                  height={Math.max(18, ((item.endMin! - item.startMin!) / 60) * HOUR_H - 2)}
                  left={`calc(${(lane / lanes) * 100}% + 2px)`}
                  width={`calc(${100 / lanes}% - 4px)`}
                />
              ))}
              {/* garis waktu sekarang (WIB) */}
              {d === today && minuteNow != null && (
                <div className="absolute inset-x-0 pointer-events-none" style={{ top: (minuteNow / 60) * HOUR_H }}>
                  <div className="h-0.5 bg-[#9b2c1f]" />
                  <div className="absolute -left-1 -top-1 size-2.5 bg-[#9b2c1f]" />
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
  const now = useServerNow();
  const [systemId, setSystemId] = useState<SystemId>("gregorian");
  const sys = useSystem(systemId, lang);
  const [view, setView] = useState<View>("month");
  const [anchorState, setAnchor] = useState<number | null>(null);
  // agenda Google (mode admin saja, tab Masehi)
  const [feed, setFeed] = useState<CalendarFeed | null>(null);
  const [loading, setLoading] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const td = now != null ? wibDate(now) : null;
  const today = td ? utc(td.y, td.m, td.d) : null;
  const anchor = anchorState ?? today;
  const clock = now != null ? wibParts(now) : null;
  const minuteNow = clock ? clock.h * 60 + clock.m + clock.s / 60 : null;

  const step = (dir: 1 | -1) => {
    if (anchor == null) return;
    const next =
      view === "year"
        ? sys.addMonths(anchor, 12 * dir)
        : view === "month"
          ? sys.addMonths(anchor, dir)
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
    if (view === "year") title = sys.yearTitle(anchor);
    else if (view === "month") title = sys.monthTitle(anchor);
    else if (view === "day") title = sys.dayTitle(anchor);
    else {
      const start = view === "week" ? startOfWeek(anchor) : anchor;
      days = Array.from({ length: view === "week" ? 7 : 3 }, (_, i) => start + i * DAY);
      title = sys.rangeTitle(days[0], days[days.length - 1]);
    }
    if (view === "day") days = [anchor];
  }

  // Rentang hari yang terlihat [rangeStart, rangeEnd)
  let rangeStart = 0;
  let rangeEnd = 0;
  if (anchor != null) {
    if (view === "year") {
      const { y } = sys.ym(anchor);
      rangeStart = sys.monthStart(y, 1);
      rangeEnd = sys.monthStart(y + 1, 1);
    } else if (view === "month") {
      const grid = monthGrid(sys, anchor);
      rangeStart = grid[0];
      rangeEnd = grid[41] + DAY;
    } else {
      rangeStart = days[0];
      rangeEnd = days[days.length - 1] + DAY;
    }
  }

  useEffect(() => {
    if (!isAdmin || systemId !== "gregorian" || !rangeStart) return;
    let alive = true;
    const { from, to } = rangeToIso(rangeStart, rangeEnd);
    // setState di dalam callback (bukan langsung di body effect)
    Promise.resolve()
      .then(() => alive && setLoading(true))
      .then(() => adminApi.calendarFeed(from, to))
      .then(
        (f) => alive && setFeed(f.ok === false ? { events: [], tasks: [], errors: [f.message ?? "Gagal memuat."] } : f),
        (e) => alive && setFeed({ events: [], tasks: [], errors: [e instanceof Error ? e.message : String(e)] }),
      )
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [rangeStart, rangeEnd, reloadKey, systemId]);

  const agenda = useMemo(() => {
    if (systemId === "hijri") return rangeStart ? islamicAgenda(rangeStart, rangeEnd, lang) : null;
    return feed ? buildAgenda(feed) : null;
  }, [systemId, feed, rangeStart, rangeEnd, lang]);
  const itemCount = useMemo(() => {
    if (!agenda) return 0;
    let n = 0;
    for (const [k, list] of agenda) if (k >= rangeStart && k < rangeEnd) n += list.length;
    return n;
  }, [agenda, rangeStart, rangeEnd]);

  const systemTab = (id: SystemId) =>
    `px-5 py-2.5 transition-colors ${systemId === id ? "bg-ink text-paper" : "hover:bg-fog/50"}`;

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

      {/* tab sistem kalender: Masehi | Hijriah (teks Arab) */}
      <nav role="tablist" className="mb-6 flex justify-center">
        <div className="grid grid-cols-2 border border-ink">
          <button
            type="button"
            role="tab"
            aria-selected={systemId === "gregorian"}
            onClick={() => setSystemId("gregorian")}
            className={`${systemTab("gregorian")} text-xs uppercase tracking-[0.2em]`}
          >
            {t["calendar.gregorian"]}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={systemId === "hijri"}
            onClick={() => setSystemId("hijri")}
            lang="ar"
            dir="rtl"
            className={`${systemTab("hijri")} border-l border-ink font-arabic text-lg leading-none`}
          >
            {HIJRI_LABEL}
          </button>
        </div>
      </nav>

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
          <h2
            className={`ml-2 font-display font-bold leading-tight ${sys.arabic ? "font-arabic text-2xl sm:text-3xl" : "text-xl sm:text-2xl"}`}
            aria-live="polite"
            dir={sys.arabic ? "rtl" : undefined}
            lang={sys.arabic ? "ar" : undefined}
          >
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

      {isAdmin && systemId === "gregorian" && (
        <AdminCalendarBar
          loading={loading}
          errors={feed?.errors ?? []}
          count={itemCount}
          onReload={() => setReloadKey((k) => k + 1)}
        />
      )}

      {anchor == null || today == null ? (
        <div className="min-h-[50vh] border border-ink" />
      ) : view === "year" ? (
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => (
            <MiniMonth
              key={`${systemId}-${i}`}
              sys={sys}
              y={sys.ym(anchor).y}
              m={i + 1}
              today={today}
              agenda={agenda}
              onMonth={(d) => {
                setAnchor(d);
                setView("month");
              }}
              onDay={openDay}
            />
          ))}
        </div>
      ) : view === "month" ? (
        <MonthView sys={sys} anchor={anchor} today={today} agenda={agenda} onDay={openDay} />
      ) : (
        <TimeGrid sys={sys} days={days} today={today} minuteNow={minuteNow} agenda={agenda} onDay={openDay} />
      )}

      <p className="mt-4 text-xs italic text-umber">
        <T k={systemId === "hijri" ? "calendar.hijriNote" : "calendar.note"} />
      </p>
    </article>
  );
}
