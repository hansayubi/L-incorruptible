import { useState, type ReactNode } from "react";
import { Link } from "react-router";
import { greetOnce } from "@/lib/bismillah";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { getHolidays, getPublications } from "@/lib/content";
import { formatIssueDate, issueLabel, latestIssue } from "@/lib/changelog";
import { DICT, LANG_HTML, pick, type DictKey, type Lang } from "@/lib/i18n";
import { useServerNow, wibDate } from "@/lib/server-time";
import { AR_MONTHS, ISLAMIC_EVENTS, arDate, arNum, islamicEventsBetween, nextOccurrence, toHijri } from "@/lib/hijri";
import { maghrib, wibHm } from "@/lib/prayer";
import { PrayerTimesCard } from "@/components/PrayerTimesCard";
import type { Article } from "@/lib/types";
import { useCardsHidden } from "@/lib/display-settings";

// Kertas (widget) di margin: Publikasi Terbaru · Surat Pengumuman · Waktu Sholat (PrayerTimesCard.tsx).
// Kolom margin kanan halaman depan (DI LUAR lembar koran), ikut ter-scroll bersama halaman (bukan melayang):
//  1. "Publikasi Terbaru" — tulisan sendiri (articles.json, kind "own" + category + date), per kategori, terbaru di atas.
//  2. "Surat Pengumuman" — tiga kategori, ganti dengan panah ‹ ›, swipe, atau tombol panah keyboard:
//     Acara (hari libur & perayaan bulan ini, WIB, content/holidays.json dari scripts/fetch-holidays.mjs; kosong → acara berikutnya),
//     Catatan Edisi (patch note edisi terbaru, changelog.json), Kabar Terbitan (tulisan sendiri yang terbit bulan ini / terakhir).
// Layar ≥ 106rem: kartu mengisi margin kanan, jarak kiri (ke koran) = jarak kanan (ke tepi layar).
// md–106rem: tab vertikal di tepi kanan atas halaman, klik = buka/tutup. Mobile: tidak tampil.

const CATEGORIES: { id: NonNullable<Article["category"]>; key: DictKey }[] = [
  { id: "journal", key: "pubs.journal" },
  { id: "opinion", key: "pubs.opinion" },
  { id: "research", key: "pubs.research" },
];

const fmt = (iso: string, lang: Lang, opts: Intl.DateTimeFormatOptions) =>
  // tanpa jam, zona UTC → hasil sama di server & browser
  new Intl.DateTimeFormat(LANG_HTML[lang], { ...opts, timeZone: "UTC" }).format(new Date(iso + "T00:00:00Z"));

function Card({ kicker, title, titleTo, children }: { kicker: DictKey; title: DictKey; titleTo?: string; children: ReactNode }) {
  return (
    // Kertas berasio A4 (210 × 297); kepala tetap, isi yang tak muat digulir di dalam kartu.
    <div className="paper-card aspect-[210/297] flex flex-col border border-ink shadow-[4px_4px_0_rgb(31_30_24_/_0.15)] p-4 sm:p-5">
      <div className="shrink-0 border-y-[3px] border-double border-ink py-1.5 text-center">
        <p className="kicker !text-[0.62rem]"><T k={kicker} /></p>
        <p className="font-display font-black text-xl leading-tight">
          {titleTo ? (
            <Link to={titleTo} onClick={titleTo === "/quran" ? greetOnce : undefined} className="no-underline text-ink hover:text-brass hover:underline decoration-1 underline-offset-4">
              <T k={title} /> <span aria-hidden className="text-brass">›</span>
            </Link>
          ) : (
            <T k={title} />
          )}
        </p>
      </div>
      <div className="paper-scroll mt-3 min-h-0 flex-1 overflow-y-auto pr-1.5">{children}</div>
    </div>
  );
}

