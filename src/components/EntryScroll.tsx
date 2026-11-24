import { useEffect, useRef } from "react";
import { L, LParagraphs, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { DICT, LANG_HTML, pick } from "@/lib/i18n";
import { kindOf, levelOf } from "@/lib/timeline-levels";
import type { TimelineEntry } from "@/lib/types";

// Pop-up LIHAT (untuk SEMUA pengunjung) di atas kartu timeline: gulungan kertas jadul (.scroll-dialog / .scroll-sheet) berisi cerita
// atau deskripsi di balik catatan — Canon Event, Achievement, maupun Planning. Hanya baca; edit lewat ikon pena di kartu (admin).
export default function EntryScroll({ entry, onClose }: { entry: TimelineEntry; onClose: () => void }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const { lang } = useLang();
  const t = DICT[lang];
  const kind = kindOf(entry.kind);
  const level = levelOf(entry.level, entry.kind);
  const story = pick(entry.description, lang).trim();
  const planning = kind.id === "planning";

  useEffect(() => {
    dlg.current?.showModal();
  }, []);

  // Tanggal UTC (aman lintas zona), nama bulan sesuai bahasa.
  const date = entry.date
    ? new Intl.DateTimeFormat(LANG_HTML[lang], { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${entry.date}T00:00:00Z`))
    : null;

  return (
    <dialog
      ref={dlg}
      className="scroll-dialog"
      aria-label={pick(entry.title, lang)}
      onClose={onClose}
      onClick={(e) => e.target === dlg.current && dlg.current?.close()}
    >
      <div className="scroll-sheet">
        <div className="scroll-body space-y-4">
          <div className="text-center">
            <p className="kicker"><T k="tl.story" /></p>
            <h3 className="type-dialog font-display mt-1 break-words"><L v={entry.title} /></h3>
            {date && <p className="mt-1 text-sm italic text-umber">{date}</p>}
            <div className="rule-double mt-3 mx-auto max-w-[12rem]" />
          </div>

          {/* tag jenis + level, sama seperti di kartu */}
          <p className="flex flex-wrap items-center justify-center gap-2 text-[0.6rem] uppercase tracking-[0.14em] leading-none">
            <span
              className={`border px-1.5 py-0.5 ${
                kind.id === "canon" ? "border-ink bg-ink text-paper" : planning ? "border-dashed border-brass text-brass" : "border-brass text-brass"
              }`}
            >
              <L v={kind.name} />
            </span>
            <span className="border border-umber/50 px-1.5 py-0.5 text-umber"><L v={level.name} /></span>
          </p>
          <p className="text-center text-xs italic leading-snug text-umber/80"><L v={level.description} /></p>

          <div className="rule-thin" />
          {story ? (
            <LParagraphs v={entry.description} className="leading-relaxed text-olive" />
          ) : (
            <p className="text-center italic text-umber">{t["tl.noStory"]}</p>
          )}

          <div className="flex justify-center border-t border-umber/40 pt-3">
            <button type="button" className="text-btn" onClick={() => dlg.current?.close()}>
              {t["tl.close"]}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
}
