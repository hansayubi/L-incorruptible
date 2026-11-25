import { Fragment, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { Link, useNavigate } from "react-router";
import { ExportDialog, type ExportChoice } from "@/components/finance/ExportDialog";
import { FinanceChart } from "@/components/finance/FinanceChart";
import { GroupAllButtons, GroupToggle } from "@/components/finance/RowGroups";
import { groupRows, useOpenGroups } from "@/lib/finance-groups";
import { addPurchase, deleteTx as deleteFrom, editDropsAsset, editPurchase, failed, makePayment, purchaseLocked, type CreditError, type Result as BooksResult } from "@/lib/finance-credit";
import { MonthlyCharts } from "@/components/finance/MonthlyCharts";
import { useLang } from "@/components/i18n/lang-context";
import { adminApi } from "@/lib/admin-api";
import { allocateActuals, applySpelling, budgetAt, budgetConfirm, budgetGhost, budgetPatch, budgetRemove, looseKey, makeSpeller, spellingUses, normalizeTxs, parseDecimal, parseRupiah, ASSET_GROUPS, groupOf, isCashGroup, LIABILITY_GROUPS, usableOf, type AssetGroup, type BalanceGroup, type BudgetLine, type CfSection, type LiabilityGroup, type SpellEntry, type SpellField, type SpellUse } from "@/lib/finance";
import { creditPlan, DEBT_SOURCES, dueDate, expenseOf, expenseParts, incomeOf, isDebtPay, isPurchase, planPayments, planStatus, type CreditCls } from "@/lib/finance";
import { dueStatus, type DebtDue, type DueState } from "@/lib/finance";
import { balanceSheet, monthlyChange, monthlyTotals, monthTotal, monthlyWealth, shiftYm, wealthSeries, type BalanceItem, type FinanceTx, type Position } from "@/lib/finance";
import { buildFinanceExport, EXPORT_TABS, monthRange, toCsvFile, toMarkdownFile, type ExportDoc, type ExportTab } from "@/lib/finance-export";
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
// dan BUKU KAS (form catat: 4 jenis + pos Dari/Ke → saldo pos Wealth ikut bergeser). Aset & kewajiban diisi di tab WEALTH SYSTEM (tabel per golongan). Semua teks lewat kamus `fin.*` (5 bahasa).

// Urutan tab (kiri → kanan); Buku Kas selalu PALING KANAN. Kamus Ejaan (dictionary) = daftar ejaan baku, tidak ikut ekspor.
const TABS = ["dashboard", "cashflow", "wealth", "journal", "dictionary", "ledger"] as const;
type Tab = (typeof TABS)[number];
const TAB_LABEL: Record<Tab, DictKey> = {
  dashboard: "fin.tab.dashboard",
  cashflow: "fin.tab.cashflow",
  wealth: "fin.tab.wealth",
  journal: "fin.tab.journal",
  dictionary: "fin.tab.dictionary",
  ledger: "fin.tab.ledger",
};

/** Nama tempat pemakaian tulisan (tab Kamus Ejaan). */
const FIELD_LABEL: Record<SpellField, DictKey> = { item: "fin.cf.item", sub: "fin.cf.sub", category: "fin.category", pos: "fin.d.field.pos" };

const field = "w-full border border-ink bg-paper px-2 py-1.5 text-base";
const label = "block text-xs uppercase tracking-[0.14em] text-umber mb-1";
// Saran kategori = isi data (disimpan apa adanya), jadi tetap satu bahasa.
const DEFAULT_CATS = ["Gaji", "Usaha", "Makan", "Transport", "Tagihan", "Belanja", "Sedekah", "Tabungan", "Lainnya"];

/** Nama & keterangan golongan Wealth System (kamus fin.w.*). */
const G_LABEL: Record<BalanceGroup, DictKey> = {
  current: "fin.w.g.current",
  investment: "fin.w.g.investment",
  noncurrent: "fin.w.g.noncurrent",
  productive: "fin.w.g.productive",
  personal: "fin.w.g.personal",
  debt: "fin.w.g.debt",
  paylater: "fin.w.g.paylater",
};
const G_DESC: Record<BalanceGroup, DictKey> = {
  current: "fin.w.d.current",
  investment: "fin.w.d.investment",
  noncurrent: "fin.w.d.noncurrent",
  productive: "fin.w.d.productive",
  personal: "fin.w.d.personal",
  debt: "fin.w.d.debt",
  paylater: "fin.w.d.paylater",
};
/** Label satu pos: "Item · Sub-item" (mis. "PC · Monitor LG"). */
const posLabel = (b: { name?: string; sub?: string }) => (b.sub ? `${b.name || "—"} · ${b.sub}` : b.name || "—");

/** Jenis transaksi di form Buku Kas (5 tombol). credit = BELANJA DENGAN UTANG · pay = bayar utang; keduanya disimpan sebagai
 *  type "debt". Pengeluarannya dihitung lewat expenseParts (finance.ts): konsumtif = pokok saat belanja, bayar utang = bunga + denda. */
type TxKind = "out" | "in" | "pay" | "transfer" | "credit";
const TX_KINDS: TxKind[] = ["out", "in", "credit", "pay", "transfer"];
const KIND_LABEL: Record<TxKind, DictKey> = { out: "fin.out", in: "fin.in", pay: "fin.k.pay", transfer: "fin.k.transfer", credit: "fin.k.credit" };
/** Jenis tampilan sebuah transaksi (data lama sudah dirapikan normalizeTxs: belanja utang selalu punya `credit`). */
const kindOf = (x: FinanceTx): TxKind =>
  x.type === "transfer" ? "transfer" : x.type === "in" ? "in" : x.type === "debt" ? (x.credit ? "credit" : "pay") : "out";

/** Nama bagian Monthly Cash Flow (kamus). */
const SEC_LABEL: Record<CfSection, DictKey> = { active: "fin.cf.active", other: "fin.cf.other", fixed: "fin.cf.fixed", variable: "fin.cf.variable", discretionary: "fin.cf.discretionary" };

/** Timestamp format jurnal pemilik, jam WIB: "dd/mm/yyyy HHMMSS". */
function stampWib(ts?: string) {
  if (!ts) return "—";
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(Date.parse(ts));
  const g = (k: string) => p.find((x) => x.type === k)?.value ?? "";
  return `${g("day")}/${g("month")}/${g("year")} ${g("hour")}${g("minute")}${g("second")}`;
}

/** Unduh Blob sebagai berkas. */
function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function sumBy(txs: FinanceTx[], type: "in" | "out", none: string) {
  const by = new Map<string, number>();
  for (const t of txs) {
    // pengeluaran per kategori lewat expenseParts (belanja dengan utang konsumtif, biaya utang)
    const parts = type === "in" ? (t.type === "in" ? [{ amount: t.amount, category: t.category }] : []) : expenseParts(t);
    for (const p of parts) by.set(p.category || none, (by.get(p.category || none) ?? 0) + p.amount);
  }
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

/** Kolom bilangan desimal (Q): selama diketik teksnya dipertahankan apa adanya ("1," / "1,5"), nilai dikirim bila terbaca. */
/** Kolom Rupiah: tampil berkelompok titik ("1.534.500"), tetapi SELAMA DIKETIK berupa angka polos ("1534500"). Dulu kolom
 *  diformat ulang tiap ketukan → menghapus satu digit ("1.534.50") terbaca desimal ,50 dan angka melompat. */
const GRP = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 0 });
function MoneyInput({ value, onChange, className, blankZero = true }: { value: number | undefined; onChange: (n: number) => void; className: string; blankZero?: boolean }) {
  const [draft, setDraft] = useState<string | null>(null);
  const shown = value == null || (blankZero && value === 0) ? "" : GRP.format(value);
  return (
    <input
      inputMode="numeric"
      className={className}
      value={draft ?? shown}
      onFocus={(e) => {
        setDraft(value == null || (blankZero && value === 0) ? "" : String(value));
        const el = e.currentTarget;
        requestAnimationFrame(() => el.select());
      }}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        // khusus angka: selain digit, titik & koma langsung dibuang (huruf tidak pernah tampil)
        const v = e.target.value.replace(/[^\d.,]/g, "");
        setDraft(v);
        onChange(parseRupiah(v));
      }}
    />
  );
}

/** Sel "Bayar" di Debt payments: isi jumlah lalu tombol → onPay mengembalikan true bila tercatat (kolom dikosongkan). */
function PayCell({ className, label, onPay }: { className: string; label: string; onPay: (n: number) => boolean }) {
  const [v, setV] = useState(0);
  return (
    <div className="flex items-center gap-1">
      <MoneyInput className={className + " text-right tabular-nums"} value={v} onChange={setV} />
      <button type="button" className="text-btn !py-0 text-xs" disabled={v <= 0} onClick={() => { if (onPay(v)) setV(0); }}>{label}</button>
    </div>
  );
}

