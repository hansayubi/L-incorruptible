import { Link, useParams } from "react-router";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { getArticle } from "@/lib/content";
import { DEFAULT_LANG, pick, type Localized } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import type { Article, ArticleBlock } from "@/lib/types";
import NotFoundPage from "./NotFoundPage";

// /articles/:slug — artikel (content/articles.json), tata letak ala halaman depan: kicker, judul besar, byline,
// lalu kolom koran dengan huruf kapital besar. kind "reprint" = tulisan orang lain → kotak "bukan tulisan saya";
// kind "own" = tulisan pemilik website (mis. studi kasus skripsi di portofolio).
// Isi artikel ikut bahasa website: en = teks sumber, bahasa lain = terjemahan redaksi (diberi keterangan).

const linkClass = "underline decoration-brass/40 underline-offset-4 hover:text-brass hover:decoration-brass";

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={linkClass}>
      {children}
      <span aria-hidden className="ml-1 text-brass not-italic">↗</span>
    </a>
  );
}

function ArticleCredit({ a }: { a: Article }) {
  if (!a.source) return null;
  return (
    <aside className="border-l-2 border-brass bg-fog/25 px-4 py-3 text-sm italic text-umber leading-relaxed">
      <span className="not-italic font-bold text-ink"><T k="reading.notmine" /></span>{" "}
      <T k="reading.by" /> {a.author}. <T k="article.source" />: <Ext href={a.source.href}>{a.source.name}</Ext>
      {a.original && (
        <>
          {" · "}
          <T k="article.original" />: <Ext href={a.original.href}>{a.original.name}</Ext>
        </>
      )}
      {a.license && (
        <>
          {" · "}
          <T k="article.license" />: <Ext href={a.license.href}>{a.license.name}</Ext>
        </>
      )}
    </aside>
  );
}

/** Sel pendek (kode, huruf, label singkat) → tebal & tak terpotong di kolom pertama tabel. */
const isShort = (c: Localized) => (typeof c === "string" ? c : (c.en ?? "")).length <= 24;

/** Satu blok isi: paragraf (menjorok kecuali pertama), subjudul, daftar, atau tabel selebar halaman. */
function Block({ b, first }: { b: ArticleBlock; first: boolean }) {
  if ("p" in b)
    return (
      <p className={"mb-2 " + (first ? "" : "indent-6")}>
        <L v={b.p} />
      </p>
    );
  if ("h" in b)
    return (
      <h3 className="font-display font-bold italic text-base leading-snug mt-4 mb-1.5 break-after-avoid text-olive [text-align:left]">
        <L v={b.h} />
      </h3>
    );
  if ("list" in b) {
    const Tag = b.ordered ? "ol" : "ul";
    return (
      <Tag className={`mb-3 pl-6 space-y-1.5 ${b.ordered ? "list-decimal" : "list-disc"} marker:text-brass`}>
        {b.list.map((it, i) => (
          <li key={i}>
            <L v={it} />
          </li>
        ))}
      </Tag>
    );
  }
  if ("sources" in b)
    return (
      <ol start={b.start} className="mb-3 pl-8 space-y-1 list-decimal marker:text-brass text-[0.82rem] leading-snug [text-align:left] break-words">
        {b.sources.map((it, i) => (
          <li key={i}>
            {it.href ? (
              <Ext href={it.href}>
                <L v={it.text} />
              </Ext>
            ) : (
              <L v={it.text} />
            )}
          </li>
        ))}
      </ol>
    );
  return (
    <div className="article-table my-4 overflow-x-auto">
      <table className="w-full border-collapse text-[0.82rem] leading-snug [text-align:left]">
        <thead>
          <tr>
            {b.table.head.map((c, i) => (
              <th key={i} className="border-y-2 border-ink px-2 py-1.5 font-display font-bold text-left align-bottom">
                <L v={c} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {b.table.rows.map((row, r) => (
            <tr key={r} className="border-b border-fog">
              {row.map((c, i) => (
                <td key={i} className={"px-2 py-1.5 align-top " + (i === 0 && isShort(c) ? "font-bold whitespace-nowrap" : "")}>
                  <L v={c} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function ArticlePage() {
  const { slug } = useParams();
  const a = getArticle(slug);
  const { lang } = useLang();
  usePageTitle(a ? pick(a.title, DEFAULT_LANG) : "Not Found");
  if (!a) return <NotFoundPage />;
  const own = a.kind === "own";
  const sourceLang = a.sourceLang ?? "en";

  return (
    <article>
      <header className="text-center mb-8">
        <p className="kicker">{a.kicker ? <L v={a.kicker} /> : <T k="article.kicker" />}</p>
        <h1 className="font-display font-black text-[clamp(2.25rem,9vw,4.25rem)] leading-[1.02] mt-2 text-balance">
          <L v={a.title} />
        </h1>
        {a.subtitle && (
          <p className="font-display italic text-[clamp(1.15rem,3.5vw,1.6rem)] text-olive mt-3 text-balance">
            <L v={a.subtitle} />
          </p>
        )}
        <p className="mt-4 text-base sm:text-lg text-olive italic">
          <T k="home.by" /> <span className="not-italic font-bold text-ink">{a.author}</span>
          {a.year && <> · {a.year}</>}
        </p>
      </header>

      <div className="rule-thick mb-4" />
      {!own && <ArticleCredit a={a} />}
      {lang !== sourceLang && (typeof a.title === "string" || lang in a.title) && (
        <p className="mt-2 text-xs italic text-umber">
          {a.translatedNote ? <L v={a.translatedNote} /> : <T k={own ? "article.translatedOwn" : "article.translated"} />}
        </p>
      )}
      {a.dateline && (
        <p className="mt-4 text-sm italic text-olive leading-relaxed text-news [text-align-last:start]">
          <L v={a.dateline} />
        </p>
      )}
      <div className="rule-thin mt-4 mb-6" />

      <div className="newspaper-columns md:columns-2 lg:columns-3 text-[1.02rem] leading-relaxed text-news [text-align-last:start]">
        {a.sections.map((s, si) => (
          <section key={si} className={si === 0 ? "dropcap" : undefined}>
            {s.heading && (
              <h2 className="font-display font-bold text-xl leading-tight mt-5 first:mt-0 mb-2 break-after-avoid border-b border-fog pb-1">
                <L v={s.heading} />
              </h2>
            )}
            {(s.blocks ?? (s.paragraphs ?? []).map((p): ArticleBlock => ({ p }))).map((b, bi, all) => (
              <Block key={bi} b={b} first={bi === 0 || !("p" in (all[bi - 1] ?? {}))} />
            ))}
          </section>
        ))}
      </div>

      <footer className="rule-double mt-12 pt-5 flex flex-wrap items-center justify-between gap-4 text-sm">
        <Link to={a.back?.to ?? "/hobbies/reading"} className={linkClass}>
          ← {a.back ? <L v={a.back.label} /> : <T k="article.back" />}
        </Link>
        {!own && <span className="italic text-umber"><T k="reading.notmine" /></span>}
      </footer>
    </article>
  );
}
