import { lazy, Suspense, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import { EntryBody } from "@/components/Dispatch";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import {
  bookChaptersRead,
  bookSlug,
  getFamilyPage,
  getGroupPage,
  getHobbies,
  getHobby,
  getLearningPage,
  getLearningPages,
  getCertificatesPage,
  getHallOfFamePage,
  getPortfolio,
  getPortfolios,
} from "@/lib/content";
import { greetOnce } from "@/lib/bismillah";
import { toRoman } from "@/lib/format";
import { surahsDone, totalAyahsRead, TOTAL_AYAHS, useQuranProgress } from "@/lib/quran-progress";
import { DEFAULT_LANG, DICT, pick, type DictKey } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import type { Hobby, HobbyEntry, HobbySection } from "@/lib/types";
import NotFoundPage from "./NotFoundPage";

// Tombol "+ Tambah" (mode admin saja): di build online bernilai null → kode admin terbuang dari bundle.
const AddEntryButton = import.meta.env.DEV ? lazy(() => import("@/components/admin/AddEntryButton")) : null;
const ADDABLE = ["reading", "writing"];
const enHeading = (h: HobbySection["heading"]) => (typeof h === "string" ? h : (h.en ?? ""));

// Halaman hobi (/hobbies/:slug, content/hobbies.json) & halaman belajar (/learning/:slug, content/learning.json).
// Keduanya memakai kerangka TopicPage yang sama. Satu halaman bisa punya beberapa bagian.
// layout "roadmap" → tahapan belajar berstatus + bar progres keseluruhan
// layout "list"    → daftar bernomor Romawi (buku, tulisan, lagu); `expandable` → baris bisa diklik
//                    untuk membuka penjelasan (gaya Catatan Edisi)
// layout "gallery" → kisi foto berbingkai
// Selama `entries` kosong, tampil `placeholders` baris/bingkai "Segera diisi".
function EntryHead({ e }: { e: HobbyEntry }) {
  return (
    <div className="flex-1 min-w-0">
      <p className="font-display font-bold text-lg sm:text-xl leading-snug group-open:text-brass">
        {e.to ? (
          // entri dengan tautan (mis. Alayyubi Group → /alayyubi-group)
          <Link to={e.to} className="underline decoration-brass/40 decoration-1 underline-offset-4 hover:text-brass hover:decoration-brass">
            <L v={e.title} />
            <span aria-hidden className="ml-1 text-brass">›</span>
          </Link>
        ) : e.href ? (
          // situs luar → tab baru
          <a
            href={e.href}
            target="_blank"
            rel="noopener noreferrer"
            className="underline decoration-brass/40 decoration-1 underline-offset-4 hover:text-brass hover:decoration-brass"
          >
            <L v={e.title} />
            <span aria-hidden className="ml-1 text-brass">↗</span>
          </a>
        ) : (
          <L v={e.title} />
        )}
      </p>
      {e.note && (
        <p className="text-sm italic text-umber leading-snug mt-0.5">
          <L v={e.note} />
        </p>
      )}
    </div>
  );
}

/** Tombol "baca artikel penuh": ikon kertas dengan sudut terlipat, di samping ›. Klik tidak membuka/menutup baris. */
function ReadFull({ href }: { href: string }) {
  const { lang } = useLang();
  const label = DICT[lang]["reading.full"];
  const cls =
    "shrink-0 mt-0.5 grid size-7 place-items-center border border-transparent text-umber transition-colors hover:border-ink hover:text-brass";
  const icon = (
    <svg viewBox="0 0 24 24" aria-hidden className="size-[1.15rem]" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
      <path d="M6 2.75h8.5l4.5 4.5v14H6z" />
      <path d="M14.5 2.75v4.5H19" />
      <path d="M8.75 12h7.5M8.75 15h7.5M8.75 18h5" strokeLinecap="round" />
    </svg>
  );
  return href.startsWith("/") ? (
    <Link to={href} className={cls} title={label} aria-label={label} onClick={(ev) => ev.stopPropagation()}>
      {icon}
    </Link>
  ) : (
    <a href={href} target="_blank" rel="noopener noreferrer" className={cls} title={label} aria-label={label} onClick={(ev) => ev.stopPropagation()}>
      {icon}
    </a>
  );
}

/** Disclaimer untuk tulisan orang lain: bukan tulisan pemilik website, penulis & sumber aslinya. */
function Credit({ credit }: { credit: NonNullable<HobbyEntry["credit"]> }) {
  return (
    <aside className="mb-4 border-l-2 border-brass bg-fog/25 px-3 py-2 text-sm italic text-umber">
      <span className="not-italic font-bold text-ink"><T k="reading.notmine" /></span>{" "}
      {credit.summary && (
        <>
          <T k="reading.summaryBy" />{" "}
        </>
      )}
      <T k="reading.by" /> {credit.author}
      {credit.source && (
        <>
          {" · "}
          {credit.href ? (
            <a
              href={credit.href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-brass/40 underline-offset-4 hover:text-brass hover:decoration-brass"
            >
              {credit.source}
              <span aria-hidden className="ml-1 text-brass not-italic">↗</span>
            </a>
          ) : (
            credit.source
          )}
        </>
      )}
    </aside>
  );
}

/** Tautan di rincian entri: path "/..." = halaman website (›), selain itu situs luar di tab baru (↗). */
function EntryLinks({ links }: { links: NonNullable<HobbyEntry["links"]> }) {
  const cls = "font-bold underline decoration-brass/40 underline-offset-4 hover:text-brass hover:decoration-brass";
  return (
    <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm">
      {links.map((l) => (
        <li key={l.href}>
          {l.href.startsWith("/") ? (
            <Link to={l.href} className={cls}>
              <L v={l.label} />
              <span aria-hidden className="ml-1 text-brass">›</span>
            </Link>
          ) : (
            <a href={l.href} target="_blank" rel="noopener noreferrer" className={cls}>
              <L v={l.label} />
              <span aria-hidden className="ml-1 text-brass">↗</span>
            </a>
          )}
          {l.note && (
            <span className="ml-2 italic text-umber">
              <L v={l.note} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const NO = "w-14 sm:w-28 shrink-0 text-[0.68rem] uppercase tracking-[0.18em] text-brass";

function ListLayout({ section }: { section: HobbySection }) {
  const empty = section.entries.length === 0;
  const rows = empty ? Array.from({ length: section.placeholders ?? 3 }) : section.entries;
  return (
    <ol>
      {rows.map((_, i) => {
        const e = section.entries[i];
        if (e && section.expandable) {
          return (
            <li key={i} className="border-b border-fog">
              <details className="edition group">
                <summary className="flex items-start gap-3 sm:gap-5 py-3 px-1 cursor-pointer list-none select-none hover:bg-fog/25">
                  <span className={`${NO} pt-1.5`}>No. {toRoman(i + 1)}</span>
                  <EntryHead e={e} />
                  {e.read && <ReadFull href={e.read} />}
                  <span
                    aria-hidden
                    className="shrink-0 pt-1 font-display text-xl leading-none text-umber transition-transform duration-200 group-open:rotate-90"
                  >
                    ›
                  </span>
                </summary>
                <div className="pb-5 pl-1 sm:pl-[8.25rem] pr-1 sm:pr-10 max-w-[64rem]">
                  {e.credit && <Credit credit={e.credit} />}
                  <EntryBody body={e.body} points={e.points} />
                  {e.links && e.links.length > 0 && <EntryLinks links={e.links} />}
                </div>
              </details>
            </li>
          );
        }
        return (
          <li key={i} className="flex items-baseline gap-3 sm:gap-5 border-b border-fog py-3 px-1">
            <span className={NO}>No. {toRoman(i + 1)}</span>
            {e ? (
              <EntryHead e={e} />
            ) : (
              <p className="flex-1 border-b border-dashed border-fog italic text-umber/70 text-sm pb-0.5">
                <T k="hobby.soon" />
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const HATCH = {
  backgroundColor: "var(--color-fog)",
  backgroundImage:
    "repeating-linear-gradient(135deg, rgb(31 30 24 / 0.07) 0 1px, transparent 1px 6px)," +
    "radial-gradient(ellipse at center, transparent 45%, rgb(31 30 24 / 0.18))",
};

/** Daftar modul kursus di bawah sertifikat: lipatan "Materi (N)", dikelompokkan per topik. */
function Syllabus({ groups }: { groups: NonNullable<HobbyEntry["syllabus"]> }) {
  const n = groups.reduce((sum, g) => sum + g.items.length, 0);
  return (
    <details className="group mt-2 border-t border-fog pt-1.5 text-xs">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-umber hover:text-ink">
        <span className="kicker !text-[0.62rem]">
          <T k="certs.modules" /> ({n})
        </span>
        <span aria-hidden className="font-display text-base leading-none transition-transform group-open:rotate-90">
          ›
        </span>
      </summary>
      <div className="mt-2 space-y-2.5">
        {groups.map((g, i) => (
          <div key={i}>
            <p className="font-display font-bold italic text-brass">
              <L v={g.group} />
            </p>
            <ol className="mt-0.5 list-decimal pl-5 text-olive marker:text-umber/70">
              {g.items.map((it) => (
                <li key={it}>{it}</li>
              ))}
            </ol>
          </div>
        ))}
      </div>
    </details>
  );
}

function GalleryLayout({ section }: { section: HobbySection }) {
  const empty = section.entries.length === 0;
  const frames = empty ? Array.from({ length: section.placeholders ?? 6 }) : section.entries;
  return (
    <div className="grid items-start gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {frames.map((_, i) => {
        const e = section.entries[i];
        return (
          <figure key={i} className="break-inside-avoid">
            <div className="border border-ink p-1 bg-paper">
              {e?.src ? (
                <img
                  src={e.src}
                  alt={pick(e.title, DEFAULT_LANG)}
                  className={`block w-full ${section.fit === "natural" ? "h-auto" : `aspect-[4/3] ${section.fit === "contain" ? "object-contain bg-white" : "object-cover"}`}`}
                  loading="lazy"
                />
              ) : (
                <div
                  aria-hidden
                  className="aspect-[4/3] flex items-center justify-center"
                  style={HATCH}
                >
                  <span className="kicker !text-umber"><T k="home.photo.placeholder" /></span>
                </div>
              )}
            </div>
            <figcaption className="rule-thin mt-1.5 pt-1 text-xs italic text-umber leading-snug">
              <span className="not-italic text-brass">No. {toRoman(i + 1)}</span>
              {e ? (
                <>
                  {" — "}
                  <L v={e.title} />
                  {e.note && (
                    <>
                      {", "}
                      <L v={e.note} />
                    </>
                  )}
                </>
              ) : null}
            </figcaption>
            {e?.syllabus && <Syllabus groups={e.syllabus} />}
          </figure>
        );
      })}
    </div>
  );
}

// Progress baca per buku = bab dibaca / jumlah bab. `read` kosong → "— / N bab" dengan bar kosong.
function ReadingProgress({ read, total, unit }: { read?: number; total: number; unit?: string }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const done = read != null ? Math.min(Math.max(read, 0), total) : null;
  const pct = done != null ? Math.round((done / total) * 100) : 0;
  return (
    <div className="mt-2">
      <div
        role="progressbar"
        aria-label={t["hobby.progress"]}
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done ?? undefined}
        className="h-1.5 bg-fog/60 border border-ink/20"
      >
        <div className="h-full bg-brass" style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 flex justify-between text-[0.68rem] uppercase tracking-[0.12em] text-umber tabular-nums">
        <span>
          {done ?? "—"} / {total} {unit ?? t["hobby.chapters"]}
        </span>
        {done != null && <span className={done === total ? "text-brass" : ""}>{done === total ? t["hobby.finished"] : `${pct}%`}</span>}
      </p>
    </div>
  );
}

// Silsilah keluarga (layout "tree"): pohon atas → bawah dari id/parent. Garis penghubung = CSS (.ftree di globals.css).
function TreeNode({ e }: { e: HobbyEntry }) {
  return (
    <div
      className={`inline-block min-w-48 max-w-64 px-4 py-2.5 text-center bg-paper ${
        e.pending
          ? "border border-dashed border-umber/60 text-umber"
          : e.highlight
            ? "border-2 border-brass shadow-[3px_3px_0_var(--color-brass)]"
            : "border border-ink shadow-[3px_3px_0_var(--color-fog)]"
      }`}
    >
      <p className={`font-display font-bold leading-snug ${e.pending ? "italic font-normal" : ""}`}>
        {e.to ? (
          <Link to={e.to} className="underline decoration-brass/40 decoration-1 underline-offset-4 hover:text-brass">
            <L v={e.title} />
          </Link>
        ) : (
          <L v={e.title} />
        )}
      </p>
      {e.note && (
        <p className={`mt-0.5 text-[0.65rem] uppercase tracking-[0.15em] ${e.highlight ? "text-brass" : "text-umber"}`}>
          <L v={e.note} />
        </p>
      )}
      {/* keterangan tambahan (mis. untuk simpul yang belum ada) */}
      {e.body && (
        <p className="mt-1.5 pt-1.5 border-t border-dotted border-fog text-xs italic text-olive leading-snug">
          <L v={e.body} />
        </p>
      )}
    </div>
  );
}

function TreeLayout({ section }: { section: HobbySection }) {
  // pasangan (spouse) tidak masuk alur induk→anak; tampil di samping pasangannya
  const all = section.entries.filter((e) => !e.spouse);
  const spouses = section.entries.filter((e) => e.spouse);
  const ids = new Set(all.map((e) => e.id));
  const childrenOf = (id?: string) => all.filter((e) => e.parent === id && id != null);
  const roots = all.filter((e) => !e.parent || !ids.has(e.parent));
  const branch = (nodes: HobbyEntry[]) => (
    <ul>
      {nodes.map((e, i) => {
        const kids = childrenOf(e.id);
        const partner = spouses.find((s) => s.spouse === e.id);
        return (
          <li key={e.id ?? i}>
            {/* garis dari induk & ke anak tetap tepat di tengah simpul ini; pasangan "menggantung" di kanannya */}
            <div className="relative inline-block">
              <TreeNode e={e} />
              {partner && (
                // layar kecil: di bawah (garis ganda tegak); sm ke atas: di kanan (garis ganda datar)
                <div className="flex flex-col items-center sm:absolute sm:left-full sm:top-1/2 sm:-translate-y-1/2 sm:flex-row">
                  <span aria-hidden className="h-4 w-1.5 border-x border-ink sm:h-1.5 sm:w-8 sm:border-x-0 sm:border-y" />
                  <TreeNode e={partner} />
                </div>
              )}
            </div>
            {kids.length > 0 && branch(kids)}
          </li>
        );
      })}
    </ul>
  );
  return <div className="ftree mt-8 overflow-x-auto pb-2">{branch(roots)}</div>;
}

// Progres Al-Qur'an di rak buku (entri `live: "quran"`): bar = surat selesai / 114, di bawahnya ayat dibaca & jumlah khatam.
function QuranShelfProgress() {
  const { lang } = useLang();
  const t = DICT[lang];
  const p = useQuranProgress();
  const read = totalAyahsRead(p);
  return (
    <div>
      <ReadingProgress read={surahsDone(p)} total={114} unit={t["quran.surahUnit"]} />
      <p className="mt-0.5 flex justify-between text-[0.68rem] uppercase tracking-[0.12em] text-umber tabular-nums">
        <span>
          {read.toLocaleString("en-US")} / {TOTAL_AYAHS.toLocaleString("en-US")} {t["quran.versesRead"]}
        </span>
        <span className="text-brass">
          {t["quran.khatamDone"]}: {p.khatam} {t["quran.times"]}
        </span>
      </p>
    </div>
  );
}

// Rak buku: sampul berbingkai + judul, subjudul, penulis, progress bab. Tanpa sampul → bingkai arsir berisi judul.
function BooksLayout({ section }: { section: HobbySection }) {
  return (
    <ol className="grid gap-x-6 gap-y-8 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4">
      {section.entries.map((e, i) => (
        <li key={i} className="flex">
          <figure className={`flex flex-col w-full ${e.to || e.chapters ? "relative" : ""}`}>
            <div
              className={`border border-ink p-1 bg-paper shadow-[3px_3px_0_var(--color-fog)] ${e.to || e.chapters ? "transition-shadow hover:shadow-[3px_3px_0_var(--color-brass)]" : ""}`}
            >
              {e.cover ? (
                <img
                  src={e.cover}
                  alt={pick(e.title, DEFAULT_LANG)}
                  // contain: sampul berbeda proporsi tidak terpotong (sisa ruang = kertas)
                  className="block w-full aspect-[2/3] object-contain"
                  loading="lazy"
                />
              ) : e.live === "quran" ? (
                <div
                  aria-hidden
                  className="aspect-[2/3] flex flex-col items-center justify-center gap-3 px-3 text-center border border-brass/60"
                  style={HATCH}
                >
                  <span lang="ar" dir="rtl" className="font-arabic font-bold text-3xl leading-snug text-brass">
                    القرآن
                    <br />
                    الكريم
                  </span>
                </div>
              ) : (
                <div
                  aria-hidden
                  className="aspect-[2/3] flex flex-col items-center justify-center gap-2 px-3 text-center"
                  style={HATCH}
                >
                  <span className="font-display font-bold text-lg leading-tight text-ink/80">
                    <L v={e.title} />
                  </span>
                  <span className="kicker !text-umber !text-[0.6rem]"><T k="hobby.nocover" /></span>
                </div>
              )}
            </div>
            {/* flex-1 + progress mt-auto → bar sejajar di bawah, walau subjudul beda panjang */}
            <figcaption className="rule-thin mt-2 pt-1.5 flex-1 flex flex-col">
              <p className="text-[0.65rem] uppercase tracking-[0.18em] text-brass">No. {toRoman(i + 1)}</p>
              <p className="font-display font-bold text-base sm:text-lg leading-snug mt-0.5">
                {e.to || e.chapters ? (
                  <Link to={e.to ?? `/books/${bookSlug(e)}`} onClick={e.live === "quran" ? greetOnce : undefined} className="no-underline text-ink hover:text-brass hover:underline underline-offset-4 after:absolute after:inset-0">
                    <L v={e.title} /> <span aria-hidden className="text-brass">›</span>
                  </Link>
                ) : (
                  <L v={e.title} />
                )}
              </p>
              {e.note && (
                <p className="text-xs italic text-umber leading-snug mt-0.5">
                  <L v={e.note} />
                </p>
              )}
              {e.author && <p className="text-sm text-olive mt-1">{e.author}</p>}
              {e.live === "quran" ? (
                <div className="mt-auto">
                  <QuranShelfProgress />
                </div>
              ) : e.chapters ? (
                <div className="mt-auto">
                  <ReadingProgress read={bookChaptersRead(e)} total={e.chapters} />
                </div>
              ) : null}
            </figcaption>
          </figure>
        </li>
      ))}
    </ol>
  );
}

// Tahapan belajar (roadmap): ringkasan progres di atas, lalu tiap tahap = baris bisa diklik dengan
// penanda status (✓ selesai · ◐ sedang dipelajari · ○ direncanakan) yang tersambung garis vertikal.
const STATUS_KEY = { done: "learning.done", progress: "learning.progress", planned: "learning.planned" } as const;

function StatusMark({ status }: { status: NonNullable<HobbyEntry["status"]> }) {
  if (status === "done") {
    return (
      <span className="grid place-items-center size-6 rounded-full bg-brass text-paper text-xs ring-4 ring-paper">✓</span>
    );
  }
  if (status === "progress") {
    return (
      <span
        className="block size-6 rounded-full border-2 border-brass ring-4 ring-paper"
        style={{ background: "linear-gradient(90deg, var(--color-brass) 50%, var(--color-paper) 50%)" }}
      />
    );
  }
  return <span className="block size-6 rounded-full border-2 border-fog bg-paper ring-4 ring-paper" />;
}

/** Status tahap: dari checklist topik bila ada yang dicentang, selain itu dari `status` di JSON. */
function stageStatus(e: HobbyEntry): NonNullable<HobbyEntry["status"]> {
  const topics = e.topics ?? [];
  const checked = topics.filter((tp) => tp.done).length;
  if (topics.length > 0 && checked === topics.length) return "done";
  if (checked > 0) return "progress";
  return e.status ?? "planned";
}

// Checklist sub-topik tahap + sumber belajar yang direkomendasikan roadmap.sh.
function TopicChecklist({ topics }: { topics: NonNullable<HobbyEntry["topics"]> }) {
  const { lang } = useLang();
  const t = DICT[lang];
  return (
    <ul className="mt-4 space-y-3">
      {topics.map((tp, j) => (
        <li key={j} className="flex gap-3">
          <span
            aria-label={tp.done ? t["learning.done"] : t["learning.planned"]}
            className={`mt-0.5 grid place-items-center size-4 shrink-0 border text-[0.65rem] leading-none ${
              tp.done ? "bg-brass border-brass text-paper" : "border-ink/50 bg-paper"
            }`}
          >
            {tp.done ? "✓" : ""}
          </span>
          <div className="min-w-0">
            <p className={`font-bold leading-snug ${tp.done ? "text-umber line-through decoration-brass/60" : ""}`}>{tp.title}</p>
            {tp.resources && tp.resources.length > 0 && (
              <ul className="mt-1 space-y-0.5 text-sm text-olive">
                {tp.resources.map((r, k) => (
                  <li key={k} className="flex flex-wrap items-baseline gap-x-2">
                    <span className="text-[0.62rem] uppercase tracking-[0.15em] text-brass">{r.type}</span>
                    <span>{r.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </li>
      ))}
    </ul>
  );
}

function RoadmapLayout({ section }: { section: HobbySection }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const statuses = section.entries.map(stageStatus);
  const done = statuses.filter((s) => s === "done").length;
  const active = statuses.filter((s) => s === "progress").length;
  // Progres keseluruhan = topik yang dicentang / semua topik (tanpa topik: per tahap).
  const allTopics = section.entries.flatMap((e) => e.topics ?? []);
  const topicsDone = allTopics.filter((tp) => tp.done).length;
  const pct = allTopics.length
    ? Math.round((topicsDone / allTopics.length) * 100)
    : statuses.length
      ? Math.round((done / statuses.length) * 100)
      : 0;

  return (
    <div>
      <div className="py-4 border-b border-fog">
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 text-[0.7rem] uppercase tracking-[0.15em] text-umber tabular-nums">
          <span>
            {allTopics.length > 0 && (
              <>
                <span className="text-ink font-bold">{topicsDone} / {allTopics.length}</span> {t["learning.topicsDone"]}
                {" · "}
              </>
            )}
            <span className="text-ink font-bold">{done} / {statuses.length}</span> {t["learning.stagesDone"]}
            {active > 0 && (
              <>
                {" · "}
                <span className="text-brass">{active}</span> {t["learning.stagesActive"]}
              </>
            )}
          </span>
          <span>{pct}%</span>
        </div>
        <div
          role="progressbar"
          aria-label={t["hobby.progress"]}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="mt-2 h-2 bg-fog/60 border border-ink/20"
        >
          <div className="h-full bg-brass" style={{ width: `${pct}%` }} />
        </div>
      </div>

      <ol className="relative">
        {/* garis vertikal penghubung tahap */}
        <span aria-hidden className="absolute left-[calc(0.25rem+11px)] top-6 bottom-6 w-0.5 bg-fog" />
        {section.entries.map((e, i) => {
          const status = statuses[i];
          const topics = e.topics ?? [];
          const checked = topics.filter((tp) => tp.done).length;
          return (
            <li key={i} className="relative border-b border-fog">
              <details className="edition group">
                <summary className="flex items-start gap-3 sm:gap-5 py-4 px-1 cursor-pointer list-none select-none hover:bg-fog/25">
                  <span className="relative shrink-0 pt-0.5">
                    <StatusMark status={status} />
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-[0.65rem] uppercase tracking-[0.18em] text-brass">
                      No. {toRoman(i + 1)} · <span className={status === "planned" ? "text-umber" : ""}>{t[STATUS_KEY[status]]}</span>
                      {topics.length > 0 && (
                        <span className="text-umber tabular-nums">
                          {" · "}
                          {checked} / {topics.length} {t["learning.topics"]}
                        </span>
                      )}
                    </p>
                    <EntryHead e={e} />
                  </div>
                  <span
                    aria-hidden
                    className="shrink-0 pt-1 font-display text-xl leading-none text-umber transition-transform duration-200 group-open:rotate-90"
                  >
                    ›
                  </span>
                </summary>
                <div className="pb-5 pl-11 sm:pl-14 pr-1 sm:pr-10 max-w-[64rem]">
                  <EntryBody body={e.body} points={e.points} />
                  {topics.length > 0 && <TopicChecklist topics={topics} />}
                </div>
              </details>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export default function HobbyPage() {
  const { slug } = useParams();
  const hobby = getHobby(slug);
  return <TopicPage page={hobby} all={getHobbies()} base="/hobbies" kicker="home.hobbies.kicker" others="hobby.others" />;
}

/** /learning/:slug — halaman belajar (content/learning.json), mis. Data Science & HR Analytics. */
export function LearningPage() {
  const { slug } = useParams();
  const page = getLearningPage(slug);
  return (
    <TopicPage page={page} all={getLearningPages()} base="/learning" kicker="home.learning.kicker" others="learning.others" />
  );
}

/** /alayyubi-group — halaman khusus Alayyubi Group (content/alayyubi-group.json + usaha dari profile.json). */
export function GroupPage() {
  return <TopicPage page={getGroupPage()} all={[]} base="" kicker="group.kicker" others="hobby.others" />;
}

/** /alayyubi — halaman nama marga Alayyubi (content/alayyubi.json). */
export function FamilyPage() {
  return <TopicPage page={getFamilyPage()} all={[]} base="" kicker="family.kicker" others="hobby.others" />;
}

/** /hall-of-fame — sorotan pencapaian (content/hall-of-fame.json), dibuka dari bawah judul masthead. */
export function HallOfFamePage() {
  return <TopicPage page={getHallOfFamePage()} all={[]} base="" kicker="hof.kicker" others="hobby.others" />;
}

/** /certificates — ijazah & sertifikasi (content/certificates.json). */
export function CertificatesPage() {
  return <TopicPage page={getCertificatesPage()} all={[]} base="" kicker="certs.kicker" others="hobby.others" />;
}

/** /portfolio dan /portfolio/:slug — portofolio per bidang (content/portfolio.json), dengan tombol ganti bidang. */
export function PortfolioPage() {
  const { slug } = useParams();
  const page = getPortfolio(slug);
  return (
    <TopicPage
      page={page}
      all={[]}
      base="/portfolio"
      kicker="portfolio.kicker"
      others="hobby.others"
      tabPrefix="Portfolio"
      switcher={page && <PortfolioSwitcher current={page.slug} />}
    />
  );
}

function PortfolioSwitcher({ current }: { current: string }) {
  return (
    <nav aria-label="Portfolio" className="mt-5 flex flex-col items-center gap-2">
      <span className="kicker !text-[0.65rem]"><T k="portfolio.switch" /></span>
      <ul className="flex flex-wrap justify-center gap-2">
        {getPortfolios().map((p) => {
          const active = p.slug === current;
          return (
            <li key={p.slug}>
              <Link
                to={`/portfolio/${p.slug}`}
                aria-current={active ? "page" : undefined}
                className={
                  "inline-block border px-3 py-1 text-sm transition-colors " +
                  (active
                    ? "bg-ink text-paper border-ink"
                    : "border-olive hover:bg-ink hover:text-paper hover:border-ink")
                }
              >
                <L v={p.title} />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

// Kerangka halaman bersama untuk hobi, belajar, grup & marga: kepala, bagian-bagian, lalu tautan kembali & halaman lain.
function TopicPage({
  page: hobby,
  all,
  base,
  kicker,
  others: othersLabel,
  tabPrefix,
  switcher,
}: {
  page: Hobby | undefined;
  all: Hobby[];
  base: string;
  kicker: DictKey;
  others: DictKey;
  /** Awalan judul tab, mis. "Portfolio" → "Portfolio: HR Analytics". */
  tabPrefix?: string;
  /** Baris tombol di bawah kepala halaman (mis. ganti bidang portofolio). */
  switcher?: ReactNode;
}) {
  const name = hobby ? pick(hobby.title, DEFAULT_LANG) : undefined;
  usePageTitle(name ? (tabPrefix ? `${tabPrefix}: ${name}` : name) : "Not Found");
  if (!hobby) return <NotFoundPage />;
  const others = all.filter((h) => h.slug !== hobby.slug);

  return (
    <article>
      <header className="text-center mb-10">
        <p className="kicker"><T k={kicker} /></p>
        {hobby.emblem && (
          // lambang berbingkai di antara kicker dan judul
          <figure className="mx-auto mt-4 mb-2 w-40 sm:w-52">
            <div className="border border-ink p-1 bg-paper shadow-[3px_3px_0_var(--color-fog)]">
              <img src={hobby.emblem.src} alt={pick(hobby.emblem.caption, DEFAULT_LANG)} className="block w-full aspect-square" />
            </div>
            <figcaption className="mt-1.5 text-[0.65rem] uppercase tracking-[0.18em] text-umber">
              <L v={hobby.emblem.caption} />
            </figcaption>
          </figure>
        )}
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2">
          <L v={hobby.title} />
        </h1>
        <p className="italic text-olive mt-3"><L v={hobby.intro} /></p>
        {switcher}
        <div className="rule-double mt-6" />
      </header>

      <div className="space-y-14">
        {hobby.sections.map((section, si) => (
          <section key={si}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display font-black text-[clamp(1.75rem,5vw,2.75rem)] leading-tight">
                <L v={section.heading} />
              </h2>
              {AddEntryButton && section.layout === "list" && ADDABLE.includes(hobby.slug) && (
                <Suspense fallback={null}>
                  <AddEntryButton hobby={hobby.slug} section={enHeading(section.heading)} />
                </Suspense>
              )}
            </div>
            <div className="rule-thick mt-3" />
            {section.summary && (
              <div className="py-3 border-b border-ink">
                <p className="italic text-olive leading-relaxed text-news [text-align-last:start] max-w-[64rem]">
                  <L v={section.summary} />
                </p>
              </div>
            )}
            {section.layout === "gallery" ? (
              <div className="mt-6">
                <GalleryLayout section={section} />
              </div>
            ) : section.layout === "books" ? (
              <div className="mt-6">
                <BooksLayout section={section} />
              </div>
            ) : section.layout === "tree" ? (
              <TreeLayout section={section} />
            ) : section.layout === "roadmap" ? (
              <RoadmapLayout section={section} />
            ) : (
              <ListLayout section={section} />
            )}
          </section>
        ))}
      </div>

      <footer className="rule-double mt-12 pt-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <Link to="/" className="text-sm underline decoration-fog underline-offset-4 hover:text-brass hover:decoration-brass">
          <T k="hobby.back" />
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {others.length > 0 && <span className="kicker !text-[0.65rem] mr-1"><T k={othersLabel} /></span>}
          {others.map((h) => (
            <Link
              key={h.slug}
              to={`${base}/${h.slug}`}
              className="border border-olive px-2.5 py-0.5 text-sm transition-colors hover:bg-ink hover:text-paper hover:border-ink"
            >
              <L v={h.title} />
            </Link>
          ))}
        </div>
      </footer>
    </article>
  );
}
