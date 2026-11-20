import { useEffect, useState, useSyncExternalStore } from "react";
import { MiniMonth, MonthView } from "@/components/calendar/month";
import PrayerInsights from "@/components/habits/PrayerInsights";
import RestraintInsights from "@/components/habits/RestraintInsights";
import { isAdmin } from "@/lib/admin";
import { adminApi } from "@/lib/admin-api";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { monthGrid, useSystem, utc } from "@/lib/calendar-system";
import { dayKey, emptyPrayerDay, applyServer, habits, PRAYER_STATUS, PRAYERS, prayerStats, RESTRAINT_STATUS, restraintStats, restraintStreaks, toCsv, type PrayerDay, type RestraintDay } from "@/lib/habit-store";
import { DICT, type DictKey } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import { OBLIGATORY, prayerTimes, wibHm } from "@/lib/prayer";
import { useServerNow, wibDate } from "@/lib/server-time";

// /habits — Habit Tracker. Dibuka dari Learning Path → Self-Development → Habit Tracker.
// Dua tab (hash URL, seperti /settings): Pelacak Sholat · Pelacak Pengendalian Diri (nama netral).
// Keduanya = kalender bulanan (komponen MonthView yang sama dengan /calendar); klik tanggal → laporan hari itu.
// Data per browser (src/lib/habit-store.ts), tidak pernah dikirim/dipublikasikan.

const TABS = [
  { v: "prayer", key: "habits.tab.prayer", title: "habits.prayer.title", note: "habits.prayer.note" },
  { v: "restraint", key: "habits.tab.restraint", title: "habits.restraint.title", note: "habits.restraint.note" },
] as const satisfies readonly { v: string; key: DictKey; title: DictKey; note: DictKey }[];
type Tab = (typeof TABS)[number]["v"];

