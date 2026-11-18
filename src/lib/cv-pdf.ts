// KHUSUS NODE: membuat PDF CV bergaya ATS dengan pdfkit.
// Hanya di-import oleh src/entry-server.tsx (prerender saat build) dan server/cv-dev.ts (dev server),
// tidak pernah oleh kode browser — jadi pdfkit tidak ikut ke bundle website.
//
// Aturan ATS: satu kolom, font standar (Helvetica), judul bagian standar, teks asli (bukan gambar),
// tanpa tabel/ikon/kolom ganda.
import PDFDocument from "pdfkit";
import { cv, CV_HEADINGS, cvContactLine, cvText, cvVariant, type CvLang } from "./cv";

const FONT = "Helvetica";
const BOLD = "Helvetica-Bold";
const ITALIC = "Helvetica-Oblique";

export function renderCvPdf(variantId: string, lang: CvLang): Promise<Buffer> {
  const v = cvVariant(variantId);
  const h = CV_HEADINGS[lang];
  const t = (x: Parameters<typeof cvText>[0]) => cvText(x, lang);

  const doc = new PDFDocument({
    size: "A4",
    margins: { top: 50, bottom: 50, left: 56, right: 56 },
    info: {
      Title: `${cv.name} - Curriculum Vitae (${t(v.label)})`,
      Author: cv.name,
      Subject: "Curriculum Vitae",
      Keywords: t(v.headline),
    },
  });

  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve, reject) => {
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  const L = doc.page.margins.left;
  const W = doc.page.width - L - doc.page.margins.right;

  const section = (title: string) => {
    doc.moveDown(0.9);
    doc.font(BOLD).fontSize(11).fillColor("#000").text(title.toUpperCase(), L, doc.y, { width: W, characterSpacing: 0.6 });
    const y = doc.y + 1.5;
    doc.moveTo(L, y).lineTo(L + W, y).lineWidth(0.6).strokeColor("#000").stroke();
    doc.y = y + 5;
  };

  // Judul kiri (tebal) + periode rata kanan di baris yang sama.
  const entryHead = (left: string, right: string) => {
    const y = doc.y;
    doc.font(FONT).fontSize(10).fillColor("#000").text(right, L, y, { width: W, align: "right" });
    const rightBottom = doc.y;
    const rightWidth = doc.widthOfString(right) + 12;
    doc.font(BOLD).fontSize(10.5).text(left, L, y, { width: W - rightWidth });
    doc.y = Math.max(rightBottom, doc.y);
  };

  const bullet = (text: string) => {
    const y = doc.y + 1.5;
    doc.font(FONT).fontSize(10).fillColor("#000").text("•", L + 4, y);
    doc.text(text, L + 16, y, { width: W - 16, lineGap: 1 });
  };

  const labeled = (label: string, value: string) => {
    doc.font(BOLD).fontSize(10).fillColor("#000").text(`${label}: `, L, doc.y + 1.5, { width: W, continued: true });
    doc.font(FONT).text(value, { lineGap: 1 });
  };

  // ---- Kepala ----
  doc.font(BOLD).fontSize(19).fillColor("#000").text(cv.name, L, doc.y, { width: W });
  doc.font(FONT).fontSize(10.5).fillColor("#222").text(t(v.headline), { width: W });
  doc.moveDown(0.25);
  doc.fontSize(9.5).fillColor("#333").text(cvContactLine(lang, v).join("  |  "), { width: W });

  // ---- Ringkasan ----
  section(h.summary);
  doc.font(FONT).fontSize(10).fillColor("#000").text(t(v.summary), L, doc.y, { width: W, align: "justify", lineGap: 1.5 });

  // ---- Pengalaman ----
  section(h.experience);
  v.experience.forEach((e, i) => {
    if (i > 0) doc.moveDown(0.6);
    entryHead(t(e.role), t(e.period));
    const org = [t(e.org), t(e.place)].filter(Boolean).join(", ");
    doc.font(ITALIC).fontSize(10).fillColor("#222").text(org, L, doc.y, { width: W });
    e.bullets.forEach((b) => bullet(t(b)));
  });

  // ---- Proyek (opsional) ----
  if (v.projects && v.projects.length > 0) {
    section(h.projects);
    v.projects.forEach((p, i) => {
      if (i > 0) doc.moveDown(0.6);
      entryHead(t(p.title), t(p.period));
      p.bullets.forEach((b) => bullet(t(b)));
    });
  }

  // ---- Pendidikan ----
  section(h.education);
  cv.education.forEach((e, i) => {
    if (i > 0) doc.moveDown(0.6);
    entryHead(t(e.degree), t(e.period));
    doc.font(ITALIC).fontSize(10).fillColor("#222").text(e.school, L, doc.y, { width: W });
    e.notes?.forEach((n) => bullet(t(n)));
  });

  // ---- Keahlian ----
  section(h.skills);
  v.skills.forEach((s) => labeled(t(s.group), t(s.items)));

  // ---- Bahasa ----
  section(h.languages);
  cv.languages.forEach((l) => labeled(t(l.name), t(l.level)));

  doc.end();
  return done;
}
