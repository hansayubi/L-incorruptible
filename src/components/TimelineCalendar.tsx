import { useMemo, useSyncExternalStore } from "react";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { toHijri } from "@/lib/hijri";
import { hijriFull, hijriName } from "@/lib/hijri-label";
import { DICT, LANG_HTML } from "@/lib/i18n";
import { KINDS, kindOf, levelOf, levelsFor, type KindId } from "@/lib/timeline-levels";
import type { TimelineEntry } from "@/lib/types";

// Kalender navigasi timeline, TEPAT di bawah tahun: Tahun (state `selected` milik YearTimeline — tidak ada state tahun ganda) →
// 12 bulan tahun itu → (bulan terpilih) grid tanggal → timeline di bawahnya. Dua arah: memilih bulan/tanggal menggulir catatan
// (YearTimeline.jumpToMonth/jumpToDay); menggulir catatan memperbarui bulan aktif di sini.
// Setiap tanggal bergelar ganda: Masehi + Hijriah (toHijri di hijri.ts = Umm al-Qura + penetapan resmi Indonesia).
// Marker memakai data & level yang sudah ada: Canon Event (bulat hitam) · Volitional Event (belah ketupat moss) · Achievement (bulat brass) · Planning (cincin putus-putus);
// UKURAN titik mengikuti level tertinggi kategori itu pada tanggal/bulan tersebut (bobot 1–5 dari urutan level di timeline-levels.ts).

type Mark = Partial<Record<KindId, { n: number; w: number }>>;

/** Bobot level 1–5: volitional/achievement/planning → Greater = 5 … Lesser = 1 · canon → Origin = 1 … Destiny = 5 (urutan tingkat di timeline-levels.ts). */
function weight(e: TimelineEntry): number {
  const list = levelsFor(e.kind);
  const i = list.findIndex((l) => l.id === levelOf(e.level, e.kind).id);
  return e.kind === "canon" ? i + 1 : list.length - i;
}

function addMark(m: Mark, e: TimelineEntry) {
  const k = kindOf(e.kind).id;
  const cur = m[k];
  const w = weight(e);
  m[k] = { n: (cur?.n ?? 0) + 1, w: Math.max(cur?.w ?? 0, w) };
}

// bentuk + warna marker per jenis (belah ketupat = kotak diputar 45° dan sedikit diperkecil supaya seimbang dengan bulatan)
const DOT: Record<KindId, string> = {
  canon: "rounded-full bg-ink",
  volitional: "rotate-45 scale-[0.85] bg-moss",
  achievement: "rounded-full bg-brass",
  planning: "rounded-full border border-dashed border-brass bg-paper",
};

function Dots({ mark, big = false }: { mark: Mark | undefined; big?: boolean }) {
  if (!mark) return <span className="h-3" />;
  return (
    <span className="flex h-3 items-center justify-center gap-0.5">
      {KINDS.map(({ id: k }) => {
        const m = mark[k];
        if (!m) return null;
        const px = (big ? 6 : 5) + m.w * (big ? 1.4 : 1.2);
        return <span key={k} aria-hidden className={`inline-block ${DOT[k]}`} style={{ width: px, height: px }} />;
      })}
    </span>
  );
}

const noop = () => () => {};

