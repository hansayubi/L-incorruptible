import { useEffect, useRef, useState, type ReactNode } from "react";
import { useMuteAll } from "@/lib/mute-store";
import { getTracks } from "@/lib/music";
import { MusicContext, type MusicCtx, type RepeatMode } from "./music-context";

// Satu elemen <audio> untuk seluruh website, dipasang di layout (App.tsx):
// lagu tetap berputar saat pengunjung pindah halaman.
export function MusicProvider({ children }: { children: ReactNode }) {
  const tracks = getTracks();
  const audioRef = useRef<HTMLAudioElement>(null);
  // Diset saat memilih lagu lain → setelah src berganti, lagu langsung diputar.
  const playOnLoad = useRef(false);

  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(0.8);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);
  // pinned = popover tetap terbuka (tidak tertutup klik di luar / Escape)
  const [pinned, setPinned] = useState(false);
  // repeat: off = berhenti setelah lagu terakhir · all = ulang daftar · one = ulang lagu ini
  const [repeat, setRepeat] = useState<RepeatMode>("off");
  const [shuffle, setShuffle] = useState(false);

  const track = tracks[index];
  const muteAll = useMuteAll(); // "Mute every sound": <audio> dibisukan (lagu tetap berjalan)

  /** Lagu acak selain yang sedang diputar. */
  const randomOther = () => {
    if (tracks.length < 2) return index;
    let n = index;
    while (n === index) n = Math.floor(Math.random() * tracks.length);
    return n;
  };

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume;
  }, [volume]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.muted = muteAll;
  }, [muteAll]);

  useEffect(() => {
    const a = audioRef.current;
    if (a && playOnLoad.current) {
      playOnLoad.current = false;
      a.play().catch(() => {});
    }
  }, [index]);

  const select = (i: number) => {
    const a = audioRef.current;
    if (!a || tracks.length === 0) return;
    const n = (i + tracks.length) % tracks.length;
    if (n === index) {
      a.currentTime = 0;
      a.play().catch(() => {});
      return;
    }
    playOnLoad.current = true;
    setIndex(n);
  };

  const value: MusicCtx = {
    tracks,
    index,
    track,
    playing,
    time,
    duration,
    volume,
    error,
    open,
    setOpen,
    pinned,
    setPinned,
    repeat,
    cycleRepeat: () => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off")),
    shuffle,
    toggleShuffle: () => setShuffle((v) => !v),
    select,
    toggle: () => {
      const a = audioRef.current;
      if (!a || !track) return;
      if (a.paused) a.play().catch(() => {});
      else a.pause();
    },
    next: () => select(shuffle ? randomOther() : index + 1),
    prev: () => {
      const a = audioRef.current;
      // Seperti pemutar sungguhan: tekan "sebelumnya" di tengah lagu = ulang dari awal.
      if (a && a.currentTime > 3) a.currentTime = 0;
      else select(index - 1);
    },
    seek: (sec) => {
      const a = audioRef.current;
      if (!a || !Number.isFinite(sec)) return;
      a.currentTime = sec;
      setTime(sec);
    },
    setVolume: (v) => setVolumeState(Math.min(1, Math.max(0, v))),
  };

  return (
    <MusicContext.Provider value={value}>
      {children}
      <audio
        ref={audioRef}
        src={track?.src}
        preload="metadata"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onLoadStart={() => {
          setTime(0);
          setDuration(0);
          setError(false);
        }}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration || 0)}
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onError={() => {
          setError(true);
          setPlaying(false);
        }}
        onEnded={() => {
          if (repeat === "one") return select(index); // ulang lagu yang sama
          if (shuffle && tracks.length > 1) return select(randomOther());
          const last = index >= tracks.length - 1;
          if (!last) return select(index + 1);
          if (repeat === "all") return select(0);
          setPlaying(false); // repeat off: berhenti setelah lagu terakhir
        }}
      />
    </MusicContext.Provider>
  );
}
