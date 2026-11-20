import { BG_FILTERS } from "./graphic-settings";
import { createImageStore } from "./image-store";
import { clamp, oneOf, prefStore } from "./pref-store";

// GAMBAR PIRINGAN jam dinding (Settings → Jam Dinding → Gambar piringan). Berlaku untuk SEMUA model jam.
// Berkas: image-store.ts (IndexedDB "dial-image", ≤ 1600 px, tidak pernah diunggah). Setelan: localStorage "dial-image-settings"
// (tampil, opacity, filter warna — daftar filter sama dengan gambar latar). Digambar DI ATAS isi piringan, di bawah cincin/angka/jarum.
const store = createImageStore("dial-image", 1600);

export const setDialImage = store.set;
export const removeDialImage = store.remove;
export const useDialImage = store.use;

export type DialImageSettings = { on: boolean; opacity: number; filter: (typeof BG_FILTERS)[number] };

export const dialImage = prefStore<DialImageSettings>("dial-image-settings", { on: true, opacity: 0.5, filter: "none" }, (r) => ({
  on: r.on !== false,
  opacity: clamp(r.opacity, 0, 1, 0.5),
  filter: oneOf(r.filter, BG_FILTERS, "none"),
}));

export const useDialImageSettings = (): DialImageSettings => dialImage.use();
export const resetDialImageSettings = () => dialImage.reset();
