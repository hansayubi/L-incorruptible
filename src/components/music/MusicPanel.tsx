import { useEffect, useRef, type CSSProperties } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { DICT, pick } from "@/lib/i18n";
import { formatTime, roman } from "@/lib/music";
import { useMusic } from "./music-context";
import { Turntable } from "./Turntable";

// Popover kecil (persegi panjang vertikal) yang muncul dari tombol musik di pojok kiri navbar:
// turntable mini di atas, lalu info lagu, kontrol, dan daftar lagu.
// Ditutup dengan ×, tombol musik, klik di luar, atau Escape — musik tetap berputar.
export function MusicPanel({ masthead }: { masthead: string }) {
  const m = useMusic();
  const { lang } = useLang();
  const t = DICT[lang];
  const { open, setOpen, pinned } = m;
  const ref = useRef<HTMLDivElement>(null);

  // Disematkan (pin) → panel tidak tertutup oleh Escape / klik di luar; tutup lewat × atau tombol musik.
  useEffect(() => {
    if (!open || pinned) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    const onPointer = (e: PointerEvent) => {
      const target = e.target as Element;
      // Tombol musik mengurus buka/tutupnya sendiri.
      if (ref.current?.contains(target) || target.closest?.("[aria-controls='music-panel']")) return;
      setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, pinned, setOpen]);

  if (!open) return null;

  const title = m.track ? pick(m.track.title, lang) : "";
  const empty = m.tracks.length === 0;
  const progress = m.duration > 0 ? m.time / m.duration : 0;
  const discLabel = empty ? t["music.empty"] : m.playing ? t["music.pause"] : `${t["music.play"]}: ${title}`;

  return (
    <div
      ref={ref}
      id="music-panel"
      role="dialog"
      aria-label={t["music.open"]}
      className="absolute left-2 sm:left-3 top-full mt-2 z-50 w-[min(18rem,calc(100vw-1rem))] bg-paper text-ink border border-ink shadow-[4px_4px_0_var(--color-ink)]"
    >
      {/* panah kecil menunjuk ke tombol (mobile disembunyikan: ada baris menu di antaranya) */}
      <span
        aria-hidden
        className="hidden sm:block absolute -top-[7px] left-[1.4rem] size-3 rotate-45 bg-paper border-l border-t border-ink"
      />

      <div className="relative m-1 border-[3px] border-double border-brass max-h-[calc(100dvh-6rem)] overflow-y-auto overflow-x-hidden px-3 pt-2 pb-3">
        <div className="flex items-center justify-between">
          <p className="kicker">{t["music.title"]}</p>
          <div className="flex items-center gap-1 -mr-1">
            <button
              type="button"
              onClick={() => m.setPinned((v) => !v)}
              aria-pressed={pinned}
              aria-label={pinned ? t["music.unpin"] : t["music.pin"]}
              title={pinned ? t["music.unpin"] : t["music.pin"]}
              className={`grid place-items-center size-6 transition-colors ${pinned ? "text-brass" : "text-umber hover:text-ink"}`}
            >
              <svg viewBox="0 0 24 24" className={`size-4 transition-transform ${pinned ? "" : "rotate-45"}`} aria-hidden>
                <path
                  d="M9 3h6l-1 6 3 3v2h-4v6l-1 1-1-1v-6H7v-2l3-3z"
                  fill={pinned ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => {
                m.setPinned(false);
                setOpen(false);
              }}
              aria-label={t["music.close"]}
              title={t["music.close"]}
              className="px-1 text-xl leading-none text-umber hover:text-ink"
            >
              ×
            </button>
          </div>
        </div>

        {/* turntable mini */}
        <div className="mt-1.5">
          <Turntable
            title={title || masthead}
            masthead={masthead}
            playing={m.playing}
            progress={progress}
            disabled={empty}
            label={discLabel}
            onToggle={m.toggle}
          />
        </div>

        {/* info lagu */}
        <div className="mt-2 text-center min-w-0">
          <p className="font-display italic text-lg leading-snug truncate">{empty ? t["music.empty"] : title}</p>
          <p className="text-xs text-umber min-h-4 truncate">
            {m.track?.artist}
            {m.track?.year && <span className="text-brass"> · {m.track.year}</span>}
          </p>
        </div>

        {/* progres */}
        <div className="mt-2">
          <input
            type="range"
            className="music-range w-full block"
            min={0}
            max={m.duration || 0}
            step={0.1}
            value={Math.min(m.time, m.duration || 0)}
            disabled={empty || !m.duration}
            onChange={(e) => m.seek(Number(e.target.value))}
            aria-label={t["music.seek"]}
            style={{ "--p": `${progress * 100}%` } as CSSProperties}
          />
          <div className="flex justify-between text-[0.7rem] text-umber tabular-nums">
            <span>{formatTime(m.time)}</span>
            <span>{formatTime(m.duration)}</span>
          </div>
        </div>

        {/* kontrol */}
        <div className="mt-1 flex items-center justify-center gap-3">
          <button
            type="button"
            className={`music-ctl music-toggle ${m.shuffle ? "is-on" : ""}`}
            onClick={m.toggleShuffle}
            disabled={empty}
            aria-pressed={m.shuffle}
            aria-label={t["music.shuffle"]}
            title={t["music.shuffle"]}
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M3 7h3c4 0 6 10 10 10h4M17 14l3 3-3 3M3 17h3c1.6 0 2.8-1.6 3.9-3.6M13.1 9.6C14.2 8.4 15.3 7 17 7h3M17 4l3 3-3 3" />
            </svg>
          </button>
          <button type="button" className="music-ctl" onClick={m.prev} disabled={empty} aria-label={t["music.prev"]} title={t["music.prev"]}>
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
              <path d="M6 5h2v14H6zM20 5v14L9 12z" />
            </svg>
          </button>
          <button
            type="button"
            className="music-play"
            onClick={m.toggle}
            disabled={empty}
            aria-label={m.playing ? t["music.pause"] : t["music.play"]}
            title={m.playing ? t["music.pause"] : t["music.play"]}
          >
            {m.playing ? (
              <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden>
                <path d="M7 5h4v14H7zM13 5h4v14h-4z" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" className="size-5 translate-x-px" fill="currentColor" aria-hidden>
                <path d="M8 5v14l11-7z" />
              </svg>
            )}
          </button>
          <button type="button" className="music-ctl" onClick={m.next} disabled={empty} aria-label={t["music.next"]} title={t["music.next"]}>
            <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
              <path d="M16 5h2v14h-2zM4 5v14l11-7z" />
            </svg>
          </button>
          <button
            type="button"
            className={`music-ctl music-toggle relative ${m.repeat !== "off" ? "is-on" : ""}`}
            onClick={m.cycleRepeat}
            disabled={empty}
            aria-label={t[`music.repeat.${m.repeat}`]}
            title={t[`music.repeat.${m.repeat}`]}
          >
            <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
              <path d="M17 2l3 3-3 3M4 11V9a4 4 0 0 1 4-4h12M7 22l-3-3 3-3M20 13v2a4 4 0 0 1-4 4H4" />
            </svg>
            {m.repeat === "one" && (
              <span aria-hidden className="absolute top-0.5 right-0 text-[0.55rem] font-bold leading-none">1</span>
            )}
          </button>
        </div>

        {/* volume */}
        <label className="mt-2 flex items-center gap-2 text-umber" title={t["music.volume"]}>
          <svg viewBox="0 0 24 24" className="size-3.5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
            {m.volume > 0 && <path d="M16 9.5a3.5 3.5 0 0 1 0 5" />}
            {m.volume > 0.5 && <path d="M18.5 7a7 7 0 0 1 0 10" />}
          </svg>
          <input
            type="range"
            className="music-range flex-1 min-w-0"
            min={0}
            max={1}
            step={0.01}
            value={m.volume}
            onChange={(e) => m.setVolume(Number(e.target.value))}
            aria-label={t["music.volume"]}
            style={{ "--p": `${m.volume * 100}%` } as CSSProperties}
          />
        </label>

        {m.error && <p className="mt-2 text-xs italic text-brass text-center">{t["music.error"]}</p>}

        {/* daftar lagu */}
        <div className="mt-3">
          <p className="kicker border-b border-fog pb-0.5 text-[0.62rem]!">{t["music.playlist"]}</p>
          {empty ? (
            <p className="mt-1.5 text-xs italic text-umber">{t["music.empty"]}</p>
          ) : (
            <ol className="no-scrollbar max-h-32 overflow-y-auto overflow-x-hidden">
              {m.tracks.map((tr, i) => {
                const active = i === m.index;
                return (
                  <li key={`${tr.src}-${i}`}>
                    <button
                      type="button"
                      onClick={() => (active ? m.toggle() : m.select(i))}
                      aria-current={active ? "true" : undefined}
                      className={`w-full flex items-baseline gap-2 py-1 text-left text-sm border-b border-dotted border-fog hover:bg-fog/40 ${
                        active ? "font-bold" : ""
                      }`}
                    >
                      <span className="w-7 shrink-0 text-right font-display text-xs text-brass">{roman(i + 1)}.</span>
                      <span className="flex-1 min-w-0 truncate">{pick(tr.title, lang)}</span>
                      <span aria-hidden className="w-3 text-brass">{active && m.playing ? "♪" : ""}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>
  );
}
