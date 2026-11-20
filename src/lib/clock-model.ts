import { oneOf, prefStore } from "./pref-store";
import type { DictKey } from "./i18n";

// Model (rupa) jam dinding latar, dipilih di Settings → Jam Dinding (localStorage "clock-model").
// `ready: false` = placeholder: tampil di daftar sebagai "segera hadir" dan belum bisa dipilih. Menambah model baru:
// 1) tambah entri di CLOCK_MODELS (id + kunci kamus nama/keterangan), 2) gambar variannya di BackgroundClock.tsx, 3) ready: true.
// Warna (piringan/jarum) berlaku untuk semua model — clock-settings.ts.

export const CLOCK_MODELS = [
  { id: "classic", ready: true, name: "settings.clock.model.classic", note: "settings.clock.model.classic.note" },
  { id: "minimal", ready: true, name: "settings.clock.model.minimal", note: "settings.clock.model.minimal.note" },
  { id: "arabic", ready: true, name: "settings.clock.model.arabic", note: "settings.clock.model.arabic.note" },
  { id: "astro", ready: true, name: "settings.clock.model.astro", note: "settings.clock.model.astro.note" },
  { id: "skeleton", ready: false, name: "settings.clock.model.skeleton", note: "settings.clock.model.skeleton.note" },
  { id: "sundial", ready: false, name: "settings.clock.model.sundial", note: "settings.clock.model.sundial.note" },
] as const satisfies readonly { id: string; ready: boolean; name: DictKey; note: DictKey }[];

export type ClockModel = (typeof CLOCK_MODELS)[number]["id"];
const IDS = CLOCK_MODELS.map((m) => m.id) as readonly ClockModel[];
const READY = CLOCK_MODELS.filter((m) => m.ready).map((m) => m.id) as readonly ClockModel[];
export const CLOCK_MODEL_DEFAULT: ClockModel = "classic";

export const clockModel = prefStore<{ model: ClockModel }>(
  "clock-model",
  { model: CLOCK_MODEL_DEFAULT },
  // id yang belum siap (placeholder) / tidak dikenal → bawaan
  (r) => ({ model: oneOf(oneOf(r.model, IDS, CLOCK_MODEL_DEFAULT), READY, CLOCK_MODEL_DEFAULT) }),
);

export const useClockModel = (): ClockModel => clockModel.use().model;
export const setClockModel = (model: ClockModel) => clockModel.set({ model });
export const resetClockModel = () => clockModel.reset();
