import { useSyncExternalStore } from "react";

// Transisi masuk Mind Palace: layar gelap + hologram otak 3D (MindTransitionLayer), lalu pindah halaman di balik layar dan memudar.
// Penyimpanan di luar React supaya lapisan tetap hidup saat halaman berganti. Mode "kurangi gerak" = langsung pindah tanpa animasi.
type Phase = "in" | "out" | null;
let phase: Phase = null;
const subs = new Set<() => void>();
const set = (p: Phase) => {
  phase = p;
  subs.forEach((f) => f());
};

export const useMindTransition = (): Phase =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => phase,
    () => null,
  );

export const MIND_IN_MS = 2600; // layar menutup + otak terbentuk
export const MIND_OUT_MS = 800; // layar memudar

/** Jalankan transisi lalu panggil `go` (pindah halaman) saat layar menutup penuh. */
export function startMindTransition(go: () => void) {
  if (phase) return;
  if (document.documentElement.hasAttribute("data-reduce-motion")) {
    go();
    return;
  }
  set("in");
  window.setTimeout(() => {
    go();
    set("out");
    window.setTimeout(() => set(null), MIND_OUT_MS);
  }, MIND_IN_MS);
}
