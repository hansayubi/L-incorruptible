import { prefStore } from "./pref-store";

// "Mute every sound" (popover roda gigi di navbar): membisukan SEMUA suara website sekaligus — pemutar musik (<audio>), basmalah,
// serta semua suara Web Audio (bel jam, detak jam & Pomodoro, ding sesi, derau fokus) lewat satu "master gain" di chime.ts.
// Per pengunjung (localStorage "mute-all"); bawaan tidak bisu. Musik tetap berjalan (hanya dibisukan), bukan dijeda.
export const muteAll = prefStore<{ on: boolean }>("mute-all", { on: false }, (r) => ({ on: r.on === true }));

export const useMuteAll = (): boolean => muteAll.use().on;
export const setMuteAll = (on: boolean) => muteAll.set({ on });
export const isMuteAll = (): boolean => muteAll.get().on;
