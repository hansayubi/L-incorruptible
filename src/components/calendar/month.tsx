import type { ReactNode } from "react";
import { AgendaChip } from "@/components/calendar/Agenda";
import type { Agenda } from "@/lib/agenda";
import { monthGrid, parts, type CalSystem } from "@/lib/calendar-system";

// Tampilan kalender satu bulan (grid 6×7), dipakai /calendar dan Habit Tracker (/habits).

export function MonthView({
  sys,
  anchor,
  today,
  agenda,
  onDay,
  renderCell,
  selected,
  dayClass,
}: {
  sys: CalSystem;
  anchor: number;
  today: number;
  agenda?: Agenda | null;
  onDay: (t: number) => void;
  /** isi tambahan di bawah angka tanggal (menggantikan agenda) */
  renderCell?: (d: number) => ReactNode;
  /** tanggal terpilih (diberi bingkai) */
  selected?: number | null;
  /** kelas tambahan per tanggal dalam bulan (mis. warna status tracker) */
  dayClass?: (d: number) => string;
}) {
  const days = monthGrid(sys, anchor);
  const cur = sys.ym(anchor);
  return (
    <div className="border border-ink">
      <div
        className={`grid grid-cols-7 border-b border-ink bg-fog/30 text-center uppercase tracking-[0.15em] text-umber ${
          sys.arabic ? "font-arabic text-sm tracking-normal" : "text-[0.68rem]"
        }`}
      >
        {days.slice(0, 7).map((d) => (
          <span key={d} className="py-1.5">
            {sys.wdShort(d)}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {days.map((d, i) => {
          const p = parts(d);
          const c = sys.ym(d);
          const inMonth = c.y === cur.y && c.m === cur.m;
          const isToday = d === today;
          const sub = sys.sub(d);
          return (
            <button
              key={d}
              type="button"
              onClick={() => onDay(d)}
              className={`min-h-20 sm:min-h-24 p-1.5 text-left align-top border-fog hover:bg-fog/30 ${i % 7 !== 6 ? "border-r" : ""} ${
                i < 35 ? "border-b" : ""
              } ${inMonth ? "" : "bg-fog/15 text-umber/50"} ${sys.isRest(p.dow) && inMonth ? "bg-brass/5" : ""} ${inMonth ? (dayClass?.(d) ?? "") : ""} ${d === selected ? "outline outline-2 -outline-offset-2 outline-brass" : ""}`}
            >
              <span className="flex items-start justify-between gap-1">
                <span
                  className={`inline-grid place-items-center size-7 tabular-nums ${sys.arabic ? "font-arabic text-base" : "text-sm"} ${
                    isToday ? "bg-brass text-paper font-bold" : ""
                  }`}
                >
                  {sys.dayNum(d)}
                </span>
                {sub && <span className="pt-0.5 text-[0.6rem] tabular-nums text-umber/80">{sub}</span>}
              </span>
              {renderCell?.(d)}
              {/* acara & tugas: maks. 3, sisanya "+n" */}
              {!renderCell && (() => {
                const items = agenda?.get(d) ?? [];
                if (!items.length) return null;
                return (
                  <span className="mt-0.5 block space-y-px">
                    {items.slice(0, 3).map((it) => (
                      <AgendaChip key={it.key} item={it} />
                    ))}
                    {items.length > 3 && <span className="block text-[0.65rem] text-umber px-1">+{items.length - 3}</span>}
                  </span>
                );
              })()}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function MiniMonth({
  sys,
  y,
  m,
  today,
  agenda,
  onMonth,
  onDay,
  dayClass,
  selected,
}: {
  sys: CalSystem;
  y: number;
  m: number;
  today: number;
  agenda?: Agenda | null;
  onMonth: (t: number) => void;
  onDay: (t: number) => void;
  /** kelas tambahan per tanggal (mis. warna status tracker) */
  dayClass?: (d: number) => string;
  /** tanggal terpilih (diberi cincin) */
  selected?: number | null;
}) {
  const first = sys.monthStart(y, m);
  const days = monthGrid(sys, first);
  const weekdays = days.slice(0, 7);
  return (
    <div className="border border-ink p-2">
      <button
        type="button"
        onClick={() => onMonth(first)}
        className={`font-display font-bold text-lg hover:text-brass ${sys.arabic ? "font-arabic text-xl" : ""}`}
        dir={sys.arabic ? "rtl" : undefined}
      >
        {sys.monthName(y, m)}
      </button>
      <div className={`mt-1 grid grid-cols-7 text-center text-[0.62rem] uppercase text-umber ${sys.arabic ? "font-arabic text-xs" : ""}`}>
        {weekdays.map((d) => (
          <span key={d}>{sys.wdNarrow(d)}</span>
        ))}
      </div>
      <div className={`mt-1 grid grid-cols-7 border-l border-t border-fog text-center text-xs tabular-nums ${sys.arabic ? "font-arabic text-sm" : ""}`}>
        {days.map((d) => {
          const c = sys.ym(d);
          const inMonth = c.y === y && c.m === m;
          const isToday = d === today;
          const items = agenda?.get(d);
          const major = items?.some((i) => i.tone === "major");
          return (
            <button
              key={d}
              type="button"
              onClick={() => onDay(d)}
              disabled={!inMonth}
              title={items?.map((i) => i.source ?? i.title).join(" · ")}
              className={`relative aspect-square grid place-items-center border-b border-r border-fog ${
                !inMonth
                  ? "bg-fog/15 pointer-events-none"
                  : isToday
                    ? "bg-brass text-paper font-bold"
                    : major
                      ? "ring-1 ring-brass text-brass font-bold hover:bg-fog/50"
                      : sys.isRest(parts(d).dow)
                        ? "text-brass hover:bg-fog/50"
                        : "hover:bg-fog/50"
              } ${inMonth && !isToday ? (dayClass?.(d) ?? "") : ""} ${inMonth && d === selected ? "outline outline-2 -outline-offset-1 outline-brass" : ""}`}
            >
              {inMonth ? sys.dayNum(d) : null}
              {/* titik penanda: ada acara/tugas di hari ini */}
              {inMonth && agenda?.has(d) && (
                <span aria-hidden className={`absolute bottom-0.5 size-1 ${isToday ? "bg-paper" : "bg-brass"}`} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
