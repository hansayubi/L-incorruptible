import { readFileSync } from "node:fs";
import path from "node:path";
import { assertAdmin } from "./guard.ts";
import { createVaultFolder, deleteVaultFolder, deleteVaultNote, listVault, writeVaultNote } from "./private-data.ts";
import { readReadingNotes } from "./public-content.ts";
import type { ActionResult } from "../src/lib/types.ts";
import type { MindNote, MindPalaceData, MindSource } from "../src/lib/mind-palace.ts";

// Mind Palace (mode admin, /gamma/mind-palace). Dua jenis catatan:
// - MANUAL  : private/mind-palace/<folder>/<judul>.md — ditulis di website (dev), tersimpan seperti vault Obsidian.
//             Folder boleh bersarang. id = "m:<jalur tanpa .md>".
// - OTOMATIS: dihitung saat dibuka dari Reading (bab yang sudah dibaca + intisarinya; folder = nama buku) dan
//             Writing (artikel sendiri). Tidak ditulis ke folder; sumbernya tetap reading-notes.json & articles.json.
// Tautan `[[judul]]` di isi catatan (manual atau otomatis) → dihubungkan dua arah: catatan yang ditautkan
// menampilkan backlink ke catatan yang menautkannya. Tautan memakai JUDUL saja (judul catatan manual unik).

const CONTENT = (f: string) => JSON.parse(readFileSync(path.join(process.cwd(), "content", f), "utf-8"));

const pickText = (v: unknown): string => {
  if (!v) return "";
  if (typeof v === "string") return v;
  const o = v as Record<string, string>;
  return o.en || o.id || "";
};

type Base = { id: string; title: string; folder: string; body: string; source: MindSource };

/** Judul buku di rak Reading (kunci = slug buku). Dipakai Mind Palace & kabar kemajuan. */
export function readingBookTitles(): Record<string, string> {
  const bookTitles: Record<string, string> = {};
  for (const h of CONTENT("hobbies.json") as { slug: string; sections: { layout: string; entries: { title: unknown }[] }[] }[]) {
    if (h.slug !== "reading") continue;
    for (const s of h.sections) {
      if (s.layout !== "books") continue;
      for (const e of s.entries) {
        const name = pickText(e.title);
        const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
        bookTitles[slug] = name;
      }
    }
  }
  return bookTitles;
}

function sourceNotes(): Base[] {
  const out: Base[] = [];

  // Reading: setiap bab yang sudah dibaca = satu catatan. Judul = "<judul buku> · Bab n", folder = judul buku.
  const bookTitles = readingBookTitles();
  const notes = readReadingNotes();
  for (const [slug, book] of Object.entries(notes)) {
    const bookTitle = bookTitles[slug] ?? slug;
    for (const n of [...book.read].sort((a, b) => a - b)) {
      out.push({
        id: `r:${slug}:${n}`,
        title: `${bookTitle} · Bab ${n}`,
        folder: bookTitle,
        body: book.notes?.[String(n)] ?? "",
        source: "reading",
      });
    }
  }

  // Writing: artikel sendiri (kind "own") = satu catatan. Isinya ringkasan artikel.
  for (const a of CONTENT("articles.json") as { slug: string; kind?: string; title: unknown; summary?: unknown }[]) {
    if (a.kind !== "own") continue;
    out.push({ id: `w:${a.slug}`, title: pickText(a.title), folder: "", body: pickText(a.summary), source: "writing" });
  }
  return out;
}

const LINK = /\[\[([^\]\n]+)\]\]/g;

/** Semua catatan (manual + otomatis) lengkap dengan tautan & backlink, plus daftar folder catatan manual. */
export function getMindPalace(): MindPalaceData {
  assertAdmin();
  const vault = listVault();
  const base: Base[] = [
    ...vault.notes.map((n) => {
      const i = n.path.lastIndexOf("/");
      return {
        id: `m:${n.path}`,
        title: n.path.slice(i + 1),
        folder: i < 0 ? "" : n.path.slice(0, i),
        body: n.body,
        source: "manual" as MindSource,
      };
    }),
    ...sourceNotes(),
  ];
  // Judul → id (judul manual didahulukan bila ada yang sama)
  const byTitle = new Map<string, string>();
  for (const n of base) {
    const k = n.title.toLowerCase();
    if (!byTitle.has(k) || n.source === "manual") byTitle.set(k, n.id);
  }
  const notes: MindNote[] = base.map((n) => {
    const links = new Set<string>();
    for (const m of n.body.matchAll(LINK)) {
      const id = byTitle.get(m[1].trim().toLowerCase());
      if (id && id !== n.id) links.add(id);
    }
    return { ...n, links: [...links], backlinks: [] };
  });
  const byId = new Map(notes.map((n) => [n.id, n]));
  for (const n of notes) for (const to of n.links) byId.get(to)?.backlinks.push(n.id);
  return { notes, folders: vault.folders };
}

// Nama (judul / segmen folder) dibersihkan dari karakter yang dilarang sistem berkas, spasi ganda, titik di awal.
const cleanName = (t: string) =>
  Array.from(t)
    .filter((c) => c.charCodeAt(0) >= 32 && !'<>:"/\\|?*'.includes(c))
    .join("")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .slice(0, 120);

const cleanFolder = (p: string) =>
  p
    .split("/")
    .map(cleanName)
    .filter(Boolean)
    .join("/");

/** Simpan catatan manual. `previousId` = id lama (untuk ganti judul / pindah folder). */
export function saveMindNote(input: { previousId?: string; title: string; folder?: string; body: string }): ActionResult & { id?: string } {
  assertAdmin();
  const title = cleanName(input.title);
  if (!title) return { ok: false, message: "Judul catatan wajib diisi." };
  const folder = cleanFolder(input.folder ?? "");
  const rel = folder ? `${folder}/${title}` : title;
  const prev = input.previousId?.startsWith("m:") ? input.previousId.slice(2) : undefined;
  // judul catatan manual unik (tautan [[judul]] memakai judul saja)
  const clash = listVault().notes.some((n) => n.path !== prev && n.path.slice(n.path.lastIndexOf("/") + 1).toLowerCase() === title.toLowerCase());
  if (clash) return { ok: false, message: "Sudah ada catatan dengan judul itu." };
  writeVaultNote(rel, String(input.body ?? "").slice(0, 200_000), prev);
  return { ok: true, message: "Tersimpan.", id: `m:${rel}` };
}

export function removeMindNote(id: string): ActionResult {
  assertAdmin();
  if (!id.startsWith("m:")) return { ok: false, message: "Catatan otomatis tidak bisa dihapus dari sini." };
  deleteVaultNote(id.slice(2));
  return { ok: true, message: "Catatan dihapus." };
}

export function createMindFolder(input: { path: string }): ActionResult {
  assertAdmin();
  const p = cleanFolder(input.path ?? "");
  if (!p) return { ok: false, message: "Nama folder wajib diisi." };
  createVaultFolder(p);
  return { ok: true, message: "Folder dibuat." };
}

export function removeMindFolder(input: { path: string }): ActionResult {
  assertAdmin();
  const p = cleanFolder(input.path ?? "");
  if (!p) return { ok: false, message: "Folder tidak valid." };
  try {
    deleteVaultFolder(p);
  } catch {
    return { ok: false, message: "Folder hanya bisa dihapus bila kosong." };
  }
  return { ok: true, message: "Folder dihapus." };
}
