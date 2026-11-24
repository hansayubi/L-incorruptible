// Prerender: ubah halaman publik jadi HTML statis supaya terbaca mesin pencari
// dan preview link, lalu React melanjutkan (hydrate) di browser.
// Dijalankan otomatis oleh `npm run build` setelah build client & SSR.
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");
const ssrDir = path.join(root, "dist-ssr");

// Halaman yang dibuat. Halaman admin sengaja tidak ada di sini.
const ROUTES = [
  { url: "/", file: "index.html" },
  { url: "/timeline", file: "timeline/index.html" },
  { url: "/gamma", file: "gamma/index.html" },
  { url: "/contact", file: "contact/index.html" },
  { url: "/changelog", file: "changelog/index.html" },
  { url: "/calendar", file: "calendar/index.html" },
  { url: "/settings", file: "settings/index.html" },
  { url: "/credits", file: "credits/index.html" },
  { url: "/habits", file: "habits/index.html" },
  { url: "/alayyubi-group", file: "alayyubi-group/index.html" },
  { url: "/alayyubi", file: "alayyubi/index.html" },
  { url: "/certificates", file: "certificates/index.html" },
  { url: "/hall-of-fame", file: "hall-of-fame/index.html" },
  // halaman item Gamma (/gamma/<slug>): item tanpa `to` di content/gamma.json
  ...JSON.parse(await readFile(path.join(root, "content/gamma.json"), "utf-8"))
    .blocks.flatMap((b) => b.items)
    .filter((i) => !i.to)
    .map((i) => ({ url: `/gamma/${i.slug}`, file: `gamma/${i.slug}/index.html` })),
  // halaman hobi: satu per entri di content/hobbies.json
  ...JSON.parse(await readFile(path.join(root, "content/hobbies.json"), "utf-8")).map((h) => ({
    url: `/hobbies/${h.slug}`,
    file: `hobbies/${h.slug}/index.html`,
  })),
  // halaman belajar: satu per entri di content/learning.json
  ...JSON.parse(await readFile(path.join(root, "content/learning.json"), "utf-8")).map((h) => ({
    url: "/learning/" + h.slug,
    file: "learning/" + h.slug + "/index.html",
  })),
  // artikel: satu per entri di content/articles.json
  ...JSON.parse(await readFile(path.join(root, "content/articles.json"), "utf-8")).map((a) => ({
    url: "/articles/" + a.slug,
    file: "articles/" + a.slug + "/index.html",
  })),
  // portofolio: /portfolio (= bidang pertama) + satu per entri di content/portfolio.json
  { url: "/portfolio", file: "portfolio/index.html" },
  ...JSON.parse(await readFile(path.join(root, "content/portfolio.json"), "utf-8")).map((h) => ({
    url: "/portfolio/" + h.slug,
    file: "portfolio/" + h.slug + "/index.html",
  })),
  // halaman buku (/books/:slug): tiap buku di rak Reading (layout books) yang punya jumlah bab — slug = bookSlug() di content.ts
  ...JSON.parse(await readFile(path.join(root, "content/hobbies.json"), "utf-8"))
    .find((h) => h.slug === "reading")
    .sections.filter((s) => s.layout === "books")
    .flatMap((s) => s.entries)
    .filter((e) => e.chapters && !e.live)
    .map((e) => {
      const slug = (typeof e.title === "string" ? e.title : e.title.en).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
      return { url: "/books/" + slug, file: "books/" + slug + "/index.html" };
    }),
  // Al-Qur'an: /quran + satu per surat (content/quran-surahs.json); teks ayat dimuat di browser dari /quran/<n>.json
  { url: "/quran", file: "quran/index.html" },
  ...JSON.parse(await readFile(path.join(root, "content/quran-surahs.json"), "utf-8")).map((s) => ({
    url: "/quran/" + s.n,
    file: "quran/" + s.n + "/index.html",
  })),
  { url: "/404", file: "404.html" }, // tidak cocok dengan route mana pun → halaman Not Found
];

const escapeHtml = (s) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

const template = await readFile(path.join(dist, "index.html"), "utf-8");
const { render, renderCvPdf, cvFiles } = await import(
  pathToFileURL(path.join(ssrDir, "entry-server.js")).href
);

for (const { url, file } of ROUTES) {
  const { html, title, description } = render(url);
  const head = `<title>${escapeHtml(title)}</title>\n    <meta name="description" content="${escapeHtml(description)}" />`;
  const page = template.replace("<!--app-head-->", head).replace("<!--app-html-->", html);
  const out = path.join(dist, file);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, page);
  console.log(`  prerender  ${url.padEnd(10)} → dist/${file}`);
}

// PDF CV (format ATS) untuk tombol unduh di halaman /contact: tiap versi × bahasa.
for (const { variant, lang, file } of cvFiles()) {
  const out = path.join(dist, "cv", file);
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, await renderCvPdf(variant.id, lang));
  console.log(`  cv pdf     ${`${variant.id}/${lang}`.padEnd(22)} → dist/cv/${file}`);
}

await rm(ssrDir, { recursive: true, force: true });
