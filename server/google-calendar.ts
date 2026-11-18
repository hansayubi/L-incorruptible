import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import ical, { type VEvent } from "node-ical";
import type { CalendarEvent, CalendarFeed, CalendarStatus, CalendarTask } from "../src/lib/types.ts";
import { assertAdmin } from "./guard.ts";

// Google Calendar (event, lewat alamat iCal rahasia) + Google Tasks (tugas/pengingat, lewat OAuth).
// KHUSUS MODE ADMIN: hanya dipanggil dari server/admin-api.ts di `npm run dev`; data tidak pernah online.
//
// private/google.json        { "icalUrls": [...], "oauth": { "clientId": "...", "clientSecret": "..." } }
// private/google-token.json  { "refresh_token": "..." }   ← ditulis otomatis setelah login Google
// Keduanya di folder private/ (.gitignore) → tidak pernah ke GitHub.

const PRIVATE_DIR = path.join(process.cwd(), "private");
const CONFIG = path.join(PRIVATE_DIR, "google.json");
const TOKEN = path.join(PRIVATE_DIR, "google-token.json");
const SCOPE = "https://www.googleapis.com/auth/tasks.readonly";
export const CALLBACK_PATH = "/api/admin/google/callback";

type Config = { icalUrls: string[]; oauth: { clientId: string; clientSecret: string } };

const TEMPLATE: Config = { icalUrls: [], oauth: { clientId: "", clientSecret: "" } };

function readJson<T>(file: string, fallback: T): T {
  if (!existsSync(file)) return fallback;
  try {
    return JSON.parse(readFileSync(file, "utf-8")) as T;
  } catch {
    return fallback;
  }
}

function config(): Config {
  assertAdmin();
  if (!existsSync(CONFIG)) {
    // buat templat kosong supaya user tinggal mengisi
    mkdirSync(PRIVATE_DIR, { recursive: true });
    writeFileSync(CONFIG, JSON.stringify(TEMPLATE, null, 2) + "\n");
  }
  const c = readJson<Partial<Config>>(CONFIG, TEMPLATE);
  return {
    icalUrls: (c.icalUrls ?? []).filter((u) => typeof u === "string" && u.startsWith("https://")),
    oauth: { clientId: c.oauth?.clientId?.trim() ?? "", clientSecret: c.oauth?.clientSecret?.trim() ?? "" },
  };
}

const refreshToken = () => readJson<{ refresh_token?: string }>(TOKEN, {}).refresh_token ?? "";

export function calendarStatus(): CalendarStatus {
  const c = config();
  return {
    icalCount: c.icalUrls.length,
    oauthConfigured: !!(c.oauth.clientId && c.oauth.clientSecret),
    tasksConnected: !!refreshToken(),
  };
}

// ---------------- Event (iCal) ----------------

const icsCache = new Map<string, { at: number; text: string }>();
const ICS_TTL = 5 * 60_000;

async function fetchIcs(url: string): Promise<string> {
  const hit = icsCache.get(url);
  if (hit && Date.now() - hit.at < ICS_TTL) return hit.text;
  const res = await fetch(url, { headers: { Accept: "text/calendar" } });
  if (!res.ok) throw new Error(`iCal ${res.status}`);
  const text = await res.text();
  icsCache.set(url, { at: Date.now(), text });
  return text;
}

const text = (v: unknown): string =>
  typeof v === "string" ? v : v && typeof v === "object" && "val" in v ? String((v as { val: unknown }).val) : "";

/**
 * Tanggal (YYYY-MM-DD) acara seharian. Dengan TZID → dibaca pada zona itu. Tanpa TZID (VALUE=DATE "mengambang"),
 * node-ical membuatnya pada tengah malam zona waktu MESIN ini → baca dengan getter lokal, bukan UTC
 * (kalau dibaca UTC di laptop WIB, tanggalnya mundur sehari).
 */
