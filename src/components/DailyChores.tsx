import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { PaperCard } from "@/components/PaperCard";
import { adminApi } from "@/lib/admin-api";
import { greetOnce } from "@/lib/bismillah";
import { useCardsHidden } from "@/lib/display-settings";
import { PRAYERS, dayKey } from "@/lib/habit-store";
import { DAILY_AYAH_GOAL, ayahsReadOn, useQuranProgress } from "@/lib/quran-progress";
import { useServerNow, wibDate } from "@/lib/server-time";

// Widget "Daily Chores" di MARGIN KIRI halaman depan (HomePage.tsx; MODE ADMIN saja — isinya pribadi, tidak pernah online).
// Dua tugas harian tetap: (1) baca Al-Qur'an minimal 10 ayat (hitungan harian di quran-progress.ts), (2) sholat lima waktu penuh
// (Habit Tracker, private/habit-tracker.json). Di bawahnya "Kemajuan Terbaru": setiap centang topik Learning, bab Reading yang selesai
// dibaca/diberi intisari, dan tulisan baru Writing — dicatat server (server/activity.ts, private/activity.json).
// Format sama dengan kartu margin kanan: ≥ 106rem mengisi margin kiri; md–106rem = tab vertikal di tepi kiri; mobile tidak tampil.
type Ev = { ts: string; kind: "reading" | "learning" | "writing"; text: string };
const KIND_LABEL: Record<Ev["kind"], string> = { reading: "Reading", learning: "Learning", writing: "Writing" };
const PRAYER_GOAL = PRAYERS.length;
const REFRESH_MS = 30_000;

const pad = (n: number) => String(n).padStart(2, "0");
/** Kunci hari "YYYY-MM-DD" menurut WIB untuk waktu `t`. */
const wibKeyOf = (t: number) => {
  const { y, m, d } = wibDate(t);
  return `${y}-${pad(m + 1)}-${pad(d)}`;
};
const DATE_LONG = new Intl.DateTimeFormat("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Jakarta" });
const DATE_SHORT = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", timeZone: "UTC" });
const TIME = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Jakarta" });

