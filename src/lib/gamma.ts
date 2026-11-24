import gammaJson from "../../content/gamma.json";
import type { Localized } from "./i18n";

// Halaman Gamma: "Things I Deeply Care About" — empat blok fungsi Socionics kuadra Gamma (Te · Ni · Se · Fi), tiap blok berisi
// item (kartu). Item dengan `to` = tautan ke halaman yang sudah ada (mis. The Vanishing Hourglass → /timeline); item lain punya
// halaman sendiri /gamma/<slug> (sementara kosong, ilustrasi SVG `icon` buatan sendiri — GammaIcons.tsx).
export type GammaItem = { slug: string; name: Localized; desc: Localized; to?: string; image?: string; icon?: string };
export type GammaBlock = { fn: string; meaning: Localized; title: Localized; items: GammaItem[] };

const data = gammaJson as { heading: Localized; blocks: GammaBlock[] };

export const gammaHeading = (): Localized => data.heading;
export const gammaBlocks = (): GammaBlock[] => data.blocks;

/** Item yang punya halaman sendiri (/gamma/<slug>) beserta bloknya. */
export function getGammaItem(slug: string): { item: GammaItem; block: GammaBlock } | undefined {
  for (const block of data.blocks) {
    const item = block.items.find((i) => i.slug === slug && !i.to);
    if (item) return { item, block };
  }
  return undefined;
}

export const gammaPages = (): GammaItem[] => data.blocks.flatMap((b) => b.items.filter((i) => !i.to));
