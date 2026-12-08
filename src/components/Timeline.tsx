import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { DICT, LANG_HTML } from "@/lib/i18n";
import { isPlanning, kindOf, levelOf } from "@/lib/timeline-levels";
import type { TimelineEntry, TimelineYear } from "@/lib/types";

// Catatan per tahun: TAHUN besar di tengah, lalu catatan dikelompokkan per BULAN (dari `date` YYYY-MM-DD; urut tanggal),
// tiap baris diawali angka tanggalnya. Entri tanpa tanggal di kelompok terakhir ("tanpa tanggal").
// `only` memilih bagian: "lived" = Canon Event + Volitional Event + Achievement (sudah dijalani) · "planning" = rencana ke depan (garis putus-putus, titik kosong).
// Di bagian bawah tiap kartu tampil keterangan LEVEL (src/lib/timeline-levels.ts): canon → CANON_LEVELS, lainnya → LEVELS.
// KLIK kartu (semua pengunjung) → onView: pop-up LIHAT berisi cerita/deskripsi di baliknya (EntryScroll). Deskripsi TIDAK ditampilkan di kartu.
// onFulfill (mode admin, kartu Planning saja) → tombol ✓ "Tandai terlaksana" (FulfillScroll: Planning → Volitional Event).
// onEdit (mode admin saja) → ikon pena + kertas di kanan tag, membuka pop-up edit. `index` = posisi ASLI di y.entries (filter tidak menggeser indeks).

type Item = { e: TimelineEntry; index: number };

function groupByMonth(entries: Item[]): { month: number | null; items: Item[] }[] {
  const dated = entries.filter((x) => x.e.date).sort((a, b) => a.e.date!.localeCompare(b.e.date!) || a.index - b.index);
  const groups: { month: number | null; items: Item[] }[] = [];
  for (const it of dated) {
    const m = Number(it.e.date!.slice(5, 7));
    const last = groups[groups.length - 1];
    if (last && last.month === m) last.items.push(it);
    else groups.push({ month: m, items: [it] });
  }
  const undated = entries.filter((x) => !x.e.date);
  if (undated.length) groups.push({ month: null, items: undated });
  return groups;
}

/** Ikon edit: selembar kertas bergaris + pena tinta (fountain pen) di sudut kanan bawah. */
function EditIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4.5 3h8l4 4v6.5M4.5 3v17.5h7" />
      <path d="M12.5 3v4h4" />
      <path d="M7.5 11h6M7.5 14h4" />
      <g transform="rotate(40 17.5 16)">
        <rect x="15.9" y="9.5" width="3.2" height="8" rx="1.1" />
        <path d="M15.9 17.5h3.2L17.5 22z" fill="currentColor" />
        <path d="M17.5 17.8v1.6" stroke="var(--color-paper)" strokeWidth="0.8" />
      </g>
    </svg>
  );
}

/** Ikon "terlaksana": centang tinta di dalam lingkaran. */
function FulfillIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="size-5" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="8.5" />
      <path d="M8 12.3l2.7 2.7L16.2 9.3" />
    </svg>
  );
}