/** Satu tugas harian: lingkaran centang, judul (tautan), bilah kemajuan, hitungan. */
function Chore({ done, title, count, goal, to, onClick, extra }: { done: boolean; title: string; count: number; goal: number; to: string; onClick?: () => void; extra?: ReactNode }) {
  const pct = Math.min(100, (count / goal) * 100);
  return (
    <li className="border-b border-ink/15 py-2.5 last:border-b-0">
      <Link to={to} onClick={onClick} className="group flex items-start gap-3 text-ink no-underline">
        <span
          aria-hidden
          className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full border-2 text-xs font-black ${
            done ? "border-brass bg-brass text-paper" : "border-ink text-transparent"
          }`}
        >
          ✓
        </span>
        <span className="min-w-0 flex-1">
          <span className={`block font-display font-bold leading-snug group-hover:text-brass ${done ? "line-through decoration-brass/60" : ""}`}>{title}</span>
          <span className="mt-1.5 block h-1 w-full bg-fog">
            <span className="block h-full bg-brass transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </span>
          {extra}
        </span>
        <span className="font-display text-sm tabular-nums text-umber">
          {count}/{goal}
        </span>
      </Link>
    </li>
  );
}

export default function DailyChores() {
  const hidden = useCardsHidden();
  const now = useServerNow();
  const qp = useQuranProgress();
  const [open, setOpen] = useState(false); // tab sempit (md – 106rem)
  const [prayerMap, setPrayerMap] = useState<Record<string, { s?: number[] }>>({});
  const [events, setEvents] = useState<Ev[]>([]);

  // Muat sholat (Habit Tracker) & kabar kemajuan: saat dibuka, tiap 30 dtk, dan saat jendela kembali aktif.
  useEffect(() => {
    let alive = true;
    const load = () => {
      adminApi
        .getHabits()
        .then((h) => alive && setPrayerMap(((h as { prayer?: Record<string, { s?: number[] }> }).prayer ?? {})))
        .catch(() => {});
      adminApi
        .getActivity()
        .then((e) => alive && setEvents(Array.isArray(e) ? e : []))
        .catch(() => {});
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    const onVisible = () => document.visibilityState === "visible" && load();
    window.addEventListener("focus", load);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      clearInterval(timer);
      window.removeEventListener("focus", load);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  if (hidden) return null;

  const todayKey = now ? wibKeyOf(now) : null;
  const habitKey = now ? dayKey(Date.UTC(wibDate(now).y, wibDate(now).m, wibDate(now).d)) : null;
  const ayat = todayKey ? ayahsReadOn(qp, todayKey) : 0;
  const prayerCodes = habitKey ? prayerMap[habitKey]?.s ?? [] : [];
  const prayed = PRAYERS.map((_, i) => (prayerCodes[i] ?? 0) >= 1 && (prayerCodes[i] ?? 0) <= 4); // terlaksana = kode 1–4
  const prayerCount = prayed.filter(Boolean).length;
  const quranDone = ayat >= DAILY_AYAH_GOAL;
  const prayerDone = prayerCount >= PRAYER_GOAL;

  // kabar kemajuan dikelompokkan per hari (terbaru dulu)
  const yesterdayKey = now ? wibKeyOf(now - 86_400_000) : null;
  const groups: { key: string; items: Ev[] }[] = [];
  for (const e of events) {
    const key = wibKeyOf(Date.parse(e.ts));
    const last = groups[groups.length - 1];
    if (last?.key === key) last.items.push(e);
    else groups.push({ key, items: [e] });
  }
  const dayLabel = (key: string) =>
    key === todayKey ? "Hari ini" : key === yesterdayKey ? "Kemarin" : DATE_SHORT.format(new Date(key + "T00:00:00Z"));

  const card = (
    <PaperCard kicker={now ? DATE_LONG.format(now) : "Hari ini"} title="Daily Chores">
      <ul>
        <Chore
          done={quranDone}
          title={`Baca Qur’an minimal ${DAILY_AYAH_GOAL} ayat`}
          count={Math.min(ayat, DAILY_AYAH_GOAL)}
          goal={DAILY_AYAH_GOAL}
          to="/quran"
          onClick={greetOnce}
        />
        <Chore
          done={prayerDone}
          title="Sholat 5 waktu penuh"
          count={prayerCount}
          goal={PRAYER_GOAL}
          to="/habits#prayer"
          extra={
            <span className="mt-1.5 flex justify-between text-[0.6rem] uppercase tracking-wider text-umber">
              {PRAYERS.map((p, i) => (
                <span key={p} className="flex flex-col items-center gap-0.5">
                  <span aria-hidden className={`size-2 rounded-full border ${prayed[i] ? "border-brass bg-brass" : "border-ink/50"}`} />
                  {p.slice(0, 3)}
                </span>
              ))}
            </span>
          }
        />
      </ul>
      {quranDone && prayerDone && <p className="mt-1 text-center text-sm italic text-brass">Semua tugas hari ini selesai.</p>}

      <div className="rule-thin my-3" />
      <p className="kicker !text-[0.62rem]">Kemajuan Terbaru</p>
      {groups.length ? (
        <div className="mt-1.5 space-y-3">
          {groups.map((g) => (
            <section key={g.key}>
              <p className="font-display text-xs font-bold uppercase tracking-wider text-umber">{dayLabel(g.key)}</p>
              <ul className="mt-1 space-y-1.5">
                {g.items.map((e, i) => (
                  <li key={g.key + i} className="text-sm leading-snug">
                    <span className="mr-1.5 border border-brass/60 px-1 text-[0.58rem] uppercase tracking-wider text-brass">{KIND_LABEL[e.kind]}</span>
                    {e.text}
                    <span className="ml-1 text-[0.65rem] tabular-nums text-umber">{TIME.format(Date.parse(e.ts))}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      ) : (
        <p className="mt-2 text-sm italic leading-snug text-umber">
          Belum ada kemajuan tercatat. Centang topik di Learning, tandai bab di Reading, atau tambah tulisan di Writing — semuanya akan muncul di sini.
        </p>
      )}
    </PaperCard>
  );

  return (
    <div data-snapshot-skip className="front-margin hidden print:hidden md:block">
      {/* Layar lebar: mengisi margin kiri, ikut ter-scroll */}
      <aside className="margin-left-wide absolute top-8 z-20">{card}</aside>
      {/* Layar lebih sempit: tab di tepi kiri halaman, ikut ter-scroll */}
      <div className="margin-narrow-left absolute top-8 z-30 flex items-start">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="border border-l-0 border-ink bg-paper px-1.5 py-3 text-[0.62rem] uppercase tracking-[0.2em] text-umber shadow-[2px_2px_0_rgb(31_30_24_/_0.12)] [writing-mode:vertical-rl] hover:text-ink"
        >
          Daily Chores
        </button>
        {open && <aside className="ml-1 w-[18rem]">{card}</aside>}
      </div>
    </div>
  );
}
