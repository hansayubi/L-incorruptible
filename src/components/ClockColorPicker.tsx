import { useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { normalizeHex } from "@/lib/clock-settings";
import { DICT } from "@/lib/i18n";
import { PALETTE } from "@/lib/palette";

// Pemilih warna jam (Settings → Jam Dinding): palet universal yang digulir ke samping (24 rona × 7 terang-gelap,
// baris abu-abu, baris palet website) + kolom kode hex + pemilih warna bawaan browser.

function hslHex(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  const f = (n: number) => {
    const k = (n + h / 30) % 12;
    const c = l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(c * 255)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

const HUES = Array.from({ length: 24 }, (_, i) => i * 15);
const LIGHTS = [90, 78, 65, 52, 40, 28, 17];
const ROWS: string[][] = [
  PALETTE.map((p) => p.hex.toLowerCase()),
  Array.from({ length: 24 }, (_, i) => hslHex(0, 0, Math.round(100 - (i * 100) / 23))),
  ...LIGHTS.map((l) => HUES.map((h) => hslHex(h, l > 80 || l < 25 ? 55 : 70, l))),
];

export function ClockColorPicker({ value, onChange }: { value: string; onChange: (hex: string) => void }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const [draft, setDraft] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    // warna berubah dari luar (palet / reset) → isi kolom hex ikut
    setPrev(value);
    setDraft(value);
  }
  const valid = normalizeHex(draft) != null;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-3">
        <span className="size-10 shrink-0 border border-ink shadow-[inset_0_0_0_2px_var(--color-paper)]" style={{ background: value }} aria-hidden />
        <label className="flex items-center gap-2 text-sm">
          <span className="kicker">{t["settings.clock.hex"]}</span>
          <input
            type="text"
            value={draft}
            spellCheck={false}
            maxLength={7}
            onChange={(e) => {
              setDraft(e.target.value);
              const v = normalizeHex(e.target.value);
              if (v && e.target.value.replace("#", "").length === 6) onChange(v);
            }}
            onBlur={() => {
              const v = normalizeHex(draft);
              if (v) onChange(v);
              else setDraft(value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur();
            }}
            className={`w-28 border bg-paper px-2 py-1 font-mono text-sm uppercase tracking-wider outline-none focus:border-brass ${valid ? "border-ink" : "border-red-700"}`}
            aria-invalid={!valid}
          />
        </label>
        <label className="flex items-center gap-2 text-xs text-umber" title={t["settings.clock.custom"]}>
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-8 w-10 cursor-pointer border border-ink bg-paper p-0.5" />
          {t["settings.clock.custom"]}
        </label>
      </div>
      {!valid && <p className="text-xs italic text-red-800">{t["settings.clock.hexInvalid"]}</p>}
      <div className="paper-scroll overflow-x-auto pb-2 border border-fog bg-paper/60 p-2">
        <div className="inline-flex flex-col gap-1" role="listbox" aria-label={t["settings.clock.palette"]}>
          {ROWS.map((row, r) => (
            <div key={r} className={`flex gap-1 ${r === 2 ? "mt-1.5" : ""}`}>
              {row.map((hex) => (
                <button
                  key={hex + r}
                  type="button"
                  role="option"
                  aria-selected={hex === value}
                  title={hex.toUpperCase()}
                  onClick={() => onChange(hex)}
                  className={`size-7 shrink-0 border transition-transform hover:scale-110 ${
                    hex === value ? "border-ink ring-2 ring-ink ring-offset-1 ring-offset-paper" : "border-ink/20"
                  }`}
                  style={{ background: hex }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
