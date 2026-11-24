import { useSyncExternalStore } from "react";

// Transisi The Vanishing Hourglass → /timeline: layar gelap + jam pasir 3D hologram yang perlahan lenyap menjadi partikel
// (HourglassTransitionLayer), lalu pindah halaman di balik layar dan memudar. Klik di layar = lewati (pindah segera + pudar cepat).
// Store di luar React supaya lapisan tetap hidup saat halaman berganti. Mode "kurangi gerak" = langsung pindah.
export const HOURGLASS_IN_MS = 3400; // jam pasir terbentuk, pasir mengalir, lalu jadi debu (jendela lenyap di lib/hourglass.ts: T0 + DUR)
export const HOURGLASS_OUT_MS = 600; // memudar normal
export const HOURGLASS_SKIP_MS = 220; // memudar saat dilewati

type Phase = "in" | "out" | "skip" | null;
let phase: Phase = null;
let pendingGo: (() => void) | null = null;
let timer = 0;
const subs = new Set<() => void>();
const set = (p: Phase) => {
  phase = p;
  subs.forEach((f) => f());
};

export const useHourglassTransition = (): Phase =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => phase,
    () => null,
  );

function finish(fast: boolean) {
  const go = pendingGo;
  pendingGo = null;
  go?.();
  set(fast ? "skip" : "out");
  timer = window.setTimeout(() => set(null), fast ? HOURGLASS_SKIP_MS : HOURGLASS_OUT_MS);
}

export function startHourglassTransition(go: () => void) {
  if (phase) return;
  if (document.documentElement.hasAttribute("data-reduce-motion")) {
    go();
    return;
  }
  set("in");
  pendingGo = go;
  timer = window.setTimeout(() => finish(false), HOURGLASS_IN_MS);
}

export function skipHourglassTransition() {
  if (phase !== "in") return;
  window.clearTimeout(timer);
  finish(true);
}
