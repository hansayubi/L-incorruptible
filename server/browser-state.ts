import { existsSync, mkdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { assertAdmin } from "./guard.ts";

// Cadangan INDUK pengaturan browser (localStorage + gambar IndexedDB) → private/browser-state.json + private/browser-state-files/.
// Tujuannya: jendela Edge dan aplikasi Electron (dua profil browser berbeda) memakai data yang SAMA lewat dev server.
// Klien: src/lib/state-sync.ts (hanya mode admin).
const DIR = path.join(process.cwd(), "private");
const FILE = path.join(DIR, "browser-state.json");
const FILES = path.join(DIR, "browser-state-files");

export type FileMeta = { name: string; width: number; height: number; updatedAt: number };
type State = { local: Record<string, string>; files: Record<string, FileMeta>; updatedAt: number };

const KEY = /^[\w-]{1,40}$/;

function read(): State {
  assertAdmin();
  if (!existsSync(FILE)) return { local: {}, files: {}, updatedAt: 0 };
  try {
    return JSON.parse(readFileSync(FILE, "utf-8")) as State;
  } catch {
    return { local: {}, files: {}, updatedAt: 0 };
  }
}

function write(s: State) {
  mkdirSync(DIR, { recursive: true });
  writeFileSync(FILE, JSON.stringify(s) + "\n");
}

export function getBrowserState(): State {
  return read();
}

export function putBrowserLocal(raw: unknown) {
  assertAdmin();
  const input = (raw as { local?: unknown })?.local;
  if (!input || typeof input !== "object") return { ok: false, message: "Format salah." };
  const local: Record<string, string> = {};
  for (const [k, v] of Object.entries(input).slice(0, 400)) {
    if (typeof v === "string" && v.length <= 600_000 && k.length <= 120) local[k] = v;
  }
  const s = read();
  write({ ...s, local, updatedAt: Date.now() });
  return { ok: true, message: "Tersimpan." };
}

export function getBrowserFile(key: string) {
  assertAdmin();
  const s = read();
  const meta = s.files[key];
  const f = path.join(FILES, key + ".bin");
  if (!KEY.test(key) || !meta || !existsSync(f)) return null;
  return { ...meta, data: readFileSync(f).toString("base64") };
}

export function putBrowserFile(key: string, raw: unknown) {
  assertAdmin();
  const i = raw as { data?: unknown; name?: unknown; width?: unknown; height?: unknown };
  if (!KEY.test(key) || typeof i?.data !== "string") return { ok: false, message: "Format salah." };
  mkdirSync(FILES, { recursive: true });
  writeFileSync(path.join(FILES, key + ".bin"), Buffer.from(i.data, "base64"));
  const s = read();
  s.files[key] = {
    name: typeof i.name === "string" ? i.name.slice(0, 200) : key,
    width: Number(i.width) || 0,
    height: Number(i.height) || 0,
    updatedAt: Date.now(),
  };
  write({ ...s, updatedAt: Date.now() });
  return { ok: true, message: "Tersimpan." };
}

export function deleteBrowserFile(key: string) {
  assertAdmin();
  if (!KEY.test(key)) return { ok: false, message: "Format salah." };
  const s = read();
  delete s.files[key];
  const f = path.join(FILES, key + ".bin");
  if (existsSync(f)) unlinkSync(f);
  write({ ...s, updatedAt: Date.now() });
  return { ok: true, message: "Dihapus." };
}
