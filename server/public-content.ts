import { writeFileSync } from "node:fs";
import path from "node:path";
import type { TimelineYear } from "../src/lib/types.ts";
import { assertAdmin } from "./guard.ts";

// Konten publik: ikut di-commit ke git dan tampil di website online.
// Dibaca oleh website lewat `import` JSON (src/lib/content.ts); di sini hanya ditulis.
const CONTENT_DIR = path.join(process.cwd(), "content");

export function writeTimeline(data: TimelineYear[]) {
  assertAdmin();
  writeFileSync(path.join(CONTENT_DIR, "timeline.json"), JSON.stringify(data, null, 2) + "\n");
}
