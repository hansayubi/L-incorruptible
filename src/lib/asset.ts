// Alamat berkas di public/ (gambar, musik, PDF CV, data Qur'an) yang sadar BASE: build GitHub Pages = "/l-incorruptible/…",
// dev = "/…" (lihat vite.config.ts). Contoh: asset("/img/foto.jpg").
const ROOT = import.meta.env.BASE_URL.replace(/\/$/, "");

export const asset = (path: string): string => (path.startsWith("/") && !path.startsWith(ROOT + "/") ? ROOT + path : path);

/** Basename React Router (tanpa garis miring akhir; "/" di dev). */
export const ROUTER_BASE = ROOT || "/";
