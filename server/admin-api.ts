import { levelOf } from "../src/lib/timeline-levels.ts";
import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import path from "node:path";
import { promisify } from "node:util";
import type { Plugin } from "vite";
import { LANGS, type Lang, type Localized } from "../src/lib/i18n.ts";
import type { ActionResult, JournalEntry, TimelineYear } from "../src/lib/types.ts";
import { assertAdmin, enableAdmin } from "./guard.ts";
import { authUrl, calendarFeed, calendarStatus, handleCallback } from "./google-calendar.ts";
import { getFinance, getGamma, getHabits, getJournal, writeFinance, getPlans, writeHabits, getQuranProgress, writeJournal, writePlans, writeQuranProgress } from "./private-data.ts";
import { ACTIVITY_FILES, getActivity, refreshActivity } from "./activity.ts";
import { cleanDoc, renderPdf, renderXlsx } from "./finance-export.ts";
import { createMindFolder, getMindPalace, removeMindFolder, removeMindNote, saveMindNote } from "./mind-palace.ts";
import { addEntry, addTimelineEntry, deleteTimelineEntry, updateTimelineEntry, readReadingNotes, writeReadingNotes, writeTimeline } from "./public-content.ts";

// API admin. Hanya terpasang di `vite dev` (apply: "serve"):
// tidak ada di hasil build maupun `vite preview`, jadi tidak pernah online.
export const API_PREFIX = "/api/admin";

const execFileAsync = promisify(execFile);
const MAX_BODY = 1_000_000;

// ---------- Validasi input (sama seperti versi Next) ----------

function cleanLocalized(value: unknown, max: number): Localized {
  if (typeof value === "string") return value.trim().slice(0, max);
  const out: Partial<Record<Lang, string>> = {};
  if (value && typeof value === "object") {
    for (const lang of LANGS) {
      const v = (value as Record<string, unknown>)[lang];
      if (typeof v === "string" && v.trim()) out[lang] = v.trim().slice(0, max);
    }
  }
  return out;
}

const isEmpty = (v: Localized) => (typeof v === "string" ? !v : Object.keys(v).length === 0);

function cleanTimeline(input: unknown): TimelineYear[] {
  if (!Array.isArray(input)) throw new Error("Format timeline tidak valid.");
  return input
    .map((y) => {
      const year = Number(y?.year);
      if (!Number.isInteger(year) || year < 1900 || year > 2200) {
        throw new Error(`Tahun tidak valid: ${y?.year}`);
      }
      const entries: unknown[] = Array.isArray(y?.entries) ? y.entries : [];
      return {
        year,
        entries: entries
          .map((e) => {
            const entry = e as Partial<Record<string, unknown>>;
            return {
              title: cleanLocalized(entry?.title, 200),
              description: cleanLocalized(entry?.description, 2000),
              ...(typeof entry?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(entry.date) ? { date: entry.date } : {}),
              kind: entry?.kind === "canon" ? ("canon" as const) : entry?.kind === "planning" ? ("planning" as const) : ("achievement" as const),
              level: levelOf(entry?.level, entry?.kind).id,
            };
          })
          .filter((e) => !isEmpty(e.title) || !isEmpty(e.description)),
      };
    })
    .sort((a, b) => a.year - b.year);
}

// ---------- Handler ----------

function saveTimeline(data: unknown): ActionResult {
  assertAdmin();
  writeTimeline(cleanTimeline(data));
  return { ok: true, message: "Timeline publik tersimpan. Klik Publish agar tampil online." };
}

