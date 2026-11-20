import { normalizeHex } from "./clock-settings";
import { clamp, prefStore } from "./pref-store";

// "Jam ke 2" (Settings → Jam Dinding): jam digital persegi panjang di tengah layar, di atas jam dinding besar. Bawaan mati.
// Isi bingkai: warna (hex) + opacity — bawaan Parchment 70%. Opacity 0 = tanpa isian.
export const SECOND_CLOCK_FILL = "#ebdfc4";
export type SecondClockSettings = { on: boolean; fill: string; fillOpacity: number };

export const secondClock = prefStore<SecondClockSettings>(
  "second-clock",
  { on: false, fill: SECOND_CLOCK_FILL, fillOpacity: 0.7 },
  (r) => ({
    on: r.on === true,
    fill: normalizeHex(String(r.fill ?? "")) ?? SECOND_CLOCK_FILL,
    fillOpacity: clamp(r.fillOpacity, 0, 1, 0.7),
  }),
);

export const useSecondClock = (): SecondClockSettings => secondClock.use();
export const setSecondClock = (patch: Partial<SecondClockSettings>) => secondClock.set(patch);
export const resetSecondClock = () => secondClock.reset();
