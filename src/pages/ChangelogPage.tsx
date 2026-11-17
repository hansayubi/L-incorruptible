import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { formatIssueDate, getChangelog, issueLabel } from "@/lib/changelog";
import { usePageTitle } from "@/lib/meta";

// Catatan Edisi: daftar pembaruan website, terbaru paling atas.
// Tiap nomor hanya menampilkan judulnya; rinciannya terbuka saat diklik (<details>, tanpa JS).
export default function ChangelogPage() {
  usePageTitle("Edition Notes");
  const { lang } = useLang();
  const issues = getChangelog();

  return (
    <article>
      <header className="text-center mb-10">
        <p className="kicker"><T k="changelog.kicker" /></p>
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2"><T k="changelog.title" /></h1>
        <p className="italic text-olive mt-3"><T k="changelog.subtitle" /></p>
        <div className="rule-double mt-6" />
      </header>

      <ol className="border-t border-ink">
        {issues.map((issue, i) => (
          <li key={`${issue.volume}-${issue.number}`} className="border-b border-fog">
            <details className="edition group">
              <summary className="flex items-start gap-3 sm:gap-5 py-4 cursor-pointer list-none select-none hover:bg-fog/25 px-1">
                <div className="hidden sm:block w-28 shrink-0 pt-1 text-[0.68rem] uppercase tracking-[0.18em] text-brass leading-snug">
                  {issueLabel(issue)}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[0.68rem] uppercase tracking-[0.18em] text-umber">
                    <span className="sm:hidden text-brass">{issueLabel(issue)} · </span>
                    {formatIssueDate(issue.date, lang)}
                    {i === 0 && (
                      <span className="inline-block whitespace-nowrap ml-2 px-1.5 py-px border border-brass text-brass">
                        <T k="changelog.latest" />
                      </span>
                    )}
                  </p>
                  <h2 className="font-display font-bold text-lg sm:text-xl leading-snug mt-0.5 group-open:text-brass">
                    <L v={issue.headline} />
                  </h2>
                </div>
                <span
                  aria-hidden
                  className="shrink-0 pt-1 font-display text-xl leading-none text-umber transition-transform duration-200 group-open:rotate-90"
                >
                  ›
                </span>
              </summary>

              <ul className="pb-5 pl-1 sm:pl-[8.25rem] pr-1 sm:pr-10 max-w-[64rem] space-y-2">
                {issue.items.map((item, j) => (
                  <li key={j} className="flex gap-2.5 leading-relaxed text-news [text-align-last:start]">
                    <span aria-hidden className="text-brass shrink-0">❧</span>
                    <span><L v={item} /></span>
                  </li>
                ))}
              </ul>
            </details>
          </li>
        ))}
      </ol>
    </article>
  );
}
