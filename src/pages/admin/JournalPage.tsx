import { useCallback, useEffect, useState } from "react";
import { JournalApp } from "@/components/admin/JournalApp";
import { adminApi } from "@/lib/admin-api";
import { usePageTitle } from "@/lib/meta";
import type { JournalEntry } from "@/lib/types";

export default function JournalPage() {
  usePageTitle("Jurnal");
  const [entries, setEntries] = useState<JournalEntry[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(
    () => adminApi.getJournal().then(setEntries, (err: Error) => setError(err.message)),
    [],
  );

  useEffect(() => {
    reload();
  }, [reload]);

  const onSave: typeof adminApi.saveJournalEntry = async (input) => {
    const result = await adminApi.saveJournalEntry(input);
    if (result.ok) await reload();
    return result;
  };

  const onDelete: typeof adminApi.deleteJournalEntry = async (id) => {
    const result = await adminApi.deleteJournalEntry(id);
    if (result.ok) await reload();
    return result;
  };

  return (
    <div>
      <header className="mb-8">
        <p className="kicker">Privat · Hanya di laptop ini</p>
        <h1 className="font-display font-black text-4xl sm:text-5xl mt-1">Jurnal Pribadi</h1>
        <div className="rule-double mt-4" />
      </header>
      {entries ? (
        <JournalApp entries={entries} onSave={onSave} onDelete={onDelete} />
      ) : (
        <p className={error ? "text-red-800" : "italic text-umber"}>{error ?? "Memuat jurnal…"}</p>
      )}
    </div>
  );
}
