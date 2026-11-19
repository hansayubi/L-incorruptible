// "Cetak Surat Kabar" → gambar PNG dari seluruh isi halaman, persis seperti tampil di layar.
// KHUSUS BROWSER, tanpa library.
//
// Cara kerja: DOM halaman (#root) disalin, lalu dibungkus dokumen XHTML yang memuat SEMUA aturan CSS
// website apa adanya (termasuk ::first-letter, media query, kolom koran) di dalam <foreignObject> SVG.
// SVG itu digambar ke <canvas> oleh mesin browser sendiri → layout identik dengan layar.
// Gambar SVG terisolasi (tidak boleh memuat file luar), jadi foto & font disematkan sebagai data URL.
// Hanya font yang benar-benar dimuat & dipakai teks halaman yang disematkan
// (Noto Serif JP punya >100 potongan unicode-range — tanpa saringan bisa puluhan MB).

/** Elemen yang tidak ikut difoto: navbar (`data-snapshot-skip`), elemen melayang & non-visual. */
const SKIP = "[data-snapshot-skip], .page-scrollbar, #music-panel, audio, script";

const norm = (s: string) => s.replace(/["']/g, "").trim().toLowerCase();
const weightOf = (w: string) => (w === "normal" ? "400" : w === "bold" ? "700" : w);

/** Rentang unicode-range → apakah ada karakter halaman di dalamnya. */
function rangeHits(range: string, chars: number[]): boolean {
  if (!range) return true;
  return range.split(",").some((part) => {
    const p = part.trim().replace(/^u\+/i, "");
    let lo: number;
    let hi: number;
    if (p.includes("?")) {
      lo = parseInt(p.replace(/\?/g, "0"), 16);
      hi = parseInt(p.replace(/\?/g, "F"), 16);
    } else if (p.includes("-")) {
      const [a, b] = p.split("-");
      lo = parseInt(a, 16);
      hi = parseInt(b, 16);
    } else {
      lo = hi = parseInt(p, 16);
    }
    return chars.some((c) => c >= lo && c <= hi);
  });
}

async function toDataUrl(url: string): Promise<string> {
  const blob = await (await fetch(url)).blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as string);
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

function sameOriginRules(): CSSRule[] {
  const out: CSSRule[] = [];
  for (const sheet of document.styleSheets) {
    try {
      out.push(...sheet.cssRules);
    } catch {
      /* stylesheet lintas-origin — tidak ada di website ini */
    }
  }
  return out;
}

/** Semua CSS website, dengan @font-face diganti versi tersaring yang fontnya disematkan. */
async function buildCss(text: string): Promise<string> {
  await document.fonts.ready;
  const loaded = new Set(
    [...document.fonts]
      .filter((f) => f.status === "loaded")
      .map((f) => `${norm(f.family)}|${weightOf(f.weight)}|${f.style}`),
  );
  const chars = [...new Set([...text].map((c) => c.codePointAt(0) ?? 0))];

  const normal: string[] = [];
  const fonts: Promise<string>[] = [];
  for (const rule of sameOriginRules()) {
    if (!(rule instanceof CSSFontFaceRule)) {
      normal.push(rule.cssText);
      continue;
    }
    const s = rule.style;
    const key = `${norm(s.getPropertyValue("font-family"))}|${weightOf(s.getPropertyValue("font-weight") || "400")}|${
      s.getPropertyValue("font-style") || "normal"
    }`;
    if (!loaded.has(key) || !rangeHits(s.getPropertyValue("unicode-range"), chars)) continue;
    fonts.push(
      (async () => {
        let css = rule.cssText;
        const urls = new Set([...css.matchAll(/url\((["']?)([^"')]+)\1\)/g)].map((m) => m[2]));
        for (const u of urls) {
          if (u.startsWith("data:")) continue;
          try {
            const abs = new URL(u, rule.parentStyleSheet?.href || location.href).href;
            css = css.split(u).join(await toDataUrl(abs));
          } catch {
            /* font gagal diambil → browser memakai cadangan */
          }
        }
        return css;
      })(),
    );
  }
  return [...(await Promise.all(fonts)), ...normal].join("\n");
}

/**
 * Langkah 1 (SINKRON): salin DOM halaman apa adanya — panggil SEBELUM mengubah state tombol,
 * supaya tulisan "Mencetak…" tidak ikut terfoto.
 */
export function captureRoot() {
  const root = document.getElementById("root");
  if (!root) throw new Error("#root tidak ditemukan");
  const clone = root.cloneNode(true) as HTMLElement;
  clone.querySelectorAll(SKIP).forEach((n) => n.remove());

  // Tinggi yang hilang karena elemen yang dibuang ikut dikurangi — HANYA elemen yang memakan ruang di alur halaman
  // (navbar sticky, baris kecil masthead). Lapisan fixed/absolute (jam dinding, gambar latar, vignette, kartu margin)
  // tidak menambah tinggi halaman, jadi tidak boleh dikurangi; elemen di dalam elemen lain yang sudah dibuang juga tidak.
  const removed = [...root.querySelectorAll<HTMLElement>("[data-snapshot-skip]")]
    .filter((el) => !el.parentElement?.closest("[data-snapshot-skip]"))
    .filter((el) => !["fixed", "absolute"].includes(getComputedStyle(el).position))
    .reduce((sum, el) => sum + el.getBoundingClientRect().height, 0);
  // Potong kiri-kanan pas ke kolom konten (<main>, max-w-6xl + padding) → garis koran hampir menempel tepi.
  const fullWidth = document.documentElement.clientWidth;
  const main = root.querySelector("main")?.getBoundingClientRect();
  const left = main ? Math.max(0, Math.floor(main.left)) : 0;
  const right = main ? Math.min(fullWidth, Math.ceil(main.right)) : fullWidth;

  return {
    clone,
    text: root.innerText || "",
    fullWidth,
    left,
    width: right - left,
    height: Math.ceil(root.scrollHeight - removed),
  };
}

/** Langkah 2: render salinan ke PNG lalu unduh. */
export async function downloadSnapshot(cap: ReturnType<typeof captureRoot>, filename: string): Promise<void> {
  const { clone, text, fullWidth, left, width, height } = cap;

  // Foto & gambar → data URL
  await Promise.all(
    [...clone.querySelectorAll("img")].map(async (img) => {
      const src = img.currentSrc || img.src;
      if (!src || src.startsWith("data:")) return;
      try {
        img.src = await toDataUrl(src);
      } catch {
        /* biarkan */
      }
      img.removeAttribute("srcset");
      img.removeAttribute("loading");
    }),
  );

  // Dokumen XHTML: <html>/<body> dengan kelas & atribut yang sama seperti halaman asli
  const doc = document.implementation.createHTMLDocument("");
  const html = doc.documentElement;
  for (const a of document.documentElement.attributes) html.setAttribute(a.name, a.value);
  for (const a of document.body.attributes) doc.body.setAttribute(a.name, a.value);
  const style = doc.createElement("style");
  style.textContent = `${await buildCss(text)}\nhtml,body{margin:0;scrollbar-width:none}`;
  doc.head.appendChild(style);
  doc.body.appendChild(doc.importNode(clone, true));
  const xhtml = new XMLSerializer().serializeToString(html);

  const svg =
    // Halaman dirender selebar layar asli (media query & layout sama), lalu viewBox memotong ke kolom konten.
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${left} 0 ${width} ${height}">` +
    `<foreignObject x="0" y="0" width="${fullWidth}" height="${height}">${xhtml}</foreignObject></svg>`;

  const img = new Image();
  img.decoding = "sync";
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("SVG gagal dimuat"));
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });

  // Batas kanvas (Safari iOS ±16,7 juta piksel) → turunkan ketajaman bila halaman sangat panjang.
  const ratio = Math.max(1, Math.min(2, window.devicePixelRatio || 1, Math.sqrt(16_000_000 / (width * height))));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas tidak tersedia");
  ctx.scale(ratio, ratio);
  ctx.drawImage(img, 0, 0, width, height);

  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/png"));
  if (!blob) throw new Error("Gagal membuat PNG");

  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
