import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { ClockColorPicker } from "@/components/ClockColorPicker";
import { access, TEXT_SCALE } from "@/lib/access-settings";
import { removeBgImage, setBgImage, useBgImage } from "@/lib/bg-image";
import { setBigBenHidden, setBigBenMuted, useBigBenHidden, useBigBenMuted } from "@/lib/bigben-store";
import { ensureAudio, previewClockTicks, previewTicks, ringHour, stopBell } from "@/lib/chime";
import { CLOCK_MODELS, setClockModel, useClockModel } from "@/lib/clock-model";
import { dialFill, dialFillFor, zodiacFillFor } from "@/lib/dial-fill";
import { clockSize } from "@/lib/clock-size";
import { clockBorder, CLOCK_BORDER_DEFAULT } from "@/lib/clock-border";
import { clockOrnament, ORNAMENT_DEFAULTS } from "@/lib/clock-ornament";
import { dialImage, removeDialImage, setDialImage, useDialImage, useDialImageSettings } from "@/lib/dial-image";
import { GEAR_IDS, gearSettings } from "@/lib/gear-settings";
import { setHandMotion, useHandMotion, type HandMotion } from "@/lib/hand-motion";
import { setSecondClock, useSecondClock } from "@/lib/second-clock";
import { setSolarIndicator, useSolarIndicator, type SolarLayer } from "@/lib/solar-indicator";
import { resetClockColors, setClockColor, useClockColors, type ClockPart } from "@/lib/clock-settings";
import {
  SHEET_OPACITY,
  setCardOpacity,
  setCardsHidden,
  setClockFrame,
  setDisplayMode,
  setOrnaments,
  setSheetOpacity,
  useCardOpacity,
  useCardsHidden,
  useClockFrame,
  useDisplayMode,
  useOrnaments,
  useSheetOpacity,
  type DisplayMode,
} from "@/lib/display-settings";
import { FILTER_CSS, graphic, type BgFilter, type BgFit } from "@/lib/graphic-settings";
import { DICT, type DictKey } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import { INK_DEFAULT, PAPER_DEFAULT, paperPrefs, type PaperPart } from "@/lib/paper-settings";
import { resetAllSettings } from "@/lib/reset-settings";
import { sound, useSoundSettings, type BellStyle, type TickStyle } from "@/lib/sound-settings";

// /settings — pengaturan per pengunjung (disimpan di browser), dibagi 5 tab:
//   Display (warna halaman, kepekatan kertas, ornamen sudut) · Grafis (gambar latar, vignette, jam dinding)
//   · Audio (detak jam dinding, bel jam, detik Pomodoro) · Aksesibilitas · Ukuran Teks.
// Tab aktif disimpan di hash URL (#graphic, #audio, …) supaya bisa ditautkan langsung. Perubahan langsung berlaku.

const TABS = [
  { v: "display", key: "settings.tab.display" },
  { v: "graphic", key: "settings.tab.graphic" },
  { v: "audio", key: "settings.tab.audio" },
  { v: "access", key: "settings.tab.access" },
  { v: "text", key: "settings.tab.text" },
] as const satisfies readonly { v: string; key: DictKey }[];
type Tab = (typeof TABS)[number]["v"];

const DISPLAY_MODES: { v: DisplayMode; key: DictKey }[] = [
  { v: "color", key: "settings.display.color" },
  { v: "mono-media", key: "settings.display.monoMedia" },
  { v: "mono-all", key: "settings.display.monoAll" },
  { v: "sepia-all", key: "settings.display.sepiaAll" },
];
const DISPLAY_NOTE: Record<DisplayMode, DictKey> = {
  color: "settings.display.color.note",
  "mono-media": "settings.display.monoMedia.note",
  "mono-all": "settings.display.monoAll.note",
  "sepia-all": "settings.display.sepiaAll.note",
};

const CLOCK_PARTS: { v: ClockPart; key: DictKey }[] = [
  { v: "face", key: "settings.clock.face" },
  { v: "hour", key: "settings.clock.hour" },
  { v: "minute", key: "settings.clock.minute" },
  { v: "second", key: "settings.clock.second" },
];

const HAND_MOTION_OPTIONS: { v: HandMotion; key: DictKey }[] = [
  { v: "tick", key: "settings.motion.tick" },
  { v: "sweep", key: "settings.motion.sweep" },
];

const SOLAR_LAYER_OPTIONS: { v: SolarLayer; key: DictKey }[] = [
  { v: "top", key: "settings.solar.layer.top" },
  { v: "between", key: "settings.solar.layer.between" },
  { v: "bottom", key: "settings.solar.layer.bottom" },
];

const PAPER_PARTS: { v: PaperPart; key: DictKey }[] = [
  { v: "paper", key: "settings.paper.paper" },
  { v: "card", key: "settings.paper.card" },
  { v: "ink", key: "settings.paper.ink" },
];

