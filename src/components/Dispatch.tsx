import { Link } from "react-router";
import { L, LParagraphs, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { toRoman } from "@/lib/format";
import { DICT, type Localized } from "@/lib/i18n";
import type { Dispatch as DispatchData, ProjectGroup } from "@/lib/types";

// Blok berita "Dispatches" di halaman depan (dipakai untuk Proyek, Riwayat Pendidikan, Pengalaman Kerja):
// kicker + "Terakhir diperbarui", lalu satu/lebih judul besar setara, masing-masing berisi subjudul (opsional)
// dan baris yang bisa diklik (seperti Catatan Edisi, <details> tanpa JS) untuk menampilkan penjelasannya.
// Nomor (No. I, II, …) dimulai ulang per judul besar.
/** Isi baris yang dibuka: paragraf + poin bertanda ◆. Kosong → "Rincian menyusul". Dipakai juga di HobbyPage. */
export function EntryBody({
  body,
  points,
}: {
  body?: Localized;
  points?: { title: Localized; body: Localized }[];
}) {
  const hasPoints = !!points && points.length > 0;
  if (!body && !hasPoints) {
    return (
      <p className="italic text-umber">
        <T k="home.projects.soon" />
      </p>
    );
  }
  return (
    <>
      {body && (
        <div className="space-y-3">
          <LParagraphs v={body} className="leading-relaxed text-news [text-align-last:start]" />
        </div>
      )}
      {hasPoints && (
        <ul className="mt-3 space-y-2.5 text-[0.95rem] leading-relaxed">
          {points!.map((pt, j) => (
            <li key={j} className="flex gap-2">
              <span aria-hidden className="text-brass text-xs pt-1.5">◆</span>
              <span className="text-news [text-align-last:start]">
                <span className="font-bold"><L v={pt.title} /></span>{" "}
                <span className="text-olive"><L v={pt.body} /></span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Groups({ groups }: { groups: ProjectGroup[] }) {
  // nomor awal tiap kategori (berurutan melintasi kategori dalam satu judul besar)
  const firstNo = groups.map((_, gi) => groups.slice(0, gi).reduce((n, g) => n + g.items.length, 1));
  return (
    <>
      {groups.map((g, gi) => (
        <div key={gi} className={g.title ? "mt-6" : undefined}>
          {g.title ? (
            <h3 className="kicker border-b border-ink pb-1">
              <L v={g.title} />
            </h3>
          ) : null}
          <ol>
            {g.items.map((p, i) => (
              <li key={i} className="border-b border-fog">
                <details className="edition group">
                  <summary className="flex items-start gap-3 sm:gap-5 py-3 cursor-pointer list-none select-none hover:bg-fog/25 px-1">
                    <div className="w-14 sm:w-28 shrink-0 pt-1.5 text-[0.68rem] uppercase tracking-[0.18em] text-brass">
                      No. {toRoman(firstNo[gi] + i)}
                    </div>
                    <div className="flex-1 min-w-0">
                      {p.org && (
                        <p className="text-[0.68rem] uppercase tracking-[0.18em] text-umber">
                          <L v={p.org} /> ›
                        </p>
                      )}
                      <h4 className="font-display font-bold text-lg sm:text-xl leading-snug group-open:text-brass">
                        {p.to ? (
                          <Link
                            to={p.to}
                            className="underline decoration-brass/40 decoration-1 underline-offset-4 hover:text-brass hover:decoration-brass"
                          >
                            <L v={p.title} />
                            <span aria-hidden className="ml-1 text-brass">›</span>
                          </Link>
                        ) : (
                          <L v={p.title} />
                        )}
                      </h4>
                      {p.tagline && (
                        <p className="text-sm italic text-umber leading-snug mt-0.5">
                          <L v={p.tagline} />
                        </p>
                      )}
                    </div>
                    <span
                      aria-hidden
                      className="shrink-0 pt-1 font-display text-xl leading-none text-umber transition-transform duration-200 group-open:rotate-90"
                    >
                      ›
                    </span>
                  </summary>
                  <div className="pb-5 pl-1 sm:pl-[8.25rem] pr-1 sm:pr-10 max-w-[64rem]">
                    <EntryBody body={p.body} points={p.points} />
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </>
  );
}

export function Dispatch({ data }: { data: DispatchData }) {
  const { lang } = useLang();
  const sections = data.sections
    .map((sec) => ({ ...sec, groups: sec.groups.filter((g) => g.items.length > 0) }))
    .filter((sec) => sec.groups.length > 0);
  if (sections.length === 0) return null;

  return (
    <div className="space-y-12">
      {sections.map((sec, si) => (
        <section key={si}>
          {si === 0 && (
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <p className="kicker"><L v={data.kicker} /></p>
              <p className="text-xs italic text-umber">
                <T k="home.projects.updated" />: <L v={data.updated} />
              </p>
            </div>
          )}
          <h2 className="font-display font-black text-[clamp(1.75rem,5vw,2.75rem)] leading-tight mt-1">
            <L v={sec.title} />
            {sec.org && (
              <span className="font-normal italic text-brass text-[0.5em] align-middle whitespace-nowrap">
                {" · "}
                {sec.orgTo ? (
                  // nama grup → halaman khususnya (mis. /alayyubi-group)
                  <Link
                    to={sec.orgTo}
                    title={DICT[lang]["group.visit"]}
                    className="underline decoration-brass/50 decoration-1 underline-offset-[0.2em] hover:decoration-brass hover:text-ink"
                  >
                    <L v={sec.org} />
                    <span aria-hidden className="ml-1 not-italic">›</span>
                  </Link>
                ) : (
                  <L v={sec.org} />
                )}
              </span>
            )}
          </h2>
          <div className="rule-thick mt-3" />
          <Groups groups={sec.groups} />
        </section>
      ))}
    </div>
  );
}
