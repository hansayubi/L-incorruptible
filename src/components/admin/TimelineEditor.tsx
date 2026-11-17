import { useState, useTransition } from "react";
import { LANG_NAMES, LANG_SHORT, LANGS, type Lang, type Localized } from "@/lib/i18n";
import type { ActionResult, TimelineYear } from "@/lib/types";

type Texts = Record<Lang, string>;
type DraftEntry = { title: Texts; description: Texts };
type DraftYear = { key: number; year: string; entries: DraftEntry[] };

type Props = {
  kicker: string;
  title: string;
  description: string;
  initial: TimelineYear[];
  onSave: (data: TimelineYear[]) => Promise<ActionResult>;
  variant?: "past" | "plan";
};

const emptyTexts = (): Texts => Object.fromEntries(LANGS.map((l) => [l, ""])) as Texts;

// String lama (satu bahasa) dianggap sebagai teks EN.
function toTexts(v: Localized | undefined): Texts {
  if (v == null) return emptyTexts();
  if (typeof v === "string") return { ...emptyTexts(), en: v };
  return Object.fromEntries(LANGS.map((l) => [l, v[l] ?? ""])) as Texts;
}

function fromTexts(t: Texts): Localized {
  const out: Partial<Texts> = {};
  for (const l of LANGS) if (t[l].trim()) out[l] = t[l];
  return out;
}

let nextKey = 1;
const toDraft = (years: TimelineYear[]): DraftYear[] =>
  years.map((y) => ({
    key: nextKey++,
    year: String(y.year),
    entries: y.entries.map((e) => ({ title: toTexts(e.title), description: toTexts(e.description) })),
  }));

const newEntry = (): DraftEntry => ({ title: emptyTexts(), description: emptyTexts() });

export function TimelineEditor({ kicker, title, description, initial, onSave, variant = "past" }: Props) {
  const [years, setYears] = useState<DraftYear[]>(() => toDraft(initial));
  const [lang, setLang] = useState<Lang>("en");
  const [status, setStatus] = useState<ActionResult | null>(null);
  const [dirty, setDirty] = useState(false);
  const [pending, startTransition] = useTransition();

  function update(fn: (draft: DraftYear[]) => DraftYear[]) {
    setYears((prev) => fn(structuredClone(prev)));
    setDirty(true);
    setStatus(null);
  }

  function addYear() {
    update((d) => {
      const last = d.length ? Math.max(...d.map((y) => Number(y.year) || 0)) : 0;
      const year = last ? last + 1 : new Date().getFullYear();
      return [...d, { key: nextKey++, year: String(year), entries: [newEntry()] }];
    });
  }

  function save() {
    const payload: TimelineYear[] = years.map((y) => ({
      year: Number(y.year),
      entries: y.entries.map((e) => ({ title: fromTexts(e.title), description: fromTexts(e.description) })),
    }));
    startTransition(async () => {
      const result = await onSave(payload);
      setStatus(result);
      if (result.ok) setDirty(false);
    });
  }

  // Petunjuk: tampilkan teks EN sebagai placeholder saat bahasa lain masih kosong.
  const hint = (t: Texts, fallback: string) => (lang !== "en" && t.en ? `EN: ${t.en}` : fallback);
  const missing = (e: DraftEntry) => lang !== "en" && !e.title[lang] && !!e.title.en;
  const accent = variant === "plan" ? "border-brass border-dashed" : "border-ink";

  return (
    <div>
      <p className="kicker">{kicker}</p>
      <h2 className="font-display font-bold text-3xl mt-1">{title}</h2>
      <p className="text-olive italic mt-1 mb-4">{description}</p>

      <div className="flex flex-wrap items-center gap-2 mb-5" role="tablist" aria-label="Bahasa yang diedit">
        <span className="kicker mr-1">Edit bahasa:</span>
        {LANGS.map((l) => (
          <button
            key={l}
            type="button"
            role="tab"
            aria-selected={lang === l}
            title={LANG_NAMES[l]}
            onClick={() => setLang(l)}
            className={`px-3 py-1 text-xs tracking-[0.2em] border ${
              lang === l ? "bg-ink text-paper border-ink" : "border-fog hover:border-ink"
            }`}
          >
            {LANG_SHORT[l]}
          </button>
        ))}
        <span className="text-xs italic text-umber ml-2">Kosong = otomatis pakai EN.</span>
      </div>

      <div className={`border-l-2 ${accent} pl-5 space-y-6`}>
        {years.length === 0 && <p className="italic text-umber">Belum ada tahun. Tambahkan di bawah.</p>}
        {years.map((y, yi) => (
          <div key={y.key} className="bg-white/60 border border-fog p-4">
            <div className="flex flex-wrap items-center gap-3 mb-4">
              <label className="kicker" htmlFor={`year-${y.key}`}>Tahun</label>
              <input
                id={`year-${y.key}`}
                type="number"
                className="field !w-28 font-display font-black text-xl"
                value={y.year}
                onChange={(e) => update((d) => { d[yi].year = e.target.value; return d; })}
              />
              <button
                type="button"
                className="ml-auto text-xs uppercase tracking-[0.15em] text-brass hover:underline"
                onClick={() => update((d) => d.filter((_, i) => i !== yi))}
              >
                Hapus tahun
              </button>
            </div>

            <div className="space-y-3">
              {y.entries.map((e, ei) => (
                <div key={ei} className="grid gap-2 sm:grid-cols-[1fr_2fr_auto] items-start">
                  <input
                    className={`field font-bold ${missing(e) ? "!border-dashed !border-brass" : ""}`}
                    placeholder={hint(e.title, "Judul poin")}
                    value={e.title[lang]}
                    onChange={(ev) => update((d) => { d[yi].entries[ei].title[lang] = ev.target.value; return d; })}
                  />
                  <textarea
                    className="field min-h-[2.6rem]"
                    rows={1}
                    placeholder={hint(e.description, "Deskripsi (opsional)")}
                    value={e.description[lang]}
                    onChange={(ev) => update((d) => { d[yi].entries[ei].description[lang] = ev.target.value; return d; })}
                  />
                  <button
                    type="button"
                    aria-label="Hapus poin"
                    className="px-2 py-2 text-umber hover:text-brass"
                    onClick={() => update((d) => { d[yi].entries.splice(ei, 1); return d; })}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              className="mt-3 text-xs uppercase tracking-[0.15em] hover:text-brass"
              onClick={() => update((d) => { d[yi].entries.push(newEntry()); return d; })}
            >
              + Tambah poin
            </button>
          </div>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" className="btn" onClick={addYear}>+ Tambah tahun</button>
        <button type="button" className="btn btn-brass" onClick={save} disabled={pending}>
          {pending ? "Menyimpan…" : "Simpan"}
        </button>
        {dirty && !status && <span className="text-sm italic text-umber">Ada perubahan yang belum disimpan.</span>}
        {status && (
          <span className={`text-sm ${status.ok ? "text-olive" : "text-red-800"}`}>{status.message}</span>
        )}
      </div>
    </div>
  );
}
