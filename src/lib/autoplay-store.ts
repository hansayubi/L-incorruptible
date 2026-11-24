import { prefStore } from "./pref-store";

// "Autoplay audio" (popover roda gigi): matikan pemutaran OTOMATIS saat halaman dibuka — lagu tema di /gamma dan basmalah di /quran.
// Tombol manual (pemutar musik, tombol ▶ basmalah) tetap bekerja. Per pengunjung (localStorage "autoplay-audio"); bawaan NYALA.
export const autoplayAudio = prefStore<{ on: boolean }>("autoplay-audio", { on: true }, (r) => ({ on: r.on !== false }));

export const useAutoplay = (): boolean => autoplayAudio.use().on;
export const setAutoplay = (on: boolean) => autoplayAudio.set({ on });
export const isAutoplay = (): boolean => autoplayAudio.get().on;
