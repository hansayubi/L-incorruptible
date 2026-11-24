import { useEffect, useSyncExternalStore } from "react";

// Mode "Hide UI" / lihat latar saja: menyembunyikan seluruh lembar koran (konten, kartu margin, footer, scrollbar) DAN navbar
// supaya jam dinding & ornamen latar terlihat utuh. Dinyalakan dari popover roda gigi (QuickSettings.tsx) atau Escape; saat aktif
// muncul roda gigi mengambang (BareGear) sebagai jalan kembali. Tidak disimpan (reset saat muat ulang).
// Diterapkan lewat <html data-bare> (CSS di globals.css); Escape = sakelar (nyala ↔ mati).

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

/** Escape = sakelar mode ini (nyala ↔ mati), kecuali sedang mengetik atau ada popup yang butuh Escape untuk menutup dirinya. */
function escapeIsFree(e: KeyboardEvent): boolean {
  if (e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false;
  const t = e.target as HTMLElement | null;
  if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return false;
  // popup terbuka: panel musik, Meja Belajar (modal), dropdown bahasa di navbar → Escape menutup itu dulu
  return !document.querySelector('#music-panel, #quick-settings, [aria-modal="true"], header [aria-expanded="true"]');
}

/** Dipasang sekali di App. */
export function useApplyBare() {
  const on = useBare();
  useEffect(() => {
    const html = document.documentElement;
    if (on) html.dataset.bare = "";
    else delete html.dataset.bare;
  }, [on]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && escapeIsFree(e)) setBare(!bare);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
}
