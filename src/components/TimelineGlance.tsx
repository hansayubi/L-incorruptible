import { useSyncExternalStore } from "react";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { toHijri } from "@/lib/hijri";
import { hijriFull } from "@/lib/hijri-label";
import { DICT, LANG_HTML, type DictKey } from "@/lib/i18n";
import { useServerNow, wibDate } from "@/lib/server-time";
import { levelOf } from "@/lib/timeline-levels";
import type { TimelineYear } from "@/lib/types";
import { DAY, glance, type GlanceEntry, type Horizon } from "@/lib/upcoming";

// Ringkasan RINGKAS tepat di bawah legenda /timeline: dua kolom kecil
//   Planning (ke depan): 1 Year / 1 Month / 1 Week Ahead — yang hendak dituju/dicapai
//   Event (Canon Event, ke belakang): 1 Year / 1 Month / 1 Week Ago — yang sudah terlewati
// Tiap rentang = baris lipat (<details>): tertutup = judul + jumlah; diklik → daftar terbuka ke bawah & menggeser isi di bawahnya.
// Data = content/timeline.json (tanpa dummy); "hari ini" = WIB (useServerNow) → ikut berganti otomatis. Klik item → pop-up cerita (onView).

type Col = { title: DictKey; kind: "planning" | "canon"; dir: "ahead" | "ago"; rows: { id: Horizon; label: DictKey }[]; empty: DictKey };
const COLS: Col[] = [
  {
    title: "up.planning",
    kind: "planning",
    dir: "ahead",
    rows: [
      { id: "year", label: "up.year" },
      { id: "month", label: "up.month" },
      { id: "week", label: "up.week" },
    ],
    empty: "up.planning.empty",
  },
  {
    title: "up.event",
    kind: "canon",
    dir: "ago",
    rows: [
      { id: "year", label: "up.yearAgo" },
      { id: "month", label: "up.monthAgo" },
      { id: "week", label: "up.weekAgo" },
    ],
    empty: "up.event.empty",
  },
];

const noop = () => () => {};

function Item({ g, today, onView }: { g: GlanceEntry; today: number; onView?: (year: number, index: number) => void }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const mounted = useSyncExternalStore(noop, () => true, () => false); // Hijriah (Intl) setelah hidrasi
  const days = Math.round((g.t - today) / DAY);
  const away =
    days === 0 ? t["up.today"] : days === 1 ? t["up.tomorrow"] : days === -1 ? t["up.yesterday"] : (days > 0 ? t["up.days"] : t["up.daysAgo"]).replace("{n}", String(Math.abs(days)));
  const date = new Intl.DateTimeFormat(LANG_HTML[lang] === "en" ? "en-GB" : LANG_HTML[lang], { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(g.t);
  return (
    <li>
      <button
        type="button"
        aria-haspopup="dialog"
        title={t["tl.cardView"]}
        onClick={() => onView?.(g.year, g.index)}
        className="-mx-1.5 block w-[calc(100%+0.75rem)] rounded-sm px-1.5 py-1 text-left hover:bg-brass/10"
      >
        <span className="flex items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-bold"><L v={g.entry.title} /></span>
          <span className="shrink-0 text-[0.6rem] uppercase tracking-[0.12em] text-umber"><L v={levelOf(g.entry.level, g.entry.kind).name} /></span>
        </span>
        <span className="block text-[0.7rem] text-umber">
          {date}
          {mounted && <span className="text-umber/70"> · {hijriFull(lang, toHijri(g.t))}</span>}
          <span className="italic"> · {away}</span>
        </span>
      </button>
    </li>
  );
}

export function TimelineGlance({ years, onView }: { years: TimelineYear[]; onView?: (year: number, index: number) => void }) {
  const now = useServerNow();
  const today = now != null ? (({ y, m, d }) => Date.UTC(y, m, d))(wibDate(now)) : 0;
  return (
    <div className="mx-auto mb-4 mt-3 grid max-w-2xl gap-x-8 gap-y-4 text-left sm:grid-cols-2">
      {COLS.map((c) => {
        const data = now != null ? glance(years, c.kind, today, c.dir) : null;
        return (
          <section key={c.kind}>
            <p className="kicker mb-1 text-center tracking-[0.3em]"><T k={c.title} /></p>
            {c.rows.map((r) => {
              const items = data?.[r.id] ?? [];
              return (
                <details key={r.id} className="group border-b border-ink/20">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 py-1.5 text-xs uppercase tracking-[0.14em] text-olive hover:text-ink [&::-webkit-details-marker]:hidden">
                    <span><T k={r.label} /></span>
                    <span className="flex items-center gap-2 text-umber">
                      <span className="tabular-nums">{data ? items.length : "–"}</span>
                      <span aria-hidden className="text-brass transition-transform duration-200 group-open:rotate-180">▾</span>
                    </span>
                  </summary>
                  {items.length > 0 ? (
                    <ul className="pb-2">
                      {items.map((g) => (
                        <Item key={`${g.year}-${g.index}`} g={g} today={today} onView={onView} />
                      ))}
                    </ul>
                  ) : (
                    <p className="pb-2 text-xs italic text-umber">{data ? <T k={c.empty} /> : " "}</p>
                  )}
                </details>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}
