import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useLang } from "@/components/i18n/lang-context";
import { unlockAudio } from "@/lib/chime";
import { DICT, type DictKey } from "@/lib/i18n";
import { mmss, phaseMs, remainingMs, study, useStudy, type PomoMode, type StudyState } from "@/lib/study-store";

// "Meja Belajar": kata kunci di judul "Currently Learning" menjadi tombol → popup alat bantu belajar:
// Pomodoro (durasi bisa diatur), rekap hari ini, suara fokus (brown/white noise), dan daftar tugas.
// Timer berjalan di store (src/lib/study-store.ts), jadi tetap jalan walau popup ditutup — sisa waktunya
// tampil di samping tombol.

const MODES: { mode: PomoMode; key: DictKey }[] = [
  { mode: "focus", key: "study.focus" },
  { mode: "short", key: "study.short" },
  { mode: "long", key: "study.long" },
];

function NumberField({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="flex items-center justify-between gap-3 text-sm">
      <span>{label}</span>
      <input
        type="number"
        min={min}
        max={max}
        value={value}
        onChange={(e) => {
          const v = Math.round(Number(e.target.value));
          if (Number.isFinite(v)) onChange(Math.min(max, Math.max(min, v)));
        }}
        className="field !w-20 !py-1 text-right tabular-nums"
      />
    </label>
  );
}

function Pomodoro({ s }: { s: StudyState }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const left = remainingMs(s);
  const total = phaseMs(s);
  const pct = total ? Math.round(((total - left) / total) * 100) : 0;

  return (
    <section>
      <p className="kicker">Pomodoro</p>
      <div className="mt-2 grid grid-cols-3 border border-ink text-[0.68rem] uppercase tracking-[0.12em]">
        {MODES.map(({ mode, key }) => (
          <button
            key={mode}
            type="button"
            onClick={() => study.setMode(mode)}
            aria-pressed={s.mode === mode}
            className={`py-1.5 transition-colors ${s.mode === mode ? "bg-ink text-paper" : "hover:bg-fog/50"}`}
          >
            {t[key]}
          </button>
        ))}
      </div>

      <p className="mt-4 text-center font-display font-black text-6xl tabular-nums leading-none" aria-live="polite">
        {mmss(left)}
      </p>
      <p className="mt-1 text-center text-[0.68rem] uppercase tracking-[0.18em] text-umber">
        {s.mode === "focus"
          ? `${t["study.round"]} ${s.round} ${t["study.of"]} ${s.settings.rounds}`
          : t[s.mode === "short" ? "study.short" : "study.long"]}
      </p>
      <div className="mt-3 h-1.5 bg-fog/60 border border-ink/20">
        <div className={`h-full ${s.mode === "focus" ? "bg-brass" : "bg-moss"}`} style={{ width: `${pct}%` }} />
      </div>

      <div className="mt-4 flex justify-center gap-2">
        {s.running ? (
          <button type="button" className="btn btn-brass" onClick={study.pause}>
            {t["study.pause"]}
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-brass"
            onClick={() => {
              unlockAudio(); // supaya lonceng akhir fase boleh berbunyi
              study.start();
            }}
          >
            {t["study.start"]}
          </button>
        )}
        <button type="button" className="btn" onClick={study.reset}>
          {t["study.reset"]}
        </button>
        <button type="button" className="btn" onClick={study.skip}>
          {t["study.skip"]}
        </button>
      </div>

      <details className="edition group mt-4 border-t border-fog pt-2">
        <summary className="flex items-center justify-between cursor-pointer list-none select-none text-[0.68rem] uppercase tracking-[0.18em] text-umber hover:text-ink">
          {t["study.settings"]}
          <span aria-hidden className="font-display text-lg leading-none transition-transform duration-200 group-open:rotate-90">
            ›
          </span>
        </summary>
        <div className="mt-2 space-y-2">
          <NumberField label={`${t["study.focus"]} (${t["study.minutes"]})`} value={s.settings.focus} min={1} max={180} onChange={(v) => study.updateSettings({ focus: v })} />
          <NumberField label={`${t["study.short"]} (${t["study.minutes"]})`} value={s.settings.short} min={1} max={60} onChange={(v) => study.updateSettings({ short: v })} />
          <NumberField label={`${t["study.long"]} (${t["study.minutes"]})`} value={s.settings.long} min={1} max={120} onChange={(v) => study.updateSettings({ long: v })} />
          <NumberField label={t["study.rounds"]} value={s.settings.rounds} min={1} max={12} onChange={(v) => study.updateSettings({ rounds: v })} />
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={s.settings.autoStart}
              onChange={(e) => study.updateSettings({ autoStart: e.target.checked })}
              className="accent-[var(--color-brass)] size-4"
            />
            {t["study.autostart"]}
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={s.settings.ticking}
              onChange={(e) => {
                unlockAudio();
                study.updateSettings({ ticking: e.target.checked });
              }}
              className="accent-[var(--color-brass)] size-4"
            />
            {t["study.ticking"]}
          </label>
          <p className="text-xs italic text-umber">{t["study.bells"]}</p>
        </div>
      </details>
    </section>
  );
}

