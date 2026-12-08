// MODE PELUNCURAN TERBATAS (permintaan user, 8 Des 2026): website ONLINE hanya membuka fitur utama —
// Home · Portfolio · Certificates · Contact, bahasa EN saja. Halaman lain tidak dibangun (404) dan tautan/tombol menuju
// fitur lain tampil REDUP & tidak bisa diklik (`Link`/`NavLink` di components/SiteLink.tsx, `<Locked>` untuk tombol).
// Mode dev (laptop, `npm run dev`) TIDAK terbatas. Untuk membuka semuanya online: build dengan env `VITE_FULL_SITE=1`
// (atau hapus pembatasan ini). Nilai ini konstanta saat build → kode yang dimatikan ikut terbuang.
export const LIMITED: boolean = !import.meta.env.DEV && import.meta.env.VITE_FULL_SITE !== "1";

/** Rute yang tetap terbuka saat LIMITED (beserta sub-rutenya, mis. /portfolio/:slug). */
export const OPEN_ROUTES = ["/", "/portfolio", "/certificates", "/contact"] as const;

/** Apakah tujuan tautan ini terbuka? Tautan eksternal, berkas statis (/cv/…, /img/…) & anchor (#…) selalu terbuka. */
export function isOpenPath(to: string): boolean {
  if (!LIMITED) return true;
  if (!to.startsWith("/") || to.startsWith("//")) return true;
  const path = to.split(/[?#]/)[0].replace(/\/+$/, "") || "/";
  if (/\.[a-z0-9]+$/i.test(path)) return true; // berkas statis (pdf, png, …)
  return OPEN_ROUTES.some((r) => (r === "/" ? path === "/" : path === r || path.startsWith(r + "/")));
}