const hashSubscribe = (l: () => void) => {
  window.addEventListener("hashchange", l);
  return () => window.removeEventListener("hashchange", l);
};
function useTab(): [Tab, (t: Tab) => void] {
  // snapshot server = "" → hidrasi aman, tab pertama dulu
  const hash = useSyncExternalStore(hashSubscribe, () => location.hash.slice(1), () => "");
  const tab = (TABS.find((x) => x.v === hash)?.v ?? "prayer") as Tab;
  const set = (t: Tab) => {
    history.replaceState(null, "", `#${t}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  };
  return [tab, set];
}

const field = "w-full border border-ink bg-paper px-2 py-1.5 text-base";

function Tracker({ tab }: { tab: Tab }) {
  const { lang } = useLang();
  const sys = useSystem("gregorian", lang);
  const now = useServerNow();
  const data = habits.use();
  const td = now != null ? wibDate(now) : null;
  const today = td ? utc(td.y, td.m, td.d) : null;
  const [anchorState, setAnchor] = useState<number | null>(null);
  const [selState, setSel] = useState<number | null>(null);
  const [view, setView] = useState<"month" | "year">("month");
  const [slipOpen, setSlipOpen] = useState(false);
  const anchor = anchorState ?? today;
  const sel = selState ?? today;

  if (anchor == null || today == null || sel == null) {
    return <div className="border border-dashed border-fog p-10 text-center italic text-umber/70">…</div>;
  }

  const key = dayKey(sel);
  const future = sel > today;
  const dueToday = PRAYERS.filter((_, i) => now != null && now >= prayerTimes(today)[OBLIGATORY[i]]).length;
  const prayerDay: PrayerDay = data.prayer[key] ?? emptyPrayerDay();
  // sholat sudah masuk waktunya? (hari lalu: semua; hari ini: menurut jadwal Cianjur; hari depan: belum)
  const times = prayerTimes(sel);
  const due = (i: number) => sel < today || (sel === today && now != null && now >= times[OBLIGATORY[i]]);
  const pending = PRAYERS.map((_, i) => i).filter((i) => due(i) && !prayerDay.s[i]);
  const restDay = data.restraint[key];

  // ringkasan
  let summary: React.ReactNode;
  if (tab === "prayer") {
    // seluruh hari dalam bulan yang ditampilkan: persentase = terlaksana ÷ SEMUA sholat bulan itu (bukan hanya yang sudah lewat)
    const days = monthGrid(sys, anchor).filter((d) => sys.ym(d).m === sys.ym(anchor).m && sys.ym(d).y === sys.ym(anchor).y);
    const done = days.reduce((n, d) => n + (data.prayer[dayKey(d)]?.s.filter((x) => x >= 1 && x <= 4).length ?? 0), 0);
    const total = days.length * PRAYERS.length;
    summary = (
      <>
        <T k="habits.monthDone" />: <b>{done}/{total}</b>
        {total > 0 && <> · {Math.round((done / total) * 100)}%</>}
      </>
    );
  } else {
    const { cur, best } = restraintStreaks(data.restraint, today);
    // seluruh hari dalam bulan yang ditampilkan: terjaga ÷ semua hari bulan itu
    const days = monthGrid(sys, anchor).filter((d) => sys.ym(d).m === sys.ym(anchor).m && sys.ym(d).y === sys.ym(anchor).y);
    const safe = days.filter((d) => data.restraint[dayKey(d)]?.c === 1).length;
    summary = (
      <>
        <T k="habits.monthDone" />: <b>{safe}/{days.length}</b> · {Math.round((safe / days.length) * 100)}% · <T k="habits.streak" />: <b>{cur}</b> <T k="habits.days" /> · <T k="habits.best" />: <b>{best}</b>
      </>
    );
  }

  const setPrayer = (day: PrayerDay) => {
    const next = { ...data.prayer };
    if (day.s.some(Boolean) || day.note) next[key] = day;
    else delete next[key];
    habits.set({ prayer: next });
  };
  const setOne = (i: number, v: number) => setPrayer({ ...prayerDay, s: prayerDay.s.map((x, j) => (j === i ? (x === v ? 0 : v) : x)) });
  const dayClass = (d: number) => {
    if (tab === "prayer") {
      const r = data.prayer[dayKey(d)]?.s ?? [];
      const n = r.filter((x) => x >= 1 && x <= 4).length;
      // ada yang Bolos → tanggal merah (menang atas warna lain)
      if (r.includes(5)) return "bg-[#b30000]/30";
      return n === PRAYERS.length ? "bg-olive/30" : n > 0 ? "bg-olive/15" : "";
    }
    const c = data.restraint[dayKey(d)]?.c;
    // kelas ditulis utuh agar terbaca Tailwind
    return c === 1 ? "bg-[#d4ebc0]" : c === 2 ? "bg-[#ffe29a]" : c === 3 ? "bg-[#ffc9a3]" : c === 4 ? "bg-[#b30000]/30" : "";
  };
  const step = (dir: 1 | -1) => setAnchor(sys.addMonths(anchor, (view === "year" ? 12 : 1) * dir));
  // patch = ubah sebagian isi laporan hari ini; null = hapus laporan
  const setRest = (patch: Partial<RestraintDay> | null) => {
    const next = { ...data.restraint };
    const merged = patch && { ...(restDay ?? { c: 0, note: "", when: "" }), ...patch };
    if (merged?.c) next[key] = merged;
    else delete next[key];
    habits.set({ restraint: next });
  };
  // saran isian "kapan": bawaan + yang pernah dipakai
  const whenOptions = [...new Set(["Sebelum Tidur", "Mandi Pagi", ...Object.values(data.restraint).map((d) => d.when).filter(Boolean)])];

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" className="btn" aria-label="‹" onClick={() => step(-1)}>‹</button>
          <button type="button" className="btn" aria-label="›" onClick={() => step(1)}>›</button>
          <button
            type="button"
            className="btn ml-2"
            onClick={() => {
              setAnchor(null);
              setSel(null);
            }}
          >
            <T k="habits.today" />
          </button>
        </div>
        <div className="flex items-center gap-3">
          <h3 className="font-display font-bold text-xl">{view === "year" ? sys.yearTitle(anchor) : sys.monthTitle(anchor)}</h3>
          <div className="flex border border-ink text-xs uppercase tracking-[0.12em]">
            {(["month", "year"] as const).map((v, i) => (
              <button key={v} type="button" onClick={() => setView(v)} className={`px-3 py-1 ${i ? "border-l border-ink" : ""} ${view === v ? "bg-ink text-paper" : "hover:bg-fog/50"}`}>
                <T k={v === "month" ? "calendar.month" : "calendar.year"} />
              </button>
            ))}
          </div>
        </div>
        <p className="text-sm text-olive">{summary}</p>
      </div>

      {tab === "prayer" && <PrayerStats year={sys.ym(anchor).y} today={today} dueToday={dueToday} data={data.prayer} />}
      {tab === "restraint" && <RestraintStats year={sys.ym(anchor).y} today={today} data={data.restraint} />}
      {tab === "restraint" && <RestraintInsights year={sys.ym(anchor).y} today={today} data={data.restraint} />}
      {tab === "prayer" && <PrayerInsights year={sys.ym(anchor).y} today={today} dueToday={dueToday} data={data.prayer} />}

      {view === "year" ? (
        <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 12 }, (_, i) => (
            <MiniMonth
              key={i}
              sys={sys}
              y={sys.ym(anchor).y}
              m={i + 1}
              today={today}
              selected={sel}
              dayClass={dayClass}
              onMonth={(d) => {
                setAnchor(d);
                setView("month");
              }}
              onDay={setSel}
            />
          ))}
        </div>
      ) : (
        <MonthView
          sys={sys}
          anchor={anchor}
          today={today}
          selected={sel}
          dayClass={dayClass}
          onDay={(d) => {
            setSel(d);
            if (sys.ym(d).m !== sys.ym(anchor).m) setAnchor(d);
          }}
          renderCell={(d) => {
            if (tab === "prayer") {
              const r = data.prayer[dayKey(d)]?.s ?? [];
              return r.some(Boolean) ? (
                <span className="mt-1.5 flex gap-0.5" aria-hidden>
                  {PRAYERS.map((name, i) => (
                    <span key={name} className="size-2.5 border border-ink/30" style={{ background: PRAYER_STATUS.find((x) => x.code === r[i])?.color ?? "transparent" }} />
                  ))}
                </span>
              ) : null;
            }
            const c = data.restraint[dayKey(d)]?.c;
            return c ? <span aria-hidden className="mt-1.5 block size-3 border border-ink/30" style={{ background: RESTRAINT_STATUS.find((x) => x.code === c)?.color }} /> : null;
          }}
        />
      )}

      <section className="mt-6 border border-ink p-4 sm:p-5">
        <h4 className="font-display font-bold text-lg border-b border-fog pb-2">
          <T k="habits.report" /> · {sys.dayTitle(sel)}
        </h4>
        {future ? (
          <p className="mt-3 italic text-umber"><T k="habits.future" /></p>
        ) : tab === "prayer" ? (
          <div className="mt-3 space-y-3">
            {pending.length > 0 && (
              <p className="border-l-2 border-brass bg-fog/25 px-3 py-2 text-sm">
                <b><T k="habits.unfilled" />:</b> {pending.map((i) => PRAYERS[i]).join(", ")}
              </p>
            )}
            <ul className="divide-y divide-fog border-y border-fog">
              {PRAYERS.map((name, i) => {
                const isDue = due(i);
                const v = prayerDay.s[i];
                return (
                  <li key={name} className={`flex flex-wrap items-center gap-x-4 gap-y-1 py-2 ${isDue ? "" : "text-umber/60"} ${isDue && !v ? "bg-brass/10 px-2" : ""}`}>
                    <span className="w-24 font-display font-bold">{name}</span>
                    <span className="w-14 tabular-nums text-sm">{wibHm(times[OBLIGATORY[i]])}</span>
                    {!isDue ? (
                      <span className="text-sm italic"><T k="habits.notYet" /></span>
                    ) : (
                      <>
                        <span className="flex flex-wrap gap-1.5">
                          {PRAYER_STATUS.map((st) => (
                            <button
                              key={st.code}
                              type="button"
                              onClick={() => setOne(i, st.code)}
                              style={{ background: v === st.code ? st.color : undefined }}
                              className={`border px-2.5 py-1 text-sm ${v === st.code ? "border-ink font-bold " + (st.code === 5 ? "text-white" : "") : "border-ink/40 hover:bg-fog/40"}`}
                            >
                              <span aria-hidden className="mr-1.5 inline-block size-2.5 border border-ink/30 align-middle" style={{ background: st.color }} />
                              {st.label}
                            </button>
                          ))}
                        </span>
                        {!v && <span className="text-sm italic text-olive"><T k="habits.ask" /></span>}
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
            <NoteField value={prayerDay.note} onChange={(v) => setPrayer({ ...prayerDay, note: v })} />
          </div>
        ) : (
          <div className="mt-3 space-y-3">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setSlipOpen(false);
                  setRest(restDay?.c === 1 ? null : { c: 1, when: "" });
                }}
                className={`border border-ink px-4 py-1.5 text-sm ${restDay?.c === 1 ? "bg-olive text-paper" : "hover:bg-fog/40"}`}
              >
                ✓ {RESTRAINT_STATUS[0].label}
              </button>
              <button
                type="button"
                onClick={() => setSlipOpen(!slipOpen)}
                className={`border border-ink px-4 py-1.5 text-sm ${(restDay?.c ?? 0) >= 2 || slipOpen ? "bg-red-900 text-paper" : "hover:bg-fog/40"}`}
              >
                ✗ <T k="habits.slip" />
              </button>
            </div>
            {((restDay?.c ?? 0) >= 2 || slipOpen) && (
              <div className="border-l-2 border-brass pl-3">
                <p className="mb-1.5 text-xs uppercase tracking-[0.14em] text-umber"><T k="habits.slipKind" /></p>
                <div className="flex flex-wrap gap-2">
                  {RESTRAINT_STATUS.slice(1).map((st) => (
                    <button
                      key={st.code}
                      type="button"
                      onClick={() => setRest(restDay?.c === st.code ? null : { c: st.code })}
                      style={{ background: restDay?.c === st.code ? st.color : undefined }}
                      className={`border px-3 py-1.5 text-sm ${restDay?.c === st.code ? "border-ink font-bold " + (st.code === 4 ? "text-white" : "") : "border-ink/40 hover:bg-fog/40"}`}
                    >
                      <span aria-hidden className="mr-1.5 inline-block size-2.5 border border-ink/30 align-middle" style={{ background: st.color }} />
                      {st.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {restDay && restDay.c >= 2 && (
              <div>
                <label className="mb-1 block text-xs uppercase tracking-[0.14em] text-umber" htmlFor="when"><T k="habits.when" /></label>
                <input id="when" list="when-options" className={field} maxLength={100} value={restDay.when} placeholder={DICT[lang]["habits.whenHint"]} onChange={(e) => setRest({ when: e.target.value })} />
                <datalist id="when-options">
                  {whenOptions.map((w) => <option key={w} value={w} />)}
                </datalist>
              </div>
            )}
            {restDay && <NoteField value={restDay.note} onChange={(v) => setRest({ note: v })} />}
          </div>
        )}
        {!future && (
          <button
            type="button"
            className="mt-3 text-xs underline decoration-fog underline-offset-4 hover:text-brass"
            onClick={() => (tab === "prayer" ? setPrayer(emptyPrayerDay()) : setRest(null))}
          >
            <T k="habits.clear" />
          </button>
        )}
      </section>
      <p className="mt-3 text-xs italic text-umber"><T k="habits.local" /></p>
    </div>
  );
}

function PrayerStats({ year, today, dueToday, data }: { year: number; today: number; dueToday: number; data: ReturnType<typeof habits.use>["prayer"] }) {
  const st = prayerStats(data, year, today, dueToday);
  const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");
  const row = "flex items-center justify-between gap-4 border-b border-fog px-3 py-1.5";
  return (
    <div className="mb-6 border border-ink text-sm">
      <div className="flex items-center justify-between bg-fog/30 px-3 py-1.5 font-display font-bold">
        <span><T k="habits.stats" /> · {year}</span>
        <span className="text-xs uppercase tracking-[0.12em] text-umber"><T k="habits.count" /></span>
      </div>
      {PRAYER_STATUS.map((x) => (
        <div key={x.code} className={row}>
          <span className="flex items-center gap-2">
            <span aria-hidden className="inline-block size-3 border border-ink/30" style={{ background: x.color }} />
            {x.label}
          </span>
          <b className="tabular-nums">{st.counts[x.code]}</b>
        </div>
      ))}
      <div className={row}>
        <span className="text-umber italic"><T k="habits.pending" /></span>
        <b className="tabular-nums">{st.unreported}</b>
      </div>
      <div className={row + " bg-fog/20"}>
        <span><T k="habits.performed" /></span>
        <b className="tabular-nums">{st.performed}/{st.slotsDue} · {pct(st.performed, st.slotsDue)}</b>
      </div>
      <div className={row + " bg-fog/20"}>
        <span><T k="habits.daysPassed" /></span>
        <b className="tabular-nums">{st.daysPassed}/{st.daysInYear}</b>
      </div>
      <div className="flex items-center justify-between gap-4 bg-fog/20 px-3 py-1.5">
        <span><T k="habits.target" /></span>
        <b className="tabular-nums">{st.performed}/{st.total} · {pct(st.performed, st.total)} · <T k="habits.remaining" /> {Math.max(0, st.total - st.performed)}</b>
      </div>
    </div>
  );
}

/** Ekspor ke CSV (dibuka langsung di Excel) + keterangan tempat penyimpanan. */
function DataBar({ tab, status }: { tab: Tab; status: string }) {
  const data = habits.use();
  const download = () => {
    const blob = new Blob([toCsv(tab, data)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = (tab === "prayer" ? "sholat-tracker-" : "self-control-tracker-") + new Date().toISOString().slice(0, 10) + ".csv";
    a.click();
    URL.revokeObjectURL(url);
  };
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3 text-xs text-umber">
      <span>{status}</span>
      <button type="button" className="btn" onClick={download}>⤓ <T k="habits.export" /></button>
    </div>
  );
}

function RestraintStats({ year, today, data }: { year: number; today: number; data: ReturnType<typeof habits.use>["restraint"] }) {
  const st = restraintStats(data, year, today);
  const pct = (a: number, b: number) => (b > 0 ? `${Math.round((a / b) * 100)}%` : "—");
  const row = "flex items-center justify-between gap-4 border-b border-fog px-3 py-1.5";
  return (
    <div className="mb-6 border border-ink text-sm">
      <div className="flex items-center justify-between bg-fog/30 px-3 py-1.5 font-display font-bold">
        <span><T k="habits.stats" /> · {year}</span>
        <span className="text-xs uppercase tracking-[0.12em] text-umber"><T k="habits.count" /></span>
      </div>
      {RESTRAINT_STATUS.map((x) => (
        <div key={x.code} className={row}>
          <span className="flex items-center gap-2">
            <span aria-hidden className="inline-block size-3 border border-ink/30" style={{ background: x.color }} />
            {x.label}
          </span>
          <b className="tabular-nums">{st.counts[x.code]}</b>
        </div>
      ))}
      <div className={row}>
        <span className="text-umber italic"><T k="habits.pending" /></span>
        <b className="tabular-nums">{st.unreported}</b>
      </div>
      <div className={row + " bg-fog/20"}>
        <span><T k="habits.safeDays" /></span>
        <b className="tabular-nums">{st.safe}/{st.daysPassed} · {pct(st.safe, st.daysPassed)}</b>
      </div>
      <div className={row + " bg-fog/20"}>
        <span><T k="habits.daysPassed" /></span>
        <b className="tabular-nums">{st.daysPassed}/{st.daysInYear}</b>
      </div>
      <div className="flex items-center justify-between gap-4 bg-fog/20 px-3 py-1.5">
        <span><T k="habits.targetR" /></span>
        <b className="tabular-nums">{st.safe}/{st.daysInYear} · {pct(st.safe, st.daysInYear)} · <T k="habits.remaining" /> {Math.max(0, st.daysInYear - st.safe)}</b>
      </div>
    </div>
  );
}

function NoteField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { lang } = useLang();
  return <textarea className={field + " min-h-20"} maxLength={500} value={value} placeholder={DICT[lang]["habits.noteLabel"]} onChange={(e) => onChange(e.target.value)} />;
}

export default function HabitsPage() {
  usePageTitle("Habit Tracker");
  const { lang } = useLang();
  const [tab, setTab] = useTab();
  const data = habits.use();
  // Mode admin: sumber data = private/habit-tracker.json di laptop (bukan browser). Muat saat dibuka, simpan otomatis tiap berubah.
  const [sync, setSync] = useState<"off" | "loading" | "ok" | "error">(isAdmin ? "loading" : "off");
  useEffect(() => {
    if (!isAdmin) return;
    adminApi
      .getHabits()
      .then((s) => {
        applyServer(s);
        setSync("ok");
      })
      .catch(() => setSync("error"));
  }, []);
  useEffect(() => {
    if (!isAdmin || sync === "loading" || sync === "error") return;
    const id = setTimeout(() => void adminApi.saveHabits(data).then((x) => setSync(x.ok ? "ok" : "error")), 500);
    return () => clearTimeout(id);
  }, [data, sync]);
  const status =
    sync === "off" ? "" : sync === "loading" ? "…" : sync === "ok" ? DICT[lang]["habits.savedFile"] : DICT[lang]["habits.saveError"];
  const cur = TABS.find((x) => x.v === tab)!;

  return (
    <article>
      <header className="text-center mb-8">
        <p className="kicker"><T k="habits.kicker" /></p>
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2">
          <T k="habits.title" />
        </h1>
        <p className="italic text-olive mt-3"><T k="habits.subtitle" /></p>
        <div className="rule-double mt-6" />
      </header>

      <nav role="tablist" className="mb-10 flex flex-wrap justify-center border-y border-ink text-xs uppercase tracking-[0.18em]">
        {TABS.map((x, i) => (
          <button
            key={x.v}
            type="button"
            role="tab"
            aria-selected={tab === x.v}
            onClick={() => setTab(x.v)}
            className={`px-5 py-2.5 transition-colors ${i > 0 ? "border-l border-ink/30" : ""} ${tab === x.v ? "bg-ink text-paper" : "hover:bg-fog/50"}`}
          >
            {DICT[lang][x.key]}
          </button>
        ))}
      </nav>

      <section role="tabpanel">
        <h2 className="font-display font-black text-[clamp(1.75rem,5vw,2.75rem)] leading-tight"><T k={cur.title} /></h2>
        <div className="rule-thick mt-3" />
        <p className="py-3 border-b border-ink italic text-olive leading-relaxed max-w-[64rem]"><T k={isAdmin ? cur.note : "habits.ownerNote"} /></p>
        <div className="mt-6">
          {isAdmin ? (
            <>
              <DataBar tab={tab} status={status} />
              <Tracker key={tab} tab={tab} />
            </>
          ) : (
            <div className="border border-dashed border-fog p-10 text-center italic text-umber/80">
              <T k="habits.ownerOnly" />
            </div>
          )}
        </div>
      </section>
    </article>
  );
}
