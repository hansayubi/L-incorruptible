import { clamp, prefStore } from "./pref-store";

// UKURAN jam dinding besar (Settings → Jam Dinding → Ukuran jam), localStorage "clock-size".
// scale 1 = 100% (seukuran layar, bawaan); rentang 0–3 (0–300%). Titik tengah tetap di tengah layar.
export const clockSize = prefStore<{ scale: number }>("clock-size", { scale: 1 }, (r) => ({ scale: clamp(r.scale, 0, 3, 1) }));

export const useClockSize = () => clockSize.use();
export const resetClockSize = () => clockSize.reset();
