import { useState, type CSSProperties, type ReactNode } from "react";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { ensureAudio, previewTicks, ringHour } from "@/lib/chime";
import { DICT, type DictKey } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import { setDisplayMode, useDisplayMode, type DisplayMode } from "@/lib/display-settings";
import { sound, useSoundSettings, type BellStyle, type TickStyle } from "@/lib/sound-settings";

// /settings — pengaturan tampilan (berwarna / hitam-putih) dan suara per pengunjung (disimpan di browser): bel jam Big Ben & detik Pomodoro.
// Perubahan langsung berlaku (chime.ts membaca pengaturan setiap kali berbunyi).

const DISPLAY_MODES: { v: DisplayMode; key: DictKey }[] = [
  { v: "color", key: "settings.display.color" },
  { v: "mono-media", key: "settings.display.monoMedia" },
  { v: "mono-all", key: "settings.display.monoAll" },
];

const BELL_STYLES: { v: BellStyle; key: DictKey }[] = [
  { v: "pendulum", key: "settings.bell.pendulum" },
  { v: "tower", key: "settings.bell.tower" },
  { v: "musicbox", key: "settings.bell.musicbox" },
];
const TICK_STYLES: { v: TickStyle; key: DictKey }[] = [
  { v: "desk", key: "settings.tick.desk" },
  { v: "pendulum", key: "settings.tick.pendulum" },
  { v: "click", key: "settings.tick.click" },
  { v: "soft", key: "settings.tick.soft" },
];

function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { v: V; key: DictKey }[];
  value: V;
  onChange: (v: V) => void;
}) {
  const { lang } = useLang();
  return (
    <div
      className="grid border border-ink text-[0.68rem] uppercase tracking-[0.12em]"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}
      role="radiogroup"
    >
      {options.map(({ v, key }) => (
        <button
          key={v}
          type="button"
          role="radio"
          aria-checked={value === v}
          onClick={() => onChange(v)}
          className={`px-2 py-2 transition-colors ${value === v ? "bg-ink text-paper" : "hover:bg-fog/50"}`}
        >
          {DICT[lang][key]}
        </button>
      ))}
    </div>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}) {
  const pct = ((value - min) / (max - min)) * 100;
  return (
    <label className="grid grid-cols-[8rem_1fr_3.5rem] sm:grid-cols-[10rem_1fr_4rem] items-center gap-3 text-sm">
      <span>{label}</span>
      <input
        type="range"
        className="music-range w-full"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        style={{ "--p": `${pct}%` } as CSSProperties}
      />
      <span className="text-right tabular-nums text-umber">{display}</span>
    </label>
  );
}

function Panel({ title, summary, children }: { title: DictKey; summary: DictKey; children: ReactNode }) {
  return (
    <section>
      <h2 className="font-display font-black text-[clamp(1.75rem,5vw,2.5rem)] leading-tight">
        <T k={title} />
      </h2>
      <div className="rule-thick mt-3" />
      <div className="py-3 border-b border-ink">
        <p className="italic text-olive leading-relaxed max-w-[64rem]">
          <T k={summary} />
        </p>
      </div>
      <div className="mt-5 space-y-4 max-w-2xl">{children}</div>
    </section>
  );
}

const st = (n: number) => (n > 0 ? `+${n}` : String(n));

export default function SettingsPage() {
  usePageTitle("Settings");
  const { lang } = useLang();
  const t = DICT[lang];
  const s = useSoundSettings();
  const display = useDisplayMode();
  const [playing, setPlaying] = useState(false);

  const playBell = async () => {
    if (!(await ensureAudio())) return;
    const secs = ringHour(3);
    setPlaying(true);
    window.setTimeout(() => setPlaying(false), Math.max(1, secs) * 1000);
  };
  const playTick = async () => {
    if (await ensureAudio()) previewTicks();
  };

  return (
    <article>
      <header className="text-center mb-10">
        <p className="kicker">
          <T k="settings.kicker" />
        </p>
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2">
          <T k="settings.title" />
        </h1>
        <p className="italic text-olive mt-3">
          <T k="settings.subtitle" />
        </p>
        <div className="rule-double mt-6" />
      </header>

      <div className="space-y-14">
        <Panel title="settings.display" summary="settings.display.summary">
          <div>
            <p className="kicker mb-1.5">{t["settings.display.colour"]}</p>
            <Segmented options={DISPLAY_MODES} value={display} onChange={setDisplayMode} />
          </div>
          <p className="text-sm italic text-umber">{t[`settings.display.${display === "color" ? "color" : display === "mono-media" ? "monoMedia" : "monoAll"}.note` as DictKey]}</p>
        </Panel>

        <Panel title="settings.bell" summary="settings.bell.summary">
          <div>
            <p className="kicker mb-1.5">{t["settings.style"]}</p>
            <Segmented options={BELL_STYLES} value={s.bell.style} onChange={(style) => sound.setBell({ style })} />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={s.bell.melody}
              onChange={(e) => sound.setBell({ melody: e.target.checked })}
              className="accent-[var(--color-brass)] size-4"
            />
            {t["settings.bell.melody"]}
          </label>
          <Slider label={t["settings.pitch"]} value={s.bell.pitch} min={-12} max={12} step={1} display={st(s.bell.pitch)} onChange={(pitch) => sound.setBell({ pitch })} />
          <Slider label={t["settings.tempo"]} value={s.bell.tempo} min={0.6} max={1.6} step={0.05} display={`×${s.bell.tempo.toFixed(2)}`} onChange={(tempo) => sound.setBell({ tempo })} />
          <Slider label={t["settings.length"]} value={s.bell.decay} min={0.5} max={2} step={0.05} display={`×${s.bell.decay.toFixed(2)}`} onChange={(decay) => sound.setBell({ decay })} />
          <Slider label={t["settings.volume"]} value={s.bell.volume} min={0} max={1} step={0.01} display={`${Math.round(s.bell.volume * 100)}%`} onChange={(volume) => sound.setBell({ volume })} />
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" className="btn btn-brass" onClick={playBell} disabled={playing}>
              ▶ {t["settings.play"]}
            </button>
            <button type="button" className="btn" onClick={sound.resetBell}>
              {t["settings.reset"]}
            </button>
          </div>
        </Panel>

        <Panel title="settings.tick" summary="settings.tick.summary">
          <div>
            <p className="kicker mb-1.5">{t["settings.style"]}</p>
            <Segmented options={TICK_STYLES} value={s.tick.style} onChange={(style) => sound.setTick({ style })} />
          </div>
          <Slider label={t["settings.pitch"]} value={s.tick.pitch} min={-12} max={12} step={1} display={st(s.tick.pitch)} onChange={(pitch) => sound.setTick({ pitch })} />
          <Slider label={t["settings.volume"]} value={s.tick.volume} min={0} max={1} step={0.01} display={`${Math.round(s.tick.volume * 100)}%`} onChange={(volume) => sound.setTick({ volume })} />
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" className="btn btn-brass" onClick={playTick}>
              ▶ {t["settings.listen"]}
            </button>
            <button type="button" className="btn" onClick={sound.resetTick}>
              {t["settings.reset"]}
            </button>
          </div>
        </Panel>
      </div>

      <p className="mt-12 pt-3 border-t border-fog text-xs italic text-umber">
        <T k="settings.local" />
      </p>
    </article>
  );
}
