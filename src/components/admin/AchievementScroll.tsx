import { useEffect, useRef, useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { adminApi } from "@/lib/admin-api";
import { DICT, LANGS, LANG_NAMES, LANG_SHORT, pick, type Lang, type Localized } from "@/lib/i18n";
import { KINDS, defaultLevelFor, kindOf, levelOf, levelsFor } from "@/lib/timeline-levels";
import type { TimelineEntry } from "@/lib/types";

// Pop-up berbentuk GULUNGAN KERTAS JADUL (.scroll-dialog / .scroll-sheet di globals.css) untuk menambah, mengedit,
// atau menghapus satu pencapaian timeline — HANYA mode admin (dev), di-lazy-load dari TimelinePage.
// Tanggal (YYYY-MM-DD) menentukan bulan & tahun: tanggal di tahun lain → entri pindah tahun (server/admin-api.ts).

const field = "w-full border border-umber/60 bg-paper/70 px-2 py-1.5 text-base";
const label = "block text-xs uppercase tracking-[0.14em] text-umber mb-1";
type Texts = Record<Lang, string>;
const empty = (): Texts => ({ en: "", id: "", fr: "", ja: "", shk: "" });
// teks lama satu bahasa (string) dianggap EN
const toTexts = (v: Localized | undefined): Texts =>
  v == null ? empty() : typeof v === "string" ? { ...empty(), en: v } : { ...empty(), ...(v as Partial<Texts>) };

type Props = {
  year: number;
  /** ada = mode EDIT (posisi asli di entries tahun itu); kosong = mode TAMBAH */
  index?: number;
  initial?: TimelineEntry;
  onClose: (message?: string) => void;
};

export default function AchievementScroll({ year, index, initial, onClose }: Props) {
  const { lang: siteLang } = useLang();
  const t = DICT[siteLang];
  const dlg = useRef<HTMLDialogElement>(null);
  const result = useRef<string | undefined>(undefined); // pesan sukses, diteruskan saat dialog tertutup
  const editing = index != null;
  const [tab, setTab] = useState<Lang>("id");
  const [title, setTitle] = useState(() => toTexts(initial?.title));
  const [desc, setDesc] = useState(() => toTexts(initial?.description));
  const [date, setDate] = useState(initial?.date ?? "");
  const [kind, setKind] = useState<string>(() => kindOf(initial?.kind).id); // tanpa jenis = achievement
  const [level, setLevel] = useState<string>(() => (initial ? levelOf(initial.level, initial.kind).id : defaultLevelFor("achievement"))); // lama tanpa level → Lesser / Origin
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dlg.current?.showModal();
  }, []);

  async function run(job: () => Promise<{ ok: boolean; message: string }>, success: string) {
    setBusy(true);
    setError("");
    const res = await job().catch((e: Error) => ({ ok: false, message: e.message }));
    setBusy(false);
    if (!res.ok) return setError(res.message);
    result.current = success;
    dlg.current?.close();
  }

  const save = () => {
    if (!LANGS.some((l) => title[l].trim())) return setError(t["tl.errName"]);
    const body = { year, title, description: desc, date: date || undefined, kind, level };
    const newYear = date ? Number(date.slice(0, 4)) : year;
    // pesan sukses disusun di sini (sesuai bahasa situs), bukan memakai teks dari server
    const msg = editing ? (newYear !== year ? t["tl.msg.moved"].replace("{year}", String(newYear)) : t["tl.msg.updated"]) : t["tl.msg.added"];
    void run(() => (editing ? adminApi.updateTimelineEntry({ ...body, index }) : adminApi.addTimelineEntry(body)), msg);
  };

  const remove = () => {
    if (!editing || !window.confirm(t["tl.confirmDelete"])) return;
    void run(() => adminApi.deleteTimelineEntry({ year, index }), t["tl.msg.deleted"]);
  };

  return (
    <dialog
      ref={dlg}
      className="scroll-dialog"
      onClose={() => onClose(result.current)}
      onClick={(e) => e.target === dlg.current && dlg.current?.close()}
    >
      <div className="scroll-sheet">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
          className="scroll-body space-y-4"
        >
          <div className="text-center">
            <p className="kicker">{editing ? t["tl.kicker.edit"] : t["tl.kicker.new"]} · Anno {year}</p>
            <h3 className="type-dialog font-display mt-1">{editing ? pick(kindOf(kind).name, siteLang) : t["tl.title.add"].replace("{kind}", pick(kindOf(kind).name, siteLang))}</h3>
            <div className="rule-double mt-2 mx-auto max-w-[12rem]" />
          </div>

          <div>
            <label className={label} htmlFor="as-date">{t["tl.date"]}</label>
            <input id="as-date" type="date" className={field + " max-w-[12rem]"} value={date} onChange={(e) => setDate(e.target.value)} />
            <p className="mt-1 text-xs italic text-umber">
              {t["tl.date.hint"]}
            </p>
          </div>

          <div className="flex flex-wrap gap-4">
            <div className="min-w-[10rem] flex-1">
              <label className={label} htmlFor="as-kind">{t["tl.kind"]}</label>
              <select
                id="as-kind"
                className={field}
                value={kind}
                onChange={(e) => {
                  setKind(e.target.value);
                  setLevel(defaultLevelFor(e.target.value)); // skala level beda per jenis → kembali ke level pertama yang sah
                }}
              >
                {KINDS.map((k) => (
                  <option key={k.id} value={k.id}>{pick(k.name, siteLang)}</option>
                ))}
              </select>
              {(kind === "canon" || kind === "volitional") && (
                <p className="mt-1 text-xs italic text-umber">{t[kind === "canon" ? "tl.kind.canonNote" : "tl.kind.volitionalNote"]}</p>
              )}
            </div>
            <div className="min-w-[10rem] flex-1">
              <label className={label} htmlFor="as-level">{t["tl.level"]}</label>
              <select id="as-level" className={field} value={level} onChange={(e) => setLevel(e.target.value)}>
                {levelsFor(kind).map((l) => (
                  <option key={l.id} value={l.id}>{pick(l.name, siteLang)}</option>
                ))}
              </select>
            </div>
          </div>

          <div role="tablist" className="flex flex-wrap gap-x-4 gap-y-1">
            {LANGS.map((l) => (
              <button
                key={l}
                type="button"
                role="tab"
                aria-selected={tab === l}
                title={LANG_NAMES[l]}
                onClick={() => setTab(l)}
                className={`text-btn !tracking-[0.12em] ${tab === l ? "!text-ink underline" : "text-btn-muted"}`}
              >
                {LANG_SHORT[l]}
                {title[l].trim() && <span aria-hidden className="ml-1 text-brass">●</span>}
              </button>
            ))}
          </div>
          <div>
            <label className={label} htmlFor="as-title">{t["tl.name"].replace("{lang}", LANG_NAMES[tab])}</label>
            <input id="as-title" className={field} value={title[tab]} maxLength={200} onChange={(e) => setTitle({ ...title, [tab]: e.target.value })} />
          </div>
          <div>
            <label className={label} htmlFor="as-desc">{t["tl.desc"].replace("{lang}", LANG_NAMES[tab])}</label>
            <textarea id="as-desc" className={field + " min-h-[7rem] font-body"} value={desc[tab]} maxLength={2000} onChange={(e) => setDesc({ ...desc, [tab]: e.target.value })} />
          </div>
          <p className="text-xs italic text-umber">{t["tl.fallbackNote"]}</p>

          {error && <p className="text-sm text-red-800">{error}</p>}
          <div className="flex flex-wrap items-center gap-3 border-t border-umber/40 pt-3">
            {editing && (
              <button type="button" className="text-btn text-btn-danger" disabled={busy} onClick={remove}>
                {t["tl.delete"]}
              </button>
            )}
            <span className="flex-1" />
            <button type="button" className="text-btn text-btn-muted" onClick={() => dlg.current?.close()}>{t["tl.cancel"]}</button>
            <button type="submit" className="text-btn" disabled={busy}>{busy ? t["tl.saving"] : t["tl.save"]}</button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