// Satu pencapaian baru dari tombol "+ Tambah pencapaian" di /timeline → content/timeline.json (publik, ikut Publish).
const validYear = (v: unknown): number => {
  const year = Number(v);
  if (!Number.isInteger(year) || year < 1900 || year > 2200) throw new Error(`Tahun tidak valid: ${String(v)}`);
  return year;
};
/** "" / null → tanpa tanggal; selain itu WAJIB YYYY-MM-DD yang sah. */
function cleanDate(v: unknown): string | undefined {
  if (v == null || v === "") return undefined;
  const s = String(v);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(Date.parse(s + "T00:00:00Z"))) throw new Error(`Tanggal tidak valid: ${s}`);
  return s;
}
function cleanEntry(i: Record<string, unknown>) {
  const title = cleanLocalized(i.title, 200);
  if (isEmpty(title)) throw new Error("Judul pencapaian wajib diisi.");
  const date = cleanDate(i.date);
  const kind = i.kind === "canon" ? ("canon" as const) : i.kind === "planning" ? ("planning" as const) : ("achievement" as const);
  const level = levelOf(i.level, kind).id; // belum diisi / tak dikenal → default jenisnya (Lesser / Origin)
  return { title, description: cleanLocalized(i.description, 2000), ...(date ? { date } : {}), kind, level };
}

/** Tambah: tahun = tahun tanggal bila diisi, selain itu tahun yang sedang dipilih. */
function saveTimelineEntry(raw: unknown): ActionResult {
  assertAdmin();
  const i = (raw ?? {}) as Record<string, unknown>;
  const entry = cleanEntry(i);
  const year = validYear(entry.date ? Number(entry.date.slice(0, 4)) : i.year);
  addTimelineEntry(year, entry);
  return { ok: true, message: `Pencapaian tahun ${year} tersimpan. Klik Publish agar tampil online.` };
}

/** Ubah: tanggal di tahun lain → entri pindah tahun. */
function editTimelineEntry(raw: unknown): ActionResult {
  assertAdmin();
  const i = (raw ?? {}) as Record<string, unknown>;
  const year = validYear(i.year);
  const index = Number(i.index);
  if (!Number.isInteger(index) || index < 0) throw new Error("Indeks pencapaian tidak valid.");
  const entry = cleanEntry(i);
  const newYear = validYear(entry.date ? Number(entry.date.slice(0, 4)) : year);
  updateTimelineEntry(year, index, entry, newYear);
  return { ok: true, message: newYear !== year ? `Pencapaian dipindah ke tahun ${newYear}.` : "Pencapaian diperbarui." };
}

function removeTimelineEntry(raw: unknown): ActionResult {
  assertAdmin();
  const i = (raw ?? {}) as Record<string, unknown>;
  const index = Number(i.index);
  if (!Number.isInteger(index) || index < 0) throw new Error("Indeks pencapaian tidak valid.");
  deleteTimelineEntry(validYear(i.year), index);
  return { ok: true, message: "Pencapaian dihapus." };
}

// Catatan baca satu buku (/books/:slug): bab dibaca + intisari per bab → content/reading-notes.json (publik, ikut Publish).
function saveReading(slug: string, raw: unknown): ActionResult {
  assertAdmin();
  const input = (raw ?? {}) as { read?: unknown; notes?: unknown };
  const read = [...new Set((Array.isArray(input.read) ? input.read : []).filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 500))].sort((x, y) => x - y);
  const notes: Record<string, string> = {};
  if (input.notes && typeof input.notes === "object") {
    for (const [k, v] of Object.entries(input.notes)) {
      if (/^\d{1,3}$/.test(k) && typeof v === "string" && v.trim()) notes[k] = v.slice(0, 20_000);
    }
  }
  const all = readReadingNotes();
  if (read.length || Object.keys(notes).length) all[slug] = { read, notes };
  else delete all[slug];
  writeReadingNotes(all);
  return { ok: true, message: "Catatan baca tersimpan. Klik Publish agar tampil online." };
}