export function Timeline({
  years,
  only = "lived",
  showYear = true,
  onView,
  onEdit,
  onFulfill,
}: {
  years: TimelineYear[];
  only?: "lived" | "planning";
  showYear?: boolean;
  onView?: (year: number, index: number) => void;
  onEdit?: (year: number, index: number) => void;
  onFulfill?: (year: number, index: number) => void;
}) {
  const { lang } = useLang();
  const planned = only === "planning";

  if (years.length === 0) {
    return <p className="italic text-umber"><T k="timeline.empty" /></p>;
  }

  // Tanggal disimpan sebagai tengah malam UTC → formatter UTC (sama di server & browser, aman untuk hidrasi).
  const monthName = (m: number) =>
    new Intl.DateTimeFormat(LANG_HTML[lang], { month: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2000, m - 1, 1)));

  return (
    <div className="space-y-12">
      {years.map((y) => {
        const items = y.entries.map((e, index) => ({ e, index })).filter((x) => isPlanning(x.e) === planned);
        return (
          <section key={y.year}>
            {/* tahun di tengah = penanda tahun yang sedang dibuka */}
            {showYear && (
              <header className="text-center mb-8">
                <h3 className="type-display font-display">{y.year}</h3>
                <div className="rule-double mt-3 mx-auto max-w-xs" />
              </header>
            )}

            <div className="space-y-8 max-w-3xl mx-auto">
              {groupByMonth(items).map((g) => (
                <div key={g.month ?? "undated"}>
                  <h4 data-tl-month={g.month ?? undefined} className="type-month scroll-mt-20 font-display italic text-brass mb-3 flex items-center gap-3">
                    <span className="capitalize">{g.month ? monthName(g.month) : <T k="timeline.undated" />}</span>
                    <span aria-hidden className="h-px flex-1 bg-brass/40" />
                  </h4>
                  <ol className={`relative ml-3 sm:ml-6 border-l-2 ${planned ? "border-dashed border-brass" : "border-ink"}`}>
                    {g.items.map(({ e, index }) => {
                      const kind = kindOf(e.kind);
                      const level = levelOf(e.level, e.kind);
                      return (
                        <li key={index} data-tl-date={e.date} className="relative scroll-mt-24 pl-6 sm:pl-8 pb-5 last:pb-1">
                          <span
                            aria-hidden
                            className={`absolute -left-[9px] top-2 size-4 rounded-full border-2 ${planned ? "border-brass bg-paper" : "border-ink bg-brass"}`}
                          />
                          <div
                            className={`-mx-2 flex items-start gap-3 rounded-sm px-2 py-1 ${onView ? "cursor-pointer hover:bg-brass/10" : ""}`}
                            onClick={onView ? () => onView(y.year, index) : undefined}
                          >
                            {/* isi kartu: tanggal + judul + keterangan level (tombol → pop-up lihat; dapat difokus keyboard) */}
                            {(() => {
                              const body = (
                                <>
                                  <p className="font-bold text-lg leading-snug flex items-baseline gap-3">
                                    <span className="font-display font-black text-brass tabular-nums w-7 shrink-0 text-right">
                                      {e.date ? Number(e.date.slice(8, 10)) : planned ? "◇" : "✦"}
                                    </span>
                                    <span className="min-w-0 flex-1 break-words"><L v={e.title} /></span>
                                  </p>
                                  {/* keterangan level: lebih kecil & redup dari judul */}
                                  <p className="mt-1.5 pl-10 text-xs italic leading-snug text-umber/70"><L v={level.description} /></p>
                                </>
                              );
                              return onView ? (
                                <button
                                  type="button"
                                  aria-haspopup="dialog"
                                  title={DICT[lang]["tl.cardView"]}
                                  className="min-w-0 flex-1 cursor-pointer text-left focus-visible:outline-none"
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    onView(y.year, index);
                                  }}
                                >
                                  {body}
                                </button>
                              ) : (
                                <div className="min-w-0 flex-1">{body}</div>
                              );
                            })()}

                            {/* di kanan: Tag (jenis di atas, level di bawah) | tombol edit (admin) */}
                            <div className="flex shrink-0 items-start gap-2">
                              <span className="mt-1 flex flex-col items-end gap-1 text-[0.6rem] font-normal uppercase tracking-[0.14em] leading-none">
                                <span className={`border px-1.5 py-0.5 ${kind.tag}`}>
                                  <L v={kind.name} />
                                </span>
                                <span className="border border-umber/50 px-1.5 py-0.5 text-umber">
                                  <L v={level.name} />
                                </span>
                              </span>
                              {onFulfill && planned && (
                                <button
                                  type="button"
                                  title={DICT[lang]["tl.fulfill"]}
                                  aria-label={DICT[lang]["tl.fulfill"]}
                                  className="mt-0.5 grid size-8 place-items-center rounded-full text-brass transition-colors hover:bg-brass/15 hover:text-ink focus-visible:bg-brass/15"
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    onFulfill(y.year, index);
                                  }}
                                >
                                  <FulfillIcon />
                                </button>
                              )}
                              {onEdit && (
                                <button
                                  type="button"
                                  title={DICT[lang]["tl.cardEdit"]}
                                  aria-label={DICT[lang]["tl.cardEdit"]}
                                  className="mt-0.5 grid size-8 place-items-center rounded-full text-brass transition-colors hover:bg-brass/15 hover:text-ink focus-visible:bg-brass/15"
                                  onClick={(ev) => {
                                    ev.stopPropagation();
                                    onEdit(y.year, index);
                                  }}
                                >
                                  <EditIcon />
                                </button>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
