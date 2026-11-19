import { useEffect, useSyncExternalStore } from "react";

// Mode "lihat latar saja": tombol mata di navbar menyembunyikan seluruh lembar koran (konten, kartu margin, footer,
// scrollbar) supaya jam dinding & ornamen latar terlihat utuh. Navbar tetap tampil. Tidak disimpan (reset saat muat ulang).
// Diterapkan lewat <html data-bare> (CSS di globals.css); Escape = keluar.

let bare = false;
const listeners = new Set<() => void>();

export function setBare(v: boolean) {
  bare = v;
  listeners.forEach((l) => l());
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useBare(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => bare,
    () => false,
  );
}

/** Dipasang sekali di App. */
export function useApplyBare() {
  const on = useBare();
  useEffect(() => {
    const html = document.documentElement;
    if (on) html.dataset.bare = "";
    else delete html.dataset.bare;
    if (!on) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setBare(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [on]);
}
