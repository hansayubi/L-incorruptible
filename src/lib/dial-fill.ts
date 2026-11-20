import { normalizeHex } from "./clock-settings";
import { clamp, prefStore } from "./pref-store";
import type { ClockModel } from "./clock-model";

// ISI piringan jam dinding besar (Settings → Jam Dinding → Isi piringan), localStorage "dial-fill". Berlaku untuk SEMUA model jam.
// color null = warna kertas (var(--color-paper), ikut pilihan Kertas & Tulisan). opacity null = bawaan model:
// 0,4 untuk classic/minimal/arabic (seperti sebelumnya), 0 untuk astro (garis saja). Begitu diatur, nilainya berlaku untuk semua model.
// zodiacColor/zodiacOpacity = isi CINCIN ZODIAK jam Astronomi (null = kertas / bawaan 20%).
export const ZODIAC_FILL_DEFAULT = 0.2;
export type DialFill = { color: string | null; opacity: number | null; zodiacColor: string | null; zodiacOpacity: number | null };

export const dialFill = prefStore<DialFill>("dial-fill", { color: null, opacity: null, zodiacColor: null, zodiacOpacity: null }, (r) => ({
  color: r.color == null ? null : normalizeHex(String(r.color)),
  opacity: r.opacity == null ? null : clamp(r.opacity, 0, 1, 0.4),
  zodiacColor: r.zodiacColor == null ? null : normalizeHex(String(r.zodiacColor)),
  zodiacOpacity: r.zodiacOpacity == null ? null : clamp(r.zodiacOpacity, 0, 1, ZODIAC_FILL_DEFAULT),
}));

/** Isi cincin zodiak (jam Astronomi). */
export const zodiacFillFor = (s: DialFill): { color: string; opacity: number } => ({
  color: s.zodiacColor ?? "var(--color-paper)",
  opacity: s.zodiacOpacity ?? ZODIAC_FILL_DEFAULT,
});

export const useDialFill = (): DialFill => dialFill.use();
export const resetDialFill = () => dialFill.reset();

/** Isi yang berlaku untuk sebuah model (menerapkan bawaan model bila belum diatur). */
export function dialFillFor(model: ClockModel, s: DialFill): { color: string; opacity: number } {
  return { color: s.color ?? "var(--color-paper)", opacity: s.opacity ?? (model === "astro" ? 0 : 0.4) };
}
