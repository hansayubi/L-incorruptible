import { useEffect, useState } from "react";
import { adminApi } from "./admin-api";
import { isAdmin } from "./admin";
import type { Localized } from "./i18n";

// Halaman Gamma: "Things I Deeply Care About". PRIVAT — isinya = private/gamma.json (gitignored), dibaca lewat API dev saja.
// Di website online halaman ini tidak ada (route dijaga import.meta.env.DEV di App.tsx) dan jarum detik tidak bisa diklik.
// Item boleh punya `children` = halaman PERANTARA: kartu induk → halaman berisi kartu anak (anak punya `to` atau halamannya sendiri).
export type GammaItem = {
  slug: string;
  name: Localized;
  desc?: Localized;
  to?: string;
  /** Buka aplikasi desktop alih-alih halaman: nama aplikasi terdaftar di server/launch.ts (mis. "monetea"). */
  launch?: string;
  image?: string;
  icon?: string;
  children?: GammaItem[]; // halaman perantara; anak boleh punya `to` ke halaman publik
};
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

/** Item yang punya halaman sendiri (/gamma/<slug>) beserta bloknya; untuk anak, `parent` = item induknya. */
export function findGammaItem(data: GammaData, slug: string): { item: GammaItem; block: GammaBlock; parent?: GammaItem } | undefined {
  for (const block of data.blocks) {
    for (const item of block.items) {
      if (item.slug === slug && !item.to && !item.launch) return { item, block };
      const child = item.children?.find((c) => c.slug === slug && !c.to && !c.launch);
      if (child) return { item: child, block, parent: item };
    }
  }
  return undefined;
}
