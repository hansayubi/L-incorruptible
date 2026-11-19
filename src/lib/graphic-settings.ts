import { clamp, oneOf, prefStore } from "./pref-store";

// Pengaturan grafis per pengunjung (/settings → Grafis), localStorage "graphic-settings":
// gambar latar (tampil, opacity, cara mengisi layar, blur, filter warna) dan vignette global.
// Berkas gambarnya sendiri disimpan di IndexedDB (src/lib/bg-image.ts), bukan di sini.

export const BG_FITS = ["cover", "contain", "tile"] as const;
export const BG_FILTERS = ["none", "sepia", "bw", "warm", "cool", "faded"] as const;
export type BgFit = (typeof BG_FITS)[number];
export type BgFilter = (typeof BG_FILTERS)[number];

export type GraphicSettings = {
  bgOn: boolean;
  /** 0 … 1 — makin kecil makin menyatu dengan warna dasar halaman (tidak tembus pandang) */
  bgOpacity: number;
  bgFit: BgFit;
  /** px */
  bgBlur: number;
  bgFilter: BgFilter;
  vignetteOn: boolean;
  /** 0 … 1 */
  vignette: number;
  /** 0 … 1 — seberapa jauh gelap merambat ke tengah */
  vignetteReach: number;
};

/** Filter CSS untuk tiap pilihan filter warna. */
export const FILTER_CSS: Record<BgFilter, string> = {
  none: "none",
  sepia: "sepia(0.8) saturate(0.85) contrast(1.05) brightness(0.96)",
  bw: "grayscale(1) contrast(1.1)",
  warm: "sepia(0.25) saturate(1.25) hue-rotate(-8deg)",
  cool: "saturate(0.9) hue-rotate(12deg) brightness(1.03)",
  faded: "contrast(0.8) brightness(1.08) saturate(0.7)",
};

export const graphic = prefStore<GraphicSettings>(
  "graphic-settings",
  // bawaan = pengaturan pilihan pemilik situs
  { bgOn: true, bgOpacity: 1, bgFit: "cover", bgBlur: 0, bgFilter: "none", vignetteOn: true, vignette: 0.36, vignetteReach: 0.07 },
  (r) => ({
    bgOn: r.bgOn !== false,
    bgOpacity: clamp(r.bgOpacity, 0, 1, 1),
    bgFit: oneOf(r.bgFit, BG_FITS, "cover"),
    bgBlur: clamp(r.bgBlur, 0, 20, 0),
    bgFilter: oneOf(r.bgFilter, BG_FILTERS, "none"),
    vignetteOn: r.vignetteOn !== false,
    vignette: clamp(r.vignette, 0, 1, 0.36),
    vignetteReach: clamp(r.vignetteReach, 0, 1, 0.07),
  }),
);
