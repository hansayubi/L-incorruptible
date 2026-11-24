import { Link, useParams } from "react-router";
import { GammaIcon } from "@/components/GammaIcons";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { getGammaItem } from "@/lib/gamma";
import { pick } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import NotFoundPage from "@/pages/NotFoundPage";

// Halaman satu item Gamma (/gamma/<slug>): The Mind Palace, The Forge, The Momentary Record, The Sanctuary, The Intertwined Fates.
// SEMENTARA kosong: kicker fungsi (mis. "Te · Profit"), nama, keterangan, ilustrasi SVG, keterangan "sedang disiapkan".
// Isinya ditulis pemilik nanti — JANGAN dikarang. Data: content/gamma.json.
export default function GammaItemPage() {
  const { slug = "" } = useParams();
  const found = getGammaItem(slug);
  const { lang } = useLang();
  usePageTitle(found ? pick(found.item.name, "en") : undefined);
  if (!found) return <NotFoundPage />;
  const { item, block } = found;
  return (
    <article>
      <header className="text-center mb-10">
        <p className="kicker">
          {block.fn} · <L v={block.meaning} />
        </p>
        <h1 className="type-page-title font-display mt-2"><L v={item.name} /></h1>
        <p className="italic text-olive mt-3"><L v={item.desc} /></p>
        <div className="rule-double mt-6" />
      </header>

      <GammaIcon name={item.icon ?? item.slug} className="mx-auto block h-56 w-56 text-brass" />
      <p className="mt-6 text-center italic text-umber"><T k="gamma.item.soon" /></p>

      <div className="mt-10 text-center">
        <Link to="/gamma" className="text-btn" lang={lang}>
          <T k="gamma.back" />
        </Link>
      </div>
    </article>
  );
}