// Tambah entri (artikel + baris daftar) dari tombol "+" di halaman Reading/Writing → content/articles.json & hobbies.json (publik, ikut Publish).
function saveEntry(raw: unknown): ActionResult & { slug?: string } {
  assertAdmin();
  const i = (raw ?? {}) as Record<string, unknown>;
  const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const title = str(i.title, 200);
  const author = str(i.author, 200);
  if (!title) throw new Error("Judul wajib diisi.");
  if (!author) throw new Error("Penulis wajib diisi.");
  const y = Number(i.year);
  const year = Number.isInteger(y) && y >= 1 && y <= 2200 ? y : undefined;
  const sourceLang = LANGS.includes(i.sourceLang as Lang) ? (i.sourceLang as Lang) : "en";
  const text: Partial<Record<Lang, string>> = {};
  if (i.text && typeof i.text === "object") for (const l of LANGS) text[l] = str((i.text as Record<string, unknown>)[l], 400_000);
  const slug = addEntry({ hobby: str(i.hobby, 40), section: str(i.section, 200), title, author, year, source: str(i.source, 500), sourceLang, text });
  return { ok: true, message: "Entri tersimpan. Klik Publish (di Quiller Realm) agar tampil online.", slug };
}

// Keuangan pribadi → private/finance.json (privat, hanya di laptop). Setiap transaksi divalidasi & dirapikan.
function saveFinance(raw: unknown): ActionResult {
  assertAdmin();
  const list = Array.isArray((raw as { transactions?: unknown })?.transactions) ? ((raw as { transactions: unknown[] }).transactions) : [];
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const transactions = list
    .map((t) => t as Record<string, unknown>)
    .filter((t) => t && typeof t.id === "string" && typeof t.date === "string" && day.test(t.date) && (t.type === "in" || t.type === "out" || t.type === "transfer" || t.type === "debt") && typeof t.amount === "number" && Number.isFinite(t.amount) && t.amount > 0 && t.amount < 1e13)
    .map((t) => ({
      id: String(t.id).slice(0, 40),
      date: t.date as string,
      type: t.type as "in" | "out" | "transfer" | "debt",
      ...(typeof t.from === "string" && t.from ? { from: t.from.slice(0, 40) } : {}),
      ...(typeof t.to === "string" && t.to ? { to: t.to.slice(0, 40) } : {}),
      category: typeof t.category === "string" ? t.category.trim().slice(0, 60) : "",
      amount: Math.round(t.amount as number),
      note: typeof t.note === "string" ? t.note.trim().slice(0, 300) : "",
      // kolom format jurnal (opsional)
      ...(typeof t.ts === "string" && !Number.isNaN(Date.parse(t.ts)) ? { ts: t.ts } : {}),
      ...(typeof t.qty === "number" && Number.isFinite(t.qty) && t.qty > 0 ? { qty: Math.min(1e6, t.qty) } : {}),
      ...Object.fromEntries(
        (["account", "jagoPocket", "invoice", "platform", "bsiAccount"] as const)
          .filter((k) => typeof t[k] === "string" && (t[k] as string).trim())
          .map((k) => [k, (t[k] as string).trim().slice(0, k === "invoice" ? 500 : 80)]),
      ),
    }));
  // pos Wealth: baris definisi/perubahan per bulan (lihat BalanceItem di src/lib/finance.ts); kolom opsional = tidak diubah bulan itu
  const rawBal = Array.isArray((raw as { balances?: unknown })?.balances) ? ((raw as { balances: unknown[] }).balances) : [];
  const ymRe = /^\d{4}-\d{2}$/;
  const balances = rawBal
    .map((b) => b as Record<string, unknown>)
    .filter((b) => b && typeof b.id === "string" && typeof b.ym === "string" && ymRe.test(b.ym) && (b.kind === "asset" || b.kind === "liability"))
    .map((b) => {
      const kind = b.kind as "asset" | "liability";
      const GROUPS = kind === "asset" ? ["current", "investment", "noncurrent", "productive", "personal"] : ["debt", "paylater"];
      // saldo awal hasil rekonsiliasi boleh negatif (saldo akhir − mutasi bulan itu)
      const money = (k: string, signed = false) => {
        const v = b[k];
        return typeof v === "number" && Number.isFinite(v) && Math.abs(v) < 1e14 && (signed || v >= 0) ? { [k]: Math.round(v) } : {};
      };
      const text = (k: string) => (typeof b[k] === "string" ? { [k]: (b[k] as string).trim().slice(0, 80) } : {});
      return {
        id: String(b.id).slice(0, 40),
        pid: typeof b.pid === "string" && b.pid ? b.pid.slice(0, 40) : String(b.id).slice(0, 40),
        ym: b.ym as string,
        kind,
        ...(b.removed === true ? { removed: true } : {}),
        ...(GROUPS.includes(b.group as string) ? { group: b.group as string } : {}),
        ...text("name"),
        ...text("sub"),
        ...text("category"),
        ...(kind === "asset"
          ? { ...money("amount", true), ...money("purchase"), ...money("current"), ...money("locked") }
          : { ...money("total", true), ...money("installment"), ...money("paid", true) }),
      };
    });
  // anggaran Monthly Cash Flow (baris per bulan)
  const SECTIONS = ["active", "other", "fixed", "variable", "discretionary"];
  const rawBud = Array.isArray((raw as { budget?: unknown })?.budget) ? ((raw as { budget: unknown[] }).budget) : [];
  const budget = rawBud
    .map((b) => b as Record<string, unknown>)
    .filter((b) => b && typeof b.id === "string" && typeof b.ym === "string" && ymRe.test(b.ym) && SECTIONS.includes(b.section as string))
    .map((b) => ({
      id: String(b.id).slice(0, 40),
      ym: b.ym as string,
      section: b.section as string,
      item: typeof b.item === "string" ? b.item.trim().slice(0, 80) : "",
      sub: typeof b.sub === "string" ? b.sub.trim().slice(0, 80) : "",
      ...(typeof b.due === "string" && day.test(b.due) ? { due: b.due } : {}),
      qty: typeof b.qty === "number" && Number.isFinite(b.qty) && b.qty >= 0 ? Math.min(1e6, b.qty) : 1,
      price: typeof b.price === "number" && Number.isFinite(b.price) && b.price >= 0 ? Math.min(1e13, Math.round(b.price)) : 0,
      ...(typeof b.key === "string" && b.key ? { key: b.key.slice(0, 40) } : {}),
      ...(b.removed === true ? { removed: true } : {}),
      ...(b.removed === true && b.ack === true ? { ack: true } : {}),
    }));
  // Kamus Ejaan (tab Dictionary): ejaan baku + varian
  const rawSp = Array.isArray((raw as { spelling?: unknown })?.spelling) ? ((raw as { spelling: unknown[] }).spelling) : [];
  const spelling = rawSp
    .map((e) => e as Record<string, unknown>)
    .filter((e) => e && typeof e.id === "string" && typeof e.word === "string")
    .slice(0, 2000)
    .map((e) => ({
      id: String(e.id).slice(0, 40),
      word: (e.word as string).replace(/\s+/g, " ").trim().slice(0, 80),
      aliases: (Array.isArray(e.aliases) ? e.aliases : []).filter((a): a is string => typeof a === "string" && !!a.trim()).slice(0, 30).map((a) => a.replace(/\s+/g, " ").trim().slice(0, 80)),
      ...(typeof e.note === "string" && e.note.trim() ? { note: e.note.trim().slice(0, 200) } : {}),
    }));
  writeFinance({ transactions, balances, budget, spelling });
  return { ok: true, message: "Keuangan tersimpan." };
}

