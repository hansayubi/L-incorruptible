import { createImageStore, type StoredImage } from "./image-store";

// Gambar latar pilihan pengunjung (/settings → Grafis → Gambar Latar). Penyimpanan: image-store.ts (IndexedDB "bg-image", ≤ 2560 px).
export type BgImage = StoredImage;

const store = createImageStore("bg-image", 2560);

export const setBgImage = store.set;
export const removeBgImage = store.remove;
export const useBgImage = store.use;
