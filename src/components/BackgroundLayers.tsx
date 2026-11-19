import type { CSSProperties } from "react";
import { useBgImage } from "@/lib/bg-image";
import { FILTER_CSS, graphic } from "@/lib/graphic-settings";

// Lapisan latar pilihan pengunjung (Settings → Grafis):
//  - BackgroundImage: tepat di atas warna dasar halaman, di bawah semua yang lain (jam dinding, ornamen, lembar koran).
//    Opacity dikurangi → gambar menyatu dengan warna dasar (bukan tembus pandang).
//  - Vignette: gelap di tepi SELURUH layar, di atas semuanya (termasuk navbar), tidak menangkap klik.
// Keduanya tidak ikut dicetak/dipotret.

export function BackgroundImage() {
  const img = useBgImage();
  const g = graphic.use();
  if (!img || !g.bgOn) return null;
  const tile = g.bgFit === "tile";
  const style: CSSProperties = {
    backgroundImage: `url("${img.url}")`,
    backgroundSize: tile ? "auto" : g.bgFit,
    backgroundRepeat: tile ? "repeat" : "no-repeat",
    backgroundPosition: "center",
    opacity: g.bgOpacity,
    filter: [g.bgFilter !== "none" ? FILTER_CSS[g.bgFilter] : "", g.bgBlur > 0 ? `blur(${g.bgBlur}px)` : ""].join(" ").trim() || undefined,
    // blur memudarkan tepi → sedikit diperbesar supaya tepi layar tetap terisi
    transform: g.bgBlur > 0 ? `scale(${1 + g.bgBlur / 200})` : undefined,
  };
  return (
    <div data-snapshot-skip aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden print:hidden">
      <div className="absolute inset-0" style={style} />
    </div>
  );
}

export function Vignette() {
  const g = graphic.use();
  if (!g.vignetteOn || g.vignette <= 0) return null;
  // reach 0 → hanya tepi paling luar; 1 → merambat jauh ke tengah
  const clear = Math.round(70 - g.vignetteReach * 55);
  return (
    <div
      data-snapshot-skip
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[70] print:hidden"
      style={{
        background: `radial-gradient(ellipse 75% 70% at 50% 50%, transparent ${clear}%, rgb(24 16 6 / ${(g.vignette * 0.85).toFixed(3)}) 100%)`,
      }}
    />
  );
}
