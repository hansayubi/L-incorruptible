// Bunyi-bunyian website, disintesis dengan Web Audio (tanpa file audio). KHUSUS BROWSER.
// - ringHour(): bel jam tiap jam pas (Big Ben) — Westminster lalu dentang sebanyak jamnya (1–12).
// - tick(): detak Pomodoro. - ding(): bel pergantian sesi Pomodoro.
// Gaya, nada, tempo, gema & volume bel/detik mengikuti pengaturan pengunjung (src/lib/sound-settings.ts, halaman /settings).
// Browser hanya mengizinkan suara setelah pengunjung berinteraksi (klik/ketik) → AudioContext dibuat
// & di-resume pada interaksi pertama (unlockAudio). Tanpa interaksi, bunyi dilewati diam-diam.
import { isMuteAll, muteAll } from "./mute-store";
import { getSoundSettings, type BellStyle, type TickStyle } from "./sound-settings";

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

// MASTER OUT: semua suara Web Audio berujung di sini (bukan langsung ke c.destination) supaya "Mute every sound" cukup mematikan satu gain.
let master: GainNode | null = null;
export function masterOut(c: AudioContext): AudioNode {
  if (!master || master.context !== c) {
    master = c.createGain();
    master.gain.value = isMuteAll() ? 0 : 1;
    master.connect(c.destination);
  }
  return master;
}
if (typeof window !== "undefined") {
  muteAll.subscribe(() => {
    if (master) master.gain.setTargetAtTime(isMuteAll() ? 0 : 1, master.context.currentTime, 0.02);
  });
}

let limiter: DynamicsCompressorNode | null = null;

/**
 * Bus keluaran bel & detik: limiter (kompresor rasio tinggi) sebelum speaker. Volume pengaturan boleh sampai 200%
 * (gain > 1) — puncak yang melewati ambang ditekan limiter, jadi suara lebih keras tanpa pecah/clipping.
 */
function bus(c: AudioContext): AudioNode {
  if (!limiter || limiter.context !== c) {
    limiter = c.createDynamicsCompressor();
    limiter.threshold.value = -2;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.12;
    limiter.connect(masterOut(c));
  }
  return limiter;
}

// ---------------- Reverb & echo ----------------
// Satu rantai efek per jenis suara (bel, detik Pomodoro, detik jam dinding), dibuat sekali lalu dipakai ulang:
//   masuk ─┬─ kering ──────────────────────────┐
//          ├─ Convolver (gaung ruangan) ─ reverb ┼─ master ─ limiter ─ speaker
//          └─ Delay ⟲ umpan balik ──── echo ────┘
// Takaran reverb/echo dibaca dari pengaturan setiap kali berbunyi.
type FxKind = "bell" | "tick" | "clockTick";
type FxChain = { input: GainNode; master: GainNode; wet: GainNode; echo: GainNode; feedback: GainNode };
const chains = new Map<FxKind, FxChain>();
let impulse: AudioBuffer | null = null;

/** Respons impuls ruangan buatan: derau stereo yang meluruh eksponensial (±2,8 dtk). */
function roomImpulse(c: AudioContext): AudioBuffer {
  if (impulse && impulse.sampleRate === c.sampleRate) return impulse;
  const len = Math.floor(c.sampleRate * 2.8);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  impulse = buf;
  return buf;
}

function fxChain(c: AudioContext, kind: FxKind, fx: { reverb: number; echo: number }): AudioNode {
  let ch = chains.get(kind);
  if (!ch || ch.input.context !== c) {
    const input = c.createGain();
    const master = c.createGain();
    const wet = c.createGain();
    const echo = c.createGain();
    const feedback = c.createGain();
    const conv = c.createConvolver();
    conv.buffer = roomImpulse(c);
    const delay = c.createDelay(1.5);
    delay.delayTime.value = kind === "bell" ? 0.34 : 0.22;
    input.connect(master);
    input.connect(conv).connect(wet).connect(master);
    input.connect(delay);
    delay.connect(feedback).connect(delay);
    delay.connect(echo).connect(master);
    master.connect(bus(c));
    ch = { input, master, wet, echo, feedback };
    chains.set(kind, ch);
  }
  const r = Math.min(1, Math.max(0, fx.reverb));
  const e = Math.min(1, Math.max(0, fx.echo));
  ch.wet.gain.value = r * 1.6;
  ch.echo.gain.value = e * 0.85;
  ch.feedback.gain.value = e * 0.55; // makin besar → makin banyak pantulan
  return ch.input;
}