// Habit Tracker → private/habit-tracker.json (privat, hanya di laptop). Struktur divalidasi longgar; klien merapikan lagi saat memuat.
function saveHabits(raw: unknown): ActionResult {
  assertAdmin();
  const input = (raw ?? {}) as { prayer?: unknown; restraint?: unknown };
  const day = /^\d{4}-\d{2}-\d{2}$/;
  const keep = (v: unknown) => {
    const out: Record<string, unknown> = {};
    if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) if (day.test(k) && x && typeof x === "object") out[k] = x;
    return out;
  };
  writeHabits({ prayer: keep(input.prayer), restraint: keep(input.restraint) });
  return { ok: true, message: "Habit Tracker tersimpan." };
}

// Cadangan progres Al-Qur'an → private/quran-progress.json (hanya di laptop; folder proyek ada di OneDrive).
function saveQuranProgress(raw: unknown): ActionResult {
  assertAdmin();
  const input = (raw ?? {}) as { read?: unknown; khatam?: unknown; updatedAt?: unknown; daily?: unknown };
  const read: Record<string, number[]> = {};
  if (input.read && typeof input.read === "object") {
    for (const [k, v] of Object.entries(input.read)) {
      const n = Number(k);
      if (!Number.isInteger(n) || n < 1 || n > 114 || !Array.isArray(v)) continue;
      const set = [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= 286))].sort((p, q) => p - q);
      if (set.length) read[k] = set;
    }
  }
  const khatam = typeof input.khatam === "number" && input.khatam >= 0 ? Math.floor(input.khatam) : 0;
  const updatedAt = typeof input.updatedAt === "number" ? input.updatedAt : Date.now();
  // jumlah ayat dibaca per hari (kunci YYYY-MM-DD), hanya 400 hari terakhir
  const daily: Record<string, number> = {};
  if (input.daily && typeof input.daily === "object") {
    for (const [k, v] of Object.entries(input.daily).sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 400)) {
      if (/^\d{4}-\d{2}-\d{2}$/.test(k) && typeof v === "number" && Number.isFinite(v) && v > 0) daily[k] = Math.min(6236, Math.floor(v));
    }
  }
  writeQuranProgress({ read, khatam, updatedAt, daily });
  return { ok: true, message: "Progres Al-Qur'an dicadangkan." };
}

