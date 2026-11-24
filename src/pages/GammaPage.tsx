import { useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router";
import { GammaIcon } from "@/components/GammaIcons";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { useMusic } from "@/components/music/music-context";
import { isAutoplay } from "@/lib/autoplay-store";
import { startMindTransition } from "@/lib/mind-transition";
import { useGamma, type GammaItem } from "@/lib/gamma";
import { pick } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";

// Halaman "Gamma" (dibuka dari jarum detik jam dinding): nilai hidup pemilik, sejalan dengan nilai kuadra Gamma
// dalam Socionics (Te · Ni · Se · Fi). Isi = content/gamma.json (draf pemilik): "Things I Deeply Care About" → empat blok
// Te (Profit) · Ni (Time) · Se (Force) · Fi (Relation), tiap blok berisi kartu item. Kartu → halaman item /gamma/<slug>
// (GammaItemPage) atau `to` (The Vanishing Hourglass → /timeline). JANGAN mengarang isi nilai di luar data pemilik.
// Masuk halaman ini → musik "The Hour of Scattering" otomatis diputar lewat pemutar gramofon global (content/music.json).
const THEME = "The Hour of Scattering";
/** Kartu item: ilustrasi (gambar pemilik atau SVG sementara) + nama + keterangan; seluruh kartu = tautan. */
function ItemCard({ item, alt }: { item: GammaItem; alt: string }) {
  const to = item.to ?? `/gamma/${item.slug}`;
  const navigate = useNavigate();
  return (
    <Link
      to={to}
      // The Mind Palace: animasi transisi (hologram otak) dulu, baru pindah halaman
      onClick={item.slug === "mind-palace" ? (e) => { e.preventDefault(); startMindTransition(() => navigate(to)); } : undefined}
      className="group block h-full text-center"
    >
      <span className="gamma-illus mx-auto block max-w-full">
        {item.image ? (
          // Tanpa width/height bawaan: rasio diambil dari berkas asli (gambar bisa landscape/potret) → tidak gepeng.
          <img src={item.image} alt={alt} loading="lazy" decoding="async" className="mx-auto block h-44 w-auto max-w-full" />
        ) : (
          <GammaIcon name={item.icon ?? item.slug} className="mx-auto block h-60 w-40 text-brass" />
        )}
      </span>
      <h4 className="type-entry font-display mt-3 group-hover:text-brass"><L v={item.name} /></h4>
      <p className="mt-1 text-sm italic leading-snug text-olive"><L v={item.desc} /></p>
    </Link>
  );
}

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
                <ItemCard item={it} alt={pick(it.name, lang)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </article>
  );
}
