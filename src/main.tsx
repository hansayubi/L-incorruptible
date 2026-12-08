import "./state-sync-boot";
import { ROUTER_BASE } from "@/lib/asset";
import { StrictMode } from "react";
import { createRoot, hydrateRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import { App } from "./App";

// Font di-host sendiri (paket @fontsource), pengganti next/font.
import "@fontsource/unifrakturmaguntia/400.css";
import "@fontsource/playfair-display/400.css";
import "@fontsource/playfair-display/400-italic.css";
import "@fontsource/playfair-display/700.css";
import "@fontsource/playfair-display/700-italic.css";
import "@fontsource/playfair-display/900.css";
import "@fontsource/playfair-display/900-italic.css";
import "@fontsource/old-standard-tt/400.css";
import "@fontsource/old-standard-tt/400-italic.css";
import "@fontsource/old-standard-tt/700.css";
import "@fontsource/mrs-saint-delafield/400.css";
// Huruf Jepang (Mincho). Dipecah per unicode-range: browser hanya mengunduh bagian yang dipakai.
import "@fontsource/noto-serif-jp/400.css";
import "@fontsource/noto-serif-jp/700.css";
// Huruf Arab (kalender Hijriah, hari besar Islam): Amiri, hanya potongan unicode-range Arab
import "@fontsource/amiri/arabic-400.css";
import "@fontsource/amiri/arabic-700.css"; // judul tebal (font-black) memakai 700 — 900 sengaja tidak dimuat agar CSS tetap ringan
import "./styles/globals.css";

const container = document.getElementById("root")!;
const app = (
  <StrictMode>
    <BrowserRouter basename={ROUTER_BASE}>
      <App />
    </BrowserRouter>
  </StrictMode>
);

// Hasil build: HTML sudah di-prerender → hydrate. Saat dev: render dari nol.
if (container.firstElementChild) {
  hydrateRoot(container, app);
} else {
  createRoot(container).render(app);
}
