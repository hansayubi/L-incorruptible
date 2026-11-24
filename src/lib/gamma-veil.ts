import { useSyncExternalStore } from "react";

// Layar transisi "Te Ni Se Fi" (loading Gamma): dipakai jarum detik (GammaHand) dan tombol Kembali di The Mind Palace.
// Klik di layar = lewati: langsung pindah halaman lalu memudar cepat (VEIL_SKIP_OUT).
// Penyimpanan di luar React supaya lapisan tetap hidup saat halaman berganti. Mode "kurangi gerak" = langsung pindah.
export const VEIL_IN = 450; // layar menutup
export const VEIL_HOLD = 1300; // kata-kata Te · Ni · Se · Fi muncul bergiliran
export const VEIL_OUT = 600; // layar memudar (normal)
export const VEIL_SKIP_OUT = 220; // layar memudar saat dilewati (cepat)

type Phase = "in" | "out" | "skip" | null;
let phase: Phase = null;
let pendingGo: (() => void) | null = null;
let timer = 0;
const subs = new Set<() => void>();
const set = (p: Phase) => {
  phase = p;
  subs.forEach((f) => f());
};

export const useGammaVeil = (): Phase =>
  useSyncExternalStore(
    (f) => {
      subs.add(f);
      return () => subs.delete(f);
    },
    () => phase,
    () => null,
  );

/** Pindah halaman di balik layar, lalu memudar. `fast` = pudar cepat (dipakai saat dilewati). */
function finish(fast: boolean) {
  const go = pendingGo;
  pendingGo = null;
  go?.();
  set(fast ? "skip" : "out");
  timer = window.setTimeout(() => set(null), fast ? VEIL_SKIP_OUT : VEIL_OUT);
}

/** Jalankan transisi lalu panggil `go` (pindah halaman / ubah mode) tepat saat layar menutup penuh. */
export function startGammaVeil(go: () => void) {
  if (phase) return;
  if (document.documentElement.hasAttribute("data-reduce-motion")) {
    go();
    return;
  }
  set("in");
  pendingGo = go;
  timer = window.setTimeout(() => finish(false), VEIL_IN + VEIL_HOLD);
}

/** Klik di layar: lewati sisa animasi (hanya saat masih "in"). */
export function skipGammaVeil() {
  if (phase !== "in") return;
  window.clearTimeout(timer);
  finish(true);
}