function savePlans(data: unknown): ActionResult {
  assertAdmin();
  writePlans(cleanTimeline(data));
  return { ok: true, message: "Rencana privat tersimpan (hanya di laptop ini)." };
}

function saveJournalEntry(raw: unknown): ActionResult & { id?: string } {
  assertAdmin();
  const input = (raw ?? {}) as Partial<Record<keyof JournalEntry, unknown>>;
  const title = String(input.title ?? "").trim().slice(0, 200);
  const body = String(input.body ?? "").slice(0, 100_000);
  let date = String(input.date ?? "").trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    date = new Date().toLocaleDateString("sv-SE"); // YYYY-MM-DD, zona waktu lokal
  }
  if (!title && !body.trim()) throw new Error("Jurnal masih kosong.");

  const entries = getJournal();
  const inputId = typeof input.id === "string" ? input.id : undefined;
  const id = inputId && entries.some((e) => e.id === inputId) ? inputId : randomUUID();
  const entry: JournalEntry = { id, date, title: title || "Tanpa judul", body };
  const next = entries.some((e) => e.id === id)
    ? entries.map((e) => (e.id === id ? entry : e))
    : [entry, ...entries];

  writeJournal(next);
  return { ok: true, message: "Jurnal tersimpan.", id };
}

function deleteJournalEntry(id: string): ActionResult {
  assertAdmin();
  writeJournal(getJournal().filter((e) => e.id !== id));
  return { ok: true, message: "Jurnal dihapus." };
}

// Commit + push konten publik (folder content/) ke GitHub.
// Hosting akan otomatis build ulang website setelah push.
async function publish(root: string): Promise<ActionResult> {
  assertAdmin();
  const git = (...args: string[]) => execFileAsync("git", args, { cwd: root });
  try {
    await git("add", "content");
    const { stdout: staged } = await git("diff", "--cached", "--name-only", "--", "content");
    if (!staged.trim()) {
      return { ok: true, message: "Tidak ada perubahan konten publik untuk dipublish." };
    }
    await git("commit", "-m", "Perbarui konten publik", "--", "content");

    const { stdout: remotes } = await git("remote");
    if (!remotes.trim()) {
      return {
        ok: true,
        message: "Tersimpan sebagai commit lokal. Belum ada remote GitHub, jadi belum di-push.",
      };
    }
    await git("push");
    return { ok: true, message: "Berhasil dipublish! Website online akan ter-update sebentar lagi." };
  } catch (err) {
    const e = err as { stderr?: string; message?: string };
    return { ok: false, message: `Publish gagal: ${(e.stderr || e.message || "").trim()}` };
  }
}

// ---------- HTTP ----------

