import type { Plugin } from "vite";

// Saat `npm run dev`: layani /cv/<nama>-CV-<versi>-<EN|ID>.pdf langsung dari content/cv.json,
// jadi edit cv.json → refresh → PDF ikut berubah. Saat build, PDF ditulis ke dist/cv/
// oleh scripts/prerender.mjs. Ini konten publik, bukan fitur admin.
export function cvPdfDev(): Plugin {
  return {
    name: "lincorruptible-cv-pdf-dev",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/cv", async (req, res, next) => {
        const name = decodeURIComponent((req.url ?? "").split("?")[0].replace(/^\//, ""));
        if (!name.endsWith(".pdf")) return next();
        try {
          const cv = await server.ssrLoadModule("/src/lib/cv.ts");
          const match = (cv.cvFiles() as { variant: { id: string }; lang: string; file: string }[]).find(
            (f) => f.file === name,
          );
          if (!match) return next();
          const pdf = await server.ssrLoadModule("/src/lib/cv-pdf.ts");
          const buf: Buffer = await pdf.renderCvPdf(match.variant.id, match.lang);
          res.statusCode = 200;
          res.setHeader("Content-Type", "application/pdf");
          res.setHeader("Cache-Control", "no-store");
          res.end(buf);
        } catch (err) {
          next(err);
        }
      });
    },
  };
}
