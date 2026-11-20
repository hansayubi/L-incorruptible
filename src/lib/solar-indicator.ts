import { oneOf, prefStore } from "./pref-store";

// "Jarum tata surya" (Settings → Jam Dinding): jarum indikator tambahan di SEMUA model jam. Bawaan mati.
// Matahari di poros tengah → jarum ke Bumi (posisi orbit sebenarnya, satu putaran = setahun) → jarum tipis dari Bumi ke Bulan (satu putaran = sebulan).
// Lapisan (bawah → atas): piringan & roda gigi < bottom (di bawah 3 jarum utama & 2 penunjuk astronomi) < penunjuk astronomi (Matahari/Bulan, model Astronomi)
// < between (di antara penunjuk astronomi & 3 jarum utama) < jarum utama (jam/menit/detik) < top (di atas semua jarum; bawaan). Di model selain Astronomi bottom = between.
export const SOLAR_LAYERS = ["top", "between", "bottom"] as const;
export type SolarLayer = (typeof SOLAR_LAYERS)[number];

export const solarIndicator = prefStore<{ on: boolean; layer: SolarLayer }>("solar-indicator", { on: false, layer: "top" }, (r) => ({
  on: r.on === true,
  layer: oneOf(r.layer, SOLAR_LAYERS, "top"),
}));

export const useSolarIndicator = () => solarIndicator.use();
export const setSolarIndicator = (patch: Partial<{ on: boolean; layer: SolarLayer }>) => solarIndicator.set(patch);
export const resetSolarIndicator = () => solarIndicator.reset();
