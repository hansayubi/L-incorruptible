import musicJson from "../../content/music.json";
import type { Localized } from "./i18n";

// Daftar lagu publik untuk pemutar musik di navbar.
// File audio ditaruh di public/music/ → `src` ditulis "/music/nama-file.mp3".
export type Track = {
  title: Localized;
  artist?: string;
  /** Tahun / keterangan singkat, mis. "1888". */
  year?: string;
  src: string;
};

const tracks = (musicJson as { tracks: Track[] }).tracks;

export function getTracks(): Track[] {
  return tracks;
}

/** 0:00 → m:ss */
export function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

const ROMAN: [number, string][] = [
  [1000, "M"], [900, "CM"], [500, "D"], [400, "CD"], [100, "C"], [90, "XC"],
  [50, "L"], [40, "XL"], [10, "X"], [9, "IX"], [5, "V"], [4, "IV"], [1, "I"],
];

export function roman(n: number): string {
  let out = "";
  for (const [v, r] of ROMAN) {
    while (n >= v) {
      out += r;
      n -= v;
    }
  }
  return out;
}
