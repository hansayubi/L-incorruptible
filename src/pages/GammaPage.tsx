import { T } from "@/components/i18n/LangProvider";
import { usePageTitle } from "@/lib/meta";

// Halaman "Gamma": kerangka awal, isi menyusul.
export default function GammaPage() {
  usePageTitle("Gamma");
  return (
    <article>
      <header className="text-center mb-10">
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2"><T k="nav.gamma" /></h1>
        <p className="italic text-olive mt-3"><T k="gamma.soon" /></p>
        <div className="rule-double mt-6" />
      </header>
    </article>
  );
}
