import { normalizeHex } from "./clock-settings";
import { prefStore } from "./pref-store";

// GARIS TEPI (border) jam dinding besar (Settings → Jam Dinding → Garis tepi), localStorage "clock-border".
// Bawaan = warna ornamen (brass #775735). Berlaku untuk semua model jam.
export const CLOCK_BORDER_DEFAULT = "#775735";

export const clockBorder = prefStore<{ color: string }>("clock-border", { color: CLOCK_BORDER_DEFAULT }, (r) => ({
  color: normalizeHex(String(r.color ?? "")) ?? CLOCK_BORDER_DEFAULT,
}));

export const useClockBorder = () => clockBorder.use();
export const resetClockBorder = () => clockBorder.reset();
