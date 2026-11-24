import { useEffect, useRef } from "react";
import { GammaItemCard } from "@/components/GammaItemCard";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { useMusic } from "@/components/music/music-context";
import { isAutoplay } from "@/lib/autoplay-store";
import { useGamma } from "@/lib/gamma";
import { pick } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";

// Halaman "Gamma" (dibuka dari jarum detik jam dinding): nilai hidup pemilik, sejalan dengan nilai kuadra Gamma
// dalam Socionics (Te · Ni · Se · Fi). Isi = private/gamma.json (draf pemilik, PRIVAT): "Things I Deeply Care About" → empat blok
// Te (Profit) · Ni (Time) · Se (Force) · Fi (Relation), tiap blok berisi kartu item (GammaItemCard). Kartu → halaman item /gamma/<slug>
// (GammaItemPage; item dengan `children` = halaman perantara berisi kartu anak) atau `to`. JANGAN mengarang isi nilai di luar data pemilik.
// Masuk halaman ini → musik "The Hour of Scattering" otomatis diputar lewat pemutar gramofon global (content/music.json).
const THEME = "The Hour of Scattering";

export default function GammaPage() {
  usePageTitle("Gamma");
  const data = useGamma();
  const { lang } = useLang();
  const music = useMusic();
  // nilai terbaru untuk efek sekali-jalan di bawah (tanpa memicu ulang efek)
  const latest = useRef(music);
  useEffect(() => {
    latest.current = music;
  });

  // Putar lagu tema begitu halaman dibuka. Bila peramban memblokir (belum ada interaksi), ulangi pada interaksi pertama.
  useEffect(() => {
    if (!isAutoplay()) return; // autoplay dimatikan di roda gigi
    const idx = latest.current.tracks.findIndex((t) => t.src.includes(THEME));
    if (idx < 0) return;
    const m = latest.current;
    if (!(m.index === idx && m.playing)) m.select(idx);
    const retry = (e: Event) => {
      const cur = latest.current;
      if ((e.target as Element | null)?.closest?.("#music-panel")) return; // jangan menimpa pilihan pengunjung di pemutar
      if (!(cur.index === idx && cur.playing)) cur.select(idx);
    };
    window.addEventListener("pointerdown", retry, { once: true });
    window.addEventListener("keydown", retry, { once: true });
    return () => {
      window.removeEventListener("pointerdown", retry);
      window.removeEventListener("keydown", retry);
    };
  }, []);
  return (
    <article>
      <header className="text-center mb-10">
        <p className="kicker"><T k="gamma.kicker" /></p>
        <h1 className="type-page-title font-display mt-2"><T k="nav.gamma" /></h1>
        <p className="font-display text-lg tracking-[0.3em] text-brass mt-2">Te · Ni · Se · Fi</p>
        <div className="rule-double mt-6" />
      </header>

      {/* Things I Deeply Care About */}
      <h2 className="type-section font-display text-center">{data && <L v={data.heading} />}</h2>

      {(data?.blocks ?? []).map((b) => (
        <section key={b.fn} className="mt-12">
          <div className="text-center">
            <p className="kicker tracking-[0.3em]">
              {b.fn} · <L v={b.meaning} />
            </p>
            <h3 className="type-subsection font-display mt-1"><L v={b.title} /></h3>
            <div className="rule-thin mx-auto mt-3 max-w-xs" />
          </div>
          <ul className="mt-6 flex flex-wrap justify-center gap-6">
            {b.items.map((it) => (
              <li key={it.slug} className="w-[min(17rem,100%)]">
                <GammaItemCard item={it} alt={pick(it.name, lang)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
