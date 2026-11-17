import { useSyncExternalStore } from "react";

// Status Big Ben per pengunjung (localStorage), dipakai bersama oleh BigBen (tombol ×) dan
// LiveClock di masthead (klik jam = tampilkan/sembunyikan lagi).
// useSyncExternalStore + snapshot server = default → aman untuk prerender/hidrasi.
function makeFlag(key: string) {
  const listeners = new Set<() => void>();
  const read = (): boolean => {
    try {
      return localStorage.getItem(key) === "1";
    } catch {
      return false;
    }
  };
  const write = (v: boolean) => {
    try {
      localStorage.setItem(key, v ? "1" : "0");
    } catch {
      /* penyimpanan diblokir — berlaku sampai halaman ditutup */
    }
    listeners.forEach((l) => l());
  };
  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };
  const use = () => useSyncExternalStore(subscribe, read, () => false);
  return { use, write, read };
}

const hidden = makeFlag("bigben-hidden");
const muted = makeFlag("bigben-muted");

/** Big Ben disembunyikan pengunjung (tombol ×). */
export const useBigBenHidden = hidden.use;
export const setBigBenHidden = hidden.write;

/** Lonceng Big Ben dimatikan pengunjung (klik menara). */
export const useBigBenMuted = muted.use;
export const setBigBenMuted = muted.write;