function readJson(req: IncomingMessage, max = MAX_BODY): Promise<unknown> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (c: Buffer) => {
      size += c.length;
      if (size > max) {
        reject(new Error("Data terlalu besar."));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf-8");
        resolve(text ? JSON.parse(text) : null);
      } catch {
        reject(new Error("JSON tidak valid."));
      }
    });
    req.on("error", reject);
  });
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(data));
}

// Tolak request dari website lain (mis. halaman jahat yang mencoba memanggil API localhost).
function isSameOrigin(req: IncomingMessage): boolean {
  const origin = req.headers.origin;
  const host = req.headers.host ?? "";
  if (origin && origin !== `http://${host}`) return false;
  if (req.method !== "GET") {
    const type = req.headers["content-type"] ?? "";
    if (!type.startsWith("application/json")) return false;
  }
  return true;
}

async function route(req: IncomingMessage, root: string): Promise<[number, unknown]> {
  const url = new URL(req.url ?? "/", "http://localhost");
  const p = url.pathname.slice(API_PREFIX.length) || "/";
  const m = req.method ?? "GET";

  if (p === "/plans" && m === "GET") return [200, getPlans()];
  if (p === "/plans" && m === "PUT") return [200, savePlans(await readJson(req))];
  if (p === "/timeline" && m === "PUT") return [200, saveTimeline(await readJson(req))];
  const reading = p.match(/^\/reading\/([a-z0-9-]{1,80})$/);
  if (reading && m === "PUT") return [200, saveReading(reading[1], await readJson(req))];
  if (p === "/gamma" && m === "GET") return [200, getGamma()];
  if (p === "/mind-palace" && m === "GET") return [200, getMindPalace()];
  if (p === "/mind-palace/save" && m === "POST") return [200, saveMindNote((await readJson(req)) as { previousId?: string; title: string; folder?: string; body: string })];
  if (p === "/mind-palace/folder" && m === "POST") return [200, createMindFolder((await readJson(req)) as { path: string })];
  if (p === "/mind-palace/folder/delete" && m === "POST") return [200, removeMindFolder((await readJson(req)) as { path: string })];
  if (p === "/mind-palace/delete" && m === "POST") return [200, removeMindNote(((await readJson(req)) as { id: string }).id)];
  if (p === "/finance" && m === "GET") return [200, getFinance()];
  if (p === "/finance" && m === "PUT") return [200, saveFinance(await readJson(req))];
  if (p === "/habits" && m === "GET") return [200, getHabits()];
  if (p === "/habits" && m === "PUT") return [200, saveHabits(await readJson(req))];
  if (p === "/timeline/entry" && m === "POST") return [200, saveTimelineEntry(await readJson(req))];
  if (p === "/timeline/entry/update" && m === "POST") return [200, editTimelineEntry(await readJson(req))];
  if (p === "/timeline/entry/delete" && m === "POST") return [200, removeTimelineEntry(await readJson(req))];
  if (p === "/entry" && m === "POST") return [200, saveEntry(await readJson(req))];
  if (p === "/quran-progress" && m === "GET") return [200, getQuranProgress()];
  if (p === "/activity" && m === "GET") return [200, getActivity()];
  if (p === "/quran-progress" && m === "PUT") return [200, saveQuranProgress(await readJson(req))];
  if (p === "/journal" && m === "GET") return [200, getJournal()];
  if (p === "/journal" && m === "POST") return [200, saveJournalEntry(await readJson(req))];
  const del = p.match(/^\/journal\/([\w-]{1,64})$/);
  if (del && m === "DELETE") return [200, deleteJournalEntry(del[1])];
  if (p === "/publish" && m === "POST") return [200, await publish(root)];
  if (p === "/calendar/status" && m === "GET") return [200, calendarStatus()];
  if (p === "/calendar/feed" && m === "GET") {
    return [200, await calendarFeed(url.searchParams.get("from") ?? "", url.searchParams.get("to") ?? "")];
  }
  return [404, { ok: false, message: "Endpoint tidak ditemukan." }];
}

