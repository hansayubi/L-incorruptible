import { useEffect, useRef } from "react";
import { Link } from "react-router";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { useMusic } from "@/components/music/music-context";
import { DICT } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";

// Halaman "Gamma" (dibuka dari jarum detik jam dinding): nilai hidup pemilik, sejalan dengan nilai kuadra Gamma
// dalam Socionics (Te · Ni · Se · Fi). Isi nilai ditulis pemilik nanti — JANGAN dikarang. Tombol menuju Timeline (/timeline).
// Masuk halaman ini → musik "The Hour of Scattering" otomatis diputar lewat pemutar gramofon global (content/music.json).
const THEME = "The Hour of Scattering";
export default function GammaPage() {
  usePageTitle("Gamma");
  const { lang } = useLang();
  const music = useMusic();
  // nilai terbaru untuk efek sekali-jalan di bawah (tanpa memicu ulang efek)
  const latest = useRef(music);
  useEffect(() => {
    latest.current = music;
  });

  // Putar lagu tema begitu halaman dibuka. Bila peramban memblokir (belum ada interaksi), ulangi pada interaksi pertama.
  useEffect(() => {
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

      <section className="max-w-2xl mx-auto text-center">
        <p className="italic text-olive"><T k="gamma.soon" /></p>
      </section>

      <div className="rule-thin mt-12 mb-8 max-w-2xl mx-auto" />
      <nav className="flex flex-col items-center text-center">
        {/* ilustrasi tombol (juga mengarah ke /timeline; tautan teks di bawahnya satu-satunya yang bisa difokus keyboard) */}
        <Link to="/timeline" tabIndex={-1} aria-hidden className="gamma-illus mb-5">
          <img
            src="/img/illustrated-button/vanishing-hourglass.png"
            width={480}
            height={720}
            alt={DICT[lang]["timeline.title"]}
            loading="lazy"
            decoding="async"
            className="block w-[min(15rem,62vw)] h-auto"
          />
        </Link>
        <Link to="/timeline" className="text-btn text-sm">
          <T k="gamma.timeline" />
        </Link>
        <p className="mt-2 text-xs italic text-umber"><T k="gamma.timeline.note" /></p>
      </nav>
    </article>
  );
}
