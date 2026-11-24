import { isAutoplay } from "./autoplay-store";
import { useSyncExternalStore } from "react";
import { isMuteAll, muteAll } from "./mute-store";

// Basmalah (Al-Fatihah 1:1) dibacakan Syekh Mishary Rashid Alafasy, diputar saat pengunjung pertama kali masuk halaman Al-Qur'an.
// Sumber: everyayah.com (Alafasy_128kbps/001001.mp3), di-stream langsung — file TIDAK disalin ke repo.
// `greeted` = satu kali per pembukaan website (modul di-reset saat halaman dimuat ulang).
// Browser memblokir autoplay tanpa interaksi (mis. /quran diketik langsung di kolom alamat) → putar pada interaksi pertama.

const SRC = "https://everyayah.com/data/Alafasy_128kbps/001001.mp3";

let audio: HTMLAudioElement | null = null;
let greeted = false;

function el(): HTMLAudioElement {
  if (!audio) {
    audio = new Audio(SRC);
    audio.preload = "auto";
    audio.muted = isMuteAll();
  }
  return audio;
}

if (typeof window !== "undefined") {
  muteAll.subscribe(() => {
    if (audio) audio.muted = isMuteAll(); // "Mute every sound"
  });
}

export function playBismillah(): Promise<void> {
  const a = el();
  a.currentTime = 0;
  return a.play();
}

export function stopBismillah() {
  if (!audio) return;
  audio.pause();
  audio.currentTime = 0;
}

/**
 * Putar sekali saja per pembukaan website (sampai halaman di-refresh); bila autoplay diblokir, tunggu interaksi pertama.
 * Dipanggil dari klik tautan ke /quran (di dalam gestur pengguna → pasti lolos) dan dari halaman Al-Qur'an (untuk masuk langsung via URL).
 */
export function greetOnce() {
  if (greeted || typeof window === "undefined" || !isAutoplay()) return;
  greeted = true;
  playBismillah().catch(() => {
    const retry = () => {
      window.removeEventListener("pointerdown", retry);
      window.removeEventListener("keydown", retry);
      playBismillah().catch(() => {});
    };
    window.addEventListener("pointerdown", retry);
    window.addEventListener("keydown", retry);
  });
}

const subscribe = (onChange: () => void) => {
  const a = el();
  const events = ["play", "pause", "ended"] as const;
  events.forEach((e) => a.addEventListener(e, onChange));
  return () => events.forEach((e) => a.removeEventListener(e, onChange));
};

/** true selama Basmalah sedang berbunyi. */
export function useBismillahPlaying(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => (audio ? !audio.paused : false),
    () => false,
  );
}