function dayOf(d: Date & { tz?: string }): string {
  if (d.tz && d.tz !== "Etc/Unknown") {
    return new Intl.DateTimeFormat("en-CA", { timeZone: d.tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  }
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

async function eventsFrom(url: string, from: Date, to: Date): Promise<CalendarEvent[]> {
  const data = ical.sync.parseICS(await fetchIcs(url));
  const calName = text(data.vcalendar?.["WR-CALNAME"]) || undefined;
  const out: CalendarEvent[] = [];
  for (const [key, comp] of Object.entries(data)) {
    if (key === "vcalendar" || !comp || (comp as { type?: string }).type !== "VEVENT") continue;
    const ev = comp as VEvent;
    if (ev.status === "CANCELLED") continue;
    const instances = ical.expandRecurringEvent(ev, { from, to, expandOngoing: true });
    for (const inst of instances) {
      const allDay = inst.isFullDay;
      out.push({
        id: `${ev.uid}-${inst.start.toISOString()}`,
        title: text(inst.summary) || "(tanpa judul)",
        start: allDay ? dayOf(inst.start) : inst.start.toISOString(),
        end: allDay ? dayOf(inst.end) : inst.end.toISOString(),
        allDay,
        location: text(ev.location) || undefined,
        calendar: calName,
      });
    }
  }
  return out;
}

// ---------------- Tugas (Google Tasks, OAuth) ----------------

const pendingStates = new Set<string>();

/** URL persetujuan Google. `host` = host dev server (mis. "localhost:411"). */
export function authUrl(host: string): string {
  const c = config();
  if (!c.oauth.clientId) throw new Error("Isi oauth.clientId & clientSecret di private/google.json dulu.");
  const state = randomBytes(16).toString("hex");
  pendingStates.add(state);
  const q = new URLSearchParams({
    client_id: c.oauth.clientId,
    redirect_uri: `http://${host}${CALLBACK_PATH}`,
    response_type: "code",
    scope: SCOPE,
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

/** Tukar kode dari Google dengan refresh token, simpan di private/google-token.json. */
export async function handleCallback(host: string, code: string, state: string) {
  assertAdmin();
  if (!pendingStates.delete(state)) throw new Error("State OAuth tidak cocok — ulangi dari tombol Hubungkan.");
  const c = config();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: c.oauth.clientId,
      client_secret: c.oauth.clientSecret,
      redirect_uri: `http://${host}${CALLBACK_PATH}`,
      grant_type: "authorization_code",
    }),
  });
  const json = (await res.json()) as { refresh_token?: string; error_description?: string; error?: string };
  if (!json.refresh_token) throw new Error(json.error_description || json.error || "Google tidak memberi refresh token.");
  mkdirSync(PRIVATE_DIR, { recursive: true });
  writeFileSync(TOKEN, JSON.stringify({ refresh_token: json.refresh_token }, null, 2) + "\n");
  accessToken = null;
}

let accessToken: { token: string; exp: number } | null = null;

async function getAccessToken(): Promise<string> {
  if (accessToken && Date.now() < accessToken.exp - 60_000) return accessToken.token;
  const c = config();
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: c.oauth.clientId,
      client_secret: c.oauth.clientSecret,
      refresh_token: refreshToken(),
      grant_type: "refresh_token",
    }),
  });
  const json = (await res.json()) as { access_token?: string; expires_in?: number; error?: string };
  if (!json.access_token) {
    if (json.error === "invalid_grant") {
      throw new Error("Sambungan Google Tasks kedaluwarsa — klik Hubungkan lagi.");
    }
    throw new Error(`Gagal memperbarui token Google (${json.error ?? res.status}).`);
  }
  accessToken = { token: json.access_token, exp: Date.now() + (json.expires_in ?? 3600) * 1000 };
  return accessToken.token;
}

async function gget<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${await getAccessToken()}` } });
  if (!res.ok) throw new Error(`Google Tasks ${res.status}`);
  return (await res.json()) as T;
}

type GList = { id: string; title: string };
type GTask = { id: string; title?: string; due?: string; status?: string; notes?: string; deleted?: boolean };

async function tasksBetween(from: Date, to: Date): Promise<CalendarTask[]> {
  const base = "https://tasks.googleapis.com/tasks/v1";
  const lists = await gget<{ items?: GList[] }>(`${base}/users/@me/lists?maxResults=100`);
  const out: CalendarTask[] = [];
  for (const list of lists.items ?? []) {
    let pageToken = "";
    for (let page = 0; page < 10; page++) {
      const q = new URLSearchParams({
        showCompleted: "true",
        showHidden: "true",
        dueMin: from.toISOString(),
        dueMax: to.toISOString(),
        maxResults: "100",
      });
      if (pageToken) q.set("pageToken", pageToken);
      const r = await gget<{ items?: GTask[]; nextPageToken?: string }>(
        `${base}/lists/${encodeURIComponent(list.id)}/tasks?${q}`,
      );
      for (const t of r.items ?? []) {
        if (t.deleted || !t.due) continue;
        out.push({
          id: t.id,
          title: t.title?.trim() || "(tanpa judul)",
          due: t.due.slice(0, 10),
          done: t.status === "completed",
          list: list.title,
          notes: t.notes || undefined,
        });
      }
      if (!r.nextPageToken) break;
      pageToken = r.nextPageToken;
    }
  }
  return out;
}

// ---------------- Gabungan ----------------

export async function calendarFeed(fromIso: string, toIso: string): Promise<CalendarFeed> {
  assertAdmin();
  const from = new Date(fromIso);
  const to = new Date(toIso);
  if (Number.isNaN(+from) || Number.isNaN(+to) || to <= from || +to - +from > 400 * 86_400_000) {
    throw new Error("Rentang tanggal tidak valid.");
  }
  const c = config();
  const errors: string[] = [];
  const events: CalendarEvent[] = [];
  await Promise.all(
    c.icalUrls.map(async (url, i) => {
      try {
        events.push(...(await eventsFrom(url, from, to)));
      } catch (e) {
        errors.push(`Kalender #${i + 1}: ${e instanceof Error ? e.message : String(e)}`);
      }
    }),
  );
  let tasks: CalendarTask[] = [];
  if (refreshToken() && c.oauth.clientId) {
    try {
      tasks = await tasksBetween(from, to);
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
  }
  events.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  return { events, tasks, errors };
}
