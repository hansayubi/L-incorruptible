import { readFileSync } from "node:fs";
import path from "node:path";
import { assertAdmin } from "./guard.ts";
import { readingBookTitles } from "./mind-palace.ts";
import { getActivityStore, writeActivityStore, type ActivityEvent } from "./private-data.ts";

// Kabar kemajuan untuk widget "Daily Chores" (halaman depan, mode admin): setiap centang topik Learning, bab Reading yang selesai dibaca
// atau diberi intisari, dan tulisan baru di Writing dicatat sebagai kejadian bercap waktu di private/activity.json.
// Cara kerja: tiap kali berkas konten berubah (watcher dev server, juga saat dev server menyala), kondisi sekarang DIBANDINGKAN dengan
// "snapshot" terakhir; selisihnya = kejadian baru. Pertama kali jalan = hanya menyimpan snapshot (tanpa kejadian).

const CONTENT = (f: string) => JSON.parse(readFileSync(path.join(process.cwd(), "content", f), "utf-8"));
export const ACTIVITY_FILES = ["reading-notes.json", "learning.json", "articles.json", "hobbies.json"];

const pickText = (v: unknown): string => {
  if (!v) return "";
  if (typeof v === "string") return v;
  const o = v as Record<string, string>;
  return o.id || o.en || "";
};

type Snapshot = {
  reading: Record<string, { read: number[]; notes: string[] }>; // per buku: bab dibaca & bab yang punya intisari
  learning: string[]; // kunci topik yang sudah dicentang
  articles: string[]; // slug artikel sendiri
  writing: string[]; // judul entri bagian Writing tanpa artikel
};

type TopicInfo = { topic: string; stage: string; path: string };

/** Kondisi sekarang + info topik (untuk menyusun kalimat kejadian). */
function current(): { snap: Snapshot; topics: Map<string, TopicInfo>; articleTitle: Map<string, string> } {
  const reading: Snapshot["reading"] = {};
  const notes = CONTENT("reading-notes.json") as Record<string, { read?: number[]; notes?: Record<string, string> }>;
  for (const [slug, b] of Object.entries(notes)) {
    reading[slug] = {
      read: [...(b.read ?? [])].sort((a, c) => a - c),
      notes: Object.entries(b.notes ?? {})
        .filter(([, v]) => typeof v === "string" && v.trim())
        .map(([k]) => k),
    };
  }

  const learning: string[] = [];
  const topics = new Map<string, TopicInfo>();
  for (const p of CONTENT("learning.json") as { slug: string; title: unknown; sections: { entries?: { title: unknown; topics?: { title: string; done?: boolean }[] }[] }[] }[]) {
    for (const s of p.sections) {
      for (const e of s.entries ?? []) {
        for (const t of e.topics ?? []) {
          const key = `${p.slug}|${pickText(e.title)}|${t.title}`;
          topics.set(key, { topic: t.title, stage: pickText(e.title), path: pickText(p.title) });
          if (t.done) learning.push(key);
        }
      }
    }
  }

  const articleTitle = new Map<string, string>();
  const articles: string[] = [];
  for (const a of CONTENT("articles.json") as { slug: string; kind?: string; title: unknown }[]) {
    if (a.kind !== "own") continue;
    articles.push(a.slug);
    articleTitle.set(a.slug, pickText(a.title));
  }

  const writing: string[] = [];
  for (const h of CONTENT("hobbies.json") as { slug: string; sections: { entries?: { title: unknown; to?: string }[] }[] }[]) {
    if (h.slug !== "writing") continue;
    for (const s of h.sections) for (const e of s.entries ?? []) if (!e.to) writing.push(pickText(e.title));
  }
  return { snap: { reading, learning, articles, writing }, topics, articleTitle };
}

const list = (nums: (number | string)[]) => nums.slice(0, 6).join(", ") + (nums.length > 6 ? ` +${nums.length - 6}` : "");

function diff(old: Snapshot, now: ReturnType<typeof current>): Omit<ActivityEvent, "ts">[] {
  const out: Omit<ActivityEvent, "ts">[] = [];
  const books = readingBookTitles();
  for (const [slug, b] of Object.entries(now.snap.reading)) {
    const before = old.reading?.[slug] ?? { read: [], notes: [] };
    const title = books[slug] ?? slug;
    const newRead = b.read.filter((n) => !before.read.includes(n));
    if (newRead.length) out.push({ kind: "reading", text: `Bab ${list(newRead)} selesai dibaca — ${title}` });
    const newNotes = b.notes.filter((n) => !before.notes.includes(n));
    if (newNotes.length) out.push({ kind: "reading", text: `Intisari bab ${list(newNotes)} ditulis — ${title}` });
  }
  const done = new Set(old.learning ?? []);
  for (const key of now.snap.learning) {
    if (done.has(key)) continue;
    const t = now.topics.get(key);
    if (t) out.push({ kind: "learning", text: `Dicentang: ${t.topic} · ${t.stage} — ${t.path}` });
  }
  const arts = new Set(old.articles ?? []);
  for (const slug of now.snap.articles) if (!arts.has(slug)) out.push({ kind: "writing", text: `Tulisan baru: ${now.articleTitle.get(slug) ?? slug}` });
  const wr = new Set(old.writing ?? []);
  for (const t of now.snap.writing) if (!wr.has(t)) out.push({ kind: "writing", text: `Entri Writing baru: ${t}` });
  return out;
}

/** Bandingkan kondisi berkas dengan snapshot terakhir; selisih ditulis sebagai kejadian baru. Aman dipanggil berulang. */
export function refreshActivity(): void {
  assertAdmin();
  const store = getActivityStore();
  const now = current();
  const prev = store.snapshot as Snapshot | null;
  if (!prev) {
    writeActivityStore({ snapshot: now.snap, events: store.events });
    return;
  }
  const fresh = diff(prev, now);
  if (!fresh.length && JSON.stringify(prev) === JSON.stringify(now.snap)) return;
  const ts = new Date().toISOString();
  const events = [...fresh.map((e) => ({ ...e, ts })), ...store.events].slice(0, 300);
  writeActivityStore({ snapshot: now.snap, events });
}

/** Kejadian terbaru (paling baru dulu). */
export function getActivity(limit = 60): ActivityEvent[] {
  assertAdmin();
  try {
    refreshActivity();
  } catch {
    /* berkas konten sedang diedit / tidak valid → tampilkan yang sudah ada */
  }
  return getActivityStore().events.slice(0, limit);
}
