import { useEffect, useState } from "react";
import { adminApi } from "./admin-api";
import { isAdmin } from "./admin";
import type { Localized } from "./i18n";

// Halaman Gamma: "Things I Deeply Care About". PRIVAT — isinya = private/gamma.json (gitignored), dibaca lewat API dev saja.
// Di website online halaman ini tidak ada (route dijaga import.meta.env.DEV di App.tsx) dan jarum detik tidak bisa diklik.
export type GammaItem = { slug: string; name: Localized; desc: Localized; to?: string; image?: string; icon?: string };
export type GammaBlock = { fn: string; meaning: Localized; title: Localized; items: GammaItem[] };
export type GammaData = { heading: Localized; blocks: GammaBlock[] };

/** Data Gamma dari API dev; null selagi memuat (atau di luar mode admin). */
export function useGamma(): GammaData | null {
  const [data, setData] = useState<GammaData | null>(null);
  useEffect(() => {
    if (!isAdmin) return;
    adminApi.getGamma().then(setData).catch(() => setData(null));
  }, []);
  return data;
}

/** Item yang punya halaman sendiri (/gamma/<slug>) beserta bloknya. */
export function findGammaItem(data: GammaData, slug: string): { item: GammaItem; block: GammaBlock } | undefined {
  for (const block of data.blocks) {
    const item = block.items.find((i) => i.slug === slug && !i.to);
    if (item) return { item, block };
  }
  return undefined;
}
