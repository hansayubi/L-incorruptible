import { normalizeHex } from "./clock-settings";
import { clamp, prefStore } from "./pref-store";

// Pengaturan roda gigi jam dinding (Settings → Grafis → Roda Gigi), localStorage "gear-settings":
// tampil/sembunyi, warna (null = ikut warna piringan), opacity semua roda, dan LUMINOSITAS PER RODA (−1 … +1: gelap ↔ terang, 0 = apa adanya).
// Berlaku untuk semua model jam — BackgroundClock.tsx. Id roda = GEARS di BackgroundClock.

/** center = roda besar di tengah (berputar searah jarum detik); A–F = enam roda di dalam piringan. */
export const GEAR_IDS = ["center", "A", "D", "C", "F", "B", "E"] as const;
export type GearId = (typeof GEAR_IDS)[number];

export type GearSettings = { on: boolean; color: string | null; opacity: number; lum: Record<GearId, number> };

const NEUTRAL = Object.fromEntries(GEAR_IDS.map((id) => [id, 0])) as Record<GearId, number>;

export const gearSettings = prefStore<GearSettings>(
  "gear-settings",
  { on: true, color: null, opacity: 1, lum: NEUTRAL },
  (r) => ({
    on: r.on !== false,
    color: r.color == null ? null : normalizeHex(String(r.color)),
    opacity: clamp(r.opacity, 0, 1, 1),
    lum: Object.fromEntries(
      GEAR_IDS.map((id) => [id, clamp((r.lum as Partial<Record<GearId, number>> | undefined)?.[id], -1, 1, 0)]),
    ) as Record<GearId, number>,
  }),
);

export const useGearSettings = (): GearSettings => gearSettings.use();
export const resetGearSettings = () => gearSettings.reset();

/** Warna roda setelah luminositas: dicampur putih (lum > 0) atau hitam (lum < 0). 0 → undefined (pakai warna dasar). */
export function gearTone(base: string, lum: number): string | undefined {
  if (!lum) return undefined;
  return `color-mix(in srgb, ${base}, ${lum > 0 ? "white" : "black"} ${Math.round(Math.abs(lum) * 100)}%)`;
}
