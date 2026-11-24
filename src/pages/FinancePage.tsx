import { useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from "react";
import { FinanceChart } from "@/components/finance/FinanceChart";
import { MonthlyCharts } from "@/components/finance/MonthlyCharts";
import { useLang } from "@/components/i18n/lang-context";
import { adminApi } from "@/lib/admin-api";
import { allocateActuals, type BudgetLine, type CfSection } from "@/lib/finance";
import { balanceSheet, monthlyBalances, monthlyChange, monthlyTotals, monthTotal, shiftYm, type BalanceItem, type FinanceTx } from "@/lib/finance";
import { DICT, LANG_HTML, type DictKey } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";
import { useServerNow, wibDate } from "@/lib/server-time";

// /finance — keuangan pribadi. HANYA mode admin (npm run dev): didaftarkan lewat lazy import yang dijaga
// import.meta.env.DEV di App.tsx, jadi di website online route ini tidak ada (404) dan kodenya terbuang.
// Data: private/finance.json di laptop (tidak masuk git). Dimuat saat dibuka, disimpan otomatis tiap berubah.
// LIMA TAB (hash URL): Dashboard · Monthly Cash Flow · Wealth System · Jurnal Transaksi · Buku Kas (paling kanan). Semua tab selain Dashboard
// mengikuti SATU PERIODE (state `ym`) yang diatur di PALING ATAS, di atas tab: pemilih Tahun + pemilih Bulan → ganti tahun/bulan = SEMUA
// angka di semua tab ikut berganti (tahun untuk tren/neraca/aset Dashboard, bulan untuk ringkasan & tab bulanan). DASHBOARD (diagram garis per tahun → Income Trend → Outcome Trend → pembatas →
// Ringkasan bulan terpilih [status surplus/defisit, rasio masuk-keluar] → Ringkasan Pemasukan & Pengeluaran [sumber menyusul] → Neraca Saldo
// → ASET & KEWAJIBAN [masing-masing: diagram batang + garis + tabel pertumbuhan per bulan, format = Income Trend])
// dan BUKU KAS (form catat + daftar transaksi per bulan). Semua teks lewat kamus `fin.*` (5 bahasa).

// Urutan tab (kiri → kanan); Buku Kas selalu PALING KANAN.
const TABS = ["dashboard", "cashflow", "wealth", "journal", "ledger"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, DictKey> = {
  dashboard: "fin.tab.dashboard",
  cashflow: "fin.tab.cashflow",
  wealth: "fin.tab.wealth",
  journal: "fin.tab.journal",
  ledger: "fin.tab.ledger",
};

const field = "w-full border border-ink bg-paper px-2 py-1.5 text-base";
const label = "block text-xs uppercase tracking-[0.14em] text-umber mb-1";
// Saran kategori = isi data (disimpan apa adanya), jadi tetap satu bahasa.
const DEFAULT_CATS = ["Gaji", "Usaha", "Makan", "Transport", "Tagihan", "Belanja", "Sedekah", "Tabungan", "Lainnya"];

const csvCell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
function toCsv(txs: FinanceTx[]) {
  // kolom = format jurnal pemilik
  const rows = [
    ["Timestamp", "Tanggal", "Kuantitas", "Jumlah", "Kategori", "Keterangan Lainnya", "Jenis", "Rekening Transaksi", "Kantong Bank Jago", "Upload Invoice", "Platform Transaksi", "Rekening BSI"],
    ...[...txs]
      .sort((a, b) => a.date.localeCompare(b.date) || (a.ts ?? "").localeCompare(b.ts ?? ""))
      .map((t) => [t.ts ?? "", t.date, String(t.qty ?? 1), String(t.amount), t.category, t.note, t.type === "in" ? "Pemasukan" : "Pengeluaran", t.account ?? "", t.jagoPocket ?? "", t.invoice ?? "", t.platform ?? "", t.bsiAccount ?? ""]),
  ];
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

function sumBy(txs: FinanceTx[], type: "in" | "out", none: string) {
  const by = new Map<string, number>();
  for (const t of txs) if (t.type === type) by.set(t.category || none, (by.get(t.category || none) ?? 0) + t.amount);
  return [...by.entries()].sort((a, b) => b[1] - a[1]);
}

// tab di hash URL (tanpa setState di efek)
const subscribeHash = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
/** Ganti tab = ubah hash URL (pemicu hashchange → useSyncExternalStore). */
function setTab(next: Tab) {
  window.location.hash = next;
}
const readTab = (): Tab => (TABS as readonly string[]).find((x) => window.location.hash === `#${x}`) as Tab | undefined ?? "dashboard";

/** Pembatas halus bergaya timeline (garis brass memudar + ornamen). */
function Ornament() {
  return (
    <div role="separator" className="my-12 flex items-center gap-4">
      <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-transparent via-brass/50 to-brass" />
      <span aria-hidden className="flex items-center gap-2 text-brass">
        <span className="text-[0.5rem]">◆</span>
        <span className="font-display text-xl leading-none">❦</span>
        <span className="text-[0.5rem]">◆</span>
      </span>
      <span aria-hidden className="h-px flex-1 bg-gradient-to-l from-transparent via-brass/50 to-brass" />
    </div>
  );
}

/** Pemilih ‹ nilai ›. `as` = elemen judul label (h3 tahun, h4 bulan; gaya dari katalog .type-* di globals.css). */
function Stepper({ label: text, onPrev, onNext, prevLabel, nextLabel, as: Tag = "span", className = "font-display text-xl font-bold" }: { label: ReactNode; onPrev: () => void; onNext: () => void; prevLabel: string; nextLabel: string; as?: "span" | "h3" | "h4"; className?: string }) {
  return (
    <div className="flex items-center justify-center gap-4">
      <button type="button" className="text-btn !p-1 font-display !text-2xl !tracking-normal leading-none hover:!no-underline" aria-label={prevLabel} title={prevLabel} onClick={onPrev}>‹</button>
      <Tag className={`min-w-[8ch] text-center capitalize tabular-nums ${className}`}>{text}</Tag>
      <button type="button" className="text-btn !p-1 font-display !text-2xl !tracking-normal leading-none hover:!no-underline" aria-label={nextLabel} title={nextLabel} onClick={onNext}>›</button>
    </div>
  );
}

export default function FinancePage() {
  usePageTitle("Finance");
  const { lang } = useLang();
  const t = DICT[lang];
  const loc = LANG_HTML[lang] === "en" ? "en-GB" : LANG_HTML[lang];
  const fmt = useMemo(
    () => ({
      money: new Intl.NumberFormat(loc, { style: "currency", currency: "IDR", maximumFractionDigits: 0 }),
      pct: new Intl.NumberFormat(loc, { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" }),
      ratio: new Intl.NumberFormat(loc, { maximumFractionDigits: 2 }),
      monthYear: new Intl.DateTimeFormat(loc, { month: "long", year: "numeric", timeZone: "UTC" }),
      monthShort: new Intl.DateTimeFormat(loc, { month: "short", timeZone: "UTC" }),
      monthLong: new Intl.DateTimeFormat(loc, { month: "long", timeZone: "UTC" }),
    }),
    [loc],
  );

  const tab = useSyncExternalStore(subscribeHash, readTab, () => "dashboard" as Tab);
  const now = useServerNow();
  const td = now != null ? wibDate(now) : null;
  const todayIso = td ? `${td.y}-${String(td.m + 1).padStart(2, "0")}-${String(td.d).padStart(2, "0")}` : "";

  const [txs, setTxs] = useState<FinanceTx[] | null>(null);
  const [balances, setBalances] = useState<BalanceItem[]>([]); // posisi aset / kewajiban per bulan
  const [budget, setBudget] = useState<BudgetLine[]>([]); // anggaran Monthly Cash Flow
  const [bForm, setBForm] = useState({ kind: "asset" as "asset" | "liability", name: "", amount: "" });
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [ym, setYm] = useState<string | null>(null); // bulan buku kas "YYYY-MM"
  const [form, setForm] = useState({ date: "", type: "out" as "in" | "out", category: "", amount: "", note: "", qty: "1", account: "", jagoPocket: "", invoice: "", platform: "", bsiAccount: "" });

  // muat dari berkas di laptop
  useEffect(() => {
    adminApi
      .getFinance()
      .then((d) => {
        setTxs(Array.isArray(d.transactions) ? (d.transactions as FinanceTx[]) : []);
        setBalances(Array.isArray(d.balances) ? (d.balances as BalanceItem[]) : []);
        setBudget(Array.isArray(d.budget) ? (d.budget as BudgetLine[]) : []);
        setStatus("ok");
      })
      .catch(() => setStatus("error"));
  }, []);
  // simpan otomatis (setelah termuat)
  useEffect(() => {
    if (txs == null || status === "error") return;
    const id = setTimeout(() => void adminApi.saveFinance({ transactions: txs, balances, budget }).then((r) => setStatus(r.ok ? "ok" : "error")), 500);
    return () => clearTimeout(id);
  }, [txs, balances, budget, status]);

  const all = useMemo(() => txs ?? [], [txs]);
  /** Saran isian kolom jurnal: nilai bawaan + yang pernah dipakai. */
  const opts = (k: "account" | "jagoPocket" | "platform" | "bsiAccount", base: string[]) => [...new Set([...base, ...(txs ?? []).map((x) => x[k]).filter((v): v is string => !!v)])];
  const cats = useMemo(() => [...new Set([...DEFAULT_CATS, ...all.map((x) => x.category).filter(Boolean)])], [all]);

  if (!todayIso || txs == null) {
    return <p className="italic text-umber">{status === "error" ? t["fin.loadError"] : t["fin.loading"]}</p>;
  }

  const thisMonth = todayIso.slice(0, 7);
  const month = ym ?? thisMonth;
  const sMonth = month; // ringkasan dashboard memakai bulan yang sama dengan tab bulanan
  const yr = Number(month.slice(0, 4)); // tahun = tahun dari periode aktif (pemilih paling atas)
  const ymDate = (s: string) => Date.parse(`${s}-01T00:00:00Z`);

  // ── BUKU KAS ──
  const inMonth = all.filter((x) => x.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
  const inc = monthTotal(all, month, "in");
  const out = monthTotal(all, month, "out");
  const balance = all.reduce((s, x) => s + (x.type === "in" ? x.amount : -x.amount), 0);
  const add = () => {
    const amount = Math.round(Number(form.amount.replace(/[^\d]/g, "")));
    const date = form.date || todayIso;
    if (!amount) return;
    const qty = Number(form.qty.replace(",", "."));
    const opt = (v: string) => (v.trim() ? v.trim() : undefined);
    setTxs([
      ...all,
      {
        id: crypto.randomUUID().slice(0, 12),
        ts: new Date(now ?? Date.now()).toISOString(), // Timestamp = waktu pencatatan
        date,
        type: form.type,
        category: form.category.trim(),
        amount,
        note: form.note.trim(),
        qty: Number.isFinite(qty) && qty > 0 ? qty : 1,
        account: opt(form.account),
        jagoPocket: opt(form.jagoPocket),
        invoice: opt(form.invoice),
        platform: opt(form.platform),
        bsiAccount: opt(form.bsiAccount),
      },
    ]);
    setForm({ ...form, amount: "", note: "", qty: "1", invoice: "" });
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(all)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `keuangan-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // ── DASHBOARD ──
  // rata-rata per bulan: tahun lalu = 12 bulan · tahun berjalan = bulan yang sudah berjalan · tahun depan = 12
  const monthsElapsed = yr < td!.y ? 12 : yr === td!.y ? td!.m + 1 : 12;
  const trend = (type: "in" | "out") => {
    const values = monthlyTotals(all, yr, type);
    const prevDec = monthlyTotals(all, yr - 1, type)[11];
    const total = values.reduce((s, v) => s + v, 0);
    return { values, change: monthlyChange(values, prevDec), total, avg: total / monthsElapsed };
  };
  const sIn = monthTotal(all, sMonth, "in");
  const sOut = monthTotal(all, sMonth, "out");
  const sNet = sIn - sOut;
  const prevNet = monthTotal(all, shiftYm(sMonth, -1), "in") - monthTotal(all, shiftYm(sMonth, -1), "out");
  const sheet = balanceSheet(all, yr);

  /** Tabel bulanan (format Income Trend): baris jumlah + baris % perubahan dari bulan sebelumnya.
   *  goodUp = kenaikan itu baik (hijau) — pemasukan & aset; pengeluaran & kewajiban sebaliknya. */
  const monthTable = (title: DictKey, values: number[], change: number[], stats: [DictKey, number][], goodUp: boolean, headed = true) => (
    <section className={headed ? "mt-10" : "mt-4"}>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-b border-ink pb-2">
        <h2 className="type-title-lg font-display">{t[title]}</h2>
        <p className="text-sm text-olive">
          {stats.map(([k, v], i) => (
            <span key={k}>
              {i > 0 && <span className="mx-2 text-umber/60">·</span>}
              {t[k]}: <b className="tabular-nums">{fmt.money.format(Math.round(v))}</b>
            </span>
          ))}
        </p>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[56rem] text-sm tabular-nums">
          <thead>
            <tr className="bg-fog/30">
              <th className="px-2 py-1.5 text-left text-xs uppercase tracking-[0.12em] text-umber">{t["fin.month"]}</th>
              {values.map((_, i) => (
                <th key={i} className="px-2 py-1.5 text-right font-bold capitalize">{fmt.monthShort.format(Date.UTC(2000, i, 1))}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr className="border-t border-fog">
              <th className="px-2 py-1.5 text-left text-xs uppercase tracking-[0.12em] text-umber">{t["fin.amountRow"]}</th>
              {values.map((v, i) => (
                <td key={i} className={`px-2 py-1.5 text-right ${goodUp ? "text-olive" : "text-red-800"}`}>{v ? fmt.money.format(v) : "—"}</td>
              ))}
            </tr>
            <tr className="border-t border-fog">
              <th className="px-2 py-1.5 text-left text-xs uppercase tracking-[0.12em] text-umber">{t["fin.changeRow"]}</th>
              {change.map((c, i) => (
                <td key={i} className={`px-2 py-1.5 text-right text-xs ${c > 0 ? (goodUp ? "text-olive" : "text-red-800") : c < 0 ? (goodUp ? "text-red-800" : "text-olive") : "text-umber"}`}>
                  {fmt.pct.format(c)}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  );
  const trendTable = (title: DictKey, type: "in" | "out") => {
    const tr = trend(type);
    return monthTable(title, tr.values, tr.change, [["fin.total", tr.total], ["fin.average", tr.avg]], type === "in");
  };
  /** Bagian Aset / Kewajiban: judul + diagram batang & garis + tabel pertumbuhan per bulan. */
  const stockSection = (kind: "asset" | "liability") => {
    const values = monthlyBalances(balances, yr, kind);
    const prevDec = monthlyBalances(balances, yr - 1, kind)[11];
    const recorded = values.filter((v) => v > 0);
    const latest = [...values].reverse().find((v) => v > 0) ?? 0;
    const avg = recorded.length ? recorded.reduce((s, v) => s + v, 0) / recorded.length : 0;
    const title: DictKey = kind === "asset" ? "fin.assets" : "fin.liabilities";
    // rincian per pos (nama) × bulan untuk tahun terpilih
    const inYear = balances.filter((b) => b.kind === kind && b.ym.startsWith(`${yr}-`));
    const names = [...new Set(inYear.map((b) => b.name))].sort((a, b) => a.localeCompare(b));
    const cell = (name: string, i: number) =>
      inYear.filter((b) => b.name === name && Number(b.ym.slice(5, 7)) === i + 1).reduce((s, b) => s + b.amount, 0);
    const tone = kind === "asset" ? "text-olive" : "text-red-800";
    return (
      <section className="mt-12">
        <div className="mb-4 flex flex-wrap items-baseline justify-between gap-3 border-b-2 border-ink pb-2">
          <h2 className="type-title-lg font-display">{t[title]}</h2>
          <span className="text-sm text-olive">{yr}</span>
        </div>
        {/* tabel rincian aset / kewajiban: satu baris per pos, kolom Jan–Des, baris Total */}
        <div className="mb-6 overflow-x-auto">
          <table className="w-full min-w-[56rem] text-sm tabular-nums">
            <thead>
              <tr className="bg-fog/30">
                <th className="px-2 py-1.5 text-left text-xs uppercase tracking-[0.12em] text-umber">{t["fin.name"]}</th>
                {values.map((_, i) => (
                  <th key={i} className="px-2 py-1.5 text-right font-bold capitalize">{fmt.monthShort.format(Date.UTC(2000, i, 1))}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {names.length === 0 && (
                <tr>
                  <td colSpan={13} className="px-2 py-4 text-center italic text-umber/70">{t["fin.noBalancesYear"]}</td>
                </tr>
              )}
              {names.map((n) => (
                <tr key={n} className="border-t border-fog">
                  <th className="px-2 py-1.5 text-left font-normal">{n}</th>
                  {values.map((_, i) => {
                    const v = cell(n, i);
                    return <td key={i} className="px-2 py-1.5 text-right">{v ? fmt.money.format(v) : "—"}</td>;
                  })}
                </tr>
              ))}
              {names.length > 0 && (
                <tr className="border-t-2 border-ink">
                  <th className="px-2 py-1.5 text-left text-xs uppercase tracking-[0.12em]">{t["fin.total"]}</th>
                  {values.map((v, i) => (
                    <td key={i} className={`px-2 py-1.5 text-right font-bold ${tone}`}>{v ? fmt.money.format(v) : "—"}</td>
                  ))}
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <MonthlyCharts values={values} color={kind === "asset" ? "#454d32" : "#991b1b"} title={t[title]} />
        {monthTable(kind === "asset" ? "fin.assetGrowth" : "fin.liabilityGrowth", values, monthlyChange(values, prevDec), [["fin.latest", latest], ["fin.average", avg]], kind === "asset", false)}
      </section>
    );
  };
  // ── TAB BULANAN ──
  const prevMonth = shiftYm(month, -1);
  const card = (k: DictKey, v: ReactNode, tone = "", sub?: ReactNode) => (
    <div className="border border-ink p-3">
      <p className="kicker !text-[0.62rem]">{t[k]}</p>
      <p className={`mt-1 font-display text-xl font-black tabular-nums sm:text-2xl ${tone}`}>{v}</p>
      {sub && <p className="mt-0.5 text-xs text-umber">{sub}</p>}
    </div>
  );
  /** Daftar per kategori/pos dengan batang porsi. */
  const shareList = (title: DictKey, rows: [string, number][], color: string) => {
    const total = rows.reduce((s, [, v]) => s + v, 0);
    return (
      <div className="border border-ink p-3">
        <p className="kicker !text-[0.62rem] flex justify-between"><span>{t[title]}</span><b className="tabular-nums">{fmt.money.format(total)}</b></p>
        <ul className="mt-2 space-y-1.5 text-sm">
          {rows.map(([name, v]) => (
            <li key={name}>
              <div className="flex justify-between gap-2"><span>{name}</span><span className="tabular-nums"><b>{fmt.money.format(v)}</b> <span className="text-xs text-umber">· {fmt.pct.format(total ? v / total : 0).replace("+", "")}</span></span></div>
              <div className="mt-0.5 h-1.5 bg-fog/40"><div className="h-full" style={{ width: `${total ? (v / total) * 100 : 0}%`, background: color }} /></div>
            </li>
          ))}
          {rows.length === 0 && <li className="italic text-umber/70">—</li>}
        </ul>
      </div>
    );
  };

  /** MONTHLY CASH FLOW — format sheet pemilik (anggaran vs aktual), lihat allocateActuals() di finance.ts. */
  const cashflowView = () => {
    const lines = budget.filter((b) => b.ym === month);
    const { actual, unbudgeted } = allocateActuals(budget, all, month);
    const T = (l: BudgetLine) => l.qty * l.price;
    const sec = (s: CfSection) => {
      const ls = lines.filter((l) => l.section === s);
      const p = ls.reduce((a, l) => a + T(l), 0);
      const a = ls.reduce((x, l) => x + (actual.get(l.id) ?? 0), 0);
      return { ls, p, a };
    };
    const SEC_LABEL: Record<CfSection, DictKey> = { active: "fin.cf.active", other: "fin.cf.other", fixed: "fin.cf.fixed", variable: "fin.cf.variable", discretionary: "fin.cf.discretionary" };
    const groups: { title: DictKey; type: "in" | "out"; secs: CfSection[] }[] = [
      { title: "fin.cf.incomes", type: "in", secs: ["active", "other"] },
      { title: "fin.cf.expenses", type: "out", secs: ["fixed", "variable", "discretionary"] },
    ];
    const tot = (secs: CfSection[], type: "in" | "out") => {
      const p = secs.reduce((x, s) => x + sec(s).p, 0);
      const a = secs.reduce((x, s) => x + sec(s).a, 0) + unbudgeted[type];
      return { p, a, v: a - p };
    };
    // warna variance: pemasukan + = baik; pengeluaran + = boros (merah)
    const vTone = (v: number, type: "in" | "out") => (v === 0 ? "text-umber" : (v > 0) === (type === "in") ? "text-olive" : "text-red-800");
    const status = (v: number, type: "in" | "out") =>
      type === "in" ? t[v >= 0 ? "fin.surplus" : "fin.deficit"] : t[v > 0 ? "fin.cf.overBudget" : "fin.cf.withinBudget"];
    const setLine = (id: string, patch: Partial<BudgetLine>) => setBudget(budget.map((b) => (b.id === id ? { ...b, ...patch } : b)));
    const addLine = (s: CfSection) => setBudget([...budget, { id: crypto.randomUUID().slice(0, 12), ym: month, section: s, item: "", sub: "", qty: 1, price: 0 }]);
    const prevLines = budget.filter((b) => b.ym === prevMonth);
    const num = (v: string) => {
      const n = Number(v.replace(/[^\d.]/g, ""));
      return Number.isFinite(n) ? n : 0;
    };
    const cell = "w-full min-w-0 border-0 border-b border-fog bg-transparent px-1 py-0.5 focus:border-brass focus:outline-none";
    const inc2 = tot(["active", "other"], "in");
    const exp2 = tot(["fixed", "variable", "discretionary"], "out");
    return (
      <>
        {/* ringkasan: Projected · Actual · Variance */}
        <div className="mx-auto mb-8 max-w-3xl overflow-x-auto">
          <table className="w-full min-w-[34rem] text-sm tabular-nums">
            <thead>
              <tr className="border-b border-ink text-right text-xs uppercase tracking-[0.12em] text-umber">
                <th className="px-2 py-1.5 text-left" />
                <th className="px-2">{t["fin.cf.projected"]}</th>
                <th className="px-2">{t["fin.cf.actual"]}</th>
                <th className="px-2">{t["fin.variance"]}</th>
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => {
                const x = g.type === "in" ? inc2 : exp2;
                return [
                  <tr key={g.title} className="border-t border-fog text-right font-bold">
                    <td className="px-2 py-1.5 text-left">{t[g.title]}</td>
                    <td className="px-2">{fmt.money.format(x.p)}</td>
                    <td className="px-2">{fmt.money.format(x.a)}</td>
                    <td className={`px-2 ${vTone(x.v, g.type)}`}>{fmt.money.format(x.v)} <span className="text-xs font-normal">({status(x.v, g.type)})</span></td>
                  </tr>,
                  ...g.secs.map((s) => {
                    const y = sec(s);
                    return (
                      <tr key={s} className="text-right text-umber">
                        <td className="px-2 py-1 pl-6 text-left">{t[SEC_LABEL[s]]}</td>
                        <td className="px-2">{fmt.money.format(y.p)}</td>
                        <td className="px-2">{fmt.money.format(y.a)}</td>
                        <td className={`px-2 ${vTone(y.a - y.p, g.type)}`}>{fmt.money.format(y.a - y.p)}</td>
                      </tr>
                    );
                  }),
                  unbudgeted[g.type] > 0 ? (
                    <tr key={g.title + "-u"} className="text-right italic text-umber">
                      <td className="px-2 py-1 pl-6 text-left">{t["fin.cf.unbudgeted"]}</td>
                      <td className="px-2">—</td>
                      <td className="px-2">{fmt.money.format(unbudgeted[g.type])}</td>
                      <td className="px-2" />
                    </tr>
                  ) : null,
                ];
              })}
              <tr className="border-t-2 border-ink text-right font-bold">
                <td className="px-2 py-1.5 text-left">{t["fin.cf.net"]}</td>
                <td className="px-2">{fmt.money.format(inc2.p - exp2.p)}</td>
                <td className={`px-2 ${inc2.a - exp2.a < 0 ? "text-red-800" : "text-olive"}`}>{fmt.money.format(inc2.a - exp2.a)}</td>
                <td className="px-2" />
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-xs italic text-umber">{t["fin.cf.note"]}</p>
        </div>

        {lines.length === 0 && prevLines.length > 0 && (
          <div className="mb-6 text-center">
            <button type="button" className="text-btn" onClick={() => setBudget([...budget, ...prevLines.map((b) => ({ ...b, id: crypto.randomUUID().slice(0, 12), ym: month }))])}>{t["fin.copyPrevBudget"]}</button>
          </div>
        )}

        {/* tabel per bagian */}
        {groups.map((g) => (
          <section key={g.title} className="mb-10">
            <h2 className="type-title-lg font-display border-b-2 border-ink pb-1">{t[g.title]}</h2>
            {g.secs.map((s) => {
              const y = sec(s);
              return (
                <div key={s} className="mt-5">
                  <h3 className="type-title-md font-display mb-2">{t[SEC_LABEL[s]]}</h3>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[60rem] text-sm tabular-nums">
                      <thead>
                        <tr className="text-xs uppercase tracking-[0.1em] text-umber">
                          <th colSpan={3} />
                          <th colSpan={4} className="border-b border-fog px-2 text-center">{t["fin.cf.projected"]}</th>
                          <th colSpan={3} />
                        </tr>
                        <tr className="bg-fog/30 text-left text-xs uppercase tracking-[0.08em]">
                          <th className="w-8 px-2 py-1.5">{t["fin.cf.no"]}</th>
                          <th className="px-2">{t["fin.cf.item"]}</th>
                          <th className="px-2">{t["fin.cf.sub"]}</th>
                          <th className="px-2">{t["fin.date"]}</th>
                          <th className="w-16 px-2 text-right">Q</th>
                          <th className="px-2 text-right">P</th>
                          <th className="px-2 text-right">T</th>
                          <th className="px-2 text-right">{t["fin.cf.actual"]}</th>
                          <th className="px-2 text-right">{t["fin.variance"]}</th>
                          <th className="w-6" />
                        </tr>
                      </thead>
                      <tbody>
                        {y.ls.map((l, i) => {
                          const a = actual.get(l.id) ?? 0;
                          return (
                            <tr key={l.id} className="border-t border-fog">
                              <td className="px-2 py-1 text-umber">{i + 1}</td>
                              <td className="px-1"><input className={cell} list="cats" value={l.item} onChange={(e) => setLine(l.id, { item: e.target.value })} /></td>
                              <td className="px-1"><input className={cell} value={l.sub} onChange={(e) => setLine(l.id, { sub: e.target.value })} /></td>
                              <td className="px-1"><input type="date" className={cell} value={l.due ?? ""} onChange={(e) => setLine(l.id, { due: e.target.value || undefined })} /></td>
                              <td className="px-1"><input inputMode="decimal" className={cell + " text-right"} value={String(l.qty)} onChange={(e) => setLine(l.id, { qty: num(e.target.value) })} /></td>
                              <td className="px-1"><input inputMode="numeric" className={cell + " text-right"} value={String(l.price)} onChange={(e) => setLine(l.id, { price: num(e.target.value) })} /></td>
                              <td className="px-2 text-right">{fmt.money.format(T(l))}</td>
                              <td className="px-2 text-right">{fmt.money.format(a)}</td>
                              <td className={`px-2 text-right ${vTone(a - T(l), g.type)}`}>{fmt.money.format(a - T(l))}</td>
                              <td className="px-1 text-right"><button type="button" aria-label={t["fin.delete"]} className="text-umber hover:text-red-800" onClick={() => setBudget(budget.filter((b) => b.id !== l.id))}>×</button></td>
                            </tr>
                          );
                        })}
                        <tr className="border-t-2 border-ink font-bold">
                          <td colSpan={6} className="px-2 py-1.5">
                            <button type="button" className="text-btn !py-0 font-normal" onClick={() => addLine(s)}>{t["fin.cf.addRow"]}</button>
                            <span className="float-right">{t["fin.cf.subtotal"]}</span>
                          </td>
                          <td className="px-2 text-right">{fmt.money.format(y.p)}</td>
                          <td className="px-2 text-right">{fmt.money.format(y.a)}</td>
                          <td className={`px-2 text-right ${vTone(y.a - y.p, g.type)}`}>{fmt.money.format(y.a - y.p)}</td>
                          <td />
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </section>
        ))}
      </>
    );
  };
  /** WEALTH SYSTEM: aset, kewajiban, kekayaan bersih bulan terpilih + perbandingan bulan lalu + rasio utang. */
  const wealthView = () => {
    const pos = (ym2: string, kind: "asset" | "liability") => balances.filter((b) => b.ym === ym2 && b.kind === kind);
    const sum = (rows: BalanceItem[]) => rows.reduce((s, b) => s + b.amount, 0);
    const A = sum(pos(month, "asset"));
    const Lb = sum(pos(month, "liability"));
    const nw = A - Lb;
    const pNw = sum(pos(prevMonth, "asset")) - sum(pos(prevMonth, "liability"));
    const rows = (kind: "asset" | "liability") => pos(month, kind).map((b) => [b.name, b.amount] as [string, number]).sort((a, b) => b[1] - a[1]);
    return (
      <>
        {A === 0 && Lb === 0 && <p className="mb-4 text-center italic text-umber">{t["fin.noBalances"]}</p>}
        <div className="grid gap-3 sm:grid-cols-4">
          {card("fin.assets", fmt.money.format(A), "text-olive")}
          {card("fin.liabilities", fmt.money.format(Lb), "text-red-800")}
          {card("fin.netWorth", fmt.money.format(nw), nw < 0 ? "text-red-800" : "", t["fin.vsPrev"].replace("{d}", (nw - pNw >= 0 ? "+" : "−") + fmt.money.format(Math.abs(nw - pNw))))}
          {card("fin.debtRatio", A > 0 ? fmt.pct.format(Lb / A).replace("+", "") : "—", "", t["fin.debtRatioNote"])}
        </div>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {shareList("fin.assets", rows("asset"), "#454d32")}
          {shareList("fin.liabilities", rows("liability"), "#991b1b")}
        </div>
      </>
    );
  };

  /** JURNAL TRANSAKSI — FORMAT PEMILIK: ringkasan In · Out · Variance, lalu tabel 12 kolom (Timestamp … Rekening BSI) untuk bulan terpilih.
   *  Data masuk dari tab Ledger (form catat). */
  const journalView = () => {
    const rows = [...inMonth].sort((a, b) => a.date.localeCompare(b.date) || (a.ts ?? "").localeCompare(b.ts ?? "") || a.id.localeCompare(b.id));
    const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
    const stamp = (ts?: string) => {
      if (!ts) return "—";
      const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(Date.parse(ts));
      const g = (k: string) => p.find((x) => x.type === k)?.value ?? "";
      return `${g("day")}/${g("month")}/${g("year")} ${g("hour")}${g("minute")}${g("second")}`;
    };
    const money2 = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", minimumFractionDigits: 2, maximumFractionDigits: 2 });
    const cols: DictKey[] = ["fin.j.timestamp", "fin.date", "fin.qty", "fin.amountRow", "fin.category", "fin.otherNote", "fin.type", "fin.account", "fin.jagoPocket", "fin.invoiceCol", "fin.platform", "fin.bsi"];
    return (
      <>
        {/* ringkasan: In · Out · Variance */}
        <div className="mx-auto mb-6 grid max-w-xl grid-cols-3 border border-ink text-center tabular-nums">
          {([["fin.inShort", inc, "text-olive"], ["fin.outShort", out, "text-red-800"], ["fin.variance", inc - out, inc - out < 0 ? "text-red-800" : "text-olive"]] as [DictKey, number, string][]).map(([k, v, tone], i) => (
            <div key={k} className={`p-3 ${i ? "border-l border-ink" : ""}`}>
              <p className="kicker !text-[0.62rem]">{t[k]}</p>
              <p className={`mt-1 font-display text-lg font-black ${tone}`}>{money2.format(v)}</p>
            </div>
          ))}
        </div>
        <div className="overflow-x-auto border border-ink">
          <table className="w-full min-w-[72rem] text-sm tabular-nums">
            <thead>
              <tr className="bg-fog/30 text-left">
                {cols.map((k) => (
                  <th key={k} className="whitespace-nowrap px-2 py-1.5 text-xs uppercase tracking-[0.08em]">{t[k]}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((x) => (
                <tr key={x.id} className="border-t border-fog align-top">
                  <td className="whitespace-nowrap px-2 py-1.5 text-umber">{stamp(x.ts)}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{dmy(x.date)}</td>
                  <td className="px-2 py-1.5 text-right">{x.qty ?? 1}</td>
                  <td className={`whitespace-nowrap px-2 py-1.5 text-right font-bold ${x.type === "in" ? "text-olive" : "text-red-800"}`}>{money2.format(x.amount)}</td>
                  <td className="px-2 py-1.5">{x.category || "—"}</td>
                  <td className="px-2 py-1.5 text-umber">{x.note || "—"}</td>
                  <td className="whitespace-nowrap px-2 py-1.5">{t[x.type === "in" ? "fin.in" : "fin.out"]}</td>
                  <td className="px-2 py-1.5">{x.account || "—"}</td>
                  <td className="px-2 py-1.5">{x.jagoPocket || "—"}</td>
                  <td className="px-2 py-1.5">{x.invoice ? <a href={x.invoice} target="_blank" rel="noreferrer" className="underline decoration-brass/50 hover:text-brass">↗</a> : "—"}</td>
                  <td className="px-2 py-1.5">{x.platform || "—"}</td>
                  <td className="px-2 py-1.5">{x.bsiAccount || "—"}</td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr><td colSpan={12} className="px-2 py-6 text-center italic text-umber/70">{t["fin.noTx"]}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </>
    );
  };
  return (
    <article>
      <header className="text-center mb-8">
        <p className="kicker">{t["fin.kicker"]}</p>
        <h1 className="type-page-title font-display mt-2">{t["fin.title"]}</h1>
        <p className="italic text-olive mt-3">{t["fin.subtitle"]}</p>
        <div className="rule-double mt-6" />
      </header>

      {/* PERIODE (paling atas, di atas tab): tahun & bulan berlaku untuk SEMUA tab */}
      <div className="mb-6 flex flex-col items-center gap-1">
        {/* tahun (h3) di atas, bulan (h4) di bawahnya */}
        <div className="flex flex-col items-center gap-1">
          <Stepper as="h3" className="type-year font-display" label={yr} onPrev={() => setYm(shiftYm(month, -12))} onNext={() => setYm(shiftYm(month, 12))} prevLabel={t["tl.prevYear"]} nextLabel={t["tl.nextYear"]} />
          <Stepper as="h4" className="type-entry font-display" label={fmt.monthLong.format(ymDate(month))} onPrev={() => setYm(shiftYm(month, -1))} onNext={() => setYm(shiftYm(month, 1))} prevLabel={t["fin.prevMonth"]} nextLabel={t["fin.nextMonth"]} />
        </div>
        {month !== thisMonth ? (
          <button type="button" className="text-btn text-btn-muted" onClick={() => setYm(null)}>{t["fin.thisMonth"]}</button>
        ) : (
          <span className="h-7" aria-hidden />
        )}
      </div>

      {/* tab */}
      <div role="tablist" className="mb-6 flex flex-wrap justify-center gap-x-6 gap-y-1">
        {TABS.map((id) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`text-btn ${tab === id ? "!text-ink underline" : "text-btn-muted"}`}>
            {t[TAB_LABEL[id]]}
          </button>
        ))}
      </div>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-xs text-umber">
        <span>{status === "ok" ? t["fin.saved"] : status === "loading" ? "…" : t["fin.unsaved"]}</span>
        <button type="button" className="text-btn" onClick={download}>{t["fin.export"]}</button>
      </div>

      {tab === "dashboard" && (
        <>
          {all.length === 0 && <p className="mb-6 text-center italic text-umber">{t["fin.empty"]}</p>}

          {/* 1. diagram garis per tahun sejak data pertama */}
          <FinanceChart txs={all} />

          {/* 2–3. tren bulanan */}
          {trendTable("fin.incomeTrend", "in")}
          {trendTable("fin.outcomeTrend", "out")}

          <Ornament />

          {/* 4. ringkasan bulan terpilih */}
          <section>
            <h2 className="type-title-lg font-display text-center">{t["fin.summary"].replace("{month}", fmt.monthYear.format(ymDate(sMonth)))}</h2>
            <div className="mx-auto mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
              <div className="border border-ink p-4">
                <p className="kicker !text-[0.62rem]">{t["fin.status"]}</p>
                <p className={`mt-1 font-display text-2xl font-black ${sNet > 0 ? "text-olive" : sNet < 0 ? "text-red-800" : ""}`}>
                  {t[sNet > 0 ? "fin.surplus" : sNet < 0 ? "fin.deficit" : "fin.balanced"]} · <span className="tabular-nums">{fmt.money.format(sNet)}</span>
                </p>
                <p className="mt-1 text-xs text-umber">{t["fin.vsPrev"].replace("{d}", (sNet - prevNet >= 0 ? "+" : "−") + fmt.money.format(Math.abs(sNet - prevNet)))}</p>
              </div>
              <div className="border border-ink p-4">
                <p className="kicker !text-[0.62rem]">{t["fin.ratio"]}</p>
                <p className="mt-1 font-display text-2xl font-black tabular-nums">{sOut > 0 ? `${fmt.ratio.format(sIn / sOut)} : 1` : "—"}</p>
                <p className="mt-1 text-xs text-umber">
                  {t["fin.ratioNote"]} · {fmt.money.format(sIn)} / {fmt.money.format(sOut)}
                </p>
              </div>
            </div>
          </section>

          {/* 5. ringkasan pemasukan & pengeluaran — sumber data menyusul */}
          <section className="mt-10 text-center">
            <h2 className="type-title-lg font-display">{t["fin.ieSummary"]}</h2>
            <p className="mt-2 text-sm italic text-umber">{t["fin.ieSoon"]}</p>
          </section>

          {/* 6. neraca saldo (saldo akumulatif) tahun terpilih */}
          <section className="mt-10">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3 border-b border-ink pb-2">
              <h2 className="type-title-lg font-display">{t["fin.balanceSheet"]}</h2>
              <span className="text-sm text-olive">{yr}</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[36rem] text-sm tabular-nums">
                <thead>
                  <tr className="bg-fog/30 text-right">
                    <th className="px-2 py-1.5 text-left">{t["fin.month"]}</th>
                    <th className="px-2">{t["fin.opening"]}</th>
                    <th className="px-2">{t["fin.in"]}</th>
                    <th className="px-2">{t["fin.out"]}</th>
                    <th className="px-2">{t["fin.closing"]}</th>
                  </tr>
                </thead>
                <tbody>
                  {sheet.map((r, i) => (
                    <tr key={i} className="border-t border-fog text-right">
                      <td className="px-2 py-1.5 text-left capitalize">{fmt.monthYear.format(Date.UTC(yr, i, 1))}</td>
                      <td className="px-2">{fmt.money.format(r.opening)}</td>
                      <td className="px-2 text-olive">{r.income ? fmt.money.format(r.income) : "—"}</td>
                      <td className="px-2 text-red-800">{r.expense ? fmt.money.format(r.expense) : "—"}</td>
                      <td className={`px-2 font-bold ${r.closing < 0 ? "text-red-800" : ""}`}>{fmt.money.format(r.closing)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          {/* 7–8. aset & kewajiban: diagram batang + garis + pertumbuhan per bulan */}
          {stockSection("asset")}
          {stockSection("liability")}
        </>
      )}

      {tab === "cashflow" && cashflowView()}
      {tab === "wealth" && wealthView()}
      {tab === "journal" && journalView()}

      {tab === "ledger" && (
        <>
          <div className="grid gap-4 sm:grid-cols-3 mb-6">
            <div className="border border-ink p-3"><p className="kicker !text-[0.62rem]">{t["fin.balanceAll"]}</p><p className={`font-display font-black text-2xl mt-1 tabular-nums ${balance < 0 ? "text-red-800" : ""}`}>{fmt.money.format(balance)}</p></div>
            <div className="border border-ink p-3"><p className="kicker !text-[0.62rem]">{t["fin.incomeMonth"]}</p><p className="font-display font-black text-2xl mt-1 tabular-nums text-olive">{fmt.money.format(inc)}</p></div>
            <div className="border border-ink p-3"><p className="kicker !text-[0.62rem]">{t["fin.expenseMonth"]}</p><p className="font-display font-black text-2xl mt-1 tabular-nums text-red-800">{fmt.money.format(out)}</p></div>
          </div>

          <section className="border border-ink p-4 mb-8">
            <h2 className="type-title-md font-display border-b border-fog pb-2 mb-3">{t["fin.record"]}</h2>
            <form onSubmit={(e) => { e.preventDefault(); add(); }} className="grid gap-3 sm:grid-cols-6">
              <div className="sm:col-span-2"><label className={label} htmlFor="f-date">{t["fin.date"]}</label><input id="f-date" type="date" className={field} value={form.date || todayIso} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
              <div className="sm:col-span-2">
                <span className={label}>{t["fin.type"]}</span>
                <div className="flex border border-ink">
                  {(["out", "in"] as const).map((k) => (
                    <button key={k} type="button" onClick={() => setForm({ ...form, type: k })} className={`flex-1 py-1.5 text-sm ${form.type === k ? (k === "in" ? "bg-olive text-paper" : "bg-red-900 text-paper") : "hover:bg-fog/40"}`}>{t[k === "in" ? "fin.in" : "fin.out"]}</button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2"><label className={label} htmlFor="f-cat">{t["fin.category"]}</label><input id="f-cat" list="cats" className={field} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></div>
              <div className="sm:col-span-2"><label className={label} htmlFor="f-amt">{t["fin.amount"]}</label><input id="f-amt" inputMode="numeric" className={field} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="50000" /></div>
              <div className="sm:col-span-1"><label className={label} htmlFor="f-qty">{t["fin.qty"]}</label><input id="f-qty" inputMode="decimal" className={field} value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} /></div>
              <div className="sm:col-span-5"><label className={label} htmlFor="f-note">{t["fin.otherNote"]}</label><input id="f-note" className={field} maxLength={300} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className={label} htmlFor="f-acc">{t["fin.account"]}</label><input id="f-acc" list="accs" className={field} maxLength={80} value={form.account} onChange={(e) => setForm({ ...form, account: e.target.value })} /><datalist id="accs">{opts("account", ["Dompet", "Bank Jago", "BSI"]).map((c) => <option key={c} value={c} />)}</datalist></div>
              <div className="sm:col-span-2"><label className={label} htmlFor="f-jago">{t["fin.jagoPocket"]}</label><input id="f-jago" list="jagos" className={field} maxLength={80} value={form.jagoPocket} onChange={(e) => setForm({ ...form, jagoPocket: e.target.value })} /><datalist id="jagos">{opts("jagoPocket", []).map((c) => <option key={c} value={c} />)}</datalist></div>
              <div className="sm:col-span-2"><label className={label} htmlFor="f-bsi">{t["fin.bsi"]}</label><input id="f-bsi" list="bsis" className={field} maxLength={80} value={form.bsiAccount} onChange={(e) => setForm({ ...form, bsiAccount: e.target.value })} /><datalist id="bsis">{opts("bsiAccount", []).map((c) => <option key={c} value={c} />)}</datalist></div>
              <div className="sm:col-span-2"><label className={label} htmlFor="f-plat">{t["fin.platform"]}</label><input id="f-plat" list="plats" className={field} maxLength={80} value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })} /><datalist id="plats">{opts("platform", []).map((c) => <option key={c} value={c} />)}</datalist></div>
              <div className="sm:col-span-3"><label className={label} htmlFor="f-inv">{t["fin.invoice"]}</label><input id="f-inv" type="url" placeholder="https://…" className={field} maxLength={500} value={form.invoice} onChange={(e) => setForm({ ...form, invoice: e.target.value })} /></div>
              <div className="sm:col-span-1 flex items-end"><button type="submit" className="btn btn-brass w-full">{t["fin.save"]}</button></div>
            </form>
          </section>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <h2 className="type-title-lg font-display capitalize">{fmt.monthYear.format(ymDate(month))}</h2>
            <span className="text-sm text-olive tabular-nums">{t["fin.net"]}: <b className={inc - out < 0 ? "text-red-800" : ""}>{fmt.money.format(inc - out)}</b></span>
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
            <div className="border border-ink overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="bg-fog/30 text-left"><th className="px-2 py-1.5">{t["fin.date"]}</th><th className="px-2">{t["fin.category"]}</th><th className="px-2">{t["fin.note"]}</th><th className="px-2 text-right">{t["fin.amountRow"]}</th><th /></tr></thead>
                <tbody>
                  {inMonth.length === 0 && <tr><td colSpan={5} className="px-2 py-8 text-center italic text-umber/70">{t["fin.noTx"]}</td></tr>}
                  {inMonth.map((x) => (
                    <tr key={x.id} className="border-t border-fog">
                      <td className="px-2 py-1.5 whitespace-nowrap tabular-nums">{x.date}</td>
                      <td className="px-2">{x.category || "—"}</td>
                      <td className="px-2 text-umber">{x.note}</td>
                      <td className={`px-2 text-right tabular-nums font-bold ${x.type === "in" ? "text-olive" : "text-red-800"}`}>{x.type === "in" ? "+" : "−"}{fmt.money.format(x.amount)}</td>
                      <td className="px-2 text-right"><button type="button" aria-label={t["fin.delete"]} className="text-umber hover:text-red-800" onClick={() => setTxs(all.filter((y) => y.id !== x.id))}>×</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <aside className="space-y-4 text-sm">
              {(["out", "in"] as const).map((type) => {
                const rows = sumBy(inMonth, type, t["fin.noCat"]);
                return (
                  <div key={type} className="border border-ink p-3">
                    <p className="kicker !text-[0.62rem]">{t[type === "out" ? "fin.byCatOut" : "fin.byCatIn"]}</p>
                    <ul className="mt-1 space-y-0.5">
                      {rows.map(([c, v]) => <li key={c} className="flex justify-between gap-2"><span>{c}</span><b className="tabular-nums">{fmt.money.format(v)}</b></li>)}
                      {rows.length === 0 && <li className="italic text-umber/70">—</li>}
                    </ul>
                  </div>
                );
              })}
            </aside>
          </div>

          {/* posisi aset & kewajiban bulan ini (nilai akhir bulan) */}
          <section className="mt-10 border border-ink p-4">
            <div className="mb-1 flex flex-wrap items-baseline justify-between gap-3 border-b border-fog pb-2">
              <h2 className="type-title-md font-display">{t["fin.balances"]} · <span className="capitalize">{fmt.monthYear.format(ymDate(month))}</span></h2>
              {balances.every((b) => b.ym !== month) && balances.some((b) => b.ym === shiftYm(month, -1)) && (
                <button
                  type="button"
                  className="text-btn"
                  onClick={() => setBalances([...balances, ...balances.filter((b) => b.ym === shiftYm(month, -1)).map((b) => ({ ...b, id: crypto.randomUUID().slice(0, 12), ym: month }))])}
                >
                  {t["fin.copyPrev"]}
                </button>
              )}
            </div>
            <p className="mb-3 text-xs italic text-umber">{t["fin.balancesNote"]}</p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const amount = Math.round(Number(bForm.amount.replace(/[^\d]/g, "")));
                if (!bForm.name.trim() || !amount) return;
                setBalances([...balances, { id: crypto.randomUUID().slice(0, 12), ym: month, kind: bForm.kind, name: bForm.name.trim(), amount }]);
                setBForm({ ...bForm, name: "", amount: "" });
              }}
              className="grid gap-3 sm:grid-cols-6"
            >
              <div className="sm:col-span-2">
                <span className={label}>{t["fin.type"]}</span>
                <div className="flex border border-ink">
                  {(["asset", "liability"] as const).map((k) => (
                    <button key={k} type="button" onClick={() => setBForm({ ...bForm, kind: k })} className={`flex-1 py-1.5 text-sm ${bForm.kind === k ? (k === "asset" ? "bg-olive text-paper" : "bg-red-900 text-paper") : "hover:bg-fog/40"}`}>
                      {t[k === "asset" ? "fin.asset" : "fin.liability"]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="sm:col-span-2"><label className={label} htmlFor="b-name">{t["fin.name"]}</label><input id="b-name" list="bnames" className={field} maxLength={80} value={bForm.name} onChange={(e) => setBForm({ ...bForm, name: e.target.value })} /><datalist id="bnames">{[...new Set(balances.map((b) => b.name))].map((n) => <option key={n} value={n} />)}</datalist></div>
              <div className="sm:col-span-1"><label className={label} htmlFor="b-amt">{t["fin.amount"]}</label><input id="b-amt" inputMode="numeric" className={field} value={bForm.amount} onChange={(e) => setBForm({ ...bForm, amount: e.target.value })} /></div>
              <div className="sm:col-span-1 flex items-end"><button type="submit" className="btn btn-brass w-full">{t["fin.add"]}</button></div>
            </form>
            <div className="mt-4 grid gap-4 sm:grid-cols-2 text-sm">
              {(["asset", "liability"] as const).map((k) => {
                const rows = balances.filter((b) => b.ym === month && b.kind === k);
                const sum = rows.reduce((s, b) => s + b.amount, 0);
                return (
                  <div key={k}>
                    <p className="kicker !text-[0.62rem] flex justify-between"><span>{t[k === "asset" ? "fin.assets" : "fin.liabilities"]}</span><b className="tabular-nums">{fmt.money.format(sum)}</b></p>
                    <ul className="mt-1 space-y-0.5">
                      {rows.map((b) => (
                        <li key={b.id} className="flex items-center justify-between gap-2 border-b border-fog/60 py-0.5">
                          <span>{b.name}</span>
                          <span className="flex items-center gap-2">
                            <b className="tabular-nums">{fmt.money.format(b.amount)}</b>
                            <button type="button" aria-label={t["fin.delete"]} className="text-umber hover:text-red-800" onClick={() => setBalances(balances.filter((x) => x.id !== b.id))}>×</button>
                          </span>
                        </li>
                      ))}
                      {rows.length === 0 && <li className="italic text-umber/70">—</li>}
                    </ul>
                  </div>
                );
              })}
            </div>
            {balances.every((b) => b.ym !== month) && <p className="mt-2 text-xs italic text-umber/80">{t["fin.noBalances"]}</p>}
          </section>
        </>
      )}
    </article>
  );
}