function Tasks({ s }: { s: StudyState }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const [text, setText] = useState("");
  const doneCount = s.tasks.filter((x) => x.done).length;
  return (
    <section>
      <div className="flex items-baseline justify-between">
        <p className="kicker">{t["study.tasks"]}</p>
        {doneCount > 0 && (
          <button type="button" onClick={study.clearDone} className="text-[0.65rem] uppercase tracking-[0.15em] text-umber hover:text-brass">
            {t["study.clearDone"]}
          </button>
        )}
      </div>
      <form
        className="mt-2 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          study.addTask(text);
          setText("");
        }}
      >
        <input value={text} onChange={(e) => setText(e.target.value)} placeholder={t["study.addTask"]} className="field !py-1.5 text-sm" />
        <button type="submit" className="btn !px-3">
          +
        </button>
      </form>
      {s.tasks.length === 0 ? (
        <p className="mt-2 text-sm italic text-umber">{t["study.noTasks"]}</p>
      ) : (
        <ul className="mt-2 max-h-40 overflow-y-auto">
          {s.tasks.map((task) => (
            <li key={task.id} className="group/task flex items-center gap-2 border-b border-dotted border-fog py-1.5 text-sm">
              <input type="checkbox" checked={task.done} onChange={() => study.toggleTask(task.id)} className="accent-[var(--color-brass)] size-4 shrink-0" />
              <span className={`flex-1 min-w-0 break-words ${task.done ? "line-through text-umber" : ""}`}>{task.text}</span>
              <button
                type="button"
                onClick={() => study.removeTask(task.id)}
                aria-label={t["study.remove"]}
                title={t["study.remove"]}
                className="text-umber opacity-40 group-hover/task:opacity-100 hover:text-ink px-1"
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function StudyModal({ onClose }: { onClose: () => void }) {
  const s = useStudy();
  const { lang } = useLang();
  const t = DICT[lang];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[70] grid place-items-center p-3 sm:p-6" data-snapshot-skip>
      <button type="button" aria-label={t["study.close"]} onClick={onClose} className="absolute inset-0 bg-ink/40 cursor-default" />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={t["study.title"]}
        className="relative w-full max-w-3xl max-h-[calc(100dvh-1.5rem)] overflow-y-auto bg-paper text-ink border border-ink shadow-[6px_6px_0_var(--color-ink)]"
      >
        <div className="m-1.5 border-4 border-double border-brass p-4 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="kicker">{t["study.kicker"]}</p>
              <h2 className="font-display font-black text-3xl sm:text-4xl leading-tight">{t["study.title"]}</h2>
            </div>
            <button type="button" onClick={onClose} aria-label={t["study.close"]} title={t["study.close"]} className="text-2xl leading-none text-umber hover:text-ink px-1">
              ×
            </button>
          </div>
          <div className="rule-double mt-3 mb-5" />

          <div className="grid gap-8 md:grid-cols-2 md:gap-0 md:divide-x md:divide-fog">
            <div className="md:pr-6">
              <Pomodoro s={s} />
            </div>

            <div className="md:pl-6 space-y-6">
              <section>
                <p className="kicker">{t["study.today"]}</p>
                <div className="mt-2 grid grid-cols-2 border border-ink divide-x divide-ink text-center">
                  <div className="py-2">
                    <p className="font-display font-black text-3xl tabular-nums">{s.tally.sessions}</p>
                    <p className="text-[0.65rem] uppercase tracking-[0.15em] text-umber">{t["study.sessions"]}</p>
                  </div>
                  <div className="py-2">
                    <p className="font-display font-black text-3xl tabular-nums">{s.tally.minutes}</p>
                    <p className="text-[0.65rem] uppercase tracking-[0.15em] text-umber">{t["study.focusMinutes"]}</p>
                  </div>
                </div>
              </section>

              <section>
                <p className="kicker">{t["study.noise"]}</p>
                <div className="mt-2 grid grid-cols-3 border border-ink text-[0.68rem] uppercase tracking-[0.12em]">
                  {(["off", "brown", "white"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => study.setNoise(k)}
                      aria-pressed={s.noise === k}
                      className={`py-1.5 transition-colors ${s.noise === k ? "bg-ink text-paper" : "hover:bg-fog/50"}`}
                    >
                      {t[`study.noise.${k}`]}
                    </button>
                  ))}
                </div>
                <label className="mt-2 flex items-center gap-2 text-umber text-sm" title={t["study.volume"]}>
                  <span className="text-[0.65rem] uppercase tracking-[0.15em]">{t["study.volume"]}</span>
                  <input
                    type="range"
                    className="music-range flex-1"
                    min={0}
                    max={1}
                    step={0.01}
                    value={s.noiseVolume}
                    onChange={(e) => study.setNoiseVolume(Number(e.target.value))}
                    style={{ "--p": `${s.noiseVolume * 100}%` } as CSSProperties}
                  />
                </label>
              </section>

              <Tasks s={s} />
            </div>
          </div>

          <p className="mt-6 pt-3 border-t border-fog text-xs italic text-umber">{t["study.local"]}</p>
        </div>
      </div>
    </div>
  );
}

/** Kata kunci di judul "Currently Learning" → tombol pembuka Meja Belajar (+ sisa waktu Pomodoro bila berjalan). */
export function StudyDeskButton({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const s = useStudy();
  const { lang } = useLang();
  const t = DICT[lang];
  const active = s.running || remainingMs(s) < phaseMs(s);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        title={t["study.open"]}
        aria-haspopup="dialog"
        className="underline decoration-brass decoration-dotted decoration-2 underline-offset-[6px] hover:text-brass hover:decoration-solid"
      >
        {children}
      </button>
      {active && (
        <span className={`ml-2 align-middle text-xs font-sans tabular-nums ${s.running ? "text-brass" : "text-umber"}`}>
          ⏱ {mmss(remainingMs(s))}
        </span>
      )}
      {/* portal ke <body>: popup tidak boleh berada di dalam <h3> judul */}
      {open && createPortal(<StudyModal onClose={() => setOpen(false)} />, document.body)}
    </>
  );
}
