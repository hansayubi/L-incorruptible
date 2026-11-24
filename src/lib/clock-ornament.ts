import { normalizeHex } from "./clock-settings";
import { prefStore } from "./pref-store";

// WARNA lengkung mawar & sulur di bingkai jam dinding (Settings → Jam Dinding → Mawar & sulur), localStorage "clock-ornament".
// Gambar thorn-and-rose.png diwarnai ulang lewat filter SVG (BackgroundClock.tsx): `rose` = badan mawar, daun & sulur,
// `petals` = garis tipis kelopak/urat daun. Bawaan = warna gambar asli.
export const ORNAMENT_DEFAULTS = { rose: "#2b2b2b", petals: "#d8c8c8" };

export const clockOrnament = prefStore<{ rose: string; petals: string }>("clock-ornament", ORNAMENT_DEFAULTS, (r) => ({
  rose: normalizeHex(String(r.rose ?? "")) ?? ORNAMENT_DEFAULTS.rose,
  petals: normalizeHex(String(r.petals ?? "")) ?? ORNAMENT_DEFAULTS.petals,
}));

export const useClockOrnament = () => clockOrnament.use();
export const resetClockOrnament = () => clockOrnament.reset();
