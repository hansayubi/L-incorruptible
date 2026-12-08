import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { Link } from "@/components/SiteLink";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { isAdmin } from "@/lib/admin";
import { adminApi } from "@/lib/admin-api";
import { getBook, getBookNotes } from "@/lib/content";
import { DEFAULT_LANG, DICT, pick } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import NotFoundPage from "@/pages/NotFoundPage";

// /books/:slug — dibuka dari tiap buku di rak (Reading → The Bookshelf). Daftar bab (jumlah dari `chapters` di hobbies.json;
// judul bab tidak dikarang → "Bab n"), tanda sudah dibaca, dan intisari per bab. Data: content/reading-notes.json (publik).
// Mode admin (npm run dev): tanda & intisari bisa diedit, disimpan lewat API admin lalu ikut Publish. Pengunjung online hanya membaca.

export default function BookPage() {
  const { slug } = useParams();
  const book = getBook(slug);
  return book ? <BookView key={book.slug} slug={book.slug} /> : <NotFoundPage />;
}

type Save = "idle" | "saving" | "saved" | "error";

function BookView({ slug }: { slug: string }) {
  const book = getBook(slug)!;
  const { entry } = book;
  const total = entry.chapters ?? 0;
  usePageTitle(pick(entry.title, DEFAULT_LANG));
  const { lang } = useLang();
  const t = DICT[lang];

  const saved = getBookNotes(slug);
  const [read, setRead] = useState<number[]>(saved.read);
  const [notes, setNotes] = useState<Record<string, string>>(saved.notes);
  const [status, setStatus] = useState<Save>("idle");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const latest = useRef({ read: saved.read, notes: saved.notes });
  useEffect(() => () => clearTimeout(timer.current), []);

  const persist = (delay: number) => {
    if (!isAdmin) return;
    clearTimeout(timer.current);
    setStatus("saving");
    timer.current = setTimeout(async () => {
      const res = await adminApi.saveReading(slug, latest.current);
      setStatus(res.ok ? "saved" : "error");
    }, delay);
  };

  const toggle = (n: number) => {
    const next = read.includes(n) ? read.filter((x) => x !== n) : [...read, n].sort((a, b) => a - b);
    latest.current = { ...latest.current, read: next };
    setRead(next);
    persist(0);
  };
  const edit = (n: number, value: string) => {
    const next = { ...notes, [n]: value };
    latest.current = { ...latest.current, notes: next };
    setNotes(next);
    persist(700);
  };

  const done = read.length;
  const pct = total ? Math.round((done / total) * 100) : 0;
  const chapterLabel = (n: number) => t["book.chapter"].replace("{n}", String(n));

  return (
    <article>
      <header className="mb-8">
        <p className="kicker text-center">
          <Link to="/hobbies/reading" className="no-underline hover:underline">
            ← <T k="book.back" />
          </Link>
        </p>
        <div className="mt-5 flex flex-col items-center gap-5 sm:flex-row sm:items-start">
          {entry.cover && (
            <div className="w-36 shrink-0 border border-ink bg-paper p-1 shadow-[3px_3px_0_var(--color-fog)]">
              <img src={entry.cover} alt={pick(entry.title, DEFAULT_LANG)} className="block w-full aspect-[2/3] object-contain" />
            </div>
          )}
          <div className="min-w-0 flex-1 text-center sm:text-left">
            <h1 className="type-book-title font-display">
              <L v={entry.title} />
            </h1>
            {entry.note && (
              <p className="italic text-umber mt-1">
                <L v={entry.note} />
              </p>
            )}
            {entry.author && <p className="text-olive mt-1">{entry.author}</p>}
            <div className="mt-4 max-w-sm mx-auto sm:mx-0">
              <div
                role="progressbar"
                aria-label={t["hobby.progress"]}
                aria-valuemin={0}
                aria-valuemax={total}
                aria-valuenow={done}
                className="h-1.5 bg-fog/60 border border-ink/20"
              >
                <div className="h-full bg-brass" style={{ width: `${pct}%` }} />
              </div>
              <p className="mt-1 flex justify-between text-[0.7rem] uppercase tracking-[0.12em] text-umber tabular-nums">
                <span>
                  {done} / {total} {t["hobby.chapters"]}
                </span>
                <span className={done === total ? "text-brass" : ""}>{done === total ? t["hobby.finished"] : `${pct}%`}</span>
              </p>
            </div>
          </div>
        </div>
        <div className="rule-double mt-6" />
        {isAdmin && (
          <p className="mt-3 text-xs italic text-umber leading-relaxed">
            Mode admin: klik lingkaran untuk menandai bab sudah dibaca, klik barisnya untuk menulis intisari. Tersimpan otomatis ke
            content/reading-notes.json; klik Publish agar tampil online.{" "}
            <span className={status === "error" ? "text-red-700 not-italic" : "not-italic text-brass"}>
              {status === "saving" ? "Menyimpan…" : status === "saved" ? "Tersimpan ✓" : status === "error" ? "Gagal menyimpan" : ""}
            </span>
          </p>
        )}
      </header>

      <ol className="max-w-3xl mx-auto">
        {Array.from({ length: total }, (_, i) => i + 1).map((n) => {
          const isRead = read.includes(n);
          const note = notes[n]?.trim();
          const mark = isAdmin ? (
            <button
              type="button"
              aria-pressed={isRead}
              aria-label={`${chapterLabel(n)}: ${t["book.read"]}`}
              onClick={(ev) => {
                ev.preventDefault(); // di dalam <summary>: jangan ikut membuka/menutup catatan
                toggle(n);
              }}
              className={`grid size-6 shrink-0 place-items-center rounded-full border text-xs transition-colors ${
                isRead ? "border-brass bg-brass text-paper" : "border-ink/40 text-transparent hover:border-brass hover:text-brass/60"
              }`}
            >
              ✓
            </button>
          ) : (
            <span
              aria-label={isRead ? t["book.read"] : undefined}
              className={`grid size-6 shrink-0 place-items-center rounded-full border text-xs ${
                isRead ? "border-brass bg-brass text-paper" : "border-fog text-transparent"
              }`}
            >
              ✓
            </span>
          );
          const head = (
            <>
              {mark}
              <span className={`font-display font-bold ${isRead ? "" : "text-umber"}`}>{chapterLabel(n)}</span>
              {note && (
                <span className="ml-auto text-[0.65rem] uppercase tracking-[0.14em] text-brass">
                  <T k="book.notes" />
                </span>
              )}
            </>
          );
          // pengunjung: baris hanya bisa dibuka bila ada intisari; admin: selalu (untuk menulis)
          if (!isAdmin && !note) {
            return (
              <li key={n} className="flex items-center gap-3 border-b border-fog py-2.5">
                {head}
              </li>
            );
          }
          return (
            <li key={n} className="border-b border-fog">
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3 py-2.5 [&::-webkit-details-marker]:hidden">
                  {head}
                  <span aria-hidden className={`${note ? "" : "ml-auto"} text-brass transition-transform group-open:rotate-90`}>
                    ›
                  </span>
                </summary>
                <div className="pb-4 pl-9">
                  {isAdmin ? (
                    <textarea
                      value={notes[n] ?? ""}
                      onChange={(ev) => edit(n, ev.target.value)}
                      rows={5}
                      placeholder="Intisari bab ini: apa yang kamu tangkap?"
                      className="w-full border border-ink/50 bg-transparent p-2 leading-relaxed focus:outline-none focus:bg-brass/10"
                    />
                  ) : (
                    <p className="whitespace-pre-line leading-relaxed">{note}</p>
                  )}
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </article>
  );
}
