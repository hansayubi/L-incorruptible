import { useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { normalizeHex } from "@/lib/clock-settings";
import { DICT } from "@/lib/i18n";
import { PALETTE } from "@/lib/palette";

// Pemilih warna (Settings): hanya palet website (sama dengan halaman Kredit); warna lain lewat kolom hex / pemilih warna bawaan browser.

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
      <div className="flex flex-wrap gap-1" role="listbox" aria-label={t["settings.clock.palette"]}>
        {PALETTE.map(({ name, hex }) => (
          <button
            key={hex}
            type="button"
            role="option"
            aria-selected={hex === value.toLowerCase()}
            title={`${name} ${hex.toUpperCase()}`}
            onClick={() => onChange(hex)}
            className={`size-7 shrink-0 border transition-transform hover:scale-110 ${
              hex === value.toLowerCase() ? "border-ink ring-2 ring-ink ring-offset-1 ring-offset-paper" : "border-ink/20"
            }`}
            style={{ background: hex }}
          />
        ))}
      </div>
    </div>
  );
}
