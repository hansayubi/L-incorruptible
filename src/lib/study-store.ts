import { useSyncExternalStore } from "react";
import { ding, tick } from "./chime";
import { playNoise, setNoiseVolume, type NoiseKind } from "./noise";
import { onServerSecond, serverNowMs } from "./server-time";

// Meja Belajar (Study Desk): store di luar React supaya timer Pomodoro tetap berjalan walau popup ditutup
// atau pengunjung pindah halaman. Pengaturan, rekap harian, tugas & suara fokus disimpan di localStorage.
// Snapshot server = keadaan bawaan → aman untuk prerender/hidrasi.

export type PomoMode = "focus" | "short" | "long";
export type PomoSettings = {
  /** menit */
  focus: number;
  short: number;
  long: number;
  /** jumlah sesi fokus sebelum istirahat panjang */
  rounds: number;
  /** fase berikutnya langsung berjalan */
  autoStart: boolean;
  /** suara detik (tik-tok) selama timer berjalan */
  ticking: boolean;
};
export type Task = { id: string; text: string; done: boolean };
export type Tally = { date: string; sessions: number; minutes: number };

export type StudyState = {
  mode: PomoMode;
  running: boolean;
  /** ms epoch saat fase selesai (bila berjalan) */
  endsAt: number | null;
  /** sisa ms (bila dijeda) */
  remaining: number;
  /** sesi fokus ke- (1..rounds) */
  round: number;
  /** waktu terakhir store diperbarui — untuk menghitung sisa waktu saat render */
  now: number;
  settings: PomoSettings;
  tasks: Task[];
  tally: Tally;
  noise: NoiseKind;
  noiseVolume: number;
};

const DEFAULT_SETTINGS: PomoSettings = { focus: 25, short: 5, long: 15, rounds: 4, autoStart: false, ticking: true };
const K = { settings: "study-settings", tasks: "study-tasks", tally: "study-tally", noiseVol: "study-noise-volume" };

const today = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD (tanggal perangkat)
const minutesOf = (s: PomoSettings, m: PomoMode) => (m === "focus" ? s.focus : m === "short" ? s.short : s.long);

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}
function loadArray<T>(key: string): T[] {
  try {
    const v = JSON.parse(localStorage.getItem(key) ?? "[]");
    return Array.isArray(v) ? v : [];
  } catch {
    return [];
  }
}
function save(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* penyimpanan diblokir — berlaku sampai halaman ditutup */
  }
}

const SERVER: StudyState = {
  mode: "focus",
  running: false,
  endsAt: null,
  remaining: DEFAULT_SETTINGS.focus * 60_000,
  round: 1,
  now: 0,
  settings: DEFAULT_SETTINGS,
  tasks: [],
  tally: { date: "", sessions: 0, minutes: 0 },
  noise: "off",
  noiseVolume: 0.35,
};

let state: StudyState | null = null;
const listeners = new Set<() => void>();
/** Langganan detak jam utama selama timer berjalan (null = berhenti). */
let stopTicker: (() => void) | null = null;

/**
 * Waktu selesai yang SEJAJAR dengan detik jam utama: titik mulai dibulatkan ke pergantian detik server terdekat,
 * sehingga setiap angka detik Pomodoro berganti (dan berdetak) bersamaan dengan jam di masthead & jam dinding.
 */
function alignedEnd(ms: number): number {
  const t = serverNowMs();
  const offset = t - Date.now();
  return Math.round(t / 1000) * 1000 - offset + ms;
}

function init(): StudyState {
  if (state) return state;
  const settings = load("study-settings", DEFAULT_SETTINGS);
  let tally = load<Tally>(K.tally, { date: today(), sessions: 0, minutes: 0 });
  if (tally.date !== today()) tally = { date: today(), sessions: 0, minutes: 0 };
  let noiseVolume = 0.35;
  try {
    noiseVolume = Number(localStorage.getItem(K.noiseVol) ?? 0.35) || 0.35;
  } catch {
    /* default */
  }
  state = {
    ...SERVER,
    settings,
    remaining: settings.focus * 60_000,
    now: Date.now(),
    tasks: loadArray<Task>(K.tasks),
    tally,
    noiseVolume,
  };
  return state;
}

function set(patch: Partial<StudyState>) {
  state = { ...init(), ...patch, now: Date.now() };
  listeners.forEach((l) => l());
}

let lastTickSec = -1;