function DecimalInput({ value, onChange, className }: { value: number; onChange: (n: number) => void; className: string }) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      inputMode="decimal"
      className={className}
      value={draft ?? String(value).replace(".", ",")}
      onFocus={() => setDraft(String(value).replace(".", ","))}
      onBlur={() => setDraft(null)}
      onChange={(e) => {
        // khusus angka: digit + satu pemisah desimal (koma/titik)
        const v = e.target.value.replace(/[^\d.,]/g, "").replace(/([.,].*)[.,]/g, "$1");
        setDraft(v);
        const n = parseDecimal(v);
        if (Number.isFinite(n) && n >= 0) onChange(n);
        else if (v === "") onChange(0);
      }}
    />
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
  const navigate = useNavigate();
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
  const [dues, setDues] = useState<DebtDue[]>([]); // tagihan utang berjadwal (Cash Flow → Debt payments)
  const [balances, setBalances] = useState<BalanceItem[]>([]); // posisi aset / kewajiban per bulan
  const [budget, setBudget] = useState<BudgetLine[]>([]); // anggaran Monthly Cash Flow (berantai: lihat budgetAt)
  const [confirming, setConfirming] = useState<string[]>([]); // baris warisan yang sedang beranimasi ✓ sebelum disimpan
  const [delKey, setDelKey] = useState<string | null>(null); // baris anggaran yang menunggu konfirmasi hapus
  const grp = useOpenGroups(); // grup baris ber-Item sama (tertutup bawaan); kunci = "<tabel>|<kunci grup>"
  const [editId, setEditId] = useState<string | null>(null); // pembelian dengan utang yang sedang diedit (panel)
  const [draft, setDraft] = useState({ cls: "" as CreditCls, source: "", category: "", note: "", amount: "", installment: "", tenor: "", firstDue: "", assetGroup: "productive" as AssetGroup });
  const [onlyUnclassified, setOnlyUnclassified] = useState(false); // filter Jurnal
  const [notice, setNotice] = useState(""); // pesan penolakan (hapus/edit)
  const [spelling, setSpelling] = useState<SpellEntry[]>([]); // Kamus Ejaan
  const [dictForm, setDictForm] = useState({ word: "", aliases: "", note: "", q: "" });
  const [dictMsg, setDictMsg] = useState("");
  const [status, setStatus] = useState<"loading" | "ok" | "error" | "stale">("loading");
  // versi berkas saat dimuat/terakhir disimpan (dikirim saat simpan → server menolak bila berkas berubah dari luar) + isi terakhir yang sudah sinkron dengan berkas
  const revRef = useRef("");
  const syncedRef = useRef("");
  const [ym, setYm] = useState<string | null>(null); // bulan buku kas "YYYY-MM"
  const [exportOpen, setExportOpen] = useState(false);
  const [form, setForm] = useState({
    date: "", kind: "out" as TxKind, from: "", to: "", category: "", amount: "", note: "", qty: "1", invoice: "", platform: "",
    // belanja dengan utang
    source: "", cls: "" as CreditCls | "", installment: "", tenor: "", firstDue: "", assetGroup: "productive" as AssetGroup,
    // bayar utang
    principal: "", interest: "", fee: "", planTx: "",
  });

  // muat dari berkas di laptop
  useEffect(() => {
    adminApi
      .getFinance()
      .then((d) => {
        const bal = Array.isArray(d.balances) ? (d.balances as BalanceItem[]) : [];
        const liab = new Set(bal.filter((b) => b.kind === "liability").map((b) => b.pid));
        const txsNew = normalizeTxs(Array.isArray(d.transactions) ? (d.transactions as FinanceTx[]) : [], liab);
        const budgetNew = Array.isArray(d.budget) ? (d.budget as BudgetLine[]) : [];
        const spellNew = Array.isArray(d.spelling) ? (d.spelling as SpellEntry[]) : [];
        setTxs(txsNew);
        setBalances(bal);
        setBudget(budgetNew);
        setSpelling(spellNew);
        const duesNew = Array.isArray(d.dues) ? (d.dues as DebtDue[]) : [];
        setDues(duesNew);
        revRef.current = d.rev ?? "";
        syncedRef.current = JSON.stringify({ transactions: txsNew, balances: bal, budget: budgetNew, spelling: spellNew, dues: duesNew });
        setStatus("ok");
      })
      .catch(() => setStatus("error"));
  }, []);
  // simpan otomatis 0,5 dtk setelah berubah — HANYA bila data sudah termuat (txs == null saat muat gagal → berkas tidak
  // pernah ditimpa data kosong). Gagal simpan TIDAK menghentikan simpan berikutnya: tiap perubahan dicoba lagi, dan
  // selama gagal dicoba ulang tiap 5 dtk (tanda "belum tersimpan" tampil sampai berhasil).
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    if (txs == null || status === "stale") return;
    // tidak ada perubahan nyata sejak dimuat/disimpan → JANGAN menulis berkas (dulu: membuka halaman saja sudah menimpa berkas)
    const snapshot = JSON.stringify({ transactions: txs, balances, budget, spelling, dues });
    if (snapshot === syncedRef.current) return;
    let alive = true;
    const id = setTimeout(() => {
      adminApi
        .saveFinance({ transactions: txs, balances, budget, spelling, dues, baseRev: revRef.current })
        .then((r) => r)
        .catch(() => ({ ok: false, stale: false, rev: undefined as string | undefined }))
        .then((r) => {
          if (!alive) return;
          if (r.ok) {
            revRef.current = r.rev ?? revRef.current;
            syncedRef.current = snapshot;
            setStatus("ok");
          } else if (r.stale) {
            setStatus("stale");
          } else {
            setStatus("error");
            setTimeout(() => alive && setRetry((n) => n + 1), 5000);
          }
        });
    }, 500);
    return () => {
      alive = false;
      clearTimeout(id);
    };
  }, [txs, balances, budget, spelling, dues, retry, status]);

  // Escape menutup panel Ubah
  useEffect(() => {
    if (!editId) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setEditId(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [editId]);
  const all = useMemo(() => txs ?? [], [txs]);
  /** Saran isian kolom jurnal: nilai bawaan + yang pernah dipakai. */
  const opts = (k: "platform", base: string[]) => [...new Set([...base, ...(txs ?? []).map((x) => x[k]).filter((v): v is string => !!v)])];
  const speller = useMemo(() => makeSpeller(spelling), [spelling]);
  // saran kategori/Item: bawaan + ejaan baku di Kamus + yang pernah dipakai (sudah dibakukan, tanpa duplikat ejaan)
  const cats = useMemo(() => {
    const seen = new Map<string, string>();
    for (const c of [...spelling.map((e) => e.word), ...DEFAULT_CATS, ...all.map((x) => x.category), ...budget.map((b) => b.item)]) {
      const v = speller.canon(c ?? "");
      if (v && !seen.has(looseKey(v))) seen.set(looseKey(v), v);
    }
    return [...seen.values()].sort((a, b) => a.localeCompare(b, "id"));
  }, [all, budget, spelling, speller]);

  if (!todayIso || txs == null) {
    return <p className="italic text-umber">{status === "error" ? t["fin.loadError"] : t["fin.loading"]}</p>;
  }

  const thisMonth = todayIso.slice(0, 7);
  const month = ym ?? thisMonth;
  const sMonth = month; // ringkasan dashboard memakai bulan yang sama dengan tab bulanan
  const yr = Number(month.slice(0, 4)); // tahun = tahun dari periode aktif (pemilih paling atas)
  const ymDate = (s: string) => Date.parse(`${s}-01T00:00:00Z`);

  // ── POSISI WEALTH (berantai, lihat wealthSeries) ──
  const formYm = (form.date || todayIso).slice(0, 7);
  const lastYm = [month, thisMonth, `${yr}-12`, formYm].sort().at(-1)!;
  const series = wealthSeries(balances, all, "0000-00", lastYm);
  const posAt = (m: string): Position[] => series.get(m) ?? [];
  /** nama terakhir tiap pos (untuk transaksi lama yang posnya sudah ditutup) */
  const pidName = new Map<string, string>();
  for (const b of [...balances].sort((a, c) => a.ym.localeCompare(c.ym))) if (b.name !== undefined || b.sub !== undefined) pidName.set(b.pid, posLabel({ name: b.name ?? "", sub: b.sub }));
  const flowText = (x: FinanceTx) => (x.from || x.to ? `${x.from ? pidName.get(x.from) ?? "?" : "—"} → ${x.to ? pidName.get(x.to) ?? "?" : "—"}` : "");

  // ── BUKU KAS ──
  const inMonth = all.filter((x) => x.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
  const inc = monthTotal(all, month, "in");
  const out = monthTotal(all, month, "out");
  const balance = all.reduce((s, x) => s + incomeOf(x) - expenseOf(x), 0);
  // saldo kas sebenarnya = aset lancar di Wealth System pada akhir bulan terpilih (null = belum ada pos bulan itu)
  const cashPos = posAt(month).filter((p) => p.kind === "asset" && p.group === "current");
  const cashNow = cashPos.length ? cashPos.reduce((s, p) => s + p.amount, 0) : null;
  // pilihan pos Dari/Ke = posisi bulan tanggal transaksi
  const formPos = posAt(formYm);
  const posById = new Map(formPos.map((p) => [p.pid, p]));
  const assetsOpt = formPos.filter((p) => p.kind === "asset");
  const liabOpt = formPos.filter((p) => p.kind === "liability");
  // Pengeluaran HANYA dari aset (belanja memakai utang = jenis "Belanja dengan utang", supaya tidak tumpang-tindih)
  const fromOpts = form.kind === "in" || form.kind === "credit" ? [] : assetsOpt;
  const toOpts = form.kind === "out" || form.kind === "credit" ? [] : form.kind === "pay" ? liabOpt : assetsOpt;
  const needBoth = form.kind === "pay" || form.kind === "transfer";
  // Pemasukan/pengeluaran WAJIB memilih pos bila bulan itu sudah punya pos Wealth (pencatatan berantai) — supaya
  // saldo Wealth tidak diam-diam berbeda dari Buku Kas. Bulan tanpa pos (rekap lama) tetap boleh tanpa pos.
  const missingPos = formPos.length > 0 && ((form.kind === "in" && !form.to) || (form.kind === "out" && !form.from));
  // ── belanja dengan utang: hitungan rencana cicilan (ditampilkan sebelum disimpan) ──
  const cPrincipal = parseRupiah(form.amount);
  const cInstallment = parseRupiah(form.installment);
  const cTenor = Number(form.tenor);
  const cPlan = creditPlan(cPrincipal, cInstallment, cTenor);
  const creditOk =
    !!form.source.trim() && (form.cls === "consumptive" || form.cls === "productive") && (form.cls !== "consumptive" || !!speller.canon(form.category)) && cPlan.ok && !!form.firstDue;
  // ── bayar utang: pokok + bunga + denda; cicilan berikutnya terisi otomatis dari jadwal pembelian ──
  const payTarget = form.kind === "pay" ? posById.get(form.to) : undefined;
  const plansFor = (pid: string) => all.filter((x) => isPurchase(x) && x.from === pid && x.credit?.tenor && x.credit.installment && x.credit.firstDue);
  const payPlans = form.kind === "pay" && form.to ? plansFor(form.to) : [];
  const pPrincipal = parseRupiah(form.principal);
  const pInterest = parseRupiah(form.interest);
  const pFee = parseRupiah(form.fee);
  // saldo pos asal (aset) — hanya untuk PERINGATAN (tidak memblokir simpan: saldo Wealth bisa belum direkonsiliasi)
  const fromPosCash = (() => { const p = posById.get(form.from); return p && p.kind === "asset" ? p.amount : null; })();
  const formAmount = form.kind === "pay" ? pPrincipal + pInterest + pFee : form.kind === "credit" ? cPrincipal : parseRupiah(form.amount);
  /** isi pokok & bunga cicilan berikutnya (pokok dibatasi sisa pokok) */
  const autofill = (to: string, planId: string) => {
    const plan = all.find((x) => x.id === planId);
    const st = plan ? planStatus(plan, all) : null;
    const rest = posById.get(to)?.amount ?? 0;
    return st?.next
      ? { principal: String(Math.min(st.next.principal, rest)), interest: String(st.next.interest) }
      : { principal: "", interest: "" };
  };
  const pickPayTarget = (to: string) => {
    const plans = plansFor(to);
    const planTx = plans.length === 1 ? plans[0].id : "";
    setForm({ ...form, to, planTx, fee: "", ...autofill(to, planTx) });
  };
  const overpay = !!payTarget && pPrincipal > payTarget.amount;
  const formOk =
    form.kind === "credit"
      ? creditOk
      : !missingPos && !overpay && (form.kind !== "pay" || formAmount > 0) && (!needBoth || (!!form.from && !!form.to && form.from !== form.to));
  const add = () => {
    const amount = formAmount;
    const date = form.date || todayIso;
    if (!amount || !formOk) return;
    const id = crypto.randomUUID().slice(0, 12);
    const ts = new Date(now!).toISOString(); // Timestamp = waktu pencatatan (now pasti ada: halaman baru tampil setelah jam siap)
    const opt = (v: string) => (v.trim() ? v.trim() : undefined);
    const qty = parseDecimal(form.qty);
    const base = { id, ts, date, note: form.note.trim(), qty: Number.isFinite(qty) && qty > 0 ? qty : 1, invoice: opt(form.invoice), platform: opt(form.platform) };
    if (form.kind === "credit") {
      const r = addPurchase(
        { txs: all, balances },
        {
          id, ts, date, source: form.source, cls: form.cls, category: speller.canon(form.category), note: form.note, principal: cPrincipal,
          installment: cInstallment, tenor: cTenor, firstDue: form.firstDue, assetGroup: form.assetGroup, extra: { qty: base.qty, invoice: base.invoice, platform: base.platform },
        },
        newPid,
      );
      if (!applyBooks(r)) return;
      setForm({ ...form, amount: "", note: "", qty: "1", invoice: "", installment: "", tenor: "", firstDue: "", category: "" });
      return;
    }
    const from = form.kind === "in" ? undefined : form.from || undefined;
    const to = form.kind === "out" ? undefined : form.to || undefined;
    // kolom jurnal (Rekening Transaksi / Kantong Jago / Rekening BSI) diisi dari pos kas yang dipakai
    const cash = posById.get((form.kind === "in" ? to : from) ?? "");
    const isJago = !!cash && /jago/i.test(cash.name);
    const isBsi = !!cash && /^bsi$/i.test(cash.name.trim());
    const category = speller.canon(form.category) || (form.kind === "pay" ? posById.get(to ?? "")?.name ?? "" : form.kind === "transfer" ? "Transfer" : "");
    const journal = { qty: base.qty, invoice: base.invoice, platform: base.platform, account: cash ? opt(cash.name) : undefined, jagoPocket: isJago ? opt(cash.sub) : undefined, bsiAccount: isBsi ? opt(cash.sub) : undefined };
    const tx: FinanceTx =
      form.kind === "pay"
        ? // bayar utang: pokok mengurangi utang; bunga + denda = pengeluaran "Biaya utang"
          makePayment({ id, ts, date, from: from!, to: to!, principal: pPrincipal, interest: pInterest, fee: pFee, planTx: form.planTx || undefined, category, note: base.note, extra: journal })
        : { ...base, ...journal, type: form.kind === "in" ? "in" : form.kind === "transfer" ? "transfer" : "out", from, to, category, amount };
    setTxs([...all, tx]);
    setForm({ ...form, amount: "", note: "", qty: "1", invoice: "", principal: "", interest: "", fee: "", planTx: "", to: form.kind === "pay" ? "" : form.to });
  };
  /** Ekspor (popover di atas tab): CSV dibuat di browser, XLSX/PDF oleh dev server. PDF berbahasa Jepang → label Inggris
   *  (font PDF tidak punya aksara Jepang; sama dengan aturan CV). */
  const runExport = async (c: ExportChoice) => {
    const dataMonths = [...all.map((x) => x.date.slice(0, 7)), ...balances.map((b) => b.ym), ...budget.map((b) => b.ym)].sort();
    const [from, to] =
      c.period === "month" ? [month, month] : c.period === "range" ? [c.from, c.to] : [dataMonths[0] ?? thisMonth, [dataMonths.at(-1) ?? thisMonth, thisMonth].sort().at(-1)!];
    const L = c.format === "pdf" && lang === "ja" ? "en" : lang;
    const tt = DICT[L];
    const locL = LANG_HTML[L] === "en" ? "en-GB" : LANG_HTML[L];
    const mName = new Intl.DateTimeFormat(locL, { month: "long", year: "numeric", timeZone: "UTC" });
    const money = new Intl.NumberFormat(locL, { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
    const sheets = buildFinanceExport({
      tabs: c.tabs,
      months: monthRange(from, to),
      txs: all,
      balances,
      budget,
      dict: spelling,
      t: tt,
      monthName: (m) => mName.format(ymDate(m)),
      money: (n) => money.format(n),
      kindLabel: (x) => tt[KIND_LABEL[kindOf(x)]],
      flowText,
      stamp: stampWib,
      groupLabel: (g) => tt[G_LABEL[g]],
      sectionLabel: (s) => tt[SEC_LABEL[s]],
    });
    const periodLabel = from === to ? mName.format(ymDate(from)) : `${mName.format(ymDate(from))} – ${mName.format(ymDate(to))}`;
    const name = `keuangan_${c.tabs.length === EXPORT_TABS.length ? "semua" : c.tabs.join("-")}_${from === to ? from : `${from}_${to}`}.${c.format}`;
    const generated = stampWib(new Date(now!).toISOString()).replace(/ (\d\d)(\d\d)(\d\d)$/, " $1:$2:$3") + " WIB";
    const blob =
      c.format === "csv"
        ? new Blob([toCsvFile(sheets)], { type: "text/csv;charset=utf-8" })
        : c.format === "md"
          ? new Blob([toMarkdownFile(sheets, { title: tt["fin.title"], period: periodLabel, generated })], { type: "text/markdown;charset=utf-8" })
        : await adminApi.exportFinance(c.format, {
            title: tt["fin.title"],
            period: periodLabel,
            generated,
            sheets,
            labels: { generated: tt["fin.x.generated"], period: tt["fin.x.period"], page: tt["fin.x.page"] },
          } satisfies ExportDoc);
    saveBlob(blob, name);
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
  const monthTable = (title: DictKey, values: number[], change: number[], stats: [DictKey, number][], goodUp: boolean, headed = true, estIdx = -1) => (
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
                <td key={i} className={`px-2 py-1.5 text-right ${goodUp ? "text-olive" : "text-red-800"} ${i === estIdx ? "italic opacity-70" : ""}`}>{v ? (i === estIdx ? "≈ " : "") + fmt.money.format(Math.round(v)) : "—"}</td>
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
    // Bulan berjalan yang belum ada data → perkiraan = rata-rata bulan yang punya data (hanya tampilan tabel; total & rata-rata tetap data nyata).
    let values = tr.values;
    let estIdx = -1;
    if (yr === td!.y && values[td!.m] === 0) {
      const recorded = values.filter((v, i) => v > 0 && i !== td!.m);
      if (recorded.length) {
        estIdx = td!.m;
        values = values.map((v, i) => (i === estIdx ? recorded.reduce((s, x) => s + x, 0) / recorded.length : v));
      }
    }
    const change = estIdx < 0 ? tr.change : monthlyChange(values, monthlyTotals(all, yr - 1, type)[11]);
    return monthTable(title, values, change, [["fin.total", tr.total], ["fin.average", tr.avg]], type === "in", true, estIdx);
  };
  /** Bagian Aset / Kewajiban: judul + diagram batang & garis + tabel pertumbuhan per bulan. */
  const stockSection = (kind: "asset" | "liability") => {
    const values = monthlyWealth(series, yr, kind, thisMonth);
    const prevDec = monthlyWealth(series, yr - 1, kind, thisMonth)[11];
    const recorded = values.filter((v) => v > 0);
    const latest = [...values].reverse().find((v) => v > 0) ?? 0;
    const avg = recorded.length ? recorded.reduce((s, v) => s + v, 0) / recorded.length : 0;
    const title: DictKey = kind === "asset" ? "fin.assets" : "fin.liabilities";
    // rincian per pos (nama) × bulan untuk tahun terpilih
    const ymOf = (i: number) => `${yr}-${String(i + 1).padStart(2, "0")}`;
    const atMonth = (i: number) => (ymOf(i) > thisMonth ? [] : posAt(ymOf(i)).filter((p) => p.kind === kind));
    const allG: readonly BalanceGroup[] = kind === "asset" ? ASSET_GROUPS : LIABILITY_GROUPS;
    const blocks = allG
      .map((g) => {
        const inG = (i: number) => atMonth(i).filter((p) => groupOf(p) === g);
        const names = [...new Set(Array.from({ length: 12 }, (_, i) => inG(i).map(posLabel)).flat())].sort((x, y) => x.localeCompare(y));
        const cell = (name: string, i: number) => inG(i).filter((p) => posLabel(p) === name).reduce((s, p) => s + p.amount, 0);
        const sub = Array.from({ length: 12 }, (_, i) => inG(i).reduce((s, p) => s + p.amount, 0));
        const itemOf = new Map<string, string>(); // label "Item · Sub-item" → nama Item (untuk pengelompokan)
        for (let i = 0; i < 12; i++) for (const p of inG(i)) itemOf.set(posLabel(p), p.name ?? "");
        const gs = groupRows(names, (n) => itemOf.get(n) ?? "");
        return { g, names, cell, sub, gs };
      })
      .filter((x) => x.names.length > 0);
    const dsKeys = blocks.flatMap((b) => b.gs.filter((x) => !x.solo).map((x) => `ds:${kind}:${b.g}|${x.key}`));
    const hasRows = blocks.length > 0;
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
              {!hasRows && (
                <tr>
                  <td colSpan={13} className="px-2 py-4 text-center italic text-umber/70">{t["fin.noBalancesYear"]}</td>
                </tr>
              )}
              {dsKeys.length > 0 && (
                <tr><td colSpan={13} className="px-2 py-1 text-right"><GroupAllButtons keys={dsKeys} openAll={grp.openAll} closeAll={grp.closeAll} openLabel={t["fin.grp.open"]} closeLabel={t["fin.grp.close"]} /></td></tr>
              )}
              {blocks.map(({ g, cell, sub, gs }) => (
                <Fragment key={g}>
                  <tr className="border-t-2 border-ink bg-fog/30">
                    <th colSpan={13} className="px-2 py-1.5 text-left text-xs uppercase tracking-[0.12em] text-brass">{t[G_LABEL[g]]}</th>
                  </tr>
                  {gs.map((gr) => {
                    const rowOf = (n: string, child: boolean) => (
                      <tr key={n} className="border-t border-fog">
                        <th className={`px-2 py-1.5 text-left font-normal ${child ? "pl-9" : "pl-5"}`}>{n}</th>
                        {values.map((_, i) => {
                          const v = cell(n, i);
                          return <td key={i} className="px-2 py-1.5 text-right">{v ? fmt.money.format(v) : "—"}</td>;
                        })}
                      </tr>
                    );
                    if (gr.solo) return rowOf(gr.rows[0], false);
                    const k = `ds:${kind}:${g}|${gr.key}`;
                    const open = grp.isOpen(k);
                    return [
                      <tr key={k} className="border-t border-fog bg-fog/20">
                        <th className="px-2 py-1.5 pl-5 text-left"><GroupToggle open={open} onToggle={() => grp.toggle(k)} label={gr.label} count={gr.rows.length} /></th>
                        {values.map((_, i) => {
                          const v = gr.rows.reduce((s, n) => s + cell(n, i), 0);
                          return <td key={i} className="px-2 py-1.5 text-right font-bold">{v ? fmt.money.format(v) : "—"}</td>;
                        })}
                      </tr>,
                      ...(open ? gr.rows.map((n) => rowOf(n, true)) : []),
                    ];
                  })}
                  <tr className="border-t border-umber/40">
                    <th className="px-2 py-1.5 pl-5 text-left text-xs italic text-umber">{t["fin.cf.subtotal"]}</th>
                    {sub.map((v, i) => (
                      <td key={i} className="px-2 py-1.5 text-right font-bold">{v ? fmt.money.format(v) : "—"}</td>
                    ))}
                  </tr>
                </Fragment>
              ))}
              {hasRows && (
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
  const confirmKeys = (keys: string[]) => {
    const todo = keys.filter((k) => !confirming.includes(k));
    if (!todo.length) return;
    const ym = month;
    setConfirming((c) => [...c, ...todo]);
    window.setTimeout(() => {
      setBudget((b) => budgetConfirm(b, ym, todo));
      setConfirming((c) => c.filter((k) => !todo.includes(k)));
    }, 700);
  };
  const pendingKeys = tab === "cashflow" ? budgetAt(budget, month).lines.filter((l) => l.from).map((l) => l.id) : [];
  /** Debt payments: tagihan berjadwal bulan terpilih (otomatis); tidak dijumlahkan ke Expenses */
  const debtDuesView = () => {
    const sts = dueStatus(dues, all, month, todayIso).filter((s) => s.due.due.startsWith(month)).sort((a, b) => a.due.due.localeCompare(b.due.due) || a.due.id.localeCompare(b.due.id));
    const liabs = posAt(month).filter((p) => p.kind === "liability");
    const name = (pid: string) => { const p = liabs.find((x) => x.pid === pid); return p ? posLabel(p) : pidName.get(pid) ?? "?"; };
    const setDue = (id: string, patch: Partial<DebtDue>) => setDues(dues.map((d) => (d.id === id ? { ...d, ...patch } : d)));
    const tone: Record<DueState, string> = { paid: "text-olive", partial: "text-brass", open: "text-umber", overdue: "text-red-800" };
    const cell = "w-full min-w-0 border-0 border-b border-fog bg-transparent px-1 py-0.5 focus:border-brass focus:outline-none";
    const totP = sts.reduce((s, x) => s + x.due.amount, 0);
    const totA = sts.reduce((s, x) => s + x.paid, 0);
    // satu induk per kreditur/platform (▸/▾, tertutup bawaan seperti tabel lain); selalu tampil sebagai induk meski hanya satu tagihan.
    // Kreditur TIDAK diedit per baris (bukan dropdown): tagihan milik platform induknya.
    const gs = groupRows(sts, (s) => name(s.due.pid));
    const gk = (k: string) => `dd|${k}`;
    // pembayaran dicatat sebagai transaksi Bayar utang (pokok saja) dari pos kas yang sama dengan form Buku Kas → kas & utang di Wealth ikut turun
    const payFrom = (cashPos.find((p) => p.pid === form.from) ?? cashPos[0])?.pid ?? "";
    const payBill = (s: { due: DebtDue }, amount: number): boolean => {
      const liab = liabs.find((p) => p.pid === s.due.pid);
      if (!liab || amount <= 0) return false;
      if (!payFrom) { setNotice(t["fin.dd.noCash"]); return false; }
      if (amount > liab.amount) { setNotice(t["fin.dd.overpay"].replace("{d}", fmt.money.format(liab.amount))); return false; }
      setNotice("");
      const date = todayIso.startsWith(month) ? todayIso : s.due.due;
      const tx = makePayment({ id: crypto.randomUUID().slice(0, 12), ts: new Date(now!).toISOString(), date, from: payFrom, to: liab.pid, principal: amount, interest: 0, fee: 0, category: liab.name, note: t["fin.dd.title"] });
      setTxs([...all, tx]);
      return true;
    };
    /** tambah tagihan baru untuk satu kreditur (tanggal bawaan = hari ini bila bulan berjalan, selain itu tanggal 1) dan buka grupnya */
    const addBill = (pid: string) => {
      if (!pid) return;
      setDues([...dues, { id: crypto.randomUUID().slice(0, 12), pid, due: `${month}-${todayIso.startsWith(month) ? todayIso.slice(8, 10) : "01"}`, amount: 0 }]);
      const key = gk(looseKey(name(pid)));
      if (!grp.isOpen(key)) grp.toggle(key);
    };
    return (
      <section className="mb-10">
        <h2 className="type-title-lg font-display border-b-2 border-ink pb-1">{t["fin.dd.title"]}</h2>
        <p className="mt-1 text-xs italic text-umber">{t["fin.dd.note"]}</p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[44rem] text-sm tabular-nums">
            <thead>
              <tr className="bg-fog/30 text-left text-xs uppercase tracking-[0.08em]">
                <th className="w-8 px-2 py-1.5">{t["fin.cf.no"]}</th>
                <th className="px-2">{t["fin.w.creditor"]}</th>
                <th className="px-2">{t["fin.date"]}</th>
                <th className="px-2 text-right">{t["fin.cf.projected"]}</th>
                <th className="px-2 text-right">{t["fin.cf.actual"]}</th>
                <th className="px-2 text-right">{t["fin.dd.pay"]}</th>
                <th className="px-2">{t["fin.w.status"]}</th>
                <th className="w-6" />
              </tr>
            </thead>
            <tbody>
              {gs.length > 0 && (
                <tr><td colSpan={8} className="px-2 py-1 text-right"><GroupAllButtons keys={gs.map((g) => gk(g.key))} openAll={grp.openAll} closeAll={grp.closeAll} openLabel={t["fin.grp.open"]} closeLabel={t["fin.grp.close"]} /></td></tr>
              )}
              {gs.map((gr) => {
                const open = grp.isOpen(gk(gr.key));
                const gP = gr.rows.reduce((s, x) => s + x.due.amount, 0);
                const gA = gr.rows.reduce((s, x) => s + x.paid, 0);
                const late = gr.rows.filter((x) => x.state === "overdue").length;
                return [
                  <tr key={gk(gr.key)} className="border-t border-fog bg-fog/20 align-top">
                    <td className="px-2 py-1" />
                    <td colSpan={2} className="px-2 py-1"><GroupToggle open={open} onToggle={() => grp.toggle(gk(gr.key))} label={gr.label} count={gr.rows.length} /></td>
                    <td className="px-2 text-right font-bold">{fmt.money.format(gP)}</td>
                    <td className="px-2 text-right font-bold">{fmt.money.format(gA)}</td>
                    <td />
                    <td className={`px-2 text-xs uppercase tracking-[0.08em] ${late ? "text-red-800" : "text-umber"}`}>{late ? `${late} ${t["fin.dd.overdue"]}` : ""}</td>
                    <td className="whitespace-nowrap px-1 text-right"><button type="button" className="text-btn !py-0 text-xs" onClick={() => addBill(gr.rows[0].due.pid)}>{t["fin.dd.addBill"]}</button></td>
                  </tr>,
                  ...(open
                    ? gr.rows.map((s, i) => (
                        <tr key={s.due.id} className="border-t border-fog">
                          <td className="px-2 py-1 text-umber">{i + 1}</td>
                          <td className="px-2 pl-7 text-xs text-umber">{t["fin.dd.bill"].replace("{n}", String(i + 1))}</td>
                          <td className="px-1"><input type="date" className={cell} value={s.due.due} onChange={(e) => e.target.value && setDue(s.due.id, { due: e.target.value })} /></td>
                          <td className="px-1"><MoneyInput className={cell + " text-right tabular-nums"} value={s.due.amount} onChange={(x) => setDue(s.due.id, { amount: x })} /></td>
                          <td className="px-2 text-right">{fmt.money.format(s.paid)}</td>
                          <td className="px-1"><PayCell className={cell} label={t["fin.dd.payBtn"]} onPay={(n) => payBill(s, n)} /></td>
                          <td className={`px-2 text-xs uppercase tracking-[0.08em] ${tone[s.state]}`}>{t[`fin.dd.${s.state}` as DictKey]}</td>
                          <td className="px-1 text-right"><button type="button" aria-label={t["fin.delete"]} className="text-umber hover:text-red-800" onClick={() => setDues(dues.filter((d) => d.id !== s.due.id))}>×</button></td>
                        </tr>
                      ))
                    : []),
                ];
              })}
              {sts.length === 0 && <tr className="border-t border-fog"><td colSpan={8} className="px-2 py-2 text-center italic text-umber">{t["fin.dd.empty"]}</td></tr>}
              <tr className="border-t-2 border-ink font-bold">
                <td colSpan={3} className="px-2 py-1.5">
                  {/* + Add row: pilih pos dari Liabilities (Wealth System) → baris tagihan baru untuk pos itu */}
                  <select className="text-btn !py-0 font-normal bg-transparent" value="" disabled={!liabs.length} aria-label={t["fin.cf.addRow"]} onChange={(e) => addBill(e.target.value)}>
                    <option value="">{t["fin.cf.addRow"]}</option>
                    {liabs.map((p) => <option key={p.pid} value={p.pid}>{posLabel(p)}</option>)}
                  </select>
                  <span className="float-right">{t["fin.cf.subtotal"]}</span>
                </td>
                <td className="px-2 text-right">{fmt.money.format(totP)}</td>
                <td className="px-2 text-right">{fmt.money.format(totA)}</td>
                <td colSpan={3} />
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    );
  };
  const cashflowView = () => {
    const { lines, ghosts } = budgetAt(budget, month);
    const { actual, unbudgeted } = allocateActuals(lines, all, month, spelling);
    const T = (l: BudgetLine) => l.qty * l.price;
    const sec = (s: CfSection) => {
      const ls = lines.filter((l) => l.section === s);
      const p = ls.reduce((a, l) => a + T(l), 0);
      const a = ls.reduce((x, l) => x + (actual.get(l.id) ?? 0), 0);
      return { ls, p, a };
    };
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
    const setLine = (key: string, patch: Partial<BudgetLine>) => setBudget(budgetPatch(budget, month, key, patch));
    const addLine = (s: CfSection) => {
      const id = crypto.randomUUID().slice(0, 12);
      setBudget([...budget, { id, key: id, ym: month, section: s, item: "", sub: "", qty: 1, price: 0 }]);
    };
    const delLine = delKey ? lines.find((l) => l.id === delKey) : undefined;
    const cell = "w-full min-w-0 border-0 border-b border-fog bg-transparent px-1 py-0.5 focus:border-brass focus:outline-none";
    const inc2 = tot(["active", "other"], "in");
    const exp2 = tot(["fixed", "variable", "discretionary"], "out");
    /** satu baris anggaran yang bisa diedit; `child` = anggota grup Item sama (diberi lekuk) */
    const lineRow = (l: (typeof lines)[number], n: number, child: boolean, type: "in" | "out") => {
      const a = actual.get(l.id) ?? 0;
      return (
        <tr key={l.id} className={`border-t border-fog ${l.from ? "bg-gold/10" : ""}`}>
          <td className="px-2 py-1 text-umber">{n}</td>
          <td className={`px-1 ${child ? "pl-5" : ""}`}><input className={cell} list="cats" value={l.item} onChange={(e) => setLine(l.id, { item: e.target.value })} onBlur={(e) => speller.canon(e.target.value) !== l.item && setLine(l.id, { item: speller.canon(e.target.value) })} /></td>
          <td className="px-1"><input className={cell} list="dict-words" value={l.sub} onChange={(e) => setLine(l.id, { sub: e.target.value })} onBlur={(e) => speller.canon(e.target.value) !== l.sub && setLine(l.id, { sub: speller.canon(e.target.value) })} /></td>
          <td className="px-1"><input type="date" className={cell} value={l.due ?? ""} onChange={(e) => setLine(l.id, { due: e.target.value || undefined })} /></td>
          <td className="px-1"><DecimalInput className={cell + " text-right"} value={l.qty} onChange={(x) => setLine(l.id, { qty: x })} /></td>
          <td className="px-1"><MoneyInput className={cell + " text-right tabular-nums"} value={l.price} onChange={(x) => setLine(l.id, { price: x })} /></td>
          <td className="px-2 text-right">{fmt.money.format(T(l))}</td>
          <td className="px-2 text-right">{fmt.money.format(a)}</td>
          <td className={`px-2 text-right ${vTone(a - T(l), type)}`}>{fmt.money.format(a - T(l))}</td>
          <td className="whitespace-nowrap px-1 text-right">{l.from && (
            <button type="button" className="confirm-btn mr-1" data-done={confirming.includes(l.id) || undefined} disabled={confirming.includes(l.id)} aria-label={t["fin.cf.confirmOne"]} title={t["fin.cf.confirmOne"].replace("{m}", l.from)} onClick={() => confirmKeys([l.id])}>{confirming.includes(l.id) ? "✓" : "↻"}</button>
          )}<button type="button" aria-label={t["fin.delete"]} className="text-umber hover:text-red-800" onClick={() => setDelKey(l.id)}>×</button></td>
        </tr>
      );
    };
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
          {pendingKeys.length > 0 && (
            <p className="mt-3 border border-gold bg-gold/10 px-3 py-1.5 text-center text-sm">{t["fin.cf.pending"].replace("{n}", String(pendingKeys.length))}</p>
          )}
          <p className="mt-2 text-xs italic text-umber">{t["fin.cf.note"]} <Link to="/finance/guide" className="text-brass underline">{t["fin.cf.guideLink"]}</Link></p>
        </div>

        {/* baris yang dihapus di bulan lalu: pilih masukkan lagi atau hapus juga */}
        {ghosts.length > 0 && (
          <div className="mb-6 border border-dashed border-brass p-3 text-sm">
            <p className="kicker !text-[0.62rem]">{t["fin.cf.ghostTitle"]}</p>
            <ul className="mt-2 space-y-1.5">
              {ghosts.map((g) => (
                <li key={g.id} className="flex flex-wrap items-baseline justify-between gap-2">
                  <span><b>{g.item || "—"}</b>{g.sub ? " · " + g.sub : ""} <span className="text-xs text-umber">({t[SEC_LABEL[g.section]]} · {fmt.money.format(g.qty * g.price)})</span></span>
                  <span className="flex gap-4">
                    <button type="button" className="text-btn" onClick={() => setBudget(budgetGhost(budget, month, g, "keep"))}>{t["fin.cf.ghostKeep"]}</button>
                    <button type="button" className="text-btn text-btn-muted" onClick={() => setBudget(budgetGhost(budget, month, g, "drop"))}>{t["fin.cf.ghostDrop"]}</button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
        {delLine && (
          <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" onClick={() => setDelKey(null)}>
            <div className="w-full max-w-sm border-2 border-ink bg-paper p-5 text-center" onClick={(e) => e.stopPropagation()}>
              <h3 className="type-title-md font-display">{t["fin.cf.delTitle"]}</h3>
              <p className="mt-2 text-sm">{delLine.item || "—"}{delLine.sub ? " · " + delLine.sub : ""}</p>
              <p className="mt-1 text-xs italic text-umber">{t["fin.cf.delNote"]}</p>
              <div className="mt-4 flex justify-center gap-6">
                <button type="button" className="text-btn text-btn-muted" onClick={() => setDelKey(null)}>{t["fin.cf.delNo"]}</button>
                <button type="button" className="text-btn text-btn-danger" onClick={() => { setBudget(budgetRemove(budget, month, delLine.id)); setDelKey(null); }}>{t["fin.cf.delYes"]}</button>
              </div>
            </div>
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
                          <th className="w-14" />
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          const gs = groupRows(y.ls, (l) => l.item);
                          const idx = new Map(y.ls.map((l, i) => [l.id, i + 1]));
                          const gk = (k: string) => `cf:${s}|${k}`;
                          const multi = gs.filter((x) => !x.solo).map((x) => gk(x.key));
                          return (
                            <>
                              {multi.length > 0 && (
                                <tr><td colSpan={10} className="px-2 py-1 text-right"><GroupAllButtons keys={multi} openAll={grp.openAll} closeAll={grp.closeAll} openLabel={t["fin.grp.open"]} closeLabel={t["fin.grp.close"]} /></td></tr>
                              )}
                              {gs.map((gr) => {
                                if (gr.solo) return gr.rows.map((l) => lineRow(l, idx.get(l.id)!, false, g.type));
                                const open = grp.isOpen(gk(gr.key));
                                const gp = gr.rows.reduce((x, l) => x + T(l), 0);
                                const ga = gr.rows.reduce((x, l) => x + (actual.get(l.id) ?? 0), 0);
                                return [
                                  <tr key={gk(gr.key)} className={`border-t border-fog bg-fog/20 ${gr.rows.some((l) => l.from) ? "bg-gold/10" : ""}`}>
                                    <td className="px-2 py-1 text-umber" />
                                    <td colSpan={3} className="px-2 py-1"><GroupToggle open={open} onToggle={() => grp.toggle(gk(gr.key))} label={gr.label} count={gr.rows.length} /></td>
                                    <td colSpan={2} />
                                    <td className="px-2 text-right font-bold">{fmt.money.format(gp)}</td>
                                    <td className="px-2 text-right font-bold">{fmt.money.format(ga)}</td>
                                    <td className={`px-2 text-right font-bold ${vTone(ga - gp, g.type)}`}>{fmt.money.format(ga - gp)}</td>
                                    <td />
                                  </tr>,
                                  ...(open ? gr.rows.map((l) => lineRow(l, idx.get(l.id)!, true, g.type)) : []),
                                ];
                              })}
                            </>
                          );
                        })()}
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

        {/* TAGIHAN UTANG di PALING BAWAH (otomatis dari jadwal yang tanggalnya jatuh di bulan ini) — BUKAN pengeluaran */}
        {debtDuesView()}
      </>
    );
  };
  /** WEALTH SYSTEM — format sheet pemilik. Posisi dihitung BERANTAI (wealthSeries): saldo akhir bulan lalu terbawa jadi saldo awal,
   *  lalu digeser transaksi Buku Kas yang memilih pos Dari/Ke (Mutasi). Mengetik saldo akhir = rekonsiliasi (saldo awal bulan ini
   *  disesuaikan, selisihnya tampil sebagai Penyesuaian). Aset dihitung pada nilai jual; kewajiban pada sisa. */
  const wealthView = () => {
    const mine = posAt(month);
    const prev = posAt(prevMonth);
    const sum = (rows: Position[]) => rows.reduce((s, b) => s + b.amount, 0);
    const of = (rows: Position[], kind: "asset" | "liability") => rows.filter((b) => b.kind === kind);
    const A = sum(of(mine, "asset"));
    const Lb = sum(of(mine, "liability"));
    const nw = A - Lb;
    const pNw = sum(of(prev, "asset")) - sum(of(prev, "liability"));
    const inGroup = (g: BalanceGroup) => mine.filter((b) => b.group === g);
    const usable = inGroup("current").reduce((s, b) => s + usableOf(b), 0);
    const newId = () => crypto.randomUUID().slice(0, 12);
    /** ubah pos mulai bulan ini (baris perubahan bulan ini dibuat bila belum ada) */
    const patchPos = (p: Position, patch: Partial<BalanceItem>) => {
      const ex = balances.find((b) => b.pid === p.pid && b.ym === month);
      setBalances(ex ? balances.map((b) => (b === ex ? { ...b, ...patch } : b)) : [...balances, { id: newId(), pid: p.pid, ym: month, kind: p.kind, ...patch }]);
    };
    /** hapus pos: dibuat bulan ini → hilang seluruhnya; dibuat sebelumnya → ditutup mulai bulan ini (riwayat tetap) */
    const removePos = (p: Position) => {
      const born = balances.filter((b) => b.pid === p.pid).reduce((m, b) => (b.ym < m ? b.ym : m), month);
      const kept = balances.filter((b) => !(b.pid === p.pid && b.ym >= month));
      setBalances(born >= month ? kept : [...kept, { id: newId(), pid: p.pid, ym: month, kind: p.kind, removed: true }]);
    };
    const addRow = (g: BalanceGroup) => {
      const id = newId();
      const kind = (ASSET_GROUPS as readonly string[]).includes(g) ? "asset" : "liability";
      setBalances([...balances, { id, pid: id, ym: month, kind, group: g, name: "", sub: "", category: "", ...(kind === "asset" ? { amount: 0 } : { total: 0, paid: 0 }) }]);
    };
    const cell = "w-full min-w-0 border-0 border-b border-fog bg-transparent px-1 py-0.5 focus:border-brass focus:outline-none";
    // angka di kolom isian dikelompokkan titik (Rp) supaya mudah dibaca; kosong = 0 (lihat MoneyInput)
    const moneyIn = (v: number | undefined, on: (n: number) => void, blankZero = false) => <MoneyInput className={cell + " text-right tabular-nums"} value={v} onChange={on} blankZero={blankZero} />;
    const textIn = (v: string, on: (s: string) => void, list?: string) => <input className={cell} list={list} maxLength={80} value={v} onChange={(e) => on(e.target.value)} />;
    const signed = (v: number) => (v === 0 ? "—" : (v > 0 ? "+" : "−") + fmt.money.format(Math.abs(v)));
    const th = "px-2 py-1.5";
    const groupHead = (g: BalanceGroup, total: number, tone: string) => (
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <div>
          <h3 className="type-title-md font-display">{t[G_LABEL[g]]}</h3>
          <p className="text-xs italic text-umber">{t[G_DESC[g]]}</p>
        </div>
        <b className={`tabular-nums ${tone}`}>{fmt.money.format(total)}</b>
      </div>
    );
    const delBtn = (p: Position) => (
      <button type="button" aria-label={t["fin.delete"]} className="text-umber hover:text-red-800" onClick={() => removePos(p)}>×</button>
    );
    /** baris pos dengan nama (Item) sama dikelompokkan: induk ▸/▾ + jumlah, anak = baris yang bisa diedit (tertutup bawaan) */
    const grouped = (
      rows: Position[], tbl: string, span: number, nCols: number,
      sums: (rs: Position[]) => ReactNode, row: (b: Position, n: number, child: boolean) => ReactNode,
    ) => {
      const gs = groupRows(rows, (b) => b.name ?? "");
      const idx = new Map(rows.map((b, i) => [b.pid, i + 1]));
      const gk = (k: string) => `${tbl}|${k}`;
      const multi = gs.filter((x) => !x.solo).map((x) => gk(x.key));
      return (
        <>
          {multi.length > 0 && (
            <tr><td colSpan={nCols} className="px-2 py-1 text-right"><GroupAllButtons keys={multi} openAll={grp.openAll} closeAll={grp.closeAll} openLabel={t["fin.grp.open"]} closeLabel={t["fin.grp.close"]} /></td></tr>
          )}
          {gs.map((gr) => {
            if (gr.solo) return gr.rows.map((b) => row(b, idx.get(b.pid)!, false));
            const open = grp.isOpen(gk(gr.key));
            return [
              <tr key={gk(gr.key)} className="border-t border-fog bg-fog/20 align-top">
                <td className="px-2 py-1" />
                <td colSpan={span} className="px-2 py-1"><GroupToggle open={open} onToggle={() => grp.toggle(gk(gr.key))} label={gr.label} count={gr.rows.length} /></td>
                {sums(gr.rows)}
              </tr>,
              ...(open ? gr.rows.map((b) => row(b, idx.get(b.pid)!, true)) : []),
            ];
          })}
        </>
      );
    };
    const assetTable = (g: AssetGroup) => {
      const rows = inGroup(g);
      const cash = isCashGroup(g);
      const tot = (f: (b: Position) => number) => rows.reduce((s, b) => s + f(b), 0);
      return (
        <div key={g} className="mt-6">
          {groupHead(g, sum(rows), "text-olive")}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[64rem] text-sm tabular-nums">
              <thead>
                <tr className="bg-fog/30 text-left text-xs uppercase tracking-[0.08em]">
                  <th className={`${th} w-8`}>{t["fin.cf.no"]}</th>
                  <th className={th}>{t["fin.cf.item"]}</th>
                  <th className={th}>{t["fin.cf.sub"]}</th>
                  <th className={th}>{t["fin.category"]}</th>
                  {cash ? (
                    <>
                      <th className={`${th} text-right`}>{t["fin.w.opening"]}</th>
                      <th className={`${th} text-right`}>{t["fin.w.flow"]}</th>
                      <th className={`${th} text-right`}>{t["fin.w.closing"]}</th>
                      <th className={`${th} text-right`}>{t["fin.w.locked"]}</th>
                      <th className={`${th} text-right`}>{t["fin.w.usableCol"]}</th>
                    </>
                  ) : (
                    <>
                      <th className={`${th} text-right`}>{t["fin.w.purchase"]}</th>
                      <th className={`${th} text-right`}>{t["fin.w.current"]}</th>
                      <th className={`${th} text-right`}>{t["fin.w.selling"]}</th>
                    </>
                  )}
                  <th className="w-6" />
                </tr>
              </thead>
              <tbody>
                {grouped(rows, `wa:${g}`, 3, cash ? 10 : 8, (rs) => {
                  const s = (f: (b: Position) => number) => rs.reduce((x, b) => x + f(b), 0);
                  return cash ? (
                    <>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s((b) => b.opening))}</td>
                      <td className="px-2 text-right font-bold">{signed(s((b) => b.flow))}</td>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s((b) => b.amount))}</td>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s((b) => b.locked ?? 0))}</td>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s(usableOf))}</td>
                      <td />
                    </>
                  ) : (
                    <>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s((b) => b.purchase ?? 0))}</td>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s((b) => b.current ?? 0))}</td>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s((b) => b.amount))}</td>
                      <td />
                    </>
                  );
                }, (b, i, child) => (
                  <tr key={b.pid} className="border-t border-fog align-top">
                    <td className="px-2 py-1 text-umber">{i}</td>
                    <td className={`px-1 ${child ? "pl-5" : ""}`}>{textIn(b.name, (s) => patchPos(b, { name: s }), "w-names")}</td>
                    <td className="px-1">{textIn(b.sub, (s) => patchPos(b, { sub: s }))}</td>
                    <td className="px-1">{textIn(b.category, (s) => patchPos(b, { category: s }), "w-cats")}</td>
                    {cash ? (
                      <>
                        <td className="px-2 py-1 text-right">
                          {fmt.money.format(b.opening)}
                          {b.adjust !== 0 && <span className="block text-[0.68rem] italic text-umber" title={t["fin.w.adjustNote"]}>{t["fin.w.adjust"]} {signed(b.adjust)}</span>}
                        </td>
                        <td className={`px-2 py-1 text-right ${b.flow > 0 ? "text-olive" : b.flow < 0 ? "text-red-800" : "text-umber"}`}>{signed(b.flow)}</td>
                        <td className="px-1">{moneyIn(b.amount, (n) => patchPos(b, { amount: n - b.flow }))}</td>
                        <td className="px-1">{moneyIn(b.locked, (n) => patchPos(b, { locked: n }), true)}</td>
                        <td className="px-2 py-1 text-right">{fmt.money.format(usableOf(b))}</td>
                      </>
                    ) : (
                      <>
                        <td className="px-1">{moneyIn(b.purchase, (n) => patchPos(b, { purchase: n }), true)}</td>
                        <td className="px-1">{moneyIn(b.current, (n) => patchPos(b, { current: n }), true)}</td>
                        <td className="px-1">
                          {moneyIn(b.amount, (n) => patchPos(b, { amount: n - b.flow }))}
                          {b.flow !== 0 && <span className="block text-right text-[0.68rem] italic text-umber">{t["fin.w.flow"]} {signed(b.flow)}</span>}
                        </td>
                      </>
                    )}
                    <td className="px-1 py-1 text-right">{delBtn(b)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-ink font-bold">
                  <td colSpan={4} className="px-2 py-1.5">
                    <button type="button" className="text-btn !py-0 font-normal" onClick={() => addRow(g)}>{t["fin.cf.addRow"]}</button>
                    <span className="float-right">{t["fin.cf.subtotal"]}</span>
                  </td>
                  {cash ? (
                    <>
                      <td className="px-2 text-right">{fmt.money.format(tot((b) => b.opening))}</td>
                      <td className="px-2 text-right">{signed(tot((b) => b.flow))}</td>
                      <td className="px-2 text-right">{fmt.money.format(tot((b) => b.amount))}</td>
                      <td className="px-2 text-right">{fmt.money.format(tot((b) => b.locked ?? 0))}</td>
                      <td className="px-2 text-right">{fmt.money.format(tot(usableOf))}</td>
                    </>
                  ) : (
                    <>
                      <td className="px-2 text-right">{fmt.money.format(tot((b) => b.purchase ?? 0))}</td>
                      <td className="px-2 text-right">{fmt.money.format(tot((b) => b.current ?? 0))}</td>
                      <td className="px-2 text-right">{fmt.money.format(tot((b) => b.amount))}</td>
                    </>
                  )}
                  <td />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      );
    };
    const txUpTo = all.filter((x) => x.date <= `${month}-31`);
    /** SATU kolom "Rincian cicilan" (Sumber · Klasifikasi / Tenor · cicilan ke-x dari n / Jatuh tempo berikutnya) untuk satu pos utang */
    const planCells = (pid: string): string[] => {
      const ps = txUpTo.filter((x) => isPurchase(x) && x.from === pid);
      if (ps.length !== 1) return ps.length > 1 ? [t["fin.w.multi"].replace("{n}", String(ps.length))] : [];
      const c = ps[0].credit!;
      const st = planStatus(ps[0], txUpTo);
      return [
        [c.source, t[`fin.c.cls.${c.cls}`]].filter(Boolean).join(" · "),
        c.tenor ? `${t["fin.w.tenor"]} ${c.tenor}${st.tenor ? ` · ${st.paid} / ${st.tenor}` : ""}` : "",
        st.next ? `${t["fin.w.nextDue"]}: ${st.next.due}` : st.tenor ? t["fin.w.settled"] : "",
      ].filter(Boolean);
    };
    const liabTable = (g: LiabilityGroup) => {
      const rows = inGroup(g);
      const tot = (f: (b: Position) => number) => rows.reduce((s, b) => s + f(b), 0);
      return (
        <div key={g} className="mt-6">
          {groupHead(g, sum(rows), "text-red-800")}
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm tabular-nums">
              <thead>
                <tr className="bg-fog/30 text-left text-xs uppercase tracking-[0.08em]">
                  <th className={`${th} w-8`}>{t["fin.cf.no"]}</th>
                  <th className={`${th} min-w-[6rem]`}>{t["fin.w.creditor"]}</th>
                  <th className={`${th} min-w-[6rem]`}>{t["fin.cf.sub"]}</th>
                  <th className={`${th} text-right`}>{t["fin.w.totalDebt"]}</th>
                  <th className={`${th} text-right`}>{t["fin.w.installment"]}</th>
                  <th className={`${th} text-right`}>{t["fin.w.paid"]}</th>
                  <th className={`${th} text-right`}>{t["fin.w.flow"]}</th>
                  <th className={`${th} text-right`}>{t["fin.w.remaining"]}</th>
                  <th className={th}>{t["fin.w.status"]}</th>
                  <th className={`${th} min-w-[10rem]`}>{t["fin.w.planDetail"]}</th>
                  <th className="w-6" />
                </tr>
              </thead>
              <tbody>
                {grouped(rows, `wl:${g}`, 2, 11, (rs) => {
                  const s = (f: (b: Position) => number) => rs.reduce((x, b) => x + f(b), 0);
                  const rem = s((b) => b.amount);
                  return (
                    <>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s((b) => b.total))}</td>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s((b) => b.installment ?? 0))}</td>
                      <td className="px-2 text-right font-bold">{fmt.money.format(s((b) => b.paid))}</td>
                      <td className="px-2 text-right font-bold">{signed(s((b) => b.flow))}</td>
                      <td className="px-2 text-right font-bold text-red-800">{fmt.money.format(rem)}</td>
                      <td colSpan={3} />
                    </>
                  );
                }, (b, i, child) => (
                  <tr key={b.pid} className="border-t border-fog align-top">
                    <td className="px-2 py-1 text-umber">{i}</td>
                    <td className={`px-1 ${child ? "pl-5" : ""}`}>{textIn(b.name, (s) => patchPos(b, { name: s }), "w-names")}</td>
                    <td className="px-1">{textIn(b.sub, (s) => patchPos(b, { sub: s }))}</td>
                    <td className="px-1">{moneyIn(b.total, (n) => patchPos(b, { total: n - b.totalFlow }))}</td>
                    <td className="px-1">{moneyIn(b.installment, (n) => patchPos(b, { installment: n }), true)}</td>
                    <td className="px-1">{moneyIn(b.paid, (n) => patchPos(b, { paid: n - b.paidFlow }))}</td>
                    <td className={`px-2 py-1 text-right ${b.flow < 0 ? "text-olive" : b.flow > 0 ? "text-red-800" : "text-umber"}`}>
                      {signed(b.flow)}
                      {b.adjust !== 0 && <span className="block text-[0.68rem] italic text-umber" title={t["fin.w.adjustNote"]}>{t["fin.w.adjust"]} {signed(b.adjust)}</span>}
                    </td>
                    <td className="px-2 py-1 text-right font-bold text-red-800">{fmt.money.format(b.amount)}</td>
                    <td className={`px-2 py-1 text-xs uppercase tracking-[0.08em] ${b.total > 0 && b.amount === 0 ? "text-olive" : "text-umber"}`}>
                      {b.total === 0 ? "—" : t[b.amount === 0 ? "fin.w.settled" : "fin.w.ongoing"]}
                    </td>
                    <td className="px-2 py-1 text-xs leading-snug text-umber">
                      {planCells(b.pid).map((v, k) => <span key={k} className={`block ${k === 0 ? "text-ink" : ""}`}>{v}</span>)}
                      {planCells(b.pid).length === 0 && "—"}
                    </td>
                    <td className="px-1 py-1 text-right">{delBtn(b)}</td>
                  </tr>
                ))}
                <tr className="border-t-2 border-ink font-bold">
                  <td colSpan={3} className="px-2 py-1.5">
                    <button type="button" className="text-btn !py-0 font-normal" onClick={() => addRow(g)}>{t["fin.cf.addRow"]}</button>
                    <span className="float-right">{t["fin.cf.subtotal"]}</span>
                  </td>
                  <td className="px-2 text-right">{fmt.money.format(tot((b) => b.total))}</td>
                  <td className="px-2 text-right">{fmt.money.format(tot((b) => b.installment ?? 0))}</td>
                  <td className="px-2 text-right">{fmt.money.format(tot((b) => b.paid))}</td>
                  <td className="px-2 text-right">{signed(tot((b) => b.flow))}</td>
                  <td className="px-2 text-right text-red-800">{fmt.money.format(tot((b) => b.amount))}</td>
                  <td colSpan={3} />
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      );
    };
    const byGroup = ASSET_GROUPS.map((g) => [t[G_LABEL[g]], sum(inGroup(g))] as [string, number]).filter(([, v]) => v > 0);
    const byDebt = of(mine, "liability").map((b) => [posLabel(b), b.amount] as [string, number]).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
    const names = [...new Set(balances.map((b) => b.name).filter((n): n is string => !!n))];
    const catList = [...new Set(balances.map((b) => b.category).filter((c): c is string => !!c))];
    return (
      <>
        {mine.length === 0 && <p className="mb-4 text-center italic text-umber">{t["fin.noBalances"]}</p>}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {card("fin.assets", fmt.money.format(A), "text-olive")}
          {card("fin.liabilities", fmt.money.format(Lb), "text-red-800")}
          {card("fin.netWorth", fmt.money.format(nw), nw < 0 ? "text-red-800" : "", t["fin.vsPrev"].replace("{d}", (nw - pNw >= 0 ? "+" : "−") + fmt.money.format(Math.abs(nw - pNw))))}
          {card("fin.debtRatio", A > 0 ? fmt.pct.format(Lb / A).replace("+", "") : "—", "", t["fin.debtRatioNote"])}
          {card("fin.w.usable", fmt.money.format(usable), "", t["fin.w.usableNote"])}
        </div>
        <p className="mt-2 text-xs italic text-umber">{t["fin.w.note"]}</p>
        <p className="mt-1 text-xs italic text-umber">{t["fin.w.carryNote"]}</p>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          {shareList("fin.assets", byGroup, "#454d32")}
          {shareList("fin.liabilities", byDebt, "#991b1b")}
        </div>

        <datalist id="w-names">{names.map((n) => <option key={n} value={n} />)}</datalist>
        <datalist id="w-cats">{catList.map((n) => <option key={n} value={n} />)}</datalist>

        <section className="mt-12">
          <h2 className="type-title-lg font-display flex flex-wrap items-baseline justify-between gap-3 border-b-2 border-ink pb-1">
            <span>{t["fin.assets"]}</span>
            <span className="text-base tabular-nums text-olive">{fmt.money.format(A)}</span>
          </h2>
          {ASSET_GROUPS.map(assetTable)}
        </section>
        <section className="mt-12">
          <h2 className="type-title-lg font-display flex flex-wrap items-baseline justify-between gap-3 border-b-2 border-ink pb-1">
            <span>{t["fin.liabilities"]}</span>
            <span className="text-base tabular-nums text-red-800">{fmt.money.format(Lb)}</span>
          </h2>
          {LIABILITY_GROUPS.map(liabTable)}
        </section>
      </>
    );
  };

  /** JURNAL TRANSAKSI — FORMAT PEMILIK: ringkasan In · Out · Variance, lalu tabel 12 kolom (Timestamp … Rekening BSI) untuk bulan terpilih.
   *  Data masuk dari tab Ledger (form catat). */
  const journalView = () => {
    const unclassified = all.filter((x) => isPurchase(x) && x.credit!.cls === "unclassified");
    // filter "Belum diklasifikasikan" = SEMUA bulan (supaya tidak ada yang terlewat)
    const rows = [...(onlyUnclassified ? unclassified : inMonth)].sort((a, b) => a.date.localeCompare(b.date) || (a.ts ?? "").localeCompare(b.ts ?? "") || a.id.localeCompare(b.id));
    const dmy = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
    const stamp = stampWib;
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
        <div className="mb-2 flex flex-wrap items-center justify-end gap-3 text-sm">
          <label className="flex cursor-pointer items-center gap-2">
            <input type="checkbox" checked={onlyUnclassified} onChange={(e) => setOnlyUnclassified(e.target.checked)} />
            {t["fin.j.unclassified"]} ({unclassified.length})
          </label>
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
                  <td className={`whitespace-nowrap px-2 py-1.5 text-right font-bold ${x.type === "in" ? "text-olive" : x.type === "out" ? "text-red-800" : "text-umber"}`}>{money2.format(x.amount)}</td>
                  <td className="px-2 py-1.5">{x.category || "—"}</td>
                  <td className="px-2 py-1.5 text-umber">{x.note || "—"}</td>
                  <td className="px-2 py-1.5">
                    <span className="whitespace-nowrap">{t[KIND_LABEL[kindOf(x)]]}</span>
                    {isPurchase(x) && <button type="button" className="text-btn !py-0 ml-2" onClick={() => openEdit(x)}>{t["fin.j.edit"]}</button>}
                    {debtDetail(x) && <span className="block text-xs italic text-umber">{debtDetail(x)}</span>}
                  </td>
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
  /** KAMUS EJAAN — ejaan baku untuk Item, Sub-item, Kategori & nama pos (lihat makeSpeller di finance.ts). Tulisan yang dianggap
   *  sama (beda huruf besar/kecil, spasi, tanda hubung, atau alias) otomatis dibakukan saat diketik dan dicocokkan sebagai satu. */
  const dictionaryView = () => {
    const uses = spellingUses(budget, all, balances);
    const known = new Set<string>();
    for (const e of spelling) {
      known.add(looseKey(e.word));
      for (const a of e.aliases) known.add(looseKey(a));
    }
    // pemakaian per entri kamus
    const usedBy = new Map<string, { field: SpellField; count: number }[]>();
    for (const u of uses) {
      const k = speller.key(u.text);
      const e = spelling.find((x) => looseKey(x.word) === k);
      if (!e) continue;
      const list = usedBy.get(e.id) ?? [];
      const f = list.find((x) => x.field === u.field);
      if (f) f.count += u.count;
      else list.push({ field: u.field, count: u.count });
      usedBy.set(e.id, list);
    }
    // tulisan terdaftar tetapi ejaannya belum baku
    const toFix = uses.filter((u) => known.has(looseKey(u.text)) && speller.canon(u.text) !== u.text);
    // tulisan belum terdaftar, dikelompokkan per kunci (lebih dari satu ejaan = "ejaan berbeda-beda", tampil paling atas)
    const fresh = new Map<string, SpellUse[]>();
    for (const u of uses) {
      const k = looseKey(u.text);
      if (!k || known.has(k)) continue;
      fresh.set(k, [...(fresh.get(k) ?? []), u]);
    }
    const mixed = (g: SpellUse[]) => Number(new Set(g.map((u) => u.text)).size > 1);
    const freshList = [...fresh.values()].sort((a, b) => mixed(b) - mixed(a) || a[0].text.localeCompare(b[0].text, "id"));
    const splitAliases = (s: string) => [...new Set(s.split(",").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean))];
    const clash = (word: string, aliases: string[], selfId?: string) => {
      const keys = [word, ...aliases].map(looseKey);
      return spelling.find((e) => e.id !== selfId && [e.word, ...e.aliases].some((w) => keys.includes(looseKey(w))));
    };
    const addEntry = (word: string, aliases: string[], note = "") => {
      const w = word.replace(/\s+/g, " ").trim();
      if (!w) return false;
      const al = aliases.filter((a) => a !== w);
      const c = clash(w, al);
      if (c) {
        setDictMsg(t["fin.d.dup"].replace("{w}", c.word));
        return false;
      }
      setSpelling([...spelling, { id: crypto.randomUUID().slice(0, 12), word: w, aliases: al, ...(note.trim() ? { note: note.trim() } : {}) }]);
      setDictMsg("");
      return true;
    };
    const setEntry = (id: string, patch: Partial<SpellEntry>) => setSpelling(spelling.map((e) => (e.id === id ? { ...e, ...patch } : e)));
    const fixAll = () => {
      const r = applySpelling(spelling, { budget, txs: all, balances });
      setBudget(r.budget);
      setTxs(r.txs);
      setBalances(r.balances);
      setDictMsg(t["fin.d.fixDone"].replace("{n}", String(r.changed)));
    };
    const q = looseKey(dictForm.q);
    const rows = [...spelling]
      .filter((e) => !q || [e.word, ...e.aliases, e.note ?? ""].some((w) => looseKey(w).includes(q)))
      .sort((a, b) => a.word.localeCompare(b.word, "id"));
    const usedText = (id: string) => (usedBy.get(id) ?? []).map((x) => `${t[FIELD_LABEL[x.field]]} ${x.count}×`).join(" · ");
    const cell = "w-full min-w-0 border-0 border-b border-fog bg-transparent px-1 py-0.5 focus:border-brass focus:outline-none";
    return (
      <>
        <p className="mx-auto mb-6 max-w-3xl text-center text-sm italic text-umber">{t["fin.d.intro"]}</p>

        {/* tambah entri */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (addEntry(dictForm.word, splitAliases(dictForm.aliases), dictForm.note)) setDictForm({ ...dictForm, word: "", aliases: "", note: "" });
          }}
          className="mb-6 grid gap-3 border border-ink p-4 sm:grid-cols-12"
        >
          <div className="sm:col-span-3"><label className={label} htmlFor="d-word">{t["fin.d.word"]}</label><input id="d-word" className={field} maxLength={80} value={dictForm.word} onChange={(e) => setDictForm({ ...dictForm, word: e.target.value })} /></div>
          <div className="sm:col-span-4"><label className={label} htmlFor="d-al">{t["fin.d.aliases"]}</label><input id="d-al" className={field} placeholder={t["fin.d.aliasesHint"]} value={dictForm.aliases} onChange={(e) => setDictForm({ ...dictForm, aliases: e.target.value })} /></div>
          <div className="sm:col-span-3"><label className={label} htmlFor="d-note">{t["fin.d.note"]}</label><input id="d-note" className={field} maxLength={200} value={dictForm.note} onChange={(e) => setDictForm({ ...dictForm, note: e.target.value })} /></div>
          <div className="flex items-end sm:col-span-2"><button type="submit" disabled={!dictForm.word.trim()} className="btn btn-brass w-full disabled:opacity-40">{t["fin.d.add"]}</button></div>
        </form>
        {dictMsg && <p role="status" className="mb-4 text-center text-sm font-bold text-olive">{dictMsg}</p>}

        {/* perlu diseragamkan */}
        {toFix.length > 0 && (
          <section className="mb-8 border border-red-900/50 p-4">
            <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
              <h2 className="type-title-md font-display">{t["fin.d.fixTitle"]}</h2>
              <button type="button" className="text-btn" onClick={fixAll}>{t["fin.d.fixAll"]}</button>
            </div>
            <p className="mb-2 text-xs italic text-umber">{t["fin.d.fixNote"]}</p>
            <ul className="space-y-0.5 text-sm">
              {toFix.map((u) => (
                <li key={u.field + u.text}><s className="text-red-800">{u.text}</s> → <b>{speller.canon(u.text)}</b> <span className="text-xs text-umber">({t[FIELD_LABEL[u.field]]}, {u.count}×)</span></li>
              ))}
            </ul>
          </section>
        )}

        {/* daftar kamus */}
        <section className="mb-8">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3 border-b border-ink pb-2">
            <h2 className="type-title-lg font-display">{t["fin.tab.dictionary"]} <span className="text-base font-normal text-umber">({spelling.length})</span></h2>
            <input aria-label={t["fin.d.search"]} placeholder={t["fin.d.search"]} className="w-48 border border-ink bg-paper px-2 py-1 text-sm" value={dictForm.q} onChange={(e) => setDictForm({ ...dictForm, q: e.target.value })} />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[48rem] text-sm">
              <thead>
                <tr className="bg-fog/30 text-left text-xs uppercase tracking-[0.08em]">
                  <th className="w-8 px-2 py-1.5">{t["fin.cf.no"]}</th>
                  <th className="px-2">{t["fin.d.word"]}</th>
                  <th className="px-2">{t["fin.d.aliases"]}</th>
                  <th className="px-2">{t["fin.d.used"]}</th>
                  <th className="px-2">{t["fin.d.note"]}</th>
                  <th className="w-6" />
                </tr>
              </thead>
              <tbody>
                {rows.map((e, i) => (
                  <tr key={e.id} className="border-t border-fog align-top">
                    <td className="px-2 py-1 text-umber">{i + 1}</td>
                    <td className="px-1">
                      <input
                        className={cell + " font-bold"}
                        defaultValue={e.word}
                        onBlur={(ev) => {
                          const w = ev.target.value.replace(/\s+/g, " ").trim();
                          const c = w ? clash(w, [], e.id) : null;
                          if (!w || c) {
                            ev.target.value = e.word;
                            if (c) setDictMsg(t["fin.d.dup"].replace("{w}", c.word));
                            return;
                          }
                          if (w !== e.word) setEntry(e.id, { word: w, aliases: e.aliases.filter((a) => a !== w) });
                        }}
                      />
                    </td>
                    <td className="px-1">
                      <input
                        className={cell}
                        defaultValue={e.aliases.join(", ")}
                        placeholder="—"
                        onBlur={(ev) => {
                          const al = splitAliases(ev.target.value).filter((a) => a !== e.word);
                          const c = clash(e.word, al, e.id);
                          if (c) {
                            ev.target.value = e.aliases.join(", ");
                            setDictMsg(t["fin.d.dup"].replace("{w}", c.word));
                            return;
                          }
                          if (al.join("|") !== e.aliases.join("|")) setEntry(e.id, { aliases: al });
                        }}
                      />
                    </td>
                    <td className="px-2 py-1 text-xs text-umber">{usedText(e.id) || t["fin.d.none"]}</td>
                    <td className="px-1"><input className={cell + " text-umber"} defaultValue={e.note ?? ""} onBlur={(ev) => ev.target.value.trim() !== (e.note ?? "") && setEntry(e.id, { note: ev.target.value.trim() || undefined })} /></td>
                    <td className="px-1 text-right"><button type="button" aria-label={t["fin.delete"]} className="text-umber hover:text-red-800" onClick={() => setSpelling(spelling.filter((x) => x.id !== e.id))}>×</button></td>
                  </tr>
                ))}
                {rows.length === 0 && <tr><td colSpan={6} className="px-2 py-6 text-center italic text-umber/70">{t["fin.d.empty"]}</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        {/* belum terdaftar */}
        <section>
          <h2 className="type-title-md font-display border-b border-fog pb-1">{t["fin.d.newTitle"]} <span className="text-base font-normal text-umber">({freshList.length})</span></h2>
          <p className="mb-2 mt-1 text-xs italic text-umber">{t["fin.d.newNote"]}</p>
          <ul className="divide-y divide-fog text-sm">
            {freshList.map((g) => {
              const spellings = [...new Set(g.map((u) => u.text))];
              // ejaan yang paling sering dipakai = usulan ejaan baku, sisanya = varian
              const count = (s: string) => g.filter((u) => u.text === s).reduce((a, u) => a + u.count, 0);
              const best = [...spellings].sort((a, b) => count(b) - count(a))[0];
              return (
                <li key={looseKey(best)} className="flex flex-wrap items-baseline justify-between gap-2 py-1">
                  <span>
                    <b>{best}</b>
                    {spellings.length > 1 && <span className="ml-2 text-xs font-bold text-red-800">{t["fin.d.mixed"]}: {spellings.filter((x) => x !== best).join(", ")}</span>}
                    <span className="ml-2 text-xs text-umber">{[...new Set(g.map((u) => t[FIELD_LABEL[u.field]]))].join(" · ")}</span>
                  </span>
                  <button type="button" className="text-btn !py-0" onClick={() => addEntry(best, spellings.filter((x) => x !== best))}>{t["fin.d.register"]}</button>
                </li>
              );
            })}
            {freshList.length === 0 && <li className="py-2 italic text-umber/70">{t["fin.d.none"]}</li>}
          </ul>
        </section>
      </>
    );
  };
  const newPid = () => crypto.randomUUID().slice(0, 12);
  const ERR_KEY: Record<CreditError, DictKey> = {
    short: "fin.c.errShort", needCat: "fin.c.needCat", needAmount: "fin.e.needAmount", needSource: "fin.c.needSource", needCls: "fin.c.needCls",
    needPlan: "fin.c.needPlan", delBlocked: "fin.e.delBlocked", assetUsed: "fin.e.assetUsed", notFound: "fin.e.notFound",
  };
  /** terapkan hasil operasi buku (finance-credit.ts); gagal → pesan penolakan, kembalikan false */
  const applyBooks = (r: BooksResult) => {
    if (failed(r)) {
      setNotice(t[ERR_KEY[r.error]]);
      return false;
    }
    if (r.balances !== balances) setBalances(r.balances);
    if (r.txs !== all) setTxs(r.txs);
    setNotice("");
    return true;
  };
  /** rincian utang sebuah transaksi (Buku Kas & Jurnal): pembelian = sumber · klasifikasi · tenor; bayar = pokok · bunga · denda · cicilan ke-x */
  const debtDetail = (x: FinanceTx): string => {
    if (isPurchase(x)) {
      const c = x.credit!;
      return [c.source || "—", t[`fin.c.cls.${c.cls}`], c.tenor ? t["fin.c.tenorShort"].replace("{n}", String(c.tenor)) : ""].filter(Boolean).join(" · ");
    }
    if (!isDebtPay(x)) return "";
    const sp = x.split ?? { principal: x.amount, interest: 0, fee: 0 };
    const plan = all.find((y) => isPurchase(y) && planPayments(y, all).some((p) => p.id === x.id));
    const k = plan ? planPayments(plan, all).findIndex((p) => p.id === x.id) + 1 : 0;
    return [
      `${t["fin.p.principal"]} ${fmt.money.format(sp.principal)}`,
      sp.interest ? `${t["fin.p.interest"]} ${fmt.money.format(sp.interest)}` : "",
      sp.fee ? `${t["fin.p.fee"]} ${fmt.money.format(sp.fee)}` : "",
      plan?.credit?.tenor ? t["fin.w.progressOf"].replace("{x}", String(k)).replace("{n}", String(plan.credit.tenor)) : "",
    ]
      .filter(Boolean)
      .join(" · ");
  };
  /** Hapus transaksi (aturan di deleteTx, finance-credit.ts): pembelian yang sudah dicicil ditolak; bayar utang boleh. */
  const deleteTx = (x: FinanceTx) => applyBooks(deleteFrom({ txs: all, balances }, x.id));
  const openEdit = (x: FinanceTx) => {
    const c = x.credit!;
    const ag = balances.find((b) => b.pid === c.assetPid && b.group)?.group;
    setDraft({
      cls: c.cls, source: c.source ?? "", category: x.category, note: x.note, amount: String(x.amount),
      installment: c.installment ? String(c.installment) : "", tenor: c.tenor ? String(c.tenor) : "", firstDue: c.firstDue ?? "",
      assetGroup: ag && (ASSET_GROUPS as readonly string[]).includes(ag) ? (ag as AssetGroup) : "productive",
    });
    setNotice("");
    setEditId(x.id);
  };
  /** Simpan panel edit pembelian (aturan di editPurchase, finance-credit.ts). Keluar dari produktif = konfirmasi dulu (aset tertaut dihapus). */
  const saveEdit = () => {
    if (!editId) return;
    const books = { txs: all, balances };
    if (editDropsAsset(books, editId, draft.cls) && !window.confirm(t["fin.e.dropAsset"])) return;
    const r = editPurchase(
      books,
      editId,
      {
        cls: draft.cls, source: draft.source, category: speller.canon(draft.category), note: draft.note, amount: parseRupiah(draft.amount),
        installment: parseRupiah(draft.installment) || undefined, tenor: Number(draft.tenor) || undefined, firstDue: draft.firstDue || undefined, assetGroup: draft.assetGroup,
      },
      newPid,
    );
    if (applyBooks(r)) setEditId(null);
  };
  const editPanel = () => {
    const x = editId ? all.find((y) => y.id === editId) : undefined;
    if (!x || !x.credit) return null;
    const locked = purchaseLocked({ txs: all, balances }, x.id);
    const p = creditPlan(locked ? x.amount : parseRupiah(draft.amount), parseRupiah(draft.installment), Number(draft.tenor));
    const fieldE = "w-full border border-ink bg-paper px-2 py-1 text-sm disabled:opacity-50";
    const lab = "block text-xs uppercase tracking-[0.1em] text-umber";
    const clsOpts: CreditCls[] = x.credit.cls === "unclassified" ? ["unclassified", "consumptive", "productive"] : ["consumptive", "productive"];
    return (
      <div className="fixed inset-0 z-[90] flex items-center justify-center bg-ink/40 p-4" role="dialog" aria-modal="true" onClick={() => setEditId(null)}>
        <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto border-2 border-ink bg-paper p-5" onClick={(e) => e.stopPropagation()}>
          <h3 className="type-title-md font-display">{t["fin.e.title"]}</h3>
          <p className="mt-1 text-xs text-umber">{x.date} · {fmt.money.format(x.amount)}</p>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <span className={lab}>{t["fin.c.cls"]}</span>
              <div className={`grid border border-ink ${clsOpts.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
                {clsOpts.map((c) => (
                  <button key={c} type="button" onClick={() => setDraft({ ...draft, cls: c })} className={`py-1.5 text-sm ${draft.cls === c ? "bg-brass text-paper" : "hover:bg-fog/40"}`}>{t[`fin.c.cls.${c}`]}</button>
                ))}
              </div>
            </div>
            {draft.cls === "productive" && (
              <div className="sm:col-span-2">
                <label className={lab} htmlFor="e-ag">{t["fin.c.assetGroup"]}</label>
                <select id="e-ag" className={fieldE} value={draft.assetGroup} onChange={(e) => setDraft({ ...draft, assetGroup: e.target.value as AssetGroup })}>
                  {ASSET_GROUPS.map((g) => <option key={g} value={g}>{t[G_LABEL[g]]}</option>)}
                </select>
              </div>
            )}
            <div><label className={lab} htmlFor="e-src">{t["fin.c.source"]}</label><input id="e-src" list="debt-sources-e" className={fieldE} maxLength={40} value={draft.source} onChange={(e) => setDraft({ ...draft, source: e.target.value })} /><datalist id="debt-sources-e">{DEBT_SOURCES.map((c) => <option key={c} value={c} />)}</datalist></div>
            <div><label className={lab} htmlFor="e-cat">{t["fin.category"]}</label><input id="e-cat" list="cats" className={fieldE} value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value })} /></div>
            <div className="sm:col-span-2"><label className={lab} htmlFor="e-note">{t["fin.c.item"]}</label><input id="e-note" className={fieldE} maxLength={300} value={draft.note} onChange={(e) => setDraft({ ...draft, note: e.target.value })} /></div>
            {locked && <p className="sm:col-span-2 border border-gold bg-gold/10 px-2 py-1 text-xs">{t["fin.e.locked"]}</p>}
            <div><label className={lab} htmlFor="e-amt">{t["fin.c.principal"]}</label><input id="e-amt" disabled={locked} inputMode="numeric" className={fieldE} value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} /></div>
            <div><label className={lab} htmlFor="e-inst">{t["fin.c.installment"]}</label><input id="e-inst" disabled={locked} inputMode="numeric" className={fieldE} value={draft.installment} onChange={(e) => setDraft({ ...draft, installment: e.target.value })} /></div>
            <div><label className={lab} htmlFor="e-ten">{t["fin.c.tenor"]}</label><input id="e-ten" disabled={locked} type="number" min={1} step={1} className={fieldE} value={draft.tenor} onChange={(e) => setDraft({ ...draft, tenor: e.target.value })} /></div>
            <div><label className={lab} htmlFor="e-fd">{t["fin.c.firstDue"]}</label><input id="e-fd" disabled={locked} type="date" className={fieldE} value={draft.firstDue} onChange={(e) => setDraft({ ...draft, firstDue: e.target.value })} /></div>
            {draft.installment && draft.tenor && (
              <p className={`sm:col-span-2 text-xs tabular-nums ${p.shortfall ? "font-bold text-red-800" : "text-umber"}`}>
                {p.shortfall ? t["fin.c.errShort"] : `${t["fin.c.totalPay"]} ${fmt.money.format(p.totalPay)} · ${t["fin.c.totalInterest"]} ${fmt.money.format(p.totalInterest)}`}
              </p>
            )}
            <p className="sm:col-span-2 text-xs italic text-umber">{t["fin.e.laterNote"]}</p>
          </div>
          <div className="mt-4 flex justify-end gap-6">
            <button type="button" className="text-btn text-btn-muted" onClick={() => setEditId(null)}>{t["fin.e.cancel"]}</button>
            <button type="button" className="text-btn" onClick={saveEdit}>{t["fin.e.save"]}</button>
          </div>
        </div>
      </div>
    );
  };
  /** satu baris Buku Kas; `child` = anggota grup Kategori sama (diberi lekuk) */
  const txRow = (x: FinanceTx, child: boolean) => (
    <tr key={x.id} className="border-t border-fog">
      <td className="px-2 py-1.5 whitespace-nowrap tabular-nums">{x.date}</td>
      <td className={`px-2 ${child ? "pl-5" : ""}`}>{x.category || "—"}</td>
      <td className="px-2 text-umber">
        {x.note}
        {/* belanja dengan utang: sumber utang sudah ada di rincian (debtDetail) → cukup tampilkan aset tertaut bila produktif */}
        {kindOf(x) === "credit"
          ? x.to && <span className="block text-xs italic">→ {pidName.get(x.to) ?? "?"}</span>
          : flowText(x) && <span className="block text-xs italic">{t[KIND_LABEL[kindOf(x)]]}: {flowText(x)}</span>}
        {debtDetail(x) && <span className="block text-xs italic">{debtDetail(x)}</span>}
      </td>
      <td className={`px-2 text-right tabular-nums font-bold ${x.type === "in" ? "text-olive" : x.type === "out" ? "text-red-800" : "text-umber"}`}>{x.type === "in" ? "+" : x.type === "out" ? "−" : "⇄ "}{fmt.money.format(x.amount)}</td>
      <td className="px-2 text-right"><button type="button" aria-label={t["fin.delete"]} className="text-umber hover:text-red-800" onClick={() => deleteTx(x)}>×</button></td>
    </tr>
  );
  return (
    <article>
      <p className="mb-4 text-left">
        <button type="button" onClick={() => navigate(-1)} className="text-btn">
          {{ en: "← Back", id: "← Kembali", fr: "← Retour", ja: "← 戻る", shk: "← Go Back" }[lang]}
        </button>
      </p>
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

      {/* EKSPOR (di atas tab): popover pilih tab · periode · format */}
      <div className="relative mb-3 flex flex-wrap items-baseline justify-end gap-x-6">
        {pendingKeys.length > 0 && (
          <button type="button" className="text-btn" disabled={pendingKeys.every((k) => confirming.includes(k))} onClick={() => confirmKeys(pendingKeys)}>{t["fin.cf.confirmAll"]} ({pendingKeys.length})</button>
        )}
        <button type="button" data-export-toggle aria-haspopup="dialog" aria-expanded={exportOpen} className="text-btn" onClick={() => setExportOpen((o) => !o)}>{t["fin.export"]}</button>
        {exportOpen && (
          <ExportDialog t={t} lang={lang} currentTab={(EXPORT_TABS as readonly string[]).includes(tab) ? (tab as ExportTab) : "dashboard"} month={month} monthLabel={fmt.monthYear.format(ymDate(month))} onExport={runExport} onClose={() => setExportOpen(false)} />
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
        <span>{status === "ok" ? t["fin.saved"] : status === "loading" ? "…" : status === "stale" ? t["fin.stale"] : t["fin.unsaved"]}</span>
      </div>

      {/* saran isian bersama (Kategori/Item = list "cats", Sub-item = "dict-words") */}
      <datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="dict-words">{spelling.map((e) => <option key={e.id} value={e.word} />)}</datalist>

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
            <p className="mb-3 text-xs italic text-umber">{t["fin.balanceSheetNote"]}</p>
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

      {notice && (
        <p role="alert" className="mb-4 flex items-baseline justify-between gap-3 border border-red-800 bg-red-800/5 px-3 py-1.5 text-sm text-red-800">
          <span>{notice}</span>
          <button type="button" aria-label={t["fin.e.cancel"]} onClick={() => setNotice("")}>×</button>
        </p>
      )}
      {editPanel()}
      {tab === "cashflow" && cashflowView()}
      {tab === "wealth" && wealthView()}
      {tab === "journal" && journalView()}
      {tab === "dictionary" && dictionaryView()}

      {tab === "ledger" && (
        <>
          <div className="grid gap-4 sm:grid-cols-3 mb-6">
            {cashNow != null ? (
              <div className="border border-ink p-3">
                <p className="kicker !text-[0.62rem]">{t["fin.cashNow"]}</p>
                <p className={`font-display font-black text-2xl mt-1 tabular-nums ${cashNow < 0 ? "text-red-800" : ""}`}>{fmt.money.format(cashNow)}</p>
                <p className="mt-0.5 text-xs text-umber">{t["fin.cashNowNote"]}</p>
              </div>
            ) : (
              <div className="border border-ink p-3"><p className="kicker !text-[0.62rem]">{t["fin.balanceAll"]}</p><p className={`font-display font-black text-2xl mt-1 tabular-nums ${balance < 0 ? "text-red-800" : ""}`}>{fmt.money.format(balance)}</p></div>
            )}
            <div className="border border-ink p-3"><p className="kicker !text-[0.62rem]">{t["fin.incomeMonth"]}</p><p className="font-display font-black text-2xl mt-1 tabular-nums text-olive">{fmt.money.format(inc)}</p></div>
            <div className="border border-ink p-3"><p className="kicker !text-[0.62rem]">{t["fin.expenseMonth"]}</p><p className="font-display font-black text-2xl mt-1 tabular-nums text-red-800">{fmt.money.format(out)}</p></div>
          </div>

          <section className="border border-ink p-4 mb-8">
            <h2 className="type-title-md font-display border-b border-fog pb-2 mb-3">{t["fin.record"]}</h2>
            <form onSubmit={(e) => { e.preventDefault(); add(); }} className="grid gap-3 sm:grid-cols-6">
              <div className="sm:col-span-2"><label className={label} htmlFor="f-date">{t["fin.date"]}</label><input id="f-date" type="date" className={field} value={form.date || todayIso} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
              <div className="sm:col-span-4">
                <span className={label}>{t["fin.type"]}</span>
                <div className="grid grid-cols-2 border border-ink sm:grid-cols-5">
                  {TX_KINDS.map((k) => (
                    <button key={k} type="button" onClick={() => setForm({ ...form, kind: k, from: k === "in" || k === "credit" ? "" : form.from, to: k === "out" || k === "credit" ? "" : form.kind === k ? form.to : "", planTx: "", principal: "", interest: "", fee: "" })} className={`py-1.5 text-sm ${form.kind === k ? (k === "in" ? "bg-olive text-paper" : k === "out" || k === "credit" ? "bg-red-900 text-paper" : "bg-brass text-paper") : "hover:bg-fog/40"}`}>{t[KIND_LABEL[k]]}</button>
                  ))}
                </div>
              </div>
              {form.kind !== "in" && form.kind !== "credit" && (
                <div className="sm:col-span-3">
                  <label className={label} htmlFor="f-from">{t["fin.from"]}</label>
                  <select id="f-from" className={field} value={form.from} onChange={(e) => setForm({ ...form, from: e.target.value })}>
                    <option value="">{t["fin.pickPos"]}</option>
                    {(["asset", "liability"] as const).map((k) => {
                      const list = fromOpts.filter((p) => p.kind === k);
                      return list.length ? (
                        <optgroup key={k} label={t[k === "asset" ? "fin.assets" : "fin.liabilities"]}>
                          {list.map((p) => <option key={p.pid} value={p.pid}>{posLabel(p)} · {fmt.money.format(p.amount)}</option>)}
                        </optgroup>
                      ) : null;
                    })}
                  </select>
                </div>
              )}
              {form.kind !== "out" && form.kind !== "credit" && (
                <div className="sm:col-span-3">
                  <label className={label} htmlFor="f-to">{t["fin.to"]}</label>
                  <select id="f-to" className={field} value={form.to} onChange={(e) => (form.kind === "pay" ? pickPayTarget(e.target.value) : setForm({ ...form, to: e.target.value }))}>
                    <option value="">{t["fin.pickPos"]}</option>
                    {(["asset", "liability"] as const).map((k) => {
                      const list = toOpts.filter((p) => p.kind === k);
                      return list.length ? (
                        <optgroup key={k} label={t[k === "asset" ? "fin.assets" : "fin.liabilities"]}>
                          {list.map((p) => <option key={p.pid} value={p.pid}>{posLabel(p)} · {fmt.money.format(p.amount)}</option>)}
                        </optgroup>
                      ) : null;
                    })}
                  </select>
                </div>
              )}
              {form.kind === "credit" && (
                <>
                  <div className="sm:col-span-2">
                    <label className={label} htmlFor="f-src">{t["fin.c.source"]}</label>
                    <input id="f-src" list="debt-sources" className={field} maxLength={40} value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })} placeholder={t["fin.c.sourceHint"]} />
                    <datalist id="debt-sources">{DEBT_SOURCES.map((c) => <option key={c} value={c} />)}</datalist>
                  </div>
                  <div className="sm:col-span-4">
                    <span className={label}>{t["fin.c.cls"]}</span>
                    <div className="grid grid-cols-2 border border-ink">
                      {(["consumptive", "productive"] as const).map((c) => (
                        <button key={c} type="button" onClick={() => setForm({ ...form, cls: c })} className={`py-1.5 text-sm ${form.cls === c ? "bg-brass text-paper" : "hover:bg-fog/40"}`}>{t[`fin.c.cls.${c}`]}</button>
                      ))}
                    </div>
                  </div>
                  {form.cls === "productive" && (
                    <div className="sm:col-span-6">
                      <label className={label} htmlFor="f-ag">{t["fin.c.assetGroup"]}</label>
                      <select id="f-ag" className={field} value={form.assetGroup} onChange={(e) => setForm({ ...form, assetGroup: e.target.value as AssetGroup })}>
                        {ASSET_GROUPS.map((g) => <option key={g} value={g}>{t[G_LABEL[g]]}</option>)}
                      </select>
                    </div>
                  )}
                  <div className="sm:col-span-3"><label className={label} htmlFor="f-amt">{t["fin.c.principal"]}</label><input id="f-amt" inputMode="numeric" className={field} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="50000" /></div>
                  <div className="sm:col-span-3"><label className={label} htmlFor="f-inst">{t["fin.c.installment"]}</label><input id="f-inst" inputMode="numeric" className={field} value={form.installment} onChange={(e) => setForm({ ...form, installment: e.target.value })} /></div>
                  <div className="sm:col-span-3"><label className={label} htmlFor="f-ten">{t["fin.c.tenor"]}</label><input id="f-ten" type="number" min={1} step={1} className={field} value={form.tenor} onChange={(e) => setForm({ ...form, tenor: e.target.value })} /></div>
                  <div className="sm:col-span-3"><label className={label} htmlFor="f-fd">{t["fin.c.firstDue"]}</label><input id="f-fd" type="date" className={field} value={form.firstDue} onChange={(e) => setForm({ ...form, firstDue: e.target.value })} /></div>
                  {/* pratinjau hitungan sebelum disimpan */}
                  {cPrincipal > 0 && cInstallment > 0 && cTenor >= 1 && (
                    <div className="sm:col-span-6 border border-fog bg-fog/20 p-2 text-xs tabular-nums">
                      <p>
                        {t["fin.c.totalPay"]}: <b>{fmt.money.format(cPlan.totalPay)}</b> · {t["fin.c.totalInterest"]}: <b className={cPlan.shortfall ? "text-red-800" : ""}>{fmt.money.format(cPlan.totalInterest)}</b>
                        {cPlan.ok && <> · {t["fin.c.interestMonth"]}: <b>{fmt.money.format(cPlan.interestParts[0])}</b></>}
                      </p>
                      {cPlan.ok && form.firstDue && (
                        <p className="mt-1 text-umber">
                          {t["fin.c.schedule"]}: {cPlan.principalParts.map((pp, i) => `${dueDate(form.firstDue, i)} (${fmt.money.format(pp + cPlan.interestParts[i])})`).join(" · ")}
                        </p>
                      )}
                    </div>
                  )}
                </>
              )}
              {form.kind === "pay" && form.to && (
                <>
                  {payPlans.length > 1 && (
                    <div className="sm:col-span-6">
                      <label className={label} htmlFor="f-plan">{t["fin.p.plan"]}</label>
                      <select id="f-plan" className={field} value={form.planTx} onChange={(e) => setForm({ ...form, planTx: e.target.value, ...autofill(form.to, e.target.value) })}>
                        <option value="">{t["fin.p.noPlan"]}</option>
                        {payPlans.map((p) => <option key={p.id} value={p.id}>{p.date} · {p.note || p.category || p.credit?.source} · {fmt.money.format(p.amount)}</option>)}
                      </select>
                    </div>
                  )}
                  {(() => {
                    const plan = all.find((x) => x.id === form.planTx);
                    const st = plan ? planStatus(plan, all) : null;
                    return st?.tenor ? (
                      <p className="sm:col-span-6 -mb-1 text-xs text-umber">
                        {st.next ? t["fin.p.next"].replace("{x}", String(st.next.k + 1)).replace("{n}", String(st.tenor)).replace("{d}", st.next.due) : t["fin.p.done"]}
                      </p>
                    ) : null;
                  })()}
                  <div className="sm:col-span-2"><label className={label} htmlFor="f-pp">{t["fin.p.principal"]}</label><input id="f-pp" inputMode="numeric" className={field} value={form.principal} onChange={(e) => setForm({ ...form, principal: e.target.value })} /></div>
                  <div className="sm:col-span-2"><label className={label} htmlFor="f-pi">{t["fin.p.interest"]}</label><input id="f-pi" inputMode="numeric" className={field} value={form.interest} onChange={(e) => setForm({ ...form, interest: e.target.value })} /></div>
                  <div className="sm:col-span-2"><label className={label} htmlFor="f-pf">{t["fin.p.fee"]}</label><input id="f-pf" inputMode="numeric" className={field} value={form.fee} onChange={(e) => setForm({ ...form, fee: e.target.value })} /></div>
                  <p className="sm:col-span-6 -mt-1 text-xs tabular-nums">{t["fin.p.total"]}: <b>{fmt.money.format(formAmount)}</b></p>
                </>
              )}
              <p className="sm:col-span-6 -mt-1 text-xs italic text-umber">{t[`fin.k.hint.${form.kind}` as DictKey]}</p>
              {(form.kind === "pay" || form.kind === "out" || form.kind === "transfer") && fromPosCash != null && formAmount > fromPosCash && (
                <p role="alert" className="sm:col-span-6 -mt-2 text-xs font-bold text-red-800">{t["fin.k.lowCash"].replace("{d}", fmt.money.format(fromPosCash))}</p>
              )}
              {form.kind !== "credit" && (missingPos || overpay) && (
                <p role="alert" className="sm:col-span-6 -mt-2 text-xs font-bold text-red-800">
                  {missingPos ? t["fin.k.needPos"] : t["fin.k.overpay"].replace("{d}", fmt.money.format(payTarget!.amount))}
                </p>
              )}
              {form.kind === "credit" && cPlan.shortfall && cTenor >= 1 && cInstallment > 0 && (
                <p role="alert" className="sm:col-span-6 -mt-2 text-xs font-bold text-red-800">{t["fin.c.errShort"]}</p>
              )}
              {form.kind === "credit" && form.cls === "consumptive" && cPrincipal > 0 && !speller.canon(form.category) && (
                <p role="alert" className="sm:col-span-6 -mt-2 text-xs font-bold text-red-800">{t["fin.c.needCat"]}</p>
              )}
              <div className="sm:col-span-2"><label className={label} htmlFor="f-cat">{t["fin.category"]}</label><input id="f-cat" list="cats" className={field} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /></div>
              {form.kind !== "pay" && form.kind !== "credit" && <div className="sm:col-span-2"><label className={label} htmlFor="f-amt">{t["fin.amount"]}</label><input id="f-amt" inputMode="numeric" className={field} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="50000" /></div>}
              <div className="sm:col-span-2"><label className={label} htmlFor="f-qty">{t["fin.qty"]}</label><input id="f-qty" inputMode="decimal" className={field} value={form.qty} onChange={(e) => setForm({ ...form, qty: e.target.value })} /></div>
              <div className="sm:col-span-6"><label className={label} htmlFor="f-note">{t[form.kind === "credit" ? "fin.c.item" : "fin.otherNote"]}</label><input id="f-note" className={field} maxLength={300} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
              <div className="sm:col-span-2"><label className={label} htmlFor="f-plat">{t["fin.platform"]}</label><input id="f-plat" list="plats" className={field} maxLength={80} value={form.platform} onChange={(e) => setForm({ ...form, platform: e.target.value })} /><datalist id="plats">{opts("platform", []).map((c) => <option key={c} value={c} />)}</datalist></div>
              <div className="sm:col-span-3"><label className={label} htmlFor="f-inv">{t["fin.invoice"]}</label><input id="f-inv" type="url" placeholder="https://…" className={field} maxLength={500} value={form.invoice} onChange={(e) => setForm({ ...form, invoice: e.target.value })} /></div>
              <div className="sm:col-span-1 flex items-end"><button type="submit" disabled={!formOk} className="btn btn-brass w-full disabled:opacity-40">{t["fin.save"]}</button></div>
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
                  {(() => {
                    const gs = groupRows(inMonth, (x) => x.category ?? "");
                    const gk = (k: string) => `lg:${month}|${k}`;
                    const multi = gs.filter((x) => !x.solo).map((x) => gk(x.key));
                    const net = (x: FinanceTx) => incomeOf(x) - expenseOf(x);
                    return (
                      <>
                        {multi.length > 0 && (
                          <tr><td colSpan={5} className="px-2 py-1 text-right"><GroupAllButtons keys={multi} openAll={grp.openAll} closeAll={grp.closeAll} openLabel={t["fin.grp.open"]} closeLabel={t["fin.grp.close"]} /></td></tr>
                        )}
                        {gs.map((gr) => {
                          if (gr.solo) return gr.rows.map((x) => txRow(x, false));
                          const open = grp.isOpen(gk(gr.key));
                          const sum = gr.rows.reduce((s, x) => s + net(x), 0);
                          return [
                            <tr key={gk(gr.key)} className="border-t border-fog bg-fog/20">
                              <td colSpan={3} className="px-2 py-1.5"><GroupToggle open={open} onToggle={() => grp.toggle(gk(gr.key))} label={gr.label} count={gr.rows.length} /></td>
                              <td className={`px-2 text-right tabular-nums font-bold ${sum > 0 ? "text-olive" : sum < 0 ? "text-red-800" : "text-umber"}`}>{sum > 0 ? "+" : sum < 0 ? "−" : ""}{fmt.money.format(Math.abs(sum))}</td>
                              <td />
                            </tr>,
                            ...(open ? gr.rows.map((x) => txRow(x, true)) : []),
                          ];
                        })}
                      </>
                    );
                  })()}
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

        </>
      )}
    </article>
  );
}
