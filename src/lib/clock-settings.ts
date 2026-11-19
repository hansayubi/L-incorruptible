import { useEffect, useSyncExternalStore } from "react";

// Pengaturan jam dinding latar per pengunjung (/settings → Jam Dinding), localStorage "clock-settings".
// Bawaan = CLOCK_DEFAULTS. face = piringan, angka, garis menit, bingkai & roda gigi · hour / minute / second = masing-masing jarum. Nilai = hex #rrggbb.
// Diterapkan sebagai CSS var --clock-face / --clock-hour / --clock-minute / --clock-second di <html>
// (dipakai BackgroundClock lewat currentColor). Snapshot server = bawaan → aman untuk hidrasi.

export const CLOCK_DEFAULT = "#605548"; // piringan & roda gigi bawaan (pilihan pemilik situs)
export type ClockColors = { face: string; hour: string; minute: string; second: string };
export type ClockPart = keyof ClockColors;
const PARTS: ClockPart[] = ["face", "hour", "minute", "second"];
/** Bawaan warna jam (= pengaturan pilihan pemilik situs): cokelat umber bertingkat, jarum detik paling gelap. */
export const CLOCK_DEFAULTS: ClockColors = { face: "#605548", hour: "#6f5c49", minute: "#433628", second: "#271f16" };
const DEFAULTS = CLOCK_DEFAULTS;
const KEY = "clock-settings";
const listeners = new Set<() => void>();
let cache: ClockColors | null = null;

/** "#abc" / "abc" / "#aabbcc" → "#aabbcc" (huruf kecil), selain itu null. */
export function normalizeHex(input: string): string | null {
  const v = input.trim().replace(/^#/, "").toLowerCase();
  if (/^[0-9a-f]{6}$/.test(v)) return `#${v}`;
  if (/^[0-9a-f]{3}$/.test(v)) return `#${v[0]}${v[0]}${v[1]}${v[1]}${v[2]}${v[2]}`;
  return null;
}

function read(): ClockColors {
  if (cache) return cache;
  let next = DEFAULTS;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    // versi lama menyimpan satu warna "hands" untuk ketiga jarum → dipakai sebagai nilai awal tiap jarum
    const hands = normalizeHex(String(raw?.hands ?? ""));
    const pick = (k: ClockPart) => normalizeHex(String(raw?.[k] ?? "")) ?? (k !== "face" ? hands : null) ?? DEFAULTS[k];
    next = { face: pick("face"), hour: pick("hour"), minute: pick("minute"), second: pick("second") };
  } catch {
    /* localStorage tak bisa dibaca → bawaan */
  }
  cache = next;
  return next;
}

function write(next: ClockColors) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* penyimpanan diblokir — berlaku sampai halaman ditutup */
  }
  listeners.forEach((l) => l());
}

export function setClockColor(part: ClockPart, hex: string) {
  const v = normalizeHex(hex);
  if (v) write({ ...read(), [part]: v });
}

export function resetClockColors() {
  write(DEFAULTS);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useClockColors(): ClockColors {
  return useSyncExternalStore(subscribe, read, () => DEFAULTS);
}

/** Dipasang sekali di App: menyalin warna ke CSS var di <html>. */
export function useApplyClockColors() {
  const colors = useClockColors();
  useEffect(() => {
    const s = document.documentElement.style;
    for (const p of PARTS) s.setProperty(`--clock-${p}`, colors[p]);
  }, [colors]);
}
