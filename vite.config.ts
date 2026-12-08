import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { adminApi } from "./server/admin-api.ts";
import { cvPdfDev } from "./server/cv-dev.ts";

// GitHub Pages (repo hansayubi/l-incorruptible) menyajikan situs di https://hansayubi.github.io/l-incorruptible/ → semua
// alamat build diawali BASE. Dev server (laptop, mode admin, aplikasi desktop) tetap di akar "/".
// Kode yang menulis alamat berkas di public/ WAJIB lewat `asset()` (src/lib/asset.ts); tautan antarhalaman cukup `Link`
// (basename router = BASE_URL). Gambar/musik di content/*.json ("/img/…", "/music/…") diberi awalan otomatis oleh plugin di bawah.
const BASE = "/l-incorruptible/";

/** Saat build: "/img/…" & "/music/…" di content/*.json → "<BASE>img/…" (berkas public/ ikut berpindah di bawah BASE). */
function contentAssetBase(): Plugin {
  let base = "/";
  return {
    name: "content-asset-base",
    enforce: "pre",
    apply: "build",
    configResolved(c) {
      base = c.base;
    },
    transform(code, id) {
      if (base === "/" || !/\/content\/[^/]+\.json$/.test(id.replace(/\\/g, "/"))) return null;
      return { code: code.replace(/"\/(img|music)\//g, `"${base}$1/`), map: null };
    },
  };
}

export default defineConfig(({ command, isPreview }) => ({
  base: command === "build" || isPreview ? BASE : "/", // `vite preview` = hasil build → BASE juga
  plugins: [react(), tailwindcss(), adminApi(), cvPdfDev(), contentAssetBase()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  // Dev server dikunci ke localhost: mode admin hanya bisa dibuka dari laptop ini.
  // Port 411 (bukan `0411`: angka berawalan 0 dibaca sebagai oktal).
  server: {
    host: "localhost",
    port: 411,
    strictPort: true,
    watch: { ignored: ["**/private/**"] },
  },
  preview: { host: "localhost", port: 411, strictPort: true },
}));
