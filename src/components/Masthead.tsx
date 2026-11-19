import { Link } from "react-router";
import { L, T } from "@/components/i18n/LangProvider";
import { LiveClock } from "@/components/LiveClock";
import { PrintButton } from "@/components/PrintButton";
import { isAdmin } from "@/lib/admin";
import { setCardsHidden, useCardsHidden } from "@/lib/display-settings";
import { useLang } from "@/components/i18n/lang-context";
import { issueLabel, latestIssue } from "@/lib/changelog";
import { toRoman } from "@/lib/format";
import { useServerNow, wibYear } from "@/lib/server-time";
import { DICT, type Localized } from "@/lib/i18n";

type Props = {
  title: string;
  motto: Localized;
  location: Localized;
};

export function Masthead({ title, motto, location }: Props) {
  // Volume & Nomor = edisi terbaru di content/changelog.json → tautan ke Catatan Edisi.
  const issue = latestIssue();
  const { lang } = useLang();
  // "Anno" = tahun SEKARANG (WIB, waktu server). Sebelum jam siap / saat prerender: tahun edisi terbaru.
  const now = useServerNow();
  const year = now != null ? wibYear(now) : Number(issue?.date.slice(0, 4)) || undefined;
  const papersHidden = useCardsHidden();
  const ear = "inline-flex items-center gap-1.5 uppercase tracking-[0.2em] underline-offset-4 decoration-brass hover:underline hover:text-brass";
  return (
    <div className="text-center mb-8">
      {/* Baris kecil di atas kepala koran: sembunyikan kertas kecil (layar lebar saja) · cetak · Quiller Realm (dev saja).
          Tidak ikut difoto (data-snapshot-skip) maupun dicetak. */}
      <div data-snapshot-skip className="print:hidden flex items-center justify-between gap-4 pb-1.5 text-[0.6rem] sm:text-[0.65rem] text-umber">
        <span>
          <button
            type="button"
            onClick={() => setCardsHidden(!papersHidden)}
            aria-pressed={papersHidden}
            className={`${ear} hidden md:inline-flex`}
          >
            <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
              <rect x="4" y="3" width="11" height="15" />
              <path d="M9 21h11V8" />
              {papersHidden ? null : <path d="M7 7h5M7 10h5M7 13h3" />}
            </svg>
            {DICT[lang][papersHidden ? "masthead.showPapers" : "masthead.hidePapers"]}
          </button>
        </span>
        <span className="flex items-center gap-3">
          <PrintButton ear />
          {isAdmin && (
            <>
              <span aria-hidden>·</span>
              <Link to="/admin" className={ear}>
                <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
                  <path d="M20 4C13 5 8 10 6 18l-2 2M6 18c4-1 7-3 9-6M12 8c2 0 4 1 5 2" />
                </svg>
                <T k="nav.quiller" />
              </Link>
            </>
          )}
        </span>
      </div>
      <div className="rule-thin pt-1.5 pb-1.5 flex justify-between text-[0.65rem] sm:text-xs uppercase tracking-[0.2em] text-umber">
        {issue ? (
          <Link
            to="/changelog"
            className="underline-offset-4 decoration-brass hover:underline hover:text-brass"
            title={DICT[lang]["changelog.title"]}
          >
            {issueLabel(issue)}
          </Link>
        ) : (
          <span>Vol. I</span>
        )}
        <span className="hidden sm:inline">
          <T k="masthead.edition" /> · <L v={location} /> · <LiveClock />
        </span>
        {/* "Anno MMXXVI" → kalender (The Almanac) */}
        <Link
          to="/calendar"
          title={DICT[lang]["calendar.title"]}
          className="underline-offset-4 decoration-brass hover:underline hover:text-brass"
        >
          {year ? `Anno ${toRoman(year)}` : "—"}
        </Link>
      </div>
      <div className="rule-double" />
      <h1 className="font-masthead text-[clamp(2.4rem,12vw,6rem)] leading-none pt-4 sm:pt-6 pb-1 break-words">
        {title}
      </h1>
      {/* "— Hall of Fame —" → sorotan pencapaian */}
      <p className="pb-3 sm:pb-4">
        <Link
          to="/hall-of-fame"
          className="kicker !text-[0.7rem] sm:!text-xs hover:!text-ink underline-offset-4 decoration-brass hover:underline"
        >
          — <T k="hof.link" /> —
        </Link>
      </p>
      <div className="rule-thin" />
      <p className="py-2 italic text-sm sm:text-base text-olive">
        “<L v={motto} />”
      </p>
      <div className="rule-double" />
    </div>
  );
}
