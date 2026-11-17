// Lonceng Big Ben, disintesis dengan Web Audio (tanpa file audio). KHUSUS BROWSER.
// Tiap jam pas: Westminster Quarters (4 frasa) lalu lonceng besar "Great Bell" berdentang sebanyak jamnya (1–12).
// Browser hanya mengizinkan suara setelah pengunjung berinteraksi (klik/ketik) → AudioContext dibuat
// & di-resume pada interaksi pertama (unlockAudio). Tanpa interaksi, lonceng dilewati diam-diam.

let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

/** AudioContext bersama (juga dipakai suara fokus di Meja Belajar). */
export function getAudioCtx(): AudioContext | null {
  return getCtx();
}

/** Dipanggil dari event interaksi pengunjung supaya audio diizinkan. */
export function unlockAudio() {
  const c = getCtx();
  if (c && c.state === "suspended") c.resume().catch(() => {});
}

export function audioReady(): boolean {
  return !!ctx && ctx.state === "running";
}

// Satu pukulan lonceng: beberapa parsial khas lonceng (hum, prime, tierce minor, quint, nominal…)
// yang meluruh eksponensial — parsial tinggi lebih cepat hilang.
const PARTIALS: [ratio: number, gain: number, decay: number][] = [
  [0.5, 0.35, 1.0],
  [1, 0.55, 0.8],
  [1.2, 0.3, 0.55],
  [1.5, 0.18, 0.45],
  [2, 0.28, 0.4],
  [2.51, 0.12, 0.3],
  [3.01, 0.08, 0.22],
];

function strike(c: AudioContext, out: AudioNode, freq: number, at: number, length: number, volume: number) {
  for (const [ratio, gain, decay] of PARTIALS) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * ratio;
    const dur = length * decay;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(volume * gain, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }
}

/**
 * Bel pergantian sesi Pomodoro.
 * "break" = sesi fokus selesai → 3 dentang menurun (waktunya istirahat);
 * "focus" = istirahat selesai → 2 dentang menaik (kembali bekerja).
 */
export function ding(kind: "break" | "focus" = "focus") {
  const c = getCtx();
  if (!c || c.state !== "running") return;
  const out = c.createGain();
  out.gain.value = 0.22;
  out.connect(c.destination);
  const t = c.currentTime + 0.05;
  const notes = kind === "break" ? [987.77, 783.99, 659.25] : [659.25, 987.77];
  notes.forEach((f, i) => strike(c, out, f, t + i * 0.5, 2.6, 0.6));
}

/** Detak jam meja (tik / tok berselang) untuk timer Pomodoro — klik pendek & pelan. */
export function tick(tock = false) {
  const c = getCtx();
  if (!c || c.state !== "running") return;
  const t = c.currentTime;
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = "triangle";
  osc.frequency.setValueAtTime(tock ? 1400 : 1800, t);
  osc.frequency.exponentialRampToValueAtTime(tock ? 700 : 900, t + 0.03);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.06, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
  osc.connect(g).connect(c.destination);
  osc.start(t);
  osc.stop(t + 0.06);
}

// Nada Westminster Quarters pada lonceng kuarter Big Ben (E mayor): G♯4, F♯4, E4, B3.
const N = { Gs: 415.3, Fs: 369.99, E: 329.63, B: 246.94 };
const PHRASES = [
  [N.Gs, N.Fs, N.E, N.B],
  [N.E, N.Gs, N.Fs, N.B],
  [N.E, N.Fs, N.Gs, N.E],
  [N.Gs, N.E, N.Fs, N.B],
  [N.B, N.Fs, N.Gs, N.E],
];
const GREAT_BELL = 164.81; // E3

/**
 * Bunyikan lonceng jam: frasa 2–5 Westminster Quarters, jeda, lalu dentang sebanyak `hour12`.
 * Mengembalikan lama total (detik) supaya animasi menara bisa disesuaikan; 0 bila audio belum diizinkan.
 */
export function ringHour(hour12: number): number {
  const c = getCtx();
  if (!c || c.state !== "running") return 0;
  const out = c.createGain();
  out.gain.value = 0.22;
  out.connect(c.destination);

  let t = c.currentTime + 0.1;
  const NOTE = 0.62;
  for (const phrase of PHRASES.slice(1)) {
    phrase.forEach((f, i) => strike(c, out, f, t + i * NOTE, i === 3 ? 3.2 : 2.4, 0.5));
    t += NOTE * 4 + 0.85;
  }
  t += 1.2;
  const GAP = 2.6;
  for (let i = 0; i < hour12; i++) strike(c, out, GREAT_BELL, t + i * GAP, 6, 0.9);
  return t - c.currentTime + (hour12 - 1) * GAP + 4;
}