const BG_FIT_OPTS: { v: BgFit; key: DictKey }[] = [
  { v: "cover", key: "settings.bg.fit.cover" },
  { v: "contain", key: "settings.bg.fit.contain" },
  { v: "tile", key: "settings.bg.fit.tile" },
];
const BG_FILTER_OPTS: { v: BgFilter; key: DictKey }[] = [
  { v: "none", key: "settings.bg.filter.none" },
  { v: "sepia", key: "settings.bg.filter.sepia" },
  { v: "bw", key: "settings.bg.filter.bw" },
  { v: "warm", key: "settings.bg.filter.warm" },
  { v: "cool", key: "settings.bg.filter.cool" },
  { v: "faded", key: "settings.bg.filter.faded" },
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
const TEXT_PRESETS: { v: number; key: DictKey }[] = [
  { v: 0.9, key: "settings.text.small" },
  { v: 1, key: "settings.text.normal" },
  { v: 1.15, key: "settings.text.large" },
  { v: 1.3, key: "settings.text.xlarge" },
];

// ── tab aktif dari hash URL (aman hidrasi: snapshot server = "") ──
const hashSubscribe = (l: () => void) => {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
};
function useTab(): [Tab, (t: Tab) => void] {
  const hash = useSyncExternalStore(
    hashSubscribe,
    () => location.hash.slice(1),
    () => "",
  );
  const tab = (TABS.find((x) => x.v === hash)?.v ?? "display") as Tab;
  const set = (t: Tab) => {
    history.replaceState(null, "", `#${t}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  return [tab, set];
}

function Segmented<V extends string | number>({
  options,
  value,
  onChange,
  cols,
}: {
  options: { v: V; key: DictKey }[];
  value: V;
  onChange: (v: V) => void;
  cols?: number;
}) {
  const { lang } = useLang();
  return (
    <div
      className="grid border border-ink text-[0.68rem] uppercase tracking-[0.12em]"
      style={{ gridTemplateColumns: `repeat(${cols ?? options.length}, minmax(0, 1fr))` }}
      role="radiogroup"
    >
      {options.map(({ v, key }) => (
        <button
          key={String(v)}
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

/** Sakelar on/off bergaya tuas kuningan (role="switch"). */
function Toggle({ label, note, on, onChange }: { label: string; note?: string; on: boolean; onChange: (v: boolean) => void }) {
  const { lang } = useLang();
  return (
    <button type="button" role="switch" aria-checked={on} onClick={() => onChange(!on)} className="group flex w-full items-start gap-3 text-left">
      <span
        aria-hidden
        className={`relative mt-0.5 h-6 w-11 shrink-0 rounded-full border border-ink transition-colors ${on ? "bg-brass" : "bg-fog/60"}`}
      >
        <span
          className={`absolute top-0.5 size-[1.125rem] rounded-full border border-ink bg-paper shadow-sm transition-transform ${on ? "translate-x-[1.3rem]" : "translate-x-0.5"}`}
        />
      </span>
      <span>
        <span className="block text-sm font-bold">
          {label}{" "}
          <span className="ml-1 text-[0.62rem] uppercase tracking-[0.14em] text-umber">{DICT[lang][on ? "settings.on" : "settings.off"]}</span>
        </span>
        {note && <span className="block text-xs italic text-umber">{note}</span>}
      </span>
    </button>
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
const pc = (n: number) => `${Math.round(n * 100)}%`;

// ───────────────────────── Display ─────────────────────────
function DisplayTab() {
  const { lang } = useLang();
  const t = DICT[lang];
  const display = useDisplayMode();
  const sheetOpacity = useSheetOpacity();
  const cardOpacity = useCardOpacity();
  const cardsHidden = useCardsHidden();
  const ornaments = useOrnaments();
  const colors = paperPrefs.use();
  const [part, setPart] = useState<PaperPart>("paper");
  // kertas kecil yang belum dipilih = ikut warna kertas utama
  const fallback = part === "ink" ? INK_DEFAULT : part === "card" ? (colors.paper ?? PAPER_DEFAULT) : PAPER_DEFAULT;
  return (
    <>
    <Panel title="settings.display" summary="settings.display.summary">
      <div>
        <p className="kicker mb-1.5">{t["settings.display.colour"]}</p>
        <Segmented options={DISPLAY_MODES} value={display} onChange={setDisplayMode} cols={2} />
        <p className="mt-2 text-sm italic text-umber">{t[DISPLAY_NOTE[display]]}</p>
      </div>
      <div>
        <Slider
          label={t["settings.display.opacity"]}
          value={sheetOpacity}
          min={SHEET_OPACITY.min}
          max={SHEET_OPACITY.max}
          step={SHEET_OPACITY.step}
          display={pc(sheetOpacity)}
          onChange={setSheetOpacity}
        />
        <p className="mt-1.5 text-sm italic text-umber">{t["settings.display.opacity.note"]}</p>
        <button type="button" className="mt-2 text-xs underline decoration-fog underline-offset-2 hover:text-brass" onClick={() => setSheetOpacity(SHEET_OPACITY.default)}>
          {t["settings.reset"]}
        </button>
      </div>
      <div>
        <Slider
          label={t["settings.display.cardOpacity"]}
          value={cardOpacity}
          min={SHEET_OPACITY.min}
          max={SHEET_OPACITY.max}
          step={SHEET_OPACITY.step}
          display={pc(cardOpacity)}
          onChange={setCardOpacity}
        />
        <p className="mt-1.5 text-sm italic text-umber">{t["settings.display.cardOpacity.note"]}</p>
        <div className="mt-3">
          <Toggle label={t["settings.display.cards"]} on={!cardsHidden} onChange={(v) => setCardsHidden(!v)} />
        </div>
        <button type="button" className="mt-2 text-xs underline decoration-fog underline-offset-2 hover:text-brass" onClick={() => setCardOpacity(1)}>
          {t["settings.reset"]}
        </button>
      </div>
      <Toggle label={t["settings.display.ornaments"]} note={t["settings.display.ornaments.note"]} on={ornaments} onChange={setOrnaments} />
    </Panel>

    <Panel title="settings.paper" summary="settings.paper.summary">
      <div>
        <p className="kicker mb-1.5">{t["settings.clock.colour"]}</p>
        <Segmented options={PAPER_PARTS} value={part} onChange={setPart} />
      </div>
      <ClockColorPicker value={colors[part] ?? fallback} onChange={(hex) => paperPrefs.set({ [part]: hex })} />
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-[14rem] flex-1 border border-ink/30 p-4" style={{ background: colors.paper ?? PAPER_DEFAULT, color: colors.ink ?? INK_DEFAULT }}>
          <p className="font-display font-black text-xl">{t["settings.paper.sample.title"]}</p>
          <p className="text-sm leading-relaxed">{t["settings.text.preview"]}</p>
        </div>
        <div
          className="w-36 border border-ink p-3 shadow-[4px_4px_0_rgb(31_30_24_/_0.15)]"
          style={{ background: colors.card ?? colors.paper ?? PAPER_DEFAULT, color: colors.ink ?? INK_DEFAULT }}
        >
          <p className="border-y-[3px] border-double border-current py-1 text-center font-display font-black leading-tight">{t["settings.paper.card"]}</p>
          <p className="mt-1.5 text-[0.7rem] italic leading-snug">{t["settings.paper.card.sample"]}</p>
        </div>
      </div>
      {colors.card == null && <p className="text-sm italic text-umber">{t["settings.paper.card.follows"]}</p>}
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn" onClick={() => paperPrefs.reset()}>
          {t["settings.clock.resetColours"]}
        </button>
        {part === "card" && colors.card != null && (
          <button type="button" className="btn" onClick={() => paperPrefs.set({ card: null })}>
            {t["settings.paper.card.follow"]}
          </button>
        )}
      </div>
    </Panel>
    </>
  );
}

// ───────────────────────── Grafis ─────────────────────────
function BgImagePanel() {
  const { lang } = useLang();
  const t = DICT[lang];
  const img = useBgImage();
  const g = graphic.use();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [over, setOver] = useState(false);

  const take = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(false);
    try {
      await setBgImage(file);
      graphic.set({ bgOn: true });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Panel title="settings.bg" summary="settings.bg.summary">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setOver(false);
          void take(e.dataTransfer.files[0]);
        }}
        className={`flex flex-wrap items-center gap-4 border border-dashed p-3 transition-colors ${over ? "border-brass bg-brass/10" : "border-ink/40"}`}
      >
        <div
          className="grid h-20 w-32 shrink-0 place-items-center overflow-hidden border border-ink bg-parchment text-[0.65rem] italic text-umber"
          style={img ? { backgroundImage: `url("${img.url}")`, backgroundSize: "cover", backgroundPosition: "center", filter: FILTER_CSS[g.bgFilter] } : undefined}
        >
          {!img && t["settings.bg.none"]}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-brass" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? t["settings.bg.saving"] : img ? t["settings.bg.replace"] : t["settings.bg.choose"]}
            </button>
            {img && (
              <button type="button" className="btn" disabled={busy} onClick={() => void removeBgImage()}>
                {t["settings.bg.remove"]}
              </button>
            )}
          </div>
          <p className="text-xs italic text-umber">
            {img ? `${img.name} · ${img.width}×${img.height}` : t["settings.bg.drop"]}
          </p>
          {error && <p className="text-xs italic text-red-800">{t["settings.bg.error"]}</p>}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void take(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>

      {img && (
        <>
          <Toggle label={t["settings.bg.show"]} on={g.bgOn} onChange={(bgOn) => graphic.set({ bgOn })} />
          <div>
            <Slider label={t["settings.bg.opacity"]} value={g.bgOpacity} min={0} max={1} step={0.01} display={pc(g.bgOpacity)} onChange={(bgOpacity) => graphic.set({ bgOpacity })} />
            <p className="mt-1.5 text-sm italic text-umber">{t["settings.bg.opacity.note"]}</p>
          </div>
          <Slider label={t["settings.bg.blur"]} value={g.bgBlur} min={0} max={20} step={1} display={`${g.bgBlur} px`} onChange={(bgBlur) => graphic.set({ bgBlur })} />
          <div>
            <p className="kicker mb-1.5">{t["settings.bg.fit"]}</p>
            <Segmented options={BG_FIT_OPTS} value={g.bgFit} onChange={(bgFit) => graphic.set({ bgFit })} />
          </div>
          <div>
            <p className="kicker mb-1.5">{t["settings.bg.filter"]}</p>
            <Segmented options={BG_FILTER_OPTS} value={g.bgFilter} onChange={(bgFilter) => graphic.set({ bgFilter })} cols={3} />
          </div>
          <button
            type="button"
            className="btn"
            onClick={() => graphic.set({ bgOn: true, bgOpacity: 1, bgFit: "cover", bgBlur: 0, bgFilter: "none" })}
          >
            {t["settings.reset"]}
          </button>
        </>
      )}
    </Panel>
  );
}

function VignettePanel() {
  const { lang } = useLang();
  const t = DICT[lang];
  const g = graphic.use();
  return (
    <Panel title="settings.vignette" summary="settings.vignette.summary">
      <Toggle label={t["settings.vignette.on"]} on={g.vignetteOn} onChange={(vignetteOn) => graphic.set({ vignetteOn })} />
      <Slider label={t["settings.vignette.strength"]} value={g.vignette} min={0} max={1} step={0.01} display={pc(g.vignette)} onChange={(vignette) => graphic.set({ vignette, vignetteOn: true })} />
      <Slider label={t["settings.vignette.reach"]} value={g.vignetteReach} min={0} max={1} step={0.01} display={pc(g.vignetteReach)} onChange={(vignetteReach) => graphic.set({ vignetteReach, vignetteOn: true })} />
    </Panel>
  );
}

// Pilihan model jam dinding: kartu radio; model placeholder (ready: false) tampil pudar bertanda "segera hadir" dan belum bisa dipilih.
function ClockModelPicker() {
  const { lang } = useLang();
  const t = DICT[lang];
  const current = useClockModel();
  return (
    <div>
      <p className="kicker mb-1">{t["settings.clock.model"]}</p>
      <p className="mb-2 text-xs italic text-umber">{t["settings.clock.model.note"]}</p>
      <div role="radiogroup" aria-label={t["settings.clock.model"]} className="grid gap-2 sm:grid-cols-2">
        {CLOCK_MODELS.map((m) => {
          const on = m.ready && current === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="radio"
              aria-checked={on}
              disabled={!m.ready}
              onClick={() => m.ready && setClockModel(m.id)}
              className={`border p-2.5 text-left transition-colors ${
                on ? "border-ink bg-ink text-paper" : m.ready ? "border-ink/50 hover:bg-brass/10" : "border-dashed border-ink/30 opacity-60 cursor-not-allowed"
              }`}
            >
              <span className="flex items-baseline justify-between gap-2">
                <span className="font-display font-bold">{t[m.name]}</span>
                {!m.ready && <span className="text-[0.62rem] uppercase tracking-[0.14em]">{t["settings.clock.model.soon"]}</span>}
              </span>
              <span className={`mt-0.5 block text-xs leading-snug ${on ? "text-paper/80" : "text-umber"}`}>{t[m.note]}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Roda gigi jam dinding: tampil/sembunyi, warna, opacity semua roda, dan luminositas per roda (gelap ↔ terang).
function GearPanel() {
  const { lang } = useLang();
  const t = DICT[lang];
  const g = gearSettings.use();
  const face = useClockColors().face;
  return (
    <Panel title="settings.gears" summary="settings.gears.summary">
      <Toggle label={t["settings.gears.show"]} note={t["settings.gears.show.note"]} on={g.on} onChange={(on) => gearSettings.set({ on })} />
      {g.on && (
        <>
          <div>
            <p className="kicker mb-1.5">{t["settings.gears.colour"]}</p>
            <ClockColorPicker value={g.color ?? face} onChange={(color) => gearSettings.set({ color })} />
            {g.color && (
              <button type="button" className="btn mt-2" onClick={() => gearSettings.set({ color: null })}>
                {t["settings.gears.follow"]}
              </button>
            )}
          </div>
          <Slider label={t["settings.gears.opacity"]} value={g.opacity} min={0} max={1} step={0.01} display={pc(g.opacity)} onChange={(opacity) => gearSettings.set({ opacity })} />
          <div className="space-y-3">
            <div>
              <p className="kicker">{t["settings.gears.each"]}</p>
              <p className="text-xs italic text-umber">{t["settings.gears.each.note"]}</p>
            </div>
            {GEAR_IDS.map((id) => (
              <Slider
                key={id}
                label={t[`settings.gears.name.${id}` as DictKey]}
                value={g.lum[id]}
                min={-1}
                max={1}
                step={0.01}
                display={g.lum[id] === 0 ? "0" : `${g.lum[id] > 0 ? "+" : "−"}${Math.round(Math.abs(g.lum[id]) * 100)}%`}
                onChange={(v) => gearSettings.set({ lum: { ...g.lum, [id]: v } })}
              />
            ))}
          </div>
        </>
      )}
    </Panel>
  );
}

// Gambar di piringan jam dinding: pilih/ganti/hapus + tampil, opacity, filter warna (berkas hanya di browser ini).
function DialImagePicker() {
  const { lang } = useLang();
  const t = DICT[lang];
  const img = useDialImage();
  const s = useDialImageSettings();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const take = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(false);
    try {
      await setDialImage(file);
      dialImage.set({ on: true });
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <p className="kicker mb-1">{t["settings.dialimg"]}</p>
      <p className="mb-2 text-xs italic text-umber">{t["settings.dialimg.note"]}</p>
      <div className="flex flex-wrap items-center gap-4">
        <div
          className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-full border border-ink bg-parchment text-center text-[0.6rem] italic text-umber"
          style={img ? { backgroundImage: `url("${img.url}")`, backgroundSize: "cover", backgroundPosition: "center", filter: FILTER_CSS[s.filter], opacity: Math.max(s.opacity, 0.15) } : undefined}
        >
          {!img && t["settings.bg.none"]}
        </div>
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-brass" disabled={busy} onClick={() => input.current?.click()}>
              {busy ? t["settings.bg.saving"] : img ? t["settings.bg.replace"] : t["settings.bg.choose"]}
            </button>
            {img && (
              <button type="button" className="btn" disabled={busy} onClick={() => void removeDialImage()}>
                {t["settings.bg.remove"]}
              </button>
            )}
          </div>
          {img && <p className="text-xs italic text-umber">{img.name} · {img.width}×{img.height}</p>}
          {error && <p className="text-xs italic text-red-800">{t["settings.bg.error"]}</p>}
        </div>
        <input
          ref={input}
          type="file"
          accept="image/*"
          hidden
          onChange={(e) => {
            void take(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      {img && (
        <div className="mt-3 space-y-3">
          <Toggle label={t["settings.dialimg.show"]} on={s.on} onChange={(on) => dialImage.set({ on })} />
          <Slider label={t["settings.bg.opacity"]} value={s.opacity} min={0} max={1} step={0.01} display={pc(s.opacity)} onChange={(opacity) => dialImage.set({ opacity })} />
          <div>
            <p className="kicker mb-1.5">{t["settings.bg.filter"]}</p>
            <Segmented options={BG_FILTER_OPTS} value={s.filter} onChange={(filter) => dialImage.set({ filter })} cols={3} />
          </div>
        </div>
      )}
    </div>
  );
}

function ClockPanel() {
  const { lang } = useLang();
  const t = DICT[lang];
  const clockFrame = useClockFrame();
  const secondClock = useSecondClock();
  const solar = useSolarIndicator();
  const dial = dialFill.use();
  const clockSizeSet = clockSize.use();
  const clockBorderSet = clockBorder.use();
  const ornamentSet = clockOrnament.use();
  const model = useClockModel();
  const effectiveFill = dialFillFor(model, dial);
  const zodiacFill = zodiacFillFor(dial);
  const motion = useHandMotion();
  const clockHidden = useBigBenHidden();
  const clock = useClockColors();
  const [part, setPart] = useState<ClockPart>("face");
  return (
    <Panel title="settings.clock" summary="settings.clock.summary">
      <ClockModelPicker />
      {/* gerak jarum: berdetik (suara detak ikut nyala) | mengalir (suara detak otomatis mati) */}
      <div>
        <p className="kicker mb-1">{t["settings.motion"]}</p>
        <p className="mb-2 text-xs italic text-umber">{t["settings.motion.note"]}</p>
        <Segmented options={HAND_MOTION_OPTIONS} value={motion} onChange={setHandMotion} />
      </div>
      {/* ukuran jam dinding besar: 0–300% */}
      <div>
        <Slider label={t["settings.clock.size"]} value={clockSizeSet.scale} min={0} max={3} step={0.01} display={pc(clockSizeSet.scale)} onChange={(scale) => clockSize.set({ scale })} />
        {clockSizeSet.scale !== 1 && (
          <button type="button" className="btn mt-2" onClick={clockSize.reset}>
            {t["settings.clock.size.default"]}
          </button>
        )}
      </div>
      {/* garis tepi (border) jam: bawaan warna ornamen */}
      <div>
        <p className="kicker mb-1.5">{t["settings.clock.border"]}</p>
        <ClockColorPicker value={clockBorderSet.color} onChange={(color) => clockBorder.set({ color })} />
        {clockBorderSet.color !== CLOCK_BORDER_DEFAULT && (
          <button type="button" className="btn mt-2" onClick={clockBorder.reset}>
            {t["settings.clock.border.default"]}
          </button>
        )}
      </div>
      {/* warna lengkung mawar & sulur (bingkai ornamen; tampil bila sakelar bingkai nyala) */}
      <div>
        <p className="kicker mb-1">{t["settings.clock.rose"]}</p>
        <p className="mb-2 text-xs italic text-umber">{t["settings.clock.rose.note"]}</p>
        <p className="kicker mb-1.5">{t["settings.clock.rose.body"]}</p>
        <ClockColorPicker value={ornamentSet.rose} onChange={(rose) => clockOrnament.set({ rose })} />
        <p className="kicker mb-1.5 mt-3">{t["settings.clock.rose.petals"]}</p>
        <ClockColorPicker value={ornamentSet.petals} onChange={(petals) => clockOrnament.set({ petals })} />
        {(ornamentSet.rose !== ORNAMENT_DEFAULTS.rose || ornamentSet.petals !== ORNAMENT_DEFAULTS.petals) && (
          <button type="button" className="btn mt-2" onClick={clockOrnament.reset}>
            {t["settings.clock.rose.default"]}
          </button>
        )}
      </div>
      <DialImagePicker />
      {/* isi piringan jam besar: berlaku untuk semua model */}
      <div>
        <p className="kicker mb-1">{t["settings.clock.fill"]}</p>
        <p className="mb-2 text-xs italic text-umber">{t["settings.clock.fill.note"]}</p>
        <ClockColorPicker value={dial.color ?? "#f5eedc"} onChange={(color) => dialFill.set({ color })} />
        <div className="mt-3">
          <Slider
            label={t["settings.clock.fill.opacity"]}
            value={effectiveFill.opacity}
            min={0}
            max={1}
            step={0.01}
            display={pc(effectiveFill.opacity)}
            onChange={(opacity) => dialFill.set({ opacity })}
          />
        </div>
        {(dial.color != null || dial.opacity != null) && (
          <button type="button" className="btn mt-2" onClick={dialFill.reset}>
            {t["settings.clock.fill.default"]}
          </button>
        )}
      </div>
      {/* isi cincin zodiak: khusus jam Astronomi */}
      {model === "astro" && (
        <div>
          <p className="kicker mb-1">{t["settings.clock.zodiac"]}</p>
          <p className="mb-2 text-xs italic text-umber">{t["settings.clock.zodiac.note"]}</p>
          <ClockColorPicker value={dial.zodiacColor ?? "#f5eedc"} onChange={(zodiacColor) => dialFill.set({ zodiacColor })} />
          <div className="mt-3">
            <Slider
              label={t["settings.clock.fill.opacity"]}
              value={zodiacFill.opacity}
              min={0}
              max={1}
              step={0.01}
              display={pc(zodiacFill.opacity)}
              onChange={(zodiacOpacity) => dialFill.set({ zodiacOpacity })}
            />
          </div>
          {(dial.zodiacColor != null || dial.zodiacOpacity != null) && (
            <button type="button" className="btn mt-2" onClick={() => dialFill.set({ zodiacColor: null, zodiacOpacity: null })}>
              {t["settings.clock.fill.default"]}
            </button>
          )}
        </div>
      )}
      <div className="space-y-3">
        <Toggle label={t["settings.clock.show"]} note={t["settings.clock.show.note"]} on={!clockHidden} onChange={(v) => setBigBenHidden(!v)} />
        <Toggle label={t["settings.clock.frame"]} note={t["settings.clock.frame.note"]} on={clockFrame} onChange={setClockFrame} />
        <Toggle label={t["settings.solar"]} note={t["settings.solar.note"]} on={solar.on} onChange={(on) => setSolarIndicator({ on })} />
        {solar.on && (
          <div className="border-l-2 border-ink/30 pl-4">
            <p className="kicker mb-1.5">{t["settings.solar.layer"]}</p>
            <Segmented options={SOLAR_LAYER_OPTIONS} value={solar.layer} onChange={(layer) => setSolarIndicator({ layer })} />
          </div>
        )}
        <Toggle label={t["settings.clock2"]} note={t["settings.clock2.note"]} on={secondClock.on} onChange={(on) => setSecondClock({ on })} />
        {secondClock.on && (
          <div className="space-y-3 border-l-2 border-ink/30 pl-4">
            <div>
              <p className="kicker mb-1.5">{t["settings.clock2.fill"]}</p>
              <ClockColorPicker value={secondClock.fill} onChange={(fill) => setSecondClock({ fill })} />
            </div>
            <Slider label={t["settings.clock2.fillOpacity"]} value={secondClock.fillOpacity} min={0} max={1} step={0.01} display={pc(secondClock.fillOpacity)} onChange={(fillOpacity) => setSecondClock({ fillOpacity })} />
          </div>
        )}
      </div>
      <div>
        <p className="kicker mb-1.5">{t["settings.clock.colour"]}</p>
        <Segmented options={CLOCK_PARTS} value={part} onChange={setPart} />
      </div>
      <ClockColorPicker value={clock[part]} onChange={(hex) => setClockColor(part, hex)} />
      <button type="button" className="btn" onClick={resetClockColors}>
        {t["settings.clock.resetColours"]}
      </button>
    </Panel>
  );
}

// ───────────────────────── Audio ─────────────────────────
function AudioTab() {
  const { lang } = useLang();
  const t = DICT[lang];
  const motion = useHandMotion();
  const s = useSoundSettings();
  const muted = useBigBenMuted();
  const [playing, setPlaying] = useState(false);
  const bellTimer = useRef<number | null>(null);

  const playBell = async () => {
    if (!(await ensureAudio())) return;
    const secs = ringHour(3);
    setPlaying(true);
    bellTimer.current = window.setTimeout(() => setPlaying(false), Math.max(1, secs) * 1000);
  };
  const stopPreview = () => {
    stopBell();
    if (bellTimer.current != null) window.clearTimeout(bellTimer.current);
    setPlaying(false);
  };
  // pindah tab / keluar dari Settings saat contoh bel berbunyi → hentikan
  useEffect(
    () => () => {
      if (bellTimer.current != null) {
        window.clearTimeout(bellTimer.current);
        stopBell();
      }
    },
    [],
  );
  const playTick = async () => {
    if (await ensureAudio()) previewTicks();
  };
  const playClockTick = async () => {
    if (await ensureAudio()) previewClockTicks();
  };

  return (
    <div className="space-y-14">
      <Panel title="settings.clockTickPanel" summary="settings.clockTickPanel.summary">
        <Toggle label={t["settings.clock.tick"]} on={s.clockTick.enabled} onChange={(enabled) => sound.setClockTick({ enabled })} />
        {motion === "sweep" && <p className="text-xs italic text-umber">{t["settings.motion.silent"]}</p>}
        <div>
          <p className="kicker mb-1.5">{t["settings.clock.tickStyle"]}</p>
          <Segmented options={TICK_STYLES} value={s.clockTick.style} onChange={(style) => sound.setClockTick({ style })} />
        </div>
        <Slider label={t["settings.pitch"]} value={s.clockTick.pitch} min={-12} max={12} step={1} display={st(s.clockTick.pitch)} onChange={(pitch) => sound.setClockTick({ pitch })} />
        <Slider label={t["settings.volume"]} value={s.clockTick.volume} min={0} max={2} step={0.01} display={pc(s.clockTick.volume)} onChange={(volume) => sound.setClockTick({ volume })} />
        <Slider label={t["settings.reverb"]} value={s.clockTick.reverb} min={0} max={1} step={0.01} display={pc(s.clockTick.reverb)} onChange={(reverb) => sound.setClockTick({ reverb })} />
        <Slider label={t["settings.echo"]} value={s.clockTick.echo} min={0} max={1} step={0.01} display={pc(s.clockTick.echo)} onChange={(echo) => sound.setClockTick({ echo })} />
        <div className="flex flex-wrap gap-2 pt-1">
          <button type="button" className="btn btn-brass" onClick={playClockTick}>
            ▶ {t["settings.listen"]}
          </button>
          <button type="button" className="btn" onClick={sound.resetClockTick}>
            {t["settings.reset"]}
          </button>
        </div>
        <p className="text-sm italic text-umber">{t["settings.clock.bellNote"]}</p>
      </Panel>

      <Panel title="settings.bell" summary="settings.bell.summary">
        <Toggle label={t["settings.bell.enabled"]} on={!muted} onChange={(v) => setBigBenMuted(!v)} />
        <div>
          <p className="kicker mb-1.5">{t["settings.style"]}</p>
          <Segmented options={BELL_STYLES} value={s.bell.style} onChange={(style) => sound.setBell({ style })} />
        </div>
        <Toggle label={t["settings.bell.melody"]} on={s.bell.melody} onChange={(melody) => sound.setBell({ melody })} />
        <Slider label={t["settings.pitch"]} value={s.bell.pitch} min={-12} max={12} step={1} display={st(s.bell.pitch)} onChange={(pitch) => sound.setBell({ pitch })} />
        <Slider label={t["settings.tempo"]} value={s.bell.tempo} min={0.6} max={1.6} step={0.05} display={`×${s.bell.tempo.toFixed(2)}`} onChange={(tempo) => sound.setBell({ tempo })} />
        <Slider label={t["settings.length"]} value={s.bell.decay} min={0.5} max={2} step={0.05} display={`×${s.bell.decay.toFixed(2)}`} onChange={(decay) => sound.setBell({ decay })} />
        <Slider label={t["settings.volume"]} value={s.bell.volume} min={0} max={2} step={0.01} display={pc(s.bell.volume)} onChange={(volume) => sound.setBell({ volume })} />
        <Slider label={t["settings.reverb"]} value={s.bell.reverb} min={0} max={1} step={0.01} display={pc(s.bell.reverb)} onChange={(reverb) => sound.setBell({ reverb })} />
        <Slider label={t["settings.echo"]} value={s.bell.echo} min={0} max={1} step={0.01} display={pc(s.bell.echo)} onChange={(echo) => sound.setBell({ echo })} />
        <div className="flex flex-wrap gap-2 pt-1">
          {playing ? (
            <button type="button" className="btn btn-brass" onClick={stopPreview}>
              ■ {t["settings.stop"]}
            </button>
          ) : (
            <button type="button" className="btn btn-brass" onClick={playBell}>
              ▶ {t["settings.play"]}
            </button>
          )}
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
        <Slider label={t["settings.volume"]} value={s.tick.volume} min={0} max={2} step={0.01} display={pc(s.tick.volume)} onChange={(volume) => sound.setTick({ volume })} />
        <Slider label={t["settings.reverb"]} value={s.tick.reverb} min={0} max={1} step={0.01} display={pc(s.tick.reverb)} onChange={(reverb) => sound.setTick({ reverb })} />
        <Slider label={t["settings.echo"]} value={s.tick.echo} min={0} max={1} step={0.01} display={pc(s.tick.echo)} onChange={(echo) => sound.setTick({ echo })} />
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
  );
}

// ───────────────────────── Aksesibilitas ─────────────────────────
function AccessTab() {
  const { lang } = useLang();
  const t = DICT[lang];
  const a = access.use();
  return (
    <Panel title="settings.tab.access" summary="settings.access.summary">
      <Toggle label={t["settings.access.motion"]} note={t["settings.access.motion.note"]} on={a.reduceMotion} onChange={(reduceMotion) => access.set({ reduceMotion })} />
      <Toggle label={t["settings.access.contrast"]} note={t["settings.access.contrast.note"]} on={a.contrast} onChange={(contrast) => access.set({ contrast })} />
      <Toggle label={t["settings.access.underline"]} note={t["settings.access.underline.note"]} on={a.underline} onChange={(underline) => access.set({ underline })} />
    </Panel>
  );
}

// ───────────────────────── Ukuran Teks ─────────────────────────
function TextTab() {
  const { lang } = useLang();
  const t = DICT[lang];
  const a = access.use();
  return (
    <Panel title="settings.tab.text" summary="settings.text.summary">
      <Segmented options={TEXT_PRESETS} value={a.textScale} onChange={(textScale) => access.set({ textScale })} />
      <Slider
        label={t["settings.text.size"]}
        value={a.textScale}
        min={TEXT_SCALE.min}
        max={TEXT_SCALE.max}
        step={TEXT_SCALE.step}
        display={pc(a.textScale)}
        onChange={(textScale) => access.set({ textScale })}
      />
      <div className="border border-fog bg-paper/60 p-4">
        <p className="kicker mb-1">{t["settings.text.previewLabel"]}</p>
        <p className="leading-relaxed text-news">
          {t["settings.text.preview"]}
        </p>
      </div>
      <button type="button" className="btn" onClick={() => access.set({ textScale: 1 })}>
        {t["settings.reset"]}
      </button>
    </Panel>
  );
}

export default function SettingsPage() {
  usePageTitle("Settings");
  const { lang } = useLang();
  const [tab, setTab] = useTab();

  return (
    <article>
      <header className="text-center mb-8">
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

      {/* Tab kategori: Display | Grafis | Audio | Aksesibilitas | Ukuran Teks */}
      <nav role="tablist" className="mb-10 flex flex-wrap justify-center border-y border-ink text-xs uppercase tracking-[0.18em]">
        {TABS.map((x, i) => (
          <button
            key={x.v}
            type="button"
            role="tab"
            aria-selected={tab === x.v}
            onClick={() => setTab(x.v)}
            className={`px-4 py-2.5 transition-colors ${i > 0 ? "border-l border-ink/30" : ""} ${
              tab === x.v ? "bg-ink text-paper" : "hover:bg-fog/50"
            }`}
          >
            {DICT[lang][x.key]}
          </button>
        ))}
      </nav>

      <div className="-mt-6 mb-10 flex justify-end">
        <button
          type="button"
          className="btn"
          onClick={() => {
            if (window.confirm(DICT[lang]["settings.resetAll.confirm"])) void resetAllSettings();
          }}
        >
          ⟲ {DICT[lang]["settings.resetAll"]}
        </button>
      </div>

      <div role="tabpanel" className="space-y-14">
        {tab === "display" && <DisplayTab />}
        {tab === "graphic" && (
          <>
            <BgImagePanel />
            <VignettePanel />
            <ClockPanel />
            <GearPanel />
          </>
        )}
        {tab === "audio" && <AudioTab />}
        {tab === "access" && <AccessTab />}
        {tab === "text" && <TextTab />}
      </div>

      <p className="mt-12 pt-3 border-t border-fog text-xs italic text-umber">
        <T k="settings.local" />
      </p>
    </article>
  );
}
