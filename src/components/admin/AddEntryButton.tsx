import { useRef, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import { LANGS, LANG_NAMES, LANG_SHORT, type Lang } from "@/lib/i18n";

// Tombol "+ Tambah" di samping judul bagian (halaman Reading & Writing) — HANYA mode admin (dev).
// Dipasang lewat lazy import yang dijaga import.meta.env.DEV di HobbyPage → terbuang dari bundle online.
// Pop-up: judul, penulis, tahun, (sumber), isi teks 5 tab bahasa → POST /api/admin/entry
// (server/public-content.ts membuat artikel + baris daftar; ikut tombol Publish).

const field = "w-full border border-ink bg-paper px-2 py-1.5 text-base";
const label = "block text-xs uppercase tracking-[0.14em] text-umber mb-1";

export default function AddEntryButton({ hobby, section }: { hobby: string; section: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const own = hobby === "writing";
  const [title, setTitle] = useState("");
  const [author, setAuthor] = useState("");
  const [year, setYear] = useState("");
  const [source, setSource] = useState("");
  const [sourceLang, setSourceLang] = useState<Lang>(own ? "id" : "en");
  const [tab, setTab] = useState<Lang>(own ? "id" : "en");
  const [text, setText] = useState<Record<Lang, string>>({ en: "", id: "", fr: "", ja: "", shk: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");

  const reset = () => {
    setTitle("");
    setAuthor("");
    setYear("");
    setSource("");
    setText({ en: "", id: "", fr: "", ja: "", shk: "" });
    setError("");
  };

  async function save() {
    setBusy(true);
    setError("");
    const res = await adminApi.addEntry({
      hobby,
      section,
      title,
      author,
      year: year ? Number(year) : undefined,
      source: source || undefined,
      sourceLang,
      text,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setDone(res.message);
    reset();
    dlg.current?.close();
  }

  return (
    <>
      <div className="flex items-center gap-3 shrink-0">
        {done && <span className="text-xs text-olive italic">{done}</span>}
        <button
          type="button"
          className="btn btn-brass"
          onClick={() => {
            setDone("");
            dlg.current?.showModal();
          }}
        >
          + Tambah
        </button>
      </div>

      <dialog
        ref={dlg}
        className="m-auto w-[min(44rem,94vw)] max-h-[92vh] overflow-y-auto border-2 border-ink bg-paper text-ink p-5 backdrop:bg-black/50"
        onClick={(e) => e.target === dlg.current && dlg.current?.close()}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void save();
          }}
          className="space-y-4"
        >
          <div className="flex items-center justify-between border-b border-ink pb-2">
            <h3 className="font-display font-black text-xl">Tambah ke “{section}”</h3>
            <button type="button" aria-label="Tutup" className="text-2xl leading-none px-2" onClick={() => dlg.current?.close()}>
              ×
            </button>
          </div>

          <div>
            <label className={label} htmlFor="ae-title">Judul</label>
            <input id="ae-title" className={field} value={title} onChange={(e) => setTitle(e.target.value)} required maxLength={200} />
          </div>
          <div className="grid gap-4 sm:grid-cols-[1fr_8rem]">
            <div>
              <label className={label} htmlFor="ae-author">Penulis</label>
              <input id="ae-author" className={field} value={author} onChange={(e) => setAuthor(e.target.value)} required maxLength={200} />
            </div>
            <div>
              <label className={label} htmlFor="ae-year">Tahun rilis</label>
              <input id="ae-year" className={field} type="number" min={1} max={2200} value={year} onChange={(e) => setYear(e.target.value)} />
            </div>
          </div>
          {!own && (
            <div>
              <label className={label} htmlFor="ae-src">Sumber (URL) — wajib untuk tulisan orang lain</label>
              <input id="ae-src" className={field} type="url" placeholder="https://…" value={source} onChange={(e) => setSource(e.target.value)} required />
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-end justify-between gap-2">
              <span className={label + " mb-0"}>Isi teks (per bahasa)</span>
              <label className="text-xs text-umber">
                Bahasa asli{" "}
                <select className="border border-ink bg-paper px-1 py-0.5" value={sourceLang} onChange={(e) => setSourceLang(e.target.value as Lang)}>
                  {LANGS.map((l) => (
                    <option key={l} value={l}>{LANG_NAMES[l]}</option>
                  ))}
                </select>
              </label>
            </div>
            <div role="tablist" className="mt-1 flex flex-wrap gap-1">
              {LANGS.map((l) => (
                <button
                  key={l}
                  type="button"
                  role="tab"
                  aria-selected={tab === l}
                  onClick={() => setTab(l)}
                  className={`border border-ink px-3 py-1 text-sm ${tab === l ? "bg-ink text-paper" : "hover:bg-fog/40"}`}
                >
                  {LANG_SHORT[l]}
                  {text[l].trim() && <span aria-hidden className="ml-1 text-brass">●</span>}
                </button>
              ))}
            </div>
            <textarea
              className={field + " mt-1 min-h-[14rem] font-body"}
              value={text[tab]}
              onChange={(e) => setText({ ...text, [tab]: e.target.value })}
              placeholder={`Teks dalam ${LANG_NAMES[tab]}. Pisahkan paragraf dengan satu baris kosong. Bahasa yang dikosongkan akan memakai teks bahasa lain.`}
            />
          </div>

          {error && <p className="text-sm text-red-800">{error}</p>}
          <div className="flex justify-end gap-3 border-t border-fog pt-3">
            <button type="button" className="btn" onClick={() => dlg.current?.close()}>Batal</button>
            <button type="submit" className="btn btn-brass" disabled={busy}>{busy ? "Menyimpan…" : "Simpan"}</button>
          </div>
        </form>
      </dialog>
    </>
  );
}
