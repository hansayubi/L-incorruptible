import { useEffect } from "react";
import { normalizeHex } from "./clock-settings";
import { prefStore } from "./pref-store";

// Warna kertas & tulisan kertas per pengunjung (/settings → Display), localStorage "paper-settings".
// paper = warna lembar koran, panel (token --color-paper) · card = warna kertas kecil di margin halaman depan
// (CSS var --card-color; null = ikut warna paper) · ink = warna tulisan & garis tinta (--color-ink).
// null = warna palet bawaan. Warna tulisan kedua (olive, umber) diturunkan dari ink + paper supaya tetap serasi.
// Diterapkan sebagai CSS var di <html> (token Tailwind memakai var() — lihat @theme di globals.css).

export const PAPER_DEFAULT = "#f5eedc";
export const INK_DEFAULT = "#1f1e18";
export type PaperPart = "paper" | "card" | "ink";

export const paperPrefs = prefStore<{ paper: string | null; card: string | null; ink: string | null }>(
  "paper-settings",
  { paper: null, card: null, ink: null },
  (r) => ({
    paper: normalizeHex(String(r.paper ?? "")),
    card: normalizeHex(String(r.card ?? "")),
    ink: normalizeHex(String(r.ink ?? "")),
  }),
);

/** Dipasang sekali di App: menyalin warna pilihan ke CSS var di <html> (kosong = palet bawaan). */
export function useApplyPaperColors() {
  const { paper, card, ink } = paperPrefs.use();
  useEffect(() => {
    const s = document.documentElement.style;
    const set = (name: string, v: string | null) => (v ? s.setProperty(name, v) : s.removeProperty(name));
    set("--color-paper", paper);
    set("--card-color", card);
    set("--color-ink", ink);
    // tulisan kedua: campuran ink & kertas (hanya bila warna tulisan diubah)
    const mix = (pct: number) => `color-mix(in srgb, ${ink} ${pct}%, ${paper ?? PAPER_DEFAULT})`;
    set("--color-olive", ink ? mix(86) : null);
    set("--color-olive-deep", ink ? mix(94) : null);
    set("--color-umber", ink ? mix(72) : null);
  }, [paper, card, ink]);
}
