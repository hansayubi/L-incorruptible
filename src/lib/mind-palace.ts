// Tipe catatan Mind Palace (dipakai klien & server). Sumber & logika: server/mind-palace.ts.
export type MindSource = "manual" | "reading" | "writing";
export type MindNote = {
  id: string;
  title: string;
  folder: string; // jalur folder ("" = akar, "Ide/Bisnis" = bersarang); catatan Reading: nama buku
  body: string;
  source: MindSource;
  links: string[]; // id catatan yang ditautkan dari isi ini
  backlinks: string[]; // id catatan yang menautkan ke ini
};
export type MindPalaceData = { notes: MindNote[]; folders: string[] }; // folders = folder catatan manual (termasuk yang kosong)
