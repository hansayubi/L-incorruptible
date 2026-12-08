import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import type { ActionResult } from "../src/lib/types.ts";
import { assertAdmin } from "./guard.ts";

// Buka aplikasi desktop di laptop pemilik dari tombol di halaman (mode admin saja, mis. kartu "The Ledger" di /gamma).
// Klien hanya mengirim NAMA aplikasi; jalur shortcut tetap di daftar ini (tidak pernah dari request).
const APPS: Record<string, string> = {
  // Monetea = aplikasi pencatat keuangan pribadi (pengganti halaman /finance yang sudah dihapus).
  monetea: "C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\Monetea.lnk",
};

export function launchApp(raw: unknown): ActionResult {
  assertAdmin();
  const name = String((raw as { app?: unknown } | null)?.app ?? "");
  const target = Object.hasOwn(APPS, name) ? APPS[name] : undefined;
  if (!target) throw new Error("Aplikasi tidak dikenal.");
  if (!existsSync(target)) throw new Error(`Shortcut tidak ditemukan: ${target}`);
  // explorer.exe membuka .lnk seperti klik ganda (target, argumen & folder kerja dari shortcut).
  const child = spawn("explorer.exe", [target], { detached: true, stdio: "ignore", windowsHide: true });
  child.on("error", () => {});
  child.unref();
  return { ok: true, message: "Aplikasi dibuka." };
}
