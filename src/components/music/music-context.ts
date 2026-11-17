import { createContext, useContext } from "react";
import type { Track } from "@/lib/music";

// Dipisah dari MusicProvider.tsx supaya file komponen hanya berisi komponen (syarat fast refresh Vite).
export type RepeatMode = "off" | "all" | "one";

export type MusicCtx = {
  tracks: Track[];
  index: number;
  track: Track | undefined;
  playing: boolean;
  time: number;
  duration: number;
  volume: number;
  error: boolean;
  open: boolean;
  setOpen: (open: boolean | ((v: boolean) => boolean)) => void;
  /** Popover disematkan: tidak tertutup oleh klik di luar / Escape. */
  pinned: boolean;
  setPinned: (v: boolean | ((v: boolean) => boolean)) => void;
  repeat: RepeatMode;
  /** off → all → one → off */
  cycleRepeat: () => void;
  shuffle: boolean;
  toggleShuffle: () => void;
  toggle: () => void;
  select: (index: number) => void;
  next: () => void;
  prev: () => void;
  seek: (sec: number) => void;
  setVolume: (v: number) => void;
};

export const MusicContext = createContext<MusicCtx | null>(null);

export function useMusic(): MusicCtx {
  const ctx = useContext(MusicContext);
  if (!ctx) throw new Error("useMusic() harus dipakai di dalam <MusicProvider>");
  return ctx;
}
