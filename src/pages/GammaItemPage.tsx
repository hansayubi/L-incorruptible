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
              <Link to={l.to} onClick={l.to === "/quran" ? greetOnce : undefined} className="text-btn" lang={lang}>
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