/** Putus & buang rantai efek (sisa gaung/echo ikut hilang) — dipakai tombol Hentikan bel. */
function dropChain(c: AudioContext, kind: FxKind) {
  const ch = chains.get(kind);
  if (!ch) return;
  chains.delete(kind);
  ch.master.gain.setTargetAtTime(0, c.currentTime, 0.02);
  setTimeout(() => ch.master.disconnect(), 250);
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

/** Seperti unlockAudio, tapi menunggu sampai audio benar-benar siap (untuk tombol "Putar"). */
export async function ensureAudio(): Promise<boolean> {
  const c = getCtx();
  if (!c) return false;
  if (c.state !== "running") {
    try {
      await c.resume();
    } catch {
      return false;
    }
  }
  return c.state === "running";
}

export function audioReady(): boolean {
  return !!ctx && ctx.state === "running";
}

type Partials = [ratio: number, gain: number, decay: number][];

/** Satu pukulan: kumpulan parsial sinus yang meluruh eksponensial (parsial tinggi lebih cepat hilang). */
function struck(c: AudioContext, out: AudioNode, partials: Partials, freq: number, at: number, length: number, volume: number) {
  for (const [ratio, gain, decay] of partials) {
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = "sine";
    osc.frequency.value = freq * ratio;
    const dur = Math.max(0.08, length * decay);
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(volume * gain, at + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }
}

/** Semburan derau sangat pendek yang disaring — "klik" mekanisme palu / detak mekanis. */
function noiseClick(c: AudioContext, out: AudioNode, at: number, volume: number, freq = 2600, q = 3, len = 0.025) {
  const n = Math.floor(c.sampleRate * len);
  const buf = c.createBuffer(1, n, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = c.createBufferSource();
  src.buffer = buf;
  const bp = c.createBiquadFilter();
  bp.type = "bandpass";
  bp.frequency.value = freq;
  bp.Q.value = q;
  const g = c.createGain();
  g.gain.value = volume;
  src.connect(bp).connect(g).connect(out);
  src.start(at);
}

const semis = (n: number) => Math.pow(2, n / 12);

// ---------------- Lonceng & gong ----------------

// Lonceng menara: hum, prime, tierce minor, quint, nominal…
const BELL: Partials = [
  [0.5, 0.35, 1.0],
  [1, 0.55, 0.8],
  [1.2, 0.3, 0.55],
  [1.5, 0.18, 0.45],
  [2, 0.28, 0.4],
  [2.51, 0.12, 0.3],
  [3.01, 0.08, 0.22],
];
// Batang logam jam pendulum (getar bebas, tidak harmonis: 1 · 2,76 · 5,40) → "ting" chime rod.
const ROD: Partials = [
  [1, 0.6, 1],
  [2.76, 0.22, 0.45],
  [5.4, 0.08, 0.2],
];
// Gong spiral jam lemari: fundamental panjang + parsial logam cepat hilang + "detune" berdenyut.
const GONG: Partials = [
  [1, 0.7, 1],
  [1.006, 0.35, 0.95],
  [2.02, 0.25, 0.55],
  [2.93, 0.14, 0.35],
  [4.18, 0.07, 0.2],
];
// Bilah sisir kotak musik: bening, parsial atas jauh (≈ 6,27×).
const TINE: Partials = [
  [1, 0.7, 1],
  [2, 0.12, 0.5],
  [6.27, 0.06, 0.15],
];

// Westminster Quarters (E mayor), oktaf dasar 4: G♯4, F♯4, E4, B3.
const W = { Gs: 415.3, Fs: 369.99, E: 329.63, B: 246.94 };
const PHRASES = [
  [W.Gs, W.Fs, W.E, W.B],
  [W.E, W.Gs, W.Fs, W.B],
  [W.E, W.Fs, W.Gs, W.E],
  [W.Gs, W.E, W.Fs, W.B],
  [W.B, W.Fs, W.Gs, W.E],
];

type BellPreset = {
  melody: Partials;
  /** pengali oktaf melodi (1 = oktaf 4) */
  octave: number;
  /** panjang gema not melodi & not terakhir frasa (detik) */
  noteLen: number;
  lastLen: number;
  /** jarak not & jeda antarfrasa (detik) */
  note: number;
  phraseGap: number;
  hour: Partials;
  hourFreq: number;
  hourLen: number;
  /** jarak antar-dentang jam (detik) */
  gap: number;
  clicks: boolean;
  gain: number;
};

const PRESETS: Record<BellStyle, BellPreset> = {
  // jam lemari / jam dinding
  pendulum: { melody: ROD, octave: 2, noteLen: 1.9, lastLen: 2.6, note: 0.5, phraseGap: 0.7, hour: GONG, hourFreq: 130.81, hourLen: 4.5, gap: 1.7, clicks: true, gain: 0.3 },
  // lonceng menara (Big Ben)
  tower: { melody: BELL, octave: 1, noteLen: 2.4, lastLen: 3.2, note: 0.62, phraseGap: 0.85, hour: BELL, hourFreq: 164.81, hourLen: 6, gap: 2.6, clicks: false, gain: 0.28 },
  // kotak musik
  musicbox: { melody: TINE, octave: 4, noteLen: 1.4, lastLen: 1.9, note: 0.34, phraseGap: 0.45, hour: TINE, hourFreq: 1318.5, hourLen: 1.8, gap: 0.9, clicks: false, gain: 0.26 },
};

/**
 * Bunyikan bel jam sesuai pengaturan: (opsional) frasa 2–5 Westminster, lalu dentang sebanyak `hour12`.
 * Mengembalikan lama total (detik) supaya animasi menara bisa disesuaikan; 0 bila audio belum diizinkan.
 */
/** Keluaran bel yang sedang/akan berbunyi (untuk stopBell). */
const activeBells = new Set<GainNode>();

/** Hentikan semua bel jam yang sedang berbunyi (tombol Stop di Settings): diredam cepat lalu diputus. */
export function stopBell() {
  const c = getCtx();
  if (!c) return;
  for (const out of activeBells) {
    out.gain.cancelScheduledValues(c.currentTime);
    out.gain.setTargetAtTime(0, c.currentTime, 0.02);
    setTimeout(() => out.disconnect(), 200);
  }
  activeBells.clear();
  dropChain(c, "bell");
}

export function ringHour(hour12: number): number {
  const c = getCtx();
  if (!c || c.state !== "running") return 0;
  const s = getSoundSettings().bell;
  const p = PRESETS[s.style] ?? PRESETS.pendulum;
  const shift = semis(s.pitch);
  const tempo = 1 / Math.max(0.3, s.tempo); // tempo besar = jarak kecil
  const decay = s.decay;

  const out = c.createGain();
  out.gain.value = p.gain * s.volume;
  out.connect(fxChain(c, "bell", s));
  activeBells.add(out);

  let t = c.currentTime + 0.15;
  if (s.melody) {
    if (p.clicks) noiseClick(c, out, t - 0.1, 0.08);
    const note = p.note * tempo;
    for (const phrase of PHRASES.slice(1)) {
      phrase.forEach((f, i) => {
        if (p.clicks) noiseClick(c, out, t + i * note - 0.012, 0.05);
        struck(c, out, p.melody, f * p.octave * shift, t + i * note, (i === 3 ? p.lastLen : p.noteLen) * decay, 0.55);
      });
      t += note * 4 + p.phraseGap * tempo;
    }
    t += 0.9 * tempo;
  }
  const gap = p.gap * tempo;
  for (let i = 0; i < hour12; i++) {
    if (p.clicks) noiseClick(c, out, t + i * gap - 0.015, 0.1);
    struck(c, out, p.hour, p.hourFreq * shift, t + i * gap, p.hourLen * decay, 0.95);
  }
  const total = t - c.currentTime + (hour12 - 1) * gap + p.hourLen * decay * 0.8;
  setTimeout(() => activeBells.delete(out), (total + 2) * 1000);
  return total;
}

/**
 * Bel pergantian sesi Pomodoro (lonceng meja, tidak ikut pengaturan).
 * "break" = sesi fokus selesai → 3 dentang menurun; "focus" = istirahat selesai → 2 dentang menaik.
 */
export function ding(kind: "break" | "focus" = "focus") {
  const c = getCtx();
  if (!c || c.state !== "running") return;
  const out = c.createGain();
  out.gain.value = 0.22;
  out.connect(masterOut(c));
  const t = c.currentTime + 0.05;
  const notes = kind === "break" ? [987.77, 783.99, 659.25] : [659.25, 987.77];
  notes.forEach((f, i) => struck(c, out, BELL, f, t + i * 0.5, 2.6, 0.6));
}

// ---------------- Detak ----------------

/** Satu detak sesuai gaya pengaturan. `tock` = ketukan kedua (sedikit lebih rendah), berselang dengan "tik". */
function playTick(c: AudioContext, dest: AudioNode, style: TickStyle, pitch: number, volume: number, tock: boolean, at: number) {
  const shift = semis(pitch) * (tock ? 0.8 : 1);
  const out = c.createGain();
  // detak itu pendek & halus → diberi penguat dasar ×2,5 (100% = setara volume lama ×2,5; limiter menjaga puncak)
  out.gain.value = volume * 2.5;
  out.connect(dest);
  const env = (osc: OscillatorNode, peak: number, len: number) => {
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(peak, at + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, at + len);
    osc.connect(g).connect(out);
    osc.start(at);
    osc.stop(at + len + 0.02);
  };
  if (style === "desk") {
    // jam meja: klik segitiga pendek
    const osc = c.createOscillator();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1800 * shift, at);
    osc.frequency.exponentialRampToValueAtTime(900 * shift, at + 0.03);
    env(osc, 0.09, 0.045);
  } else if (style === "pendulum") {
    // pendulum kayu: "tok" rendah berbobot + sedikit derau gesekan
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.setValueAtTime(620 * shift, at);
    osc.frequency.exponentialRampToValueAtTime(300 * shift, at + 0.06);
    env(osc, 0.22, 0.09);
    noiseClick(c, out, at, 0.08, 1400 * shift, 1.5, 0.02);
  } else if (style === "click") {
    // mekanis: klik derau tajam
    noiseClick(c, out, at, 0.35, 3200 * shift, 4, 0.015);
  } else {
    // lembut: denting sinus kecil
    const osc = c.createOscillator();
    osc.type = "sine";
    osc.frequency.value = 1000 * shift;
    env(osc, 0.05, 0.06);
  }
}

/** Detak Pomodoro (tik / tok berselang), mengikuti pengaturan detik. */
export function tick(tock = false) {
  const c = getCtx();
  if (!c || c.state !== "running") return;
  const s = getSoundSettings().tick;
  playTick(c, fxChain(c, "tick", s), s.style, s.pitch, s.volume, tock, c.currentTime);
}

/** Contoh detak untuk halaman pengaturan: 4 detak (tik-tok-tik-tok). */
export function previewTicks() {
  const c = getCtx();
  if (!c || c.state !== "running") return;
  const s = getSoundSettings().tick;
  const fx = fxChain(c, "tick", s);
  for (let i = 0; i < 4; i++) playTick(c, fx, s.style, s.pitch, s.volume, i % 2 === 1, c.currentTime + 0.05 + i);
}

/** Detak jam dinding latar (BackgroundClock, tiap detik) — hanya bila dinyalakan di Settings → Jam Dinding. */
export function clockTick(tock = false) {
  const c = getCtx();
  if (!c || c.state !== "running") return;
  const s = getSoundSettings().clockTick;
  if (!s.enabled) return;
  playTick(c, fxChain(c, "clockTick", s), s.style, s.pitch, s.volume, tock, c.currentTime);
}

/** Contoh detak jam dinding (4 detak), tetap berbunyi walau detak belum dinyalakan. */
export function previewClockTicks() {
  const c = getCtx();
  if (!c || c.state !== "running") return;
  const s = getSoundSettings().clockTick;
  const fx = fxChain(c, "clockTick", s);
  for (let i = 0; i < 4; i++) playTick(c, fx, s.style, s.pitch, s.volume, i % 2 === 1, c.currentTime + 0.05 + i);
}