export function TimelineCalendar({
  year,
  entries,
  month,
  day,
  onMonth,
  onDay,
}: {
  year: number;
  entries: TimelineEntry[];
  /** bulan aktif 1–12 (mengikuti timeline) */
  month: number;
  /** tanggal terpilih YYYY-MM-DD */
  day: string | null;
  onMonth: (m: number) => void;
  onDay: (iso: string) => void;
}) {
  const { lang } = useLang();
  const t = DICT[lang];
  // Hijriah dihitung dengan Intl di Node (prerender) & browser → ditampilkan setelah hidrasi supaya HTML server = klien.
  const mounted = useSyncExternalStore(noop, () => true, () => false);

  const loc = LANG_HTML[lang] === "en" ? "en-GB" : LANG_HTML[lang];
  const fmt = useMemo(() => {
    const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...o });
    return { short: f({ month: "short" }), long: f({ month: "long" }), wd: f({ weekday: "narrow" }), full: f({ day: "numeric", month: "long", year: "numeric" }) };
  }, [loc]);

  // penanda per bulan & per tanggal (hanya catatan bertanggal di tahun ini)
  const { byMonth, byDay } = useMemo(() => {
    const byMonth = new Map<number, Mark>();
    const byDay = new Map<string, Mark>();
    for (const e of entries) {
      if (!e.date) continue;
      const m = Number(e.date.slice(5, 7));
      addMark(byMonth.get(m) ?? byMonth.set(m, {}).get(m)!, e);
      addMark(byDay.get(e.date) ?? byDay.set(e.date, {}).get(e.date)!, e);
    }
    return { byMonth, byDay };
  }, [entries]);

  const utc = (y: number, m: number, d: number) => Date.UTC(y, m, d);
  const first = utc(year, month - 1, 1);
  const lead = (new Date(first).getUTCDay() + 6) % 7; // Senin = 0
  const dim = new Date(utc(year, month, 0)).getUTCDate();
  const cells: (number | null)[] = [...Array(lead).fill(null), ...Array.from({ length: dim }, (_, i) => i + 1)];
  while (cells.length < 42) cells.push(null); // tinggi tetap 6 baris → halaman tidak bergeser saat bulan berganti
  const iso = (d: number) => `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

  // keterangan di bawah grid: tanggal terpilih (Masehi + Hijriah) atau rentang bulan
  const selDay = day && Number(day.slice(5, 7)) === month ? day : null;
  const selT = selDay ? Date.parse(`${selDay}T00:00:00Z`) : null;
  const h1 = mounted ? toHijri(first) : null;
  const h2 = mounted ? toHijri(utc(year, month, 0)) : null;
  const monthHijri =
    h1 && h2
      ? h1.m === h2.m && h1.y === h2.y
        ? `${hijriName(lang, h1.m)} ${h1.y} H`
        : h1.y === h2.y
          ? `${hijriName(lang, h1.m)} – ${hijriName(lang, h2.m)} ${h2.y} H`
          : `${hijriName(lang, h1.m)} ${h1.y} – ${hijriName(lang, h2.m)} ${h2.y} H`
      : "";

  return (
    <nav aria-label={t["tl.cal"]} className="mx-auto mt-6 max-w-3xl border-y border-ink/25 py-4">
      {/* 12 bulan tahun aktif */}
      <ol className="grid grid-cols-6 gap-y-1 sm:grid-cols-12">
        {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
          <li key={m}>
            <button
              type="button"
              aria-current={m === month ? "true" : undefined}
              onClick={() => onMonth(m)}
              title={fmt.long.format(utc(year, m - 1, 1))}
              className={`flex w-full flex-col items-center gap-0.5 border-b-2 px-0.5 pb-1 pt-1 text-xs uppercase tracking-[0.08em] transition-colors ${
                m === month ? "border-brass font-bold text-ink" : "border-transparent text-umber hover:border-brass/50 hover:text-ink"
              }`}
            >
              <span className="capitalize sm:uppercase">{fmt.short.format(utc(year, m - 1, 1))}</span>
              <Dots mark={byMonth.get(m)} big />
            </button>
          </li>
        ))}
      </ol>

      {/* grid tanggal bulan aktif: angka Masehi + angka Hijriah kecil + marker */}
      <div className="mx-auto mt-4 max-w-md">
        <div className="grid grid-cols-7 text-center text-[0.62rem] uppercase text-umber">
          {Array.from({ length: 7 }, (_, i) => (
            <span key={i}>{fmt.wd.format(utc(2024, 0, 1 + i))}</span>
          ))}
        </div>
        <div className="mt-1 grid grid-cols-7 border-l border-t border-fog text-center tabular-nums">
          {cells.map((d, i) =>
            d == null ? (
              <span key={`e${i}`} className="h-12 border-b border-r border-fog bg-fog/15" />
            ) : (
              <button
                key={d}
                type="button"
                onClick={() => onDay(iso(d))}
                title={fmt.full.format(utc(year, month - 1, d))}
                className={`relative flex h-12 flex-col items-center justify-start border-b border-r border-fog pt-1 transition-colors hover:bg-brass/15 ${
                  byDay.has(iso(d)) ? "bg-brass/10" : ""
                } ${selDay === iso(d) ? "outline outline-2 -outline-offset-1 outline-brass" : ""}`}
              >
                <span className="text-xs font-bold leading-none">{d}</span>
                <span className="mt-0.5 h-2.5 text-[0.5rem] leading-none text-umber">{mounted ? toHijri(utc(year, month - 1, d)).d : ""}</span>
                <Dots mark={byDay.get(iso(d))} />
              </button>
            ),
          )}
        </div>
      </div>

      {/* keterangan: tanggal terpilih (Masehi + Hijriah) atau rentang bulan */}
      <div className="mt-3 min-h-[3.25rem] text-center">
        {selT != null ? (
          <>
            <p className="font-display text-lg font-bold leading-tight">{fmt.full.format(selT)}</p>
            <p className="text-sm italic text-umber">{mounted ? hijriFull(lang, toHijri(selT)) : " "}</p>
            {!byDay.has(selDay!) && <p className="text-xs italic text-umber/80">{t["tl.cal.noDay"]}</p>}
          </>
        ) : (
          <>
            <p className="font-display text-lg font-bold capitalize leading-tight">
              {fmt.long.format(first)} {year}
            </p>
            <p className="text-sm italic text-umber">{monthHijri || " "}</p>
          </>
        )}
      </div>

      {/* legenda marker */}
      <ul className="mt-2 flex flex-wrap justify-center gap-x-5 gap-y-1 text-[0.65rem] text-umber">
        {KINDS.map((k) => (
          <li key={k.id} className="flex items-center gap-1.5">
            <span aria-hidden className={`inline-block size-2.5 ${DOT[k.id]}`} />
            <L v={k.name} />
          </li>
        ))}
        <li className="italic">
          <T k="tl.cal.size" />
        </li>
      </ul>
    </nav>
  );
}
