import { Link } from "react-router";
import { L, T } from "@/components/i18n/LangProvider";
import { LiveClock } from "@/components/LiveClock";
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
  return (
    <div className="text-center mb-8">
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