function Publications() {
  const { lang } = useLang();
  const pubs = getPublications();
  return (
    <Card kicker="pubs.kicker" title="pubs.title">
      <div className="space-y-4">
        {CATEGORIES.map((c) => {
          const items = pubs.filter((a) => a.category === c.id);
          return (
            <section key={c.id}>
              <p className="font-display font-bold italic text-brass text-sm border-b border-fog pb-0.5 mb-2">
                <T k={c.key} />
              </p>
              {items.length === 0 ? (
                <p className="text-sm italic text-umber/80"><T k="pubs.soon" /></p>
              ) : (
                <ol className="space-y-3">
                  {items.map((a) => (
                    <li key={a.slug} className="leading-snug">
                      <Link
                        to={`/articles/${a.slug}`}
                        className="font-bold underline decoration-fog underline-offset-2 hover:text-brass hover:decoration-brass"
                      >
                        <L v={a.title} />
                      </Link>
                      {a.date && (
                        <p className="mt-0.5 text-[0.65rem] uppercase tracking-[0.14em] text-umber tabular-nums">
                          {fmt(a.date, lang, { day: "numeric", month: "short", year: "numeric" })}
                        </p>
                      )}
                    </li>
                  ))}
                </ol>
              )}
            </section>
          );
        })}
      </div>
    </Card>
  );
}

/** Tanggal hari ini menurut WIB sebagai "YYYY-MM" & "YYYY-MM-DD" (null sebelum jam siap / saat prerender). */
function useWibToday() {
  const now = useServerNow();
  const today = now != null ? wibDate(now) : null;
  // wibDate: bulan 0–11 → +1 untuk format YYYY-MM
  const ym = today ? `${today.y}-${String(today.m + 1).padStart(2, "0")}` : null;
  const iso = today ? `${ym}-${String(today.d).padStart(2, "0")}` : null;
  return { ym, iso };
}

/** Pembuka & penutup surat yang sama untuk semua kategori. */
function Letter({ children, source }: { children: ReactNode; source?: ReactNode }) {
  return (
    <div className="text-sm leading-relaxed">
      <p className="italic text-olive"><T k="notice.dear" /></p>
      {children}
      <p className="mt-3 text-right italic text-olive">— <T k="notice.sign" /></p>
      {source && <p className="mt-2 text-[0.62rem] italic text-umber/80">{source}</p>}
    </div>
  );
}

