import { useEffect, useRef, useState } from "react";
import { L } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { adminApi } from "@/lib/admin-api";
import { DICT } from "@/lib/i18n";
import { kindOf } from "@/lib/timeline-levels";
import type { TimelineEntry } from "@/lib/types";

// Pop-up gulungan "Tandai terlaksana" (HANYA mode admin, di-lazy-load dari TimelinePage): Planning yang berhasil dilaksanakan
// → Volitional Event. Judul, cerita & level tetap (skala level sama: LEVELS); yang dipilih hanya TANGGAL terlaksana (default hari ini).
// Tanggal di tahun lain → catatan pindah tahun (server: POST /timeline/entry/update, sama seperti edit biasa).

/** Hari ini menurut jam laptop, YYYY-MM-DD. Aman: dialog ini hanya dibuka lewat klik (tidak pernah di-prerender). */
function today(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

type Props = { year: number; index: number; entry: TimelineEntry; onClose: () => void };

export default function FulfillScroll({ year, index, entry, onClose }: Props) {
  const { lang } = useLang();
  const t = DICT[lang];
  const dlg = useRef<HTMLDialogElement>(null);
  const [date, setDate] = useState(today);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    dlg.current?.showModal();
  }, []);

  async function fulfill() {
    if (!date) return setError(t["tl.fulfill.date"]);
    setBusy(true);
    setError("");
    const res = await adminApi
      .updateTimelineEntry({ year, index, title: entry.title, description: entry.description, level: entry.level, kind: "volitional", date })
      .catch((e: Error) => ({ ok: false, message: e.message }));
    setBusy(false);
    if (!res.ok) return setError(res.message);
    dlg.current?.close();
  }

  return (
    <dialog
      ref={dlg}
      className="scroll-dialog"
      onClose={onClose}
      onClick={(e) => e.target === dlg.current && dlg.current?.close()}
    >
      <div className="scroll-sheet">
        <form
          className="scroll-body space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void fulfill();
          }}
        >
          <div className="text-center">
            <p className="kicker">{t["tl.fulfill.title"]}</p>
            <h3 className="type-dialog font-display mt-1 break-words"><L v={entry.title} /></h3>
            <div className="rule-double mt-2 mx-auto max-w-[12rem]" />
          </div>

          <p className="text-sm italic text-olive">
            {t["tl.fulfill.note"]}{" "}
            <span className="not-italic">
              (<L v={kindOf("planning").name} /> → <L v={kindOf("volitional").name} />)
            </span>
          </p>

          <div>
            <label className="block text-xs uppercase tracking-[0.14em] text-umber mb-1" htmlFor="ff-date">{t["tl.fulfill.date"]}</label>
            <input
              id="ff-date"
              type="date"
              required
              className="w-full max-w-[12rem] border border-umber/60 bg-paper/70 px-2 py-1.5 text-base"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
            <p className="mt-1 text-xs italic text-umber">{t["tl.date.hint"]}</p>
          </div>

          {error && <p className="text-sm text-red-800">{error}</p>}
          <div className="flex flex-wrap items-center gap-3 border-t border-umber/40 pt-3">
            <span className="flex-1" />
            <button type="button" className="text-btn text-btn-muted" onClick={() => dlg.current?.close()}>{t["tl.cancel"]}</button>
            <button type="submit" className="text-btn" disabled={busy}>{busy ? t["tl.saving"] : t["tl.fulfill"]}</button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
