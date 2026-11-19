import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";
import { adminApi } from "@/lib/admin-api";
import { describe, type AgendaItem } from "@/lib/agenda";
import type { CalendarStatus } from "@/lib/types";

// Tampilan agenda (acara Google Calendar & tugas Google Tasks) di CalendarPage + bilah status admin.
// Data hanya ada di mode admin (npm run dev); di website online agenda kosong dan bilah ini tidak dirender.

/** Satu baris agenda kecil (tampilan bulan / baris "seharian"). */
export function AgendaChip({ item, compact = false }: { item: AgendaItem; compact?: boolean }) {
  const isTask = item.kind === "task";
  return (
    <span
      title={describe(item)}
      dir={item.rtl ? "rtl" : undefined}
      lang={item.rtl ? "ar" : undefined}
      className={`block truncate leading-snug px-1 py-px ${item.rtl ? "font-arabic text-[0.85rem]" : "text-[0.7rem]"} ${
        isTask
          ? `text-olive ${item.done ? "line-through opacity-60" : ""}`
          : item.tone === "minor"
            ? "bg-brass/10 border-r-2 border-brass text-ink"
            : item.allDay
              ? "bg-brass text-paper"
              : "bg-brass/10 border-l-2 border-brass text-ink"
      }`}
    >
      {isTask ? (item.done ? "☑ " : "☐ ") : ""}
      {!compact && item.time ? <span className="tabular-nums text-umber mr-1">{item.time.split("–")[0]}</span> : null}
      {item.title}
    </span>
  );
}

/** Blok acara berjam di kolom waktu (minggu / 3 hari / hari). */
export function AgendaBlock({ item, top, height, left, width }: { item: AgendaItem; top: number; height: number; left: string; width: string }) {
  return (
    <div
      title={describe(item)}
      className="absolute overflow-hidden border border-brass/60 border-l-[3px] border-l-brass bg-[#f3ead9] px-1.5 py-0.5 text-[0.7rem] leading-tight shadow-[1px_1px_0_rgb(31_30_24/0.15)]"
      style={{ top, height, left, width }}
    >
      <p className="font-bold truncate">{item.title}</p>
      {height > 30 && <p className="tabular-nums text-umber truncate">{item.time}</p>}
      {height > 46 && item.location && <p className="italic text-umber truncate">{item.location}</p>}
    </div>
  );
}

/** Bilah status sambungan Google (mode admin saja — teks admin berbahasa Indonesia). */
export function AdminCalendarBar({ loading, errors, count, onReload }: { loading: boolean; errors: string[]; count: number; onReload: () => void }) {
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [params, setParams] = useSearchParams();
  const connected = params.get("google") === "connected";
  const oauthError = params.get("google_error");

  useEffect(() => {
    adminApi.calendarStatus().then(setStatus, () => setStatus(null));
  }, [connected]);

  return (
    <div className="mb-5 border border-dashed border-brass bg-brass/5 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <span className="kicker !text-[0.62rem]">✶ Admin · Google</span>
        <span>
          Kalender (iCal):{" "}
          <b>{status ? (status.icalCount ? `${status.icalCount} tersambung` : "belum diisi") : "…"}</b>
        </span>
        <span>
          Tasks:{" "}
          {status?.tasksConnected ? (
            <b>tersambung</b>
          ) : status?.oauthConfigured ? (
            <a href={adminApi.googleAuthHref} className="font-bold text-brass underline underline-offset-2">
              Hubungkan Google Tasks
            </a>
          ) : (
            <b>belum diatur</b>
          )}
        </span>
        <span className="text-umber">{loading ? "Memuat…" : `${count} item di tampilan ini`}</span>
        <button type="button" onClick={onReload} className="ml-auto text-xs uppercase tracking-[0.15em] text-umber hover:text-ink">
          ↻ Muat ulang
        </button>
      </div>
      {status && !status.icalCount && !status.oauthConfigured && (
        <p className="mt-1 text-xs italic text-umber">
          Isi <code>private/google.json</code> (alamat iCal rahasia & client OAuth) — panduan ada di CLAUDE.md, bagian Kalender.
        </p>
      )}
      {connected && (
        <p className="mt-1 text-xs text-moss">
          Google Tasks berhasil dihubungkan.{" "}
          <button type="button" className="underline" onClick={() => setParams({})}>
            Tutup
          </button>
        </p>
      )}
      {(oauthError || errors.length > 0) && (
        <ul className="mt-1 text-xs text-[#9b2c1f]">
          {oauthError && <li>{oauthError}</li>}
          {errors.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
