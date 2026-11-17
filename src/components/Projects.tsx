import { L, T } from "@/components/i18n/LangProvider";
import { toRoman } from "@/lib/format";
import type { Projects as ProjectsData } from "@/lib/types";

// Halaman "berita singkat": tiap proyek jadi satu artikel pendek berjudul.
export function Projects({ data }: { data: ProjectsData }) {
  if (data.items.length === 0) return null;

  return (
    <section>
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <p className="kicker"><T k="home.projects.kicker" /></p>
        <p className="text-xs italic text-umber">
          <T k="home.projects.updated" />: <L v={data.updated} />
        </p>
      </div>
      <h2 className="font-display font-black text-[clamp(1.75rem,5vw,2.75rem)] leading-tight mt-1">
        <T k="home.projects.title" />
      </h2>
      <div className="rule-thick mt-3 mb-6" />

      <div className="grid gap-x-10 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((p, i) => (
          <article key={i} className="rule-thin pt-3">
            <p className="kicker !text-[0.65rem]">No. {toRoman(i + 1)}</p>
            <h3 className="font-display font-bold text-xl leading-snug mt-1 mb-2 text-balance">
              <L v={p.title} />
            </h3>
            <p className="leading-relaxed text-news">
              <L v={p.body} />
            </p>
            {p.points && p.points.length > 0 && (
              <ul className="mt-3 space-y-2.5 text-[0.95rem] leading-relaxed">
                {p.points.map((pt, j) => (
                  <li key={j} className="flex gap-2">
                    <span aria-hidden className="text-brass text-xs pt-1.5">◆</span>
                    <span className="text-news">
                      <span className="font-bold"><L v={pt.title} /></span>{" "}
                      <span className="text-olive"><L v={pt.body} /></span>
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
