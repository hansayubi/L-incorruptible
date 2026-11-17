import { useState, useTransition } from "react";
import { formatDateId } from "@/lib/format";
import type { ActionResult, JournalEntry } from "@/lib/types";

type Draft = { id?: string; title: string; date: string; body: string };
const EMPTY: Draft = { title: "", date: "", body: "" };

type Props = {
  entries: JournalEntry[];
  onSave: (input: Draft) => Promise<ActionResult & { id?: string }>;
  onDelete: (id: string) => Promise<ActionResult>;
};

export function JournalApp({ entries, onSave, onDelete }: Props) {
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [status, setStatus] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  function open(entry: JournalEntry) {
    setDraft({ ...entry });
    setStatus(null);
  }

  function save() {
    startTransition(async () => {
      const result = await onSave(draft);
      setStatus(result);
      if (result.ok && result.id) setDraft((d) => ({ ...d, id: result.id }));
    });
  }

  function remove() {
    if (!draft.id || !confirm("Hapus jurnal ini? Tidak bisa dibatalkan.")) return;
    const id = draft.id;
    startTransition(async () => {
      const result = await onDelete(id);
      setStatus(result);
      if (result.ok) setDraft(EMPTY);
    });
  }

  return (
    <div className="grid gap-8 md:grid-cols-[260px_1fr]">
      <aside>
        <button
          type="button"
          className="btn btn-brass w-full justify-center mb-4"
          onClick={() => { setDraft(EMPTY); setStatus(null); }}
        >
          + Tulis jurnal baru
        </button>
        <ul className="divide-y divide-fog border-y border-ink">
          {entries.length === 0 && <li className="py-3 italic text-umber text-sm">Belum ada jurnal.</li>}
          {entries.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => open(e)}
                className={`w-full text-left py-3 px-2 hover:bg-fog/40 ${draft.id === e.id ? "bg-fog/60" : ""}`}
              >
                <p className="text-xs uppercase tracking-[0.15em] text-brass">{formatDateId(e.date)}</p>
                <p className="font-bold leading-snug">{e.title}</p>
              </button>
            </li>
          ))}
        </ul>
      </aside>

      <section className="bg-white/70 border border-fog p-5 sm:p-8">
        <div className="flex flex-wrap gap-3 mb-4">
          <input
            className="field flex-1 min-w-[12rem] font-display font-bold text-2xl"
            placeholder="Judul jurnal"
            value={draft.title}
            onChange={(e) => setDraft({ ...draft, title: e.target.value })}
          />
          <input
            type="date"
            className="field !w-auto"
            title="Kosongkan untuk tanggal hari ini"
            value={draft.date}
            onChange={(e) => setDraft({ ...draft, date: e.target.value })}
          />
        </div>
        <textarea
          className="field min-h-[22rem] text-[1.05rem] leading-relaxed"
          placeholder="Tulis apa saja di sini…"
          value={draft.body}
          onChange={(e) => setDraft({ ...draft, body: e.target.value })}
        />
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button type="button" className="btn btn-brass" onClick={save} disabled={pending}>
            {pending ? "Menyimpan…" : "Simpan"}
          </button>
          {draft.id && (
            <button type="button" className="btn" onClick={remove} disabled={pending}>
              Hapus
            </button>
          )}
          {!draft.date && <span className="text-xs italic text-umber">Tanggal kosong = hari ini.</span>}
          {status && (
            <span className={`text-sm ${status.ok ? "text-olive" : "text-red-800"}`}>{status.message}</span>
          )}
        </div>
      </section>
    </div>
  );
}
