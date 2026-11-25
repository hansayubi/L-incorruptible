import type { ActionResult, CalendarFeed, CalendarStatus, JournalEntry, TimelineYear } from "./types";

// Pemanggil API admin di dev server (server/admin-api.ts).
// Hanya dipakai saat isAdmin; di website online endpoint ini tidak ada.
const BASE = "/api/admin";

async function call<T>(path: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(BASE + path, {
    method,
    headers: body === undefined ? undefined : { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`API admin gagal (${res.status}).`);
  return (await res.json()) as T;
}

// Ubah error jaringan jadi ActionResult supaya UI cukup menampilkan pesannya.
async function action<T extends ActionResult>(path: string, method: string, body?: unknown): Promise<T> {
  try {
    return await call<T>(path, method, body ?? {});
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : String(err) } as T;
  }
}

export const adminApi = {
  getJournal: () => call<JournalEntry[]>("/journal"),
  saveTimeline: (data: TimelineYear[]) => action<ActionResult>("/timeline", "PUT", data),
  saveJournalEntry: (input: Pick<JournalEntry, "title" | "body" | "date"> & { id?: string }) =>
    action<ActionResult & { id?: string }>("/journal", "POST", input),
  deleteJournalEntry: (id: string) => action<ActionResult>(`/journal/${encodeURIComponent(id)}`, "DELETE"),
  saveReading: (slug: string, data: { read: number[]; notes: Record<string, string> }) =>
    action<ActionResult>(`/reading/${encodeURIComponent(slug)}`, "PUT", data),
  addEntry: (input: { hobby: string; section: string; title: string; author: string; year?: number; source?: string; sourceLang: string; text: Record<string, string> }) =>
    action<ActionResult & { slug?: string }>("/entry", "POST", input),
  getGamma: () => call<import("./gamma").GammaData>("/gamma"),
  getMindPalace: () => call<import("./mind-palace").MindPalaceData>("/mind-palace"),
  saveMindNote: (input: { previousId?: string; title: string; folder?: string; body: string }) => action<ActionResult & { id?: string }>("/mind-palace/save", "POST", input),
  createMindFolder: (path: string) => action<ActionResult>("/mind-palace/folder", "POST", { path }),
  deleteMindFolder: (path: string) => action<ActionResult>("/mind-palace/folder/delete", "POST", { path }),
  deleteMindNote: (id: string) => action<ActionResult>("/mind-palace/delete", "POST", { id }),
  getFinance: () => call<{ transactions?: unknown[]; balances?: unknown[]; budget?: unknown[]; spelling?: unknown[]; dues?: unknown[]; rev?: string }>("/finance"),
  saveFinance: (data: unknown) => action<ActionResult & { rev?: string; stale?: boolean }>("/finance", "PUT", data),
  /** Ekspor keuangan → berkas XLSX/PDF dibuat dev server (server/finance-export.ts). */
  exportFinance: async (format: "xlsx" | "pdf", doc: unknown): Promise<Blob> => {
    const res = await fetch(BASE + "/finance/export", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ format, doc }) });
    if (!res.ok) {
      const msg = await res.json().then((j: { message?: string }) => j.message).catch(() => undefined);
      throw new Error(msg ?? `API admin gagal (${res.status}).`);
    }
    return res.blob();
  },
  getHabits: () => call<{ prayer?: unknown; restraint?: unknown }>("/habits"),
  saveHabits: (data: unknown) => action<ActionResult>("/habits", "PUT", data),
  getQuranProgress: () => call<{ read: Record<string, number[]>; khatam: number; updatedAt: number; daily?: Record<string, number> }>("/quran-progress"),
  getActivity: () => call<{ ts: string; kind: "reading" | "learning" | "writing"; text: string }[]>("/activity"),
  saveQuranProgress: (data: { read: Record<string, number[]>; khatam: number; updatedAt: number; daily?: Record<string, number> }) =>
    action<ActionResult>("/quran-progress", "PUT", data),
  addTimelineEntry: (input: { year: number; title: Record<string, string>; description: Record<string, string>; date?: string; level?: string; kind?: string }) =>
    action<ActionResult>("/timeline/entry", "POST", input),
  updateTimelineEntry: (input: { year: number; index: number; title: Record<string, string>; description: Record<string, string>; date?: string; level?: string; kind?: string }) =>
    action<ActionResult>("/timeline/entry/update", "POST", input),
  deleteTimelineEntry: (input: { year: number; index: number }) => action<ActionResult>("/timeline/entry/delete", "POST", input),
  publish: () => action<ActionResult>("/publish", "POST"),
  // Google Calendar & Tasks (server/google-calendar.ts)
  calendarStatus: () => call<CalendarStatus>("/calendar/status"),
  calendarFeed: (from: string, to: string) =>
    call<CalendarFeed & { ok?: boolean; message?: string }>(
      `/calendar/feed?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`,
    ),
  /** Halaman login Google Tasks (navigasi biasa, bukan fetch). */
  googleAuthHref: BASE + "/google/auth",
};
