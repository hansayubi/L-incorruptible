import { L, T } from "@/components/i18n/LangProvider";
import type { TimelineYear } from "@/lib/types";

// Timeline berbentuk garis vertikal dengan titik per tahun.
// variant "past"  = pencapaian (publik)
// variant "plan"  = rencana ke depan (privat, garis putus-putus)
export function Timeline({
  years,
  variant = "past",
}: {
  years: TimelineYear[];
  variant?: "past" | "plan";
}) {
  const isPlan = variant === "plan";

  if (years.length === 0) {
    return <p className="italic text-umber"><T k="timeline.empty" /></p>;
  }

  return (
    <ol
      className={`relative ml-3 sm:ml-6 border-l-2 ${
        isPlan ? "border-dashed border-brass" : "border-ink"
      }`}
    >
      {years.map((y) => (
        <li key={y.year} className="relative pl-8 sm:pl-12 pb-10 last:pb-2">
          <span
            aria-hidden
            className={`absolute -left-[11px] top-1.5 size-5 rounded-full border-2 ${
              isPlan ? "border-brass bg-paper" : "border-ink bg-brass"
            }`}
          />
          <h3
            className={`font-display font-black text-3xl sm:text-4xl leading-none ${
              isPlan ? "text-brass" : ""
            }`}
          >
            {y.year}
          </h3>
          <div className="rule-thin mt-2 mb-4 max-w-xl" />
          <ul className="space-y-4 max-w-2xl">
            {y.entries.map((e, i) => (
              <li key={i}>
                <p className="font-bold text-lg leading-snug">
                  <span className="text-brass mr-2">{isPlan ? "◇" : "✦"}</span>
                  <L v={e.title} />
                </p>
                {e.description && (
                  <p className="text-olive leading-relaxed mt-1"><L v={e.description} /></p>
                )}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}
