import { useSyncExternalStore } from "react";

// Pengaturan suara per pengunjung (halaman /settings), disimpan di localStorage.
// Dibaca chime.ts setiap kali bel/detik dibunyikan, jadi perubahan langsung berlaku tanpa muat ulang.
// Snapshot server = bawaan → aman untuk prerender/hidrasi.

export type BellStyle = "pendulum" | "tower" | "musicbox";
export type TickStyle = "desk" | "pendulum" | "click" | "soft";

export type SoundSettings = {
  bell: {
    style: BellStyle;
    /** mainkan melodi Westminster sebelum dentang jam */
    melody: boolean;
    /** geser nada, semiton (−12 … +12) */
    pitch: number;
    /** pengali tempo (0,6 = lambat … 1,6 = cepat) */
    tempo: number;
    /** pengali panjang gema (0,5 … 2) */
    decay: number;
    /** 0 … 2 (100% = normal, sampai 200%) */
    volume: number;
  } & Fx;
  tick: {
    style: TickStyle;
    pitch: number;
    volume: number;
  } & Fx;
  /** detak jam dinding latar tiap detik (bawaan NYALA; tetap baru terdengar setelah pengunjung berinteraksi) */
  clockTick: {
    enabled: boolean;
    style: TickStyle;
    pitch: number;
    volume: number;
  } & Fx;
};

/** Efek ruang: reverb (gaung ruangan) & echo (pantulan berulang), masing-masing 0 … 1. */
export type Fx = { reverb: number; echo: number };

export const DEFAULT_SOUND: SoundSettings = {
  // bawaan = pengaturan pilihan pemilik situs
  bell: { style: "tower", melody: true, pitch: 9, tempo: 0.6, decay: 2, volume: 1.3, reverb: 1, echo: 0 },
  tick: { style: "click", pitch: 0, volume: 0.97, reverb: 0, echo: 0 },
  clockTick: { enabled: true, style: "click", pitch: -12, volume: 1.1, reverb: 0.85, echo: 0.18 },
};

const KEY = "sound-settings";
const listeners = new Set<() => void>();
let cache: SoundSettings | null = null;

function read(): SoundSettings {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    cache = raw
      ? {
          bell: { ...DEFAULT_SOUND.bell, ...raw.bell },
          tick: { ...DEFAULT_SOUND.tick, ...raw.tick },
          clockTick: { ...DEFAULT_SOUND.clockTick, ...raw.clockTick },
        }
      : DEFAULT_SOUND;
  } catch {
    cache = DEFAULT_SOUND;
  }
  return cache;
}

function write(next: SoundSettings) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* penyimpanan diblokir — berlaku sampai halaman ditutup */
  }
  listeners.forEach((l) => l());
}

/** Untuk kode non-React (chime.ts). */
export function getSoundSettings(): SoundSettings {
  return typeof window === "undefined" ? DEFAULT_SOUND : read();
}

export const sound = {
  setBell(patch: Partial<SoundSettings["bell"]>) {
    const s = read();
    write({ ...s, bell: { ...s.bell, ...patch } });
  },
  setTick(patch: Partial<SoundSettings["tick"]>) {
    const s = read();
    write({ ...s, tick: { ...s.tick, ...patch } });
  },
  resetBell() {
    write({ ...read(), bell: DEFAULT_SOUND.bell });
  },
  resetTick() {
    write({ ...read(), tick: DEFAULT_SOUND.tick });
  },
  setClockTick(patch: Partial<SoundSettings["clockTick"]>) {
    const s = read();
    write({ ...s, clockTick: { ...s.clockTick, ...patch } });
  },
  resetClockTick() {
    write({ ...read(), clockTick: DEFAULT_SOUND.clockTick });
  },
  resetAll() {
    write(DEFAULT_SOUND);
  },
};

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useSoundSettings(): SoundSettings {
  return useSyncExternalStore(subscribe, read, () => DEFAULT_SOUND);
}