function ensureTimer() {
  if (stopTicker) return;
  lastTickSec = -1;
  // Tidak memakai setInterval sendiri: ikut detak jam utama (server-time) → detik selalu berbarengan.
  stopTicker = onServerSecond(() => {
    const s = init();
    if (!s.running || s.endsAt == null) {
      stopTicker?.();
      stopTicker = null;
      return;
    }
    const left = s.endsAt - Date.now();
    if (left <= 0) return completePhase();
    // detak tiap kali angka detik berganti (tik/tok berselang)
    const sec = Math.ceil(left / 1000);
    if (s.settings.ticking && sec !== lastTickSec) tick(sec % 2 === 0);
    lastTickSec = sec;
    set({});
  });
}

function startPhase(mode: PomoMode, run: boolean, round = init().round) {
  const ms = minutesOf(init().settings, mode) * 60_000;
  set({ mode, round, remaining: ms, running: run, endsAt: run ? alignedEnd(ms) : null });
  if (run) ensureTimer();
}

/** Fase selesai: catat sesi fokus, bunyikan bel pergantian sesi, pindah ke fase berikutnya. */
function completePhase() {
  const s = init();
  ding(s.mode === "focus" ? "break" : "focus");
  if (s.mode === "focus") {
    const tally = s.tally.date === today() ? s.tally : { date: today(), sessions: 0, minutes: 0 };
    const next = { ...tally, sessions: tally.sessions + 1, minutes: tally.minutes + s.settings.focus };
    save(K.tally, next);
    set({ tally: next });
    const long = s.round >= s.settings.rounds;
    startPhase(long ? "long" : "short", s.settings.autoStart, s.round);
  } else {
    const nextRound = s.mode === "long" ? 1 : s.round + 1;
    startPhase("focus", s.settings.autoStart, nextRound);
  }
}

export const study = {
  start() {
    const s = init();
    if (s.running) return;
    // sisa dibulatkan ke detik penuh (setelah jeda bisa pecahan), lalu mulai sejajar dengan detik jam utama
    const ms = Math.ceil(s.remaining / 1000) * 1000;
    set({ running: true, remaining: ms, endsAt: alignedEnd(ms) });
    ensureTimer();
  },
  pause() {
    const s = init();
    if (!s.running || s.endsAt == null) return;
    set({ running: false, remaining: Math.max(0, s.endsAt - Date.now()), endsAt: null });
  },
  reset() {
    startPhase(init().mode, false);
  },
  /** Lewati fase ini tanpa mencatatnya. */
  skip() {
    const s = init();
    if (s.mode === "focus") startPhase(s.round >= s.settings.rounds ? "long" : "short", false, s.round);
    else startPhase("focus", false, s.mode === "long" ? 1 : s.round + 1);
  },
  setMode(mode: PomoMode) {
    startPhase(mode, false);
  },
  updateSettings(patch: Partial<PomoSettings>) {
    const s = init();
    const settings = { ...s.settings, ...patch };
    save(K.settings, settings);
    // fase yang sedang dijeda langsung memakai durasi baru
    if (!s.running) set({ settings, remaining: minutesOf(settings, s.mode) * 60_000 });
    else set({ settings });
  },
  addTask(text: string) {
    const t = text.trim();
    if (!t) return;
    const tasks = [...init().tasks, { id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, text: t, done: false }];
    save(K.tasks, tasks);
    set({ tasks });
  },
  toggleTask(id: string) {
    const tasks = init().tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
    save(K.tasks, tasks);
    set({ tasks });
  },
  removeTask(id: string) {
    const tasks = init().tasks.filter((t) => t.id !== id);
    save(K.tasks, tasks);
    set({ tasks });
  },
  clearDone() {
    const tasks = init().tasks.filter((t) => !t.done);
    save(K.tasks, tasks);
    set({ tasks });
  },
  setNoise(kind: NoiseKind) {
    playNoise(kind);
    set({ noise: kind });
  },
  setNoiseVolume(v: number) {
    setNoiseVolume(v);
    try {
      localStorage.setItem(K.noiseVol, String(v));
    } catch {
      /* abaikan */
    }
    set({ noiseVolume: v });
  },
};

function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

export function useStudy(): StudyState {
  return useSyncExternalStore(subscribe, init, () => SERVER);
}

/** Sisa waktu fase (ms) pada saat render. */
export function remainingMs(s: StudyState): number {
  // dibatasi `remaining`: sebelum pergantian detik pertama (menunggu sejajar), angka tidak naik sedetik
  return s.running && s.endsAt != null ? Math.max(0, Math.min(s.remaining, s.endsAt - s.now)) : s.remaining;
}

export function phaseMs(s: StudyState): number {
  return minutesOf(s.settings, s.mode) * 60_000;
}

export function mmss(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const sec = total % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
}
