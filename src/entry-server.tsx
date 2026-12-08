import { StrictMode } from "react";
import { renderToString } from "react-dom/server";
import { StaticRouter } from "react-router";
import { App } from "./App";
import { ROUTER_BASE } from "./lib/asset";
import { siteDescription, titleForPath } from "./lib/meta";

// Untuk prerender: PDF CV ditulis ke dist/cv/.
export { cvFiles } from "./lib/cv";
export { renderCvPdf } from "./lib/cv-pdf";
export { isOpenPath } from "./lib/launch"; // prerender: hanya rute yang terbuka (MODE PELUNCURAN TERBATAS)

// Dipakai scripts/prerender.mjs saat `npm run build` untuk membuat HTML statis per halaman.
export function render(url: string) {
  const html = renderToString(
    <StrictMode>
      <StaticRouter location={ROUTER_BASE === "/" ? url : ROUTER_BASE + url} basename={ROUTER_BASE}>
        <App />
      </StaticRouter>
    </StrictMode>,
  );
  return { html, title: titleForPath(url), description: siteDescription() };
}
