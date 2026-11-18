import { useEffect, useSyncExternalStore } from "react";

// Pengaturan tampilan per pengunjung (/settings → Tampilan), disimpan di localStorage "display-settings".
// mode: "color" = berwarna (bawaan) · "mono-media" = foto, gambar & ikon hitam-putih · "mono-all" = seluruh halaman.
// Diterapkan lewat atribut data-display pada <html> (CSS di globals.css). Snapshot server = "color" → aman untuk hidrasi.

export type DisplayMode = "color" | "mono-media" | "mono-all";
const KEY = "display-settings";
const listeners = new Set<() => void>();
let cache: DisplayMode | null = null;

function read(): DisplayMode {
  if (cache) return cache;
  let mode: DisplayMode = "color";
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null")?.mode;
    if (v === "mono-media" || v === "mono-all") mode = v;
  } catch {
    /* localStorage tak bisa dibaca → berwarna */
  }
  cache = mode;
  return mode;
}

export function setDisplayMode(mode: DisplayMode) {
  cache = mode;
  try {
    localStorage.setItem(KEY, JSON.stringify({ mode }));
  } catch {
    /* penyimpanan diblokir — berlaku sampai halaman ditutup */
  }
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useDisplayMode(): DisplayMode {
  return useSyncExternalStore(subscribe, read, () => "color");
}

/** Dipasang sekali di App: menyalin mode ke <html data-display>. */
export function useApplyDisplayMode() {
  const mode = useDisplayMode();
  useEffect(() => {
    document.documentElement.dataset.display = mode;
  }, [mode]);
}
