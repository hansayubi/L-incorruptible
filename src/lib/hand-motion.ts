import { oneOf, prefStore } from "./pref-store";
import { sound } from "./sound-settings";

// Gerak jarum jam dinding (Settings → Jam Dinding), localStorage "hand-motion".
// tick = jarum melompat tiap detik (bawaan, detak jam dinding bisa bunyi) · sweep = mengalir perlahan seperti jam mekanik (TANPA suara detak).
export const HAND_MOTIONS = ["tick", "sweep"] as const;
export type HandMotion = (typeof HAND_MOTIONS)[number];

export const handMotion = prefStore<{ mode: HandMotion }>("hand-motion", { mode: "tick" }, (r) => ({
  mode: oneOf(r.mode, HAND_MOTIONS, "tick"),
}));

export const useHandMotion = (): HandMotion => handMotion.use().mode;
export const resetHandMotion = () => handMotion.reset();

/** Ganti gerak jarum; suara detak otomatis mati saat mengalir & menyala lagi saat berdetik (permintaan user). */
export function setHandMotion(mode: HandMotion) {
  handMotion.set({ mode });
  sound.setClockTick({ enabled: mode === "tick" });
}

// Titik nol mode sweep: awal blok 12 jam (WIB) saat pertama dihitung di browser. Sudut dihitung RELATIF terhadapnya supaya
// angkanya tetap kecil — browser menganimasikan rotasi dengan presisi float 32-bit, jadi sudut dari epoch (≈10^10°) membuat jarum melompat acak.
let sweepBase: number | null = null;

/**
 * Sudut jarum (derajat). Mode tick: 0–360 per jarum, melangkah tiap detik. Mode sweep: sudut terus bertambah (tidak kembali ke 0 di XII)
 * supaya transisi linear 1 dtk tidak berputar balik; dihitung dari `sweepBase` sehingga tetap kecil (± 518.400° per hari untuk jarum detik).
 */
export function handAngles(now: number | null, p: { h: number; m: number; s: number } | null, sweep: boolean) {
  if (now == null || !p) return { hour: 0, minute: 0, second: 0 };
  if (sweep) {
    const t = Math.floor(now / 1000) + 7 * 3600; // detik sejak epoch, WIB
    if (sweepBase == null || t < sweepBase) sweepBase = Math.floor(t / 43_200) * 43_200; // kelipatan 12 jam → sudut awal = posisi jarum sebenarnya
    const e = t - sweepBase;
    return { hour: e / 120, minute: e * 0.1, second: e * 6 };
  }
  return { hour: (p.h % 12) * 30 + p.m * 0.5 + p.s / 120, minute: p.m * 6 + p.s * 0.1, second: p.s * 6 };
}