// Ekspor keuangan (XLSX/PDF): balasan berupa BERKAS, bukan JSON. Isi lembar disusun klien (src/lib/finance-export.ts).
async function financeExport(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url ?? "/", "http://localhost");
  if (req.method !== "POST" || url.pathname.slice(API_PREFIX.length) !== "/finance/export") return false;
  try {
    assertAdmin();
    const body = (await readJson(req, 8_000_000)) as { format?: string; doc?: unknown };
    const format = body?.format === "pdf" ? "pdf" : body?.format === "xlsx" ? "xlsx" : null;
    if (!format) throw new Error("Format ekspor tidak dikenal.");
    const doc = cleanDoc(body.doc);
    const buf = format === "pdf" ? await renderPdf(doc) : await renderXlsx(doc);
    res.statusCode = 200;
    res.setHeader("Content-Type", format === "pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Cache-Control", "no-store");
    res.end(buf);
  } catch (err) {
    send(res, 500, { ok: false, message: err instanceof Error ? err.message : String(err) });
  }
  return true;
}

// /google/auth → redirect ke halaman persetujuan Google; /google/callback → simpan token lalu kembali ke /calendar.
async function googleOAuth(req: IncomingMessage, res: ServerResponse): Promise<boolean> {
  const url = new URL(req.url ?? "/", "http://localhost");
  const p = url.pathname.slice(API_PREFIX.length);
  if (req.method !== "GET" || (p !== "/google/auth" && p !== "/google/callback")) return false;
  const host = req.headers.host ?? "localhost:411";
  const redirect = (to: string) => {
    res.statusCode = 302;
    res.setHeader("Location", to);
    res.setHeader("Cache-Control", "no-store");
    res.end();
  };
  try {
    assertAdmin();
    if (p === "/google/auth") {
      redirect(authUrl(host));
    } else {
      const err = url.searchParams.get("error");
      if (err) throw new Error(`Google menolak: ${err}`);
      await handleCallback(host, url.searchParams.get("code") ?? "", url.searchParams.get("state") ?? "");
      redirect("/calendar?google=connected");
    }
  } catch (e) {
    redirect(`/calendar?google_error=${encodeURIComponent(e instanceof Error ? e.message : String(e))}`);
  }
  return true;
}

export function adminApi(): Plugin {
  return {
    name: "lincorruptible-admin-api",
    apply: "serve",
    configureServer(server) {
      if (server.config.mode !== "development") return;
      enableAdmin();
      const root = server.config.root;

      // Kabar kemajuan (Daily Chores): catat selisih saat dev server menyala dan setiap kali berkas konten terkait berubah.
      const watched = ACTIVITY_FILES.map((f) => path.join(root, "content", f));
      const norm = (p: string) => path.normalize(p).toLowerCase();
      const watchedSet = new Set(watched.map(norm));
      server.watcher.add(watched);
      let activityTimer: ReturnType<typeof setTimeout> | undefined;
      server.watcher.on("change", (file) => {
        if (!watchedSet.has(norm(file))) return;
        clearTimeout(activityTimer);
        activityTimer = setTimeout(() => {
          try {
            refreshActivity();
          } catch {
            /* berkas sedang diedit */
          }
        }, 600);
      });
      try {
        refreshActivity();
      } catch {
        /* abaikan: dicoba lagi saat widget meminta */
      }

      server.middlewares.use(API_PREFIX, async (req, res) => {
        // `use(prefix)` memotong prefix dari req.url — kembalikan agar route() konsisten.
        req.url = API_PREFIX + (req.url ?? "");
        if (!isSameOrigin(req)) {
          send(res, 403, { ok: false, message: "Ditolak." });
          return;
        }
        // Login Google Tasks: navigasi biasa (redirect), bukan JSON.
        if (await googleOAuth(req, res)) return;
        if (await financeExport(req, res)) return;
        try {
          const [status, data] = await route(req, root);
          send(res, status, data);
        } catch (err) {
          send(res, 200, { ok: false, message: err instanceof Error ? err.message : String(err) });
        }
      });
    },
  };
}
