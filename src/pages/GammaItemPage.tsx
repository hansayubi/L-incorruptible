import { Link, useParams } from "react-router";
import { greetOnce } from "@/lib/bismillah";
import { GammaIcon } from "@/components/GammaIcons";
import { GammaItemCard } from "@/components/GammaItemCard";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { findGammaItem, useGamma } from "@/lib/gamma";
import { pick } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import NotFoundPage from "@/pages/NotFoundPage";

// Halaman satu item Gamma (/gamma/<slug>) — PRIVAT, hanya mode admin (dev). Data: private/gamma.json (lewat API dev).
// Item biasa: kicker fungsi, nama, keterangan (bila ada), ilustrasi SVG, "sedang disiapkan". Item PERANTARA (punya `children`):
// kartu-kartu anak menggantikan keterangan "sedang disiapkan". Halaman anak: kicker memuat nama induk, tombol kembali ke induk.
// JANGAN dikarang isinya.
// Ikon kecil untuk tombol tautan (garis, warna mengikuti teks; gaya sama dengan ikon Mind Palace).
const LINK_ICONS: Record<string, React.ReactNode> = {
  "/quran": (
    <path d="M4 5.5C6.5 4 9.5 4 12 5.5C14.5 4 17.5 4 20 5.5V18.5C17.5 17 14.5 17 12 18.5C9.5 17 6.5 17 4 18.5ZM12 5.5V18.5" />
  ),
  "/habits": (
    <>
      <rect x="4" y="5" width="16" height="15" rx="2" />
      <path d="M4 10h16M8.5 3v4M15.5 3v4M9 15.2l2 2 4-4" />
    </>
  ),
};

export default function GammaItemPage() {
  const { slug = "" } = useParams();
  const data = useGamma();
  const found = data ? findGammaItem(data, slug) : undefined;
  const { lang } = useLang();
  usePageTitle(found ? pick(found.item.name, "en") : undefined);
  if (!data) return null;
  if (!found) return <NotFoundPage />;
  const { item, block, parent } = found;
  return (
    <article>
      <header className="mb-10 text-center">
        <p className="kicker">
          {block.fn} · <L v={block.meaning} />
          {parent && (
            <>
              {" · "}
              <L v={parent.name} />
            </>
          )}
        </p>
        <h1 className="type-page-title mt-2 font-display"><L v={item.name} /></h1>
        {item.desc && <p className="mt-3 italic text-olive"><L v={item.desc} /></p>}
        <div className="rule-double mt-6" />
      </header>

      {item.links?.length ? (
        <ul className="flex flex-wrap justify-center gap-x-8 gap-y-3">
          {item.links.map((l) => (
            <li key={l.to}>
              <Link to={l.to} onClick={l.to === "/quran" ? greetOnce : undefined} className="text-btn inline-flex items-center gap-2" lang={lang}>
                {LINK_ICONS[l.to] && (
                  <svg viewBox="0 0 24 24" aria-hidden className="h-[1.1rem] w-[1.1rem] shrink-0" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round">
                    {LINK_ICONS[l.to]}
                  </svg>
                )}
                <L v={l.label} /> ›
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      {item.children?.length ? (
        <ul className="flex flex-wrap justify-center gap-6">
          {item.children.map((c) => (
            <li key={c.slug} className="w-[min(17rem,100%)]">
              <GammaItemCard item={c} alt={pick(c.name, lang)} />
            </li>
          ))}
        </ul>
      ) : (
        <>
          <GammaIcon name={item.icon ?? item.slug} className="mx-auto block h-56 w-56 text-brass" />
          <p className="mt-6 text-center italic text-umber"><T k="gamma.item.soon" /></p>
        </>
      )}

      <div className="mt-10 text-center">
        <Link to={parent ? `/gamma/${parent.slug}` : "/gamma"} className="text-btn" lang={lang}>
          {parent ? (
            <>
              ← <L v={parent.name} />
            </>
          ) : (
            <T k="gamma.back" />
          )}
        </Link>
      </div>
    </article>
  );
}