/** Kategori 1 — Acara: hari libur & perayaan bulan ini (kalender publik Hari Libur di Indonesia). */
function EventsNote() {
  const { lang } = useLang();
  const { ym, iso } = useWibToday();
  if (!ym || !iso) return <p className="text-sm italic text-umber">…</p>;
  const holidays = getHolidays();
  const month = holidays.filter((h) => h.date.startsWith(ym));
  const next = holidays.find((h) => h.date > iso && !h.date.startsWith(ym));
  return (
    <>
      <p className="mb-2 text-center font-display font-bold text-ink">{fmt(`${ym}-01`, lang, { month: "long", year: "numeric" })}</p>
      <Letter source={<T k="notice.source" />}>
        {month.length === 0 ? (
          <p className="mt-2 text-news [text-align-last:start]"><T k="notice.none" /></p>
        ) : (
          <>
            <p className="mt-2"><T k="notice.lead" /></p>
            <ul className="mt-2 space-y-2">
              {month.map((h) => (
                <li key={h.date + pick(h.title, "en")} className="flex gap-2.5">
                  <span className="w-7 shrink-0 text-right font-display font-black text-lg leading-none text-brass tabular-nums">
                    {Number(h.date.slice(8, 10))}
                  </span>
                  <span className={h.date < iso ? "text-umber/70" : ""}>
                    <L v={h.title} />
                    <span className="block text-[0.62rem] uppercase tracking-[0.14em] text-umber">
                      <T k={h.kind === "holiday" ? "notice.holiday" : "notice.observance"} />
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </>
        )}
        {next && (
          <p className="mt-3 pt-2 border-t border-fog text-[0.8rem]">
            <span className="kicker !text-[0.6rem]"><T k="notice.next" /></span>{" "}
            <span className="font-bold">{fmt(next.date, lang, { day: "numeric", month: "long" })}</span>
            {" · "}
            <L v={next.title} />
          </p>
        )}
      </Letter>
    </>
  );
}

/** Kategori 2 — Catatan Edisi: patch note edisi terbaru (content/changelog.json). */
function PatchNote() {
  const { lang } = useLang();
  const issue = latestIssue();
  if (!issue) return null;
  return (
    <>
      <p className="mb-2 text-center">
        <span className="font-display font-bold text-ink">{issueLabel(issue)}</span>
        <span className="block text-[0.62rem] uppercase tracking-[0.14em] text-umber">{formatIssueDate(issue.date, lang)}</span>
      </p>
      <Letter
        source={
          <Link to="/changelog" className="not-italic font-bold text-ink underline decoration-fog underline-offset-2 hover:text-brass">
            <T k="notice.allEditions" /> ›
          </Link>
        }
      >
        <p className="mt-2"><T k="notice.patchLead" /></p>
        <p className="mt-2 font-display font-bold leading-snug"><L v={issue.headline} /></p>
        <ul className="mt-2 space-y-2">
          {issue.items.map((it, i) => (
            <li key={i} className="flex gap-2 text-[0.82rem]">
              <span aria-hidden className="text-brass">✦</span>
              <span className="text-news [text-align-last:start]"><L v={it} /></span>
            </li>
          ))}
        </ul>
      </Letter>
    </>
  );
}

/** Kategori 3 — Kabar Terbitan: tulisan yang terbit bulan ini, atau yang terakhir terbit. */
function PublicationNote() {
  const { lang } = useLang();
  const { ym } = useWibToday();
  const pubs = getPublications();
  if (!ym) return <p className="text-sm italic text-umber">…</p>;
  const month = pubs.filter((a) => a.date?.startsWith(ym));
  const shown = month.length > 0 ? month : pubs.slice(0, 1);
  return (
    <>
      <p className="mb-2 text-center font-display font-bold text-ink">{fmt(`${ym}-01`, lang, { month: "long", year: "numeric" })}</p>
      <Letter>
        <p className="mt-2"><T k={month.length > 0 ? "notice.pubLead" : "notice.pubNone"} /></p>
        <ul className="mt-2 space-y-3">
          {shown.map((a) => (
            <li key={a.slug} className="leading-snug">
              <Link
                to={`/articles/${a.slug}`}
                className="font-bold underline decoration-fog underline-offset-2 hover:text-brass hover:decoration-brass"
              >
                <L v={a.title} />
              </Link>
              <span className="block mt-0.5 text-[0.62rem] uppercase tracking-[0.14em] text-umber">
                <T k={CATEGORIES.find((c) => c.id === a.category)?.key ?? "pubs.journal"} />
                {a.date && <> · {fmt(a.date, lang, { day: "numeric", month: "short", year: "numeric" })}</>}
              </span>
              {a.summary && (
                <span className="block mt-1 text-[0.8rem] text-olive text-news [text-align-last:start]">
                  <L v={a.summary} />
                </span>
              )}
            </li>
          ))}
        </ul>
      </Letter>
    </>
  );
}

/** Hitung mundur ke tengah malam WIB tanggal itu: "142 hari · 05:12:33". */
/** Hitung mundur ke waktu `target` (ms epoch): "81 hari · 05:12:33". */
function Countdown({ target, now }: { target: number; now: number }) {
  const ms = Math.max(0, target - now);
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / 86_400);
  const hh = String(Math.floor((s % 86_400) / 3600)).padStart(2, "0");
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return (
    <span className="tabular-nums">
      <span className="font-display font-black text-xl text-brass">{d}</span> <T k="notice.days" />
      <span className="ml-1.5 text-umber">
        {hh}:{mm}:{ss}
      </span>
    </span>
  );
}

/**
 * Kategori — Hari Besar Islam: Ramadan, Idul Fitri & Idul Adha SELALU dengan hitung mundur (sejauh apa pun),
 * lalu hari besar lain dalam 60 hari ke depan. Tanggal dari src/lib/hijri.ts (Umm al-Qura + penetapan resmi Indonesia).
 * Hari Hijriah dimulai saat MAGHRIB: hitung mundur menuju maghrib Cianjur sehari sebelum tanggal Masehinya
 * (src/lib/prayer.ts), dan sesudah maghrib tanggal Hijriah di kepala kartu sudah berganti ke hari berikutnya.
 */
function IslamicNote() {
  const { lang } = useLang();
  const now = useServerNow();
  if (now == null) return <p className="text-sm italic text-umber">…</p>;
  const w = wibDate(now);
  const today = Date.UTC(w.y, w.m, w.d);
  const DAY = 86_400_000;
  const maghribToday = maghrib(today);
  const evening = now >= maghribToday; // malam: hari Hijriah sudah berganti
  const h = toHijri(evening ? today + DAY : today);
  // kejadian berikutnya yang belum selesai (hari Hijriah-nya berakhir saat maghrib di tanggal Masehinya)
  const upcoming = (ev: (typeof ISLAMIC_EVENTS)[number]) => {
    const o = nextOccurrence(ev, today);
    return now >= maghrib(o.t) ? nextOccurrence(ev, today + DAY) : o;
  };
  const majors = ISLAMIC_EVENTS.filter((e) => e.major)
    .map(upcoming)
    .sort((a, b) => a.t - b.t);
  const soon = islamicEventsBetween(today, today + 60 * DAY).filter((o) => !o.ev.major);
  const fmtDate = (t: number) => fmt(new Date(t).toISOString().slice(0, 10), lang, { day: "numeric", month: "long", year: "numeric" });
  return (
    <>
      <p className="mb-2 text-center">
        <span lang="ar" dir="rtl" className="block font-arabic text-xl text-ink">
          {arDate(h)}
        </span>
        <span className="block text-[0.62rem] uppercase tracking-[0.14em] text-umber">
          {fmtDate(today)}
          {evening && (
            <>
              {" "}
              · <T k="notice.evening" />
            </>
          )}
        </span>
        <span className="block text-[0.62rem] uppercase tracking-[0.14em] text-umber">
          <T k="notice.maghrib" /> {wibHm(maghribToday)} WIB
        </span>
      </p>
      <Letter source={<T k="notice.hijriSource" />}>
        {h.m === 9 && (
          <p className="mt-2 border border-brass/60 bg-brass/10 px-2 py-1.5 text-center">
            <span lang="ar" dir="rtl" className="font-arabic text-lg">رَمَضَان مُبَارَك</span>
            <span className="block text-[0.7rem] text-olive">
              <T k="notice.ramadanDay" /> {h.d} · <span lang="ar" className="font-arabic">{arNum(h.d)} {AR_MONTHS[8]}</span>
            </span>
          </p>
        )}
        <ul className="mt-2 space-y-2.5">
          {majors.map((o) => (
            <li key={o.ev.id} className="border-b border-fog pb-2">
              <p className="flex items-baseline justify-between gap-2">
                <span className="font-bold">
                  <L v={o.ev.title} />
                </span>
                <span lang="ar" dir="rtl" className="font-arabic text-base text-brass">
                  {o.ev.ar}
                </span>
              </p>
              <p className="text-[0.62rem] uppercase tracking-[0.14em] text-umber">{fmtDate(o.t)}</p>
              <p className="mt-0.5">
                {now >= maghrib(o.t - DAY) ? (
                  <span className="font-display font-black text-brass">
                    <T k="notice.today" />
                  </span>
                ) : (
                  <Countdown target={maghrib(o.t - DAY)} now={now} />
                )}
              </p>
            </li>
          ))}
        </ul>
        {soon.length > 0 && (
          <>
            <p className="kicker !text-[0.6rem] mt-3">
              <T k="notice.islamicSoon" />
            </p>
            <ul className="mt-1 space-y-1.5 text-[0.82rem]">
              {soon.map((o) => {
                const n = Math.round((o.t - today) / DAY);
                return (
                  <li key={o.ev.id + o.t} className="flex gap-2">
                    <span className="w-10 shrink-0 text-right font-display font-black tabular-nums text-brass">
                      {n === 0 ? "•" : n}
                    </span>
                    <span>
                      <L v={o.ev.title} />
                      <span className="block text-[0.62rem] uppercase tracking-[0.14em] text-umber">
                        {n === 0 ? <T k="notice.today" /> : <>{fmtDate(o.t)} · {n} <T k="notice.daysLeft" /></>}
                      </span>
                    </span>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Letter>
    </>
  );
}

const NOTICE_TABS: { key: DictKey; Body: () => ReactNode }[] = [
  { key: "notice.cat.events", Body: EventsNote },
  { key: "notice.cat.islamic", Body: IslamicNote },
  { key: "notice.cat.patch", Body: PatchNote },
  { key: "notice.cat.pubs", Body: PublicationNote },
];

/** Surat Pengumuman: empat kategori (Acara · Hari Besar Islam · Catatan Edisi · Kabar Terbitan), ganti dengan panah ‹ ›, geser (swipe), atau tombol panah keyboard. */
function Announcements() {
  const { lang } = useLang();
  const [tab, setTab] = useState(0);
  const [startX, setStartX] = useState<number | null>(null);
  const go = (d: number) => setTab((t) => (t + d + NOTICE_TABS.length) % NOTICE_TABS.length);
  const { key, Body } = NOTICE_TABS[tab];
  const arrow =
    "grid size-7 shrink-0 place-items-center border border-ink/40 text-umber transition-colors hover:border-ink hover:bg-ink hover:text-paper";
  return (
    <Card kicker="notice.kicker" title="notice.title">
      <div
        className="touch-pan-y select-none"
        onPointerDown={(e) => setStartX(e.clientX)}
        onPointerUp={(e) => {
          if (startX != null && Math.abs(e.clientX - startX) > 40) go(e.clientX < startX ? 1 : -1);
          setStartX(null);
        }}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") go(-1);
          if (e.key === "ArrowRight") go(1);
        }}
      >
        <div className="flex items-center gap-2 border-b border-fog pb-2 mb-3">
          <button type="button" className={arrow} onClick={() => go(-1)} aria-label={DICT[lang]["notice.prev"]}>
            ‹
          </button>
          <div className="flex-1 text-center">
            <p className="font-display font-bold italic text-brass leading-tight"><T k={key} /></p>
            <p className="mt-1 flex justify-center gap-1.5" aria-hidden>
              {NOTICE_TABS.map((t, i) => (
                <span key={t.key} className={`size-1.5 rounded-full ${i === tab ? "bg-brass" : "bg-fog"}`} />
              ))}
            </p>
          </div>
          <button type="button" className={arrow} onClick={() => go(1)} aria-label={DICT[lang]["notice.nextTab"]}>
            ›
          </button>
        </div>
        <div aria-live="polite">
          <Body />
        </div>
      </div>
    </Card>
  );
}

export function LatestPublications() {
  const [open, setOpen] = useState(false);
  const hidden = useCardsHidden();
  const cards = (
    <div className="space-y-6">
      <Publications />
      <Announcements />
      <PrayerTimesCard Card={Card} />
    </div>
  );
  if (hidden) return null;
  return (
    <div data-snapshot-skip className="front-margin hidden md:block print:hidden">
      {/* Layar lebar: mengisi margin kanan, ikut ter-scroll */}
      <aside className="margin-wide absolute z-20 top-8">{cards}</aside>
      {/* Layar lebih sempit: tab di tepi kanan atas halaman, ikut ter-scroll */}
      <div className="margin-narrow absolute z-30 top-8 flex items-start">
        {open && <aside className="w-[18rem] mr-1">{cards}</aside>}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="border border-r-0 border-ink bg-paper px-1.5 py-3 text-[0.62rem] uppercase tracking-[0.2em] text-umber hover:text-ink [writing-mode:vertical-rl] rotate-180 shadow-[-2px_2px_0_rgb(31_30_24_/_0.12)]"
        >
          <T k="pubs.tab" />
        </button>
      </div>
    </div>
  );
}
