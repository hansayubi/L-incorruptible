// Suara fokus (Meja Belajar): brown noise / white noise, disintesis Web Audio — tanpa file. KHUSUS BROWSER.
import { getAudioCtx, masterOut, unlockAudio } from "./chime";

export type NoiseKind = "off" | "brown" | "white";

let source: AudioBufferSourceNode | null = null;
let gain: GainNode | null = null;
let level = 0.35;

function makeBuffer(c: AudioContext, kind: Exclude<NoiseKind, "off">): AudioBuffer {
  const len = c.sampleRate * 4; // 4 detik, diputar berulang
  const buf = c.createBuffer(1, len, c.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    if (kind === "white") {
      data[i] = white * 0.25;
    } else {
      // brown noise: integrasi white noise (lebih berat, seperti dengung hujan/ombak jauh)
      last = (last + 0.02 * white) / 1.02;
      data[i] = last * 3.5;
    }
  }
  return buf;
}

export function playNoise(kind: NoiseKind) {
  stopNoise();
  if (kind === "off") return;
  unlockAudio();
  const c = getAudioCtx();
  if (!c) return;
  gain = c.createGain();
  gain.gain.value = 0;
  gain.gain.linearRampToValueAtTime(level, c.currentTime + 0.6); // masuk pelan
  gain.connect(masterOut(c));
  source = c.createBufferSource();
  source.buffer = makeBuffer(c, kind);
  source.loop = true;
  source.connect(gain);
  source.start();
}

export function stopNoise() {
  try {
    source?.stop();
  } catch {
    /* sudah berhenti */
  }
  source?.disconnect();
  gain?.disconnect();
  source = null;
  gain = null;
}

export function setNoiseVolume(v: number) {
  level = Math.min(1, Math.max(0, v));
  const c = getAudioCtx();
  if (gain && c) gain.gain.setTargetAtTime(level, c.currentTime, 0.05);
}
