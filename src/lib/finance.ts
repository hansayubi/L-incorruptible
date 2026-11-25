// Helper murni untuk statistik keuangan (tanpa data; data pribadi hanya dibaca dari API dev).
/**
 * Satu transaksi (dicatat di tab Buku Kas/Ledger). Kolom opsional mengikuti FORMAT JURNAL pemilik (tab Jurnal Transaksi):
 * Timestamp · Tanggal · Kuantitas · Jumlah · Kategori · Keterangan Lainnya (note) · Jenis (type) · Rekening Transaksi (account) ·
 * Kantong Bank Jago (jagoPocket) · Upload Invoice (invoice = tautan) · Platform Transaksi (platform) · Rekening BSI (bsiAccount).
 * `ts` = waktu pencatatan (ISO, diisi otomatis). Transaksi rekap lama tidak punya kolom tambahan.
 */
export type FinanceTx = {
  id: string;
  date: string;
  /** in = pemasukan · out = pengeluaran · transfer = pindah antar-pos (menabung, tarik tunai) · debt = PERGERAKAN UTANG:
   *  belanja paylater (`from` = kewajiban → utang bertambah) atau bayar utang (`to` = kewajiban → utang berkurang).
   *  Keputusan pemilik: transaksi utang tetap DICATAT, tetapi nilainya hanya mengubah utang — transfer & debt TIDAK dihitung
   *  di laporan pemasukan/pengeluaran (semua laporan hanya menjumlah in/out). */
  type: "in" | "out" | "transfer" | "debt";
  /** pos Wealth (pid) sumber & tujuan → saldo pos ikut bergeser (lihat wealthSeries). */
  from?: string;
  to?: string;
  category: string;
  amount: number;
  note: string;
  ts?: string;
  qty?: number;
  account?: string;
  jagoPocket?: string;
  invoice?: string;
  platform?: string;
  bsiAccount?: string;
  /** BELANJA DENGAN UTANG (type "debt", `from` = pos utang, amount = POKOK). Lihat expenseParts. */
  credit?: CreditInfo;
  /** BAYAR UTANG: pecahan pembayaran. amount = pokok + bunga + denda (kas berkurang sebesar itu); sisa utang hanya
   *  berkurang sebesar `principal`; bunga + denda = pengeluaran "Biaya utang". Tanpa split = seluruh amount pokok (data lama). */
  split?: PaySplit;
  /** BAYAR UTANG: id transaksi pembelian yang dicicil (untuk "cicilan ke-x" & jatuh tempo berikutnya). */
  planTx?: string;
};

/** konsumtif = pokok dihitung pengeluaran saat belanja · produktif = pokok jadi aset tertaut (bukan pengeluaran) ·
 *  unclassified = data lama "Belanja Paylater" → dihitung seperti konsumtif sampai diklasifikasikan. */
export type CreditCls = "consumptive" | "productive" | "unclassified";
export const CREDIT_CLS: CreditCls[] = ["consumptive", "productive", "unclassified"];
export type CreditInfo = {
  source?: string;
  cls: CreditCls;
  /** jadwal cicilan (opsional untuk data lama) */
  tenor?: number;
  installment?: number;
  firstDue?: string;
  /** pos aset tertaut (hanya produktif) */
  assetPid?: string;
  /** pos utang dibuat KHUSUS untuk pembelian ini (dihapus bersama transaksinya) */
  ownLiab?: boolean;
};
export type PaySplit = { principal: number; interest: number; fee: number };
/** Sumber utang bawaan; selain ini boleh diketik sendiri. Bank → golongan Utang, lainnya → Paylater. */
export const DEBT_SOURCES = ["Bank", "Kredivo", "SPayLater", "GoPayLater"];
export const DEBT_COST_CAT = "Biaya utang";
export const UNCATEGORIZED = "Belum dikategorikan";

export const isPurchase = (t: FinanceTx) => t.type === "debt" && !!t.credit;
export const isDebtPay = (t: FinanceTx) => t.type === "debt" && !t.credit;

/**
 * SATU-SATUNYA aturan pengeluaran (semua laporan memakai ini → tidak ada hitungan ganda):
 * out = jumlahnya · belanja utang konsumtif/belum diklasifikasikan = POKOK pada tanggal belanja · belanja produktif = 0 ·
 * bayar utang = bunga + denda saja (kategori "Biaya utang"; pokoknya sudah dihitung saat belanja) · in/transfer = 0.
 */
export function expenseParts(t: FinanceTx): { amount: number; category: string }[] {
  if (t.type === "out") return [{ amount: t.amount, category: t.category }];
  if (t.type !== "debt") return [];
  if (t.credit) return t.credit.cls === "productive" ? [] : [{ amount: t.amount, category: t.category || UNCATEGORIZED }];
  const cost = (t.split?.interest ?? 0) + (t.split?.fee ?? 0);
  return cost > 0 ? [{ amount: cost, category: DEBT_COST_CAT }] : [];
}
export const expenseOf = (t: FinanceTx) => expenseParts(t).reduce((s, p) => s + p.amount, 0);
export const incomeOf = (t: FinanceTx) => (t.type === "in" ? t.amount : 0);
/** jumlah satu jenis ("in" pemasukan / "out" pengeluaran) dari satu transaksi */
export const flowOf = (t: FinanceTx, type: "in" | "out") => (type === "in" ? incomeOf(t) : expenseOf(t));

/** Bagi `total` rata ke `n` bagian bulat; selisih pembulatan masuk ke bagian TERAKHIR. */
export function splitEven(total: number, n: number): number[] {
  if (n < 1) return [];
  const base = Math.floor(total / n);
  return Array.from({ length: n }, (_, i) => (i === n - 1 ? total - base * (n - 1) : base));
}
/** Tanggal jatuh tempo cicilan ke-k (0 = pertama): tanggal sama tiap bulan; tak ada di bulan itu → hari terakhir bulan. */
export function dueDate(firstDue: string, k: number): string {
  const [y, m, d] = firstDue.split("-").map(Number);
  const t = new Date(Date.UTC(y, m - 1 + k, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth() + 1).padStart(2, "0")}-${String(Math.min(d, last)).padStart(2, "0")}`;
}
/** Hitungan rencana cicilan. `error` = cicilan × tenor < pokok (ditolak). */
export function creditPlan(principal: number, installment: number, tenor: number) {
  const totalPay = installment * tenor;
  const totalInterest = totalPay - principal;
  const ok = tenor >= 1 && Number.isInteger(tenor) && principal > 0 && installment > 0 && totalInterest >= 0;
  return {
    ok,
    shortfall: totalInterest < 0,
    totalPay,
    totalInterest,
    principalParts: ok ? splitEven(principal, tenor) : [],
    interestParts: ok ? splitEven(totalInterest, tenor) : [],
  };
}
/** Pembayaran yang tertaut ke satu pembelian (urut tanggal). Pos utang khusus pembelian ini: pembayaran tanpa planTx ke pos itu ikut. */
export function planPayments(purchase: FinanceTx, txs: FinanceTx[]): FinanceTx[] {
  const own = purchase.credit?.ownLiab && purchase.from;
  return txs
    .filter((t) => isDebtPay(t) && (t.planTx === purchase.id || (!!own && !t.planTx && t.to === purchase.from)))
    .sort((a, b) => (a.date + (a.ts ?? "")).localeCompare(b.date + (b.ts ?? "")));
}
/** Status cicilan satu pembelian: x dari n, cicilan berikutnya (pokok/bunga sesuai jadwal) & jatuh temponya. */
export function planStatus(purchase: FinanceTx, txs: FinanceTx[]) {
  const c = purchase.credit;
  const paid = planPayments(purchase, txs).length;
  if (!c?.tenor || !c.installment || !c.firstDue) return { paid, tenor: undefined, next: null as null | { k: number; principal: number; interest: number; due: string } };
  const p = creditPlan(purchase.amount, c.installment, c.tenor);
  const next = p.ok && paid < c.tenor ? { k: paid, principal: p.principalParts[paid], interest: p.interestParts[paid], due: dueDate(c.firstDue, paid) } : null;
  return { paid, tenor: c.tenor, next };
}

/**
 * CATATAN POS WEALTH (disimpan di private/finance.json `balances`). Satu pos = satu `pid` tetap lintas bulan.
 * Baris PERTAMA sebuah pos (ym terkecil) = definisi + SALDO AWAL bulan itu. Baris lain dengan pid sama di bulan sesudahnya =
 * PERUBAHAN mulai bulan itu, hanya kolom yang diisi (nama, kategori, saldo minimum, …). Nilai (amount/total/paid) di baris
 * perubahan = saldo AWAL bulan itu hasil rekonsiliasi → memutus rantai untuk kolom itu saja. `removed` = pos ditutup mulai bulan itu.
 * Bulan tanpa baris = saldo akhir bulan lalu TERBAWA otomatis, lalu digeser transaksi Buku Kas yang punya Dari/Ke.
 * `amount` aset kas = saldo; aset bernilai = NILAI JUAL (keputusan pemilik). Kewajiban: total & terbayar → sisa.
 */
export type BalanceItem = {
  id: string;
  pid: string;
  ym: string;
  kind: "asset" | "liability";
  group?: BalanceGroup;
  name?: string;
  sub?: string;
  category?: string;
  amount?: number;
  purchase?: number;
  current?: number;
  locked?: number;
  total?: number;
  installment?: number;
  paid?: number;
  removed?: boolean;
};

/** Posisi satu pos pada AKHIR bulan (hasil hitungan). Kewajiban: amount/opening/flow = SISA utang. */
export type Position = {
  pid: string;
  kind: "asset" | "liability";
  group: BalanceGroup;
  name: string;
  sub: string;
  category: string;
  amount: number;
  /** saldo awal bulan (sesudah rekonsiliasi) */
  opening: number;
  /** mutasi dari transaksi bulan ini */
  flow: number;
  /** penyesuaian rekonsiliasi = saldo awal − saldo akhir bulan lalu */
  adjust: number;
  purchase?: number;
  current?: number;
  locked?: number;
  installment?: number;
  total: number;
  paid: number;
  totalFlow: number;
  paidFlow: number;
};

/** Data lama: pengeluaran yang menyentuh pos kewajiban (belanja paylater / bayar utang) → jenis "debt". */
export function normalizeTxs(txs: FinanceTx[], liabPids: Set<string>): FinanceTx[] {
  return txs.map((t0) => {
    const t: FinanceTx = t0.type === "out" && ((t0.from && liabPids.has(t0.from)) || (t0.to && liabPids.has(t0.to))) ? { ...t0, type: "debt" } : t0;
    // belanja paylater lama (sumber = utang, tujuan bukan utang) → klasifikasi "Belum diklasifikasikan" (hanya MENAMBAH field)
    if (t.type === "debt" && !t.credit && t.from && liabPids.has(t.from) && !(t.to && liabPids.has(t.to))) return { ...t, credit: { cls: "unclassified" } };
    return t;
  });
}

/** Golongan aset (urutan tampil) — mengikuti sheet Wealth System pemilik; "Aset Tetap" digabung ke Tidak Lancar. */
export const ASSET_GROUPS = ["current", "investment", "noncurrent", "productive", "personal"] as const;
/** Golongan kewajiban: utang/tunggakan · paylater & pinjaman daring. */
export const LIABILITY_GROUPS = ["debt", "paylater"] as const;
export type AssetGroup = (typeof ASSET_GROUPS)[number];
export type LiabilityGroup = (typeof LIABILITY_GROUPS)[number];
export type BalanceGroup = AssetGroup | LiabilityGroup;

export const groupOf = (b: { kind: "asset" | "liability"; group?: BalanceGroup }): BalanceGroup =>
  b.group && (b.kind === "asset" ? (ASSET_GROUPS as readonly string[]) : (LIABILITY_GROUPS as readonly string[])).includes(b.group)
    ? b.group
    : b.kind === "asset"
      ? "current"
      : "debt";
/** Golongan berformat kas (saldo + saldo minimum); selainnya berformat nilai beli / kini / jual. */
export const isCashGroup = (g: BalanceGroup) => g === "current" || g === "investment";
/** Saldo yang benar-benar bisa dipakai (di atas saldo minimum). */
export const usableOf = (p: { amount: number; locked?: number }) => Math.max(0, p.amount - (p.locked ?? 0));
const remaining = (total: number, paid: number) => Math.max(0, total - paid);

type Work = Omit<Position, "opening" | "flow" | "adjust" | "totalFlow" | "paidFlow" | "group"> & { group?: BalanceGroup };
const META = ["group", "name", "sub", "category", "purchase", "current", "locked", "installment"] as const;

/**
 * Posisi akhir tiap bulan dari `fromYm` s.d. `toYm` ("YYYY-MM"), dihitung berantai mulai bulan catatan pertama.
 * Efek transaksi (hanya yang punya from/to): `from` aset −jumlah · `to` aset +jumlah · `from` kewajiban = utang baru
 * (total +jumlah, mis. belanja paylater) · `to` kewajiban = pembayaran (terbayar +jumlah).
 */
export function wealthSeries(items: BalanceItem[], txs: FinanceTx[], fromYm: string, toYm: string): Map<string, Position[]> {
  const out = new Map<string, Position[]>();
  if (!items.length) return out;
  const first = items.reduce((m, b) => (b.ym < m ? b.ym : m), items[0].ym);
  const rowsBy = new Map<string, BalanceItem[]>();
  for (const b of items) rowsBy.set(b.ym, [...(rowsBy.get(b.ym) ?? []), b]);
  const txBy = new Map<string, FinanceTx[]>();
  for (const t of txs) if (t.from || t.to) txBy.set(t.date.slice(0, 7), [...(txBy.get(t.date.slice(0, 7)) ?? []), t]);
  const state = new Map<string, Work>();
  const value = (w: { kind: string; amount: number; total: number; paid: number }) => (w.kind === "asset" ? w.amount : remaining(w.total, w.paid));
  for (let m = first; m <= toYm; m = shiftYm(m, 1)) {
    const prev = new Map([...state].map(([k, w]) => [k, value(w)]));
    for (const r of rowsBy.get(m) ?? []) {
      if (r.removed) {
        state.delete(r.pid);
        continue;
      }
      const w: Work = state.get(r.pid) ?? { pid: r.pid, kind: r.kind, name: "", sub: "", category: "", amount: 0, total: 0, paid: 0 };
      for (const k of META) if (r[k] !== undefined) (w as Record<string, unknown>)[k] = r[k];
      if (r.amount !== undefined) w.amount = r.amount;
      if (r.total !== undefined) w.total = r.total;
      if (r.paid !== undefined) w.paid = r.paid;
      state.set(r.pid, w);
    }
    const base = new Map([...state].map(([k, w]) => [k, { amount: w.amount, total: w.total, paid: w.paid }]));
    const move = (pid: string | undefined, sign: 1 | -1, a: number) => {
      const w = pid ? state.get(pid) : undefined;
      if (!w) return;
      if (w.kind === "asset") w.amount += sign * a;
      else if (sign < 0) w.total += a;
      else w.paid += a;
    };
    for (const t of txBy.get(m) ?? []) {
      move(t.from, -1, t.amount);
      // bayar utang berpecahan: kas turun sebesar total, utang hanya berkurang sebesar POKOK
      move(t.to, 1, t.split ? t.split.principal : t.amount);
    }
    if (m >= fromYm) {
      out.set(
        m,
        [...state.values()].map((w) => {
          const b = base.get(w.pid)!;
          const opening = value({ kind: w.kind, ...b });
          const amount = value(w);
          const before = prev.get(w.pid);
          return { ...w, group: groupOf(w), amount, opening, flow: amount - opening, adjust: before === undefined ? 0 : opening - before, totalFlow: w.total - b.total, paidFlow: w.paid - b.paid };
        }),
      );
    }
  }
  return out;
}

/** Total aset / kewajiban per bulan (Jan–Des = 0–11) dari wealthSeries; bulan sesudah `lastYm` (masa depan) = 0. */
export function monthlyWealth(series: Map<string, Position[]>, year: number, kind: "asset" | "liability", lastYm: string): number[] {
  return Array.from({ length: 12 }, (_, i) => {
    const m = `${year}-${String(i + 1).padStart(2, "0")}`;
    return m > lastYm ? 0 : (series.get(m) ?? []).reduce((s, p) => (p.kind === kind ? s + p.amount : s), 0);
  });
}

export function yearlyTotals(txs: FinanceTx[]): { year: string; income: number; expense: number }[] {
  const by = new Map<string, { income: number; expense: number }>();
  for (const t of txs) {
    const y = t.date.slice(0, 4);
    const r = by.get(y) ?? { income: 0, expense: 0 };
    r.income += incomeOf(t);
    r.expense += expenseOf(t);
    by.set(y, r);
  }
  return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, r]) => ({ year, ...r }));
}

/** Jumlah per bulan (Jan–Des = indeks 0–11) untuk satu jenis transaksi di satu tahun. */
export function monthlyTotals(txs: FinanceTx[], year: number, type: "in" | "out"): number[] {
  const out = Array<number>(12).fill(0);
  const y = String(year);
  for (const t of txs) if (t.date.startsWith(y)) out[Number(t.date.slice(5, 7)) - 1] += flowOf(t, type);
  return out;
}

/** Total satu jenis transaksi pada bulan "YYYY-MM". */
export function monthTotal(txs: FinanceTx[], ym: string, type: "in" | "out"): number {
  return txs.reduce((s, t) => (t.date.startsWith(ym) ? s + flowOf(t, type) : s), 0);
}

/**
 * Persentase perubahan tiap bulan dibanding bulan sebelumnya (Januari dibanding Desember tahun lalu).
 * Bila bulan sebelumnya 0 → 0 (permintaan pemilik: awal pencatatan dianggap 0%).
 */
export function monthlyChange(values: number[], prevDecember: number): number[] {
  return values.map((v, i) => {
    const prev = i === 0 ? prevDecember : values[i - 1];
    return prev === 0 ? 0 : (v - prev) / prev;
  });
}

/** Saldo akumulatif per bulan (neraca saldo): saldo awal, masuk, keluar, saldo akhir. Saldo awal Januari = selisih semua transaksi sebelum tahun itu. */
export function balanceSheet(txs: FinanceTx[], year: number) {
  const before = txs.reduce((s, t) => (t.date >= `${year}-01-01` ? s : s + incomeOf(t) - expenseOf(t)), 0);
  const inc = monthlyTotals(txs, year, "in");
  const exp = monthlyTotals(txs, year, "out");
  let open = before;
  return inc.map((income, i) => {
    const expense = exp[i];
    const row = { opening: open, income, expense, closing: open + income - expense };
    open = row.closing;
    return row;
  });
}

/**
 * Baca jumlah Rupiah yang diketik/ditempel: "Rp12.500,00" · "12.500" · "12500" · "12,500.50" → 12500.
 * Pemisah (titik/koma) yang diikuti 1–2 angka di AKHIR = desimal (dibuang, dibulatkan); pemisah lain = ribuan.
 */
export function parseRupiah(s: string): number {
  const t = s.replace(/[^\d.,]/g, "");
  const m = /^(.*)[.,](\d{1,2})$/.exec(t);
  const int = Number((m ? m[1] : t).replace(/[.,]/g, "") || 0);
  return Math.round(m ? int + Number(`0.${m[2]}`) : int);
}

/** Baca bilangan desimal (kuantitas): koma atau titik = pemisah desimal ("1,5" → 1.5). Tak terbaca → NaN. */
export function parseDecimal(s: string): number {
  const t = s.trim().replace(",", ".");
  return t === "" ? NaN : Number(t);
}

/** "YYYY-MM" digeser n bulan. */
export function shiftYm(ym: string, n: number): string {
  const [y, m] = ym.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

// ── MONTHLY CASH FLOW (anggaran vs aktual) ──
// Struktur mengikuti sheet pemilik: Incomes (Active · Other) dan Expenses (Fixed · Variable · Discretionary).
// Tiap baris anggaran: Item, Sub-item, Projected/D (jatuh tempo, opsional), Q, P → T = Q × P.
// ACTUAL tidak diketik: diambil otomatis dari transaksi Ledger bulan itu (jenis sesuai bagian, Kategori = Item,
// dan bila Sub-item diisi: Keterangan memuat Sub-item). Variance = Actual − Projected/T.
export const CF_SECTIONS = ["active", "other", "fixed", "variable", "discretionary"] as const;
export type CfSection = (typeof CF_SECTIONS)[number];
export const cfType = (s: CfSection): "in" | "out" => (s === "active" || s === "other" ? "in" : "out");
export type BudgetLine = { id: string; ym: string; section: CfSection; item: string; sub: string; due?: string; qty: number; price: number; key?: string; removed?: boolean; ack?: boolean };

// ── ANGGARAN BERANTAI (projected otomatis tiap bulan) ──
// `budget` tersimpan JARANG: baris di bulan M hanya ada bila diubah/ditambah/dihapus di bulan itu. Baris yang sama di bulan-bulan
// berikutnya diwarisi otomatis (rantai `key`; baris lama tanpa key → key = id). Bulan tanpa baris sendiri = salinan bulan terakhir
// ≤ bulan itu. Hapus = baris penanda `removed` (menyimpan nilai terakhir); di bulan berikutnya muncul sebagai "hantu" bertanda
// sampai dipilih Masukkan lagi (baris biasa) atau Hapus juga (`ack`).
export type BudgetRow = BudgetLine & { from?: string };
const bKey = (l: BudgetLine) => l.key ?? l.id;
const newId = () => Math.random().toString(36).slice(2, 14);
/** Tanggal jatuh tempo digeser ke bulan `ym` (hari sama, dipotong ke akhir bulan). */
const shiftDue = (due: string | undefined, ym: string) => {
  if (!due) return undefined;
  const last = new Date(Date.UTC(Number(ym.slice(0, 4)), Number(ym.slice(5, 7)), 0)).getUTCDate();
  return `${ym}-${String(Math.min(Number(due.slice(8, 10)), last)).padStart(2, "0")}`;
};
const chains = (budget: BudgetLine[]) => {
  const m = new Map<string, BudgetLine[]>();
  for (const b of budget) m.set(bKey(b), [...(m.get(bKey(b)) ?? []), b]);
  for (const v of m.values()) v.sort((a, b) => a.ym.localeCompare(b.ym));
  return m;
};
/** Baris anggaran efektif bulan `ym` (id = key rantai, stabil) + "hantu" baris yang dihapus di bulan sebelumnya. */
export function budgetAt(budget: BudgetLine[], ym: string): { lines: BudgetRow[]; ghosts: BudgetLine[] } {
  const lines: BudgetRow[] = [];
  const ghosts: BudgetLine[] = [];
  for (const [key, rows] of chains(budget)) {
    const row = [...rows].reverse().find((r) => r.ym <= ym);
    if (!row) continue;
    if (row.removed) {
      if (!row.ack && row.ym === shiftYm(ym, -1)) ghosts.push(row);
      continue;
    }
    lines.push({ ...row, id: key, key, ym, due: shiftDue(row.due, ym), ...(row.ym !== ym ? { from: row.ym } : {}) });
  }
  return { lines, ghosts };
}
const stored = (l: BudgetLine, ym: string, extra: Partial<BudgetLine>): BudgetLine => {
  const rest = { ...l } as BudgetRow;
  delete rest.from;
  return { ...rest, ...extra, id: newId(), key: bKey(l), ym };
};
/** Ubah satu baris di bulan `ym` (rantai `key`): ubah baris bulan itu, atau cabangkan baris baru di bulan itu. */
export function budgetPatch(budget: BudgetLine[], ym: string, key: string, patch: Partial<BudgetLine>): BudgetLine[] {
  const own = budget.find((b) => bKey(b) === key && b.ym === ym);
  if (own) return budget.map((b) => (b === own ? { ...b, ...patch } : b));
  const base = budgetAt(budget, ym).lines.find((l) => l.id === key);
  return base ? [...budget, stored(base, ym, patch)] : budget;
}
/** Hapus baris di bulan `ym`: baris baru bulan itu hilang begitu saja; baris warisan diberi penanda `removed`. */
export function budgetRemove(budget: BudgetLine[], ym: string, key: string): BudgetLine[] {
  const rows = budget.filter((b) => bKey(b) === key);
  const earlier = rows.some((b) => b.ym < ym);
  const own = rows.find((b) => b.ym === ym);
  if (own && !earlier) return budget.filter((b) => b !== own);
  const base = own ?? budgetAt(budget, ym).lines.find((l) => l.id === key);
  if (!base) return budget;
  const mark = stored(base, ym, { removed: true, ack: undefined });
  return [...budget.filter((b) => b !== own), mark];
}
/** Konfirmasi baris warisan: salin nilainya jadi baris tersimpan di bulan `ym` (tidak lagi mengikuti perubahan bulan lebih awal). */
export function budgetConfirm(budget: BudgetLine[], ym: string, keys: string[]): BudgetLine[] {
  const eff = budgetAt(budget, ym).lines;
  const add = keys.flatMap((k) => {
    const base = eff.find((l) => l.id === k && l.from);
    return base ? [stored(base, ym, {})] : [];
  });
  return add.length ? [...budget, ...add] : budget;
}
/** Pilihan atas "hantu": `keep` = masukkan lagi (baris biasa mulai bulan ini); `drop` = hapus juga (tanda `ack`). */
export function budgetGhost(budget: BudgetLine[], ym: string, ghost: BudgetLine, action: "keep" | "drop"): BudgetLine[] {
  const rest = budget.filter((b) => !(bKey(b) === bKey(ghost) && b.ym === ym));
  return [...rest, action === "keep" ? stored({ ...ghost, due: shiftDue(ghost.due, ym) }, ym, { removed: undefined, ack: undefined }) : stored(ghost, ym, { removed: true, ack: true })];
}

/**
 * Bagi transaksi bulan `ym` ke baris anggaran: per transaksi, cari baris dengan Item = Kategori (menurut Kamus Ejaan: tanpa beda huruf
 * besar/kecil, spasi, tanda hubung, atau alias terdaftar) di
 * bagian yang jenisnya cocok; utamakan baris yang Sub-item-nya ada di Keterangan, lalu baris tanpa Sub-item. Tiap transaksi
 * dihitung SEKALI. Yang tak cocok dengan baris mana pun = "tidak teranggarkan" (per jenis).
 */
export function allocateActuals(lines: BudgetLine[], txs: FinanceTx[], ym: string, dict: SpellEntry[] = []) {
  const actual = new Map<string, number>();
  const unbudgeted = { in: 0, out: 0 };
  // pembanding = Kamus Ejaan (beda huruf besar/kecil, spasi, tanda hubung, atau alias terdaftar = sama)
  const sp = makeSpeller(dict);
  const mine = lines.filter((l) => l.ym === ym);
  for (const t of txs) {
    if (!t.date.startsWith(ym)) continue;
    // bagian yang dihitung: pemasukan, atau tiap bagian pengeluaran dari expenseParts (belanja utang, biaya utang)
    const parts = t.type === "in" ? [{ type: "in" as const, amount: t.amount, category: t.category }] : expenseParts(t).map((p) => ({ type: "out" as const, ...p }));
    const note = looseKey(t.note);
    for (const { type, amount, category } of parts) {
      const cands = mine.filter((l) => cfType(l.section) === type && l.item.trim() && sp.key(l.item) === sp.key(category));
      const bySub = cands.find((l) => l.sub.trim() && sp.variants(l.sub).some((v) => note.includes(v)));
      const line = bySub ?? cands.find((l) => !l.sub.trim()) ?? null;
      if (line) actual.set(line.id, (actual.get(line.id) ?? 0) + amount);
      else unbudgeted[type] += amount;
    }
  }
  return { actual, unbudgeted };
}

// ── TAGIHAN UTANG BERJADWAL (Cash Flow → "Debt payments") ──
// Tagihan per pos utang (mis. detail paylater Kredivo): tanggal jatuh tempo + jumlah. Muncul OTOMATIS di Cash Flow bulan yang memuat
// tanggalnya. BUKAN pengeluaran (pokok utang sudah/akan dihitung di tempat lain — lihat expenseParts), jadi tidak masuk total Expenses.
export type DebtDue = { id: string; pid: string; due: string; amount: number };
export type DueState = "paid" | "partial" | "open" | "overdue";
/** Status tiap tagihan: pokok yang sudah dibayar ke pos itu (transaksi Bayar utang, s.d. akhir bulan ym) dialokasikan ke tagihan
 *  berurutan tanggal (yang paling awal lunas dulu). overdue = belum lunas & lewat `today` (YYYY-MM-DD, kosong = tidak dinilai). */
export function dueStatus(dues: DebtDue[], txs: FinanceTx[], ym: string, today: string): { due: DebtDue; paid: number; state: DueState }[] {
  const out: { due: DebtDue; paid: number; state: DueState }[] = [];
  for (const pid of new Set(dues.map((d) => d.pid))) {
    let pool = txs
      .filter((t) => t.type === "debt" && !t.credit && t.to === pid && t.date <= `${ym}-31`)
      .reduce((s, t) => s + (t.split ? t.split.principal : t.amount), 0);
    for (const d of dues.filter((x) => x.pid === pid).sort((a, b) => a.due.localeCompare(b.due) || a.id.localeCompare(b.id))) {
      const paid = Math.min(pool, d.amount);
      pool -= paid;
      out.push({ due: d, paid, state: d.amount > 0 && paid >= d.amount ? "paid" : paid > 0 ? "partial" : today && d.due < today ? "overdue" : "open" });
    }
  }
  return out;
}

// ── KAMUS EJAAN (tab Dictionary) ──
// Daftar ejaan BAKU untuk Item, Sub-item, Kategori, dan nama pos. Dua tulisan dianggap SAMA bila kuncinya sama: huruf kecil,
// tanpa tanda baca/spasi/tanda hubung/diakritik ("Self-care" = "selfcare" = "Self care"); `aliases` = varian lain yang juga
// dianggap sama (mis. salah ketik atau sinonim, "Freelance" → "Pendapatan Freelance"). Dipakai untuk: mencocokkan Kategori
// transaksi dengan Item anggaran (allocateActuals), merapikan isian saat diketik, dan tombol "Seragamkan" di tab Kamus.
export type SpellEntry = { id: string; word: string; aliases: string[]; note?: string };

/** Kunci longgar sebuah tulisan (lihat atas). */
export const looseKey = (s: string) =>
  s
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

/** Pembaku: canon(s) = ejaan baku bila s terdaftar (lewat kunci atau alias), selain itu s apa adanya (dirapikan spasinya). */
export function makeSpeller(entries: SpellEntry[]) {
  const map = new Map<string, string>();
  for (const e of entries) {
    if (!e.word.trim()) continue;
    map.set(looseKey(e.word), e.word.trim());
    for (const a of e.aliases) if (looseKey(a)) map.set(looseKey(a), e.word.trim());
  }
  const canon = (s: string) => {
    const tidy = s.replace(/\s+/g, " ").trim();
    return map.get(looseKey(tidy)) ?? tidy;
  };
  /** kunci pembanding: dua tulisan sama ⇔ key sama */
  const key = (s: string) => looseKey(canon(s));
  /** semua kunci yang dianggap sama dengan s (untuk mencari di Keterangan) */
  const variants = (s: string) => {
    const k = key(s);
    return [...new Set([k, ...[...map.entries()].filter(([, w]) => looseKey(w) === k).map(([v]) => v)])].filter(Boolean);
  };
  return { canon, key, variants };
}

/** Tempat sebuah tulisan dipakai di data keuangan (untuk tab Kamus). */
export type SpellField = "item" | "sub" | "category" | "pos";
export type SpellUse = { text: string; field: SpellField; count: number };

/** Semua tulisan yang dipakai di data: Item & Sub-item anggaran, Kategori transaksi, nama & sub-nama pos Wealth. */
export function spellingUses(budget: BudgetLine[], txs: FinanceTx[], balances: BalanceItem[]): SpellUse[] {
  const m = new Map<string, SpellUse>();
  const add = (text: string | undefined, field: SpellField) => {
    const v = (text ?? "").trim();
    if (!v) return;
    const k = `${field}\u0000${v}`;
    const u = m.get(k);
    if (u) u.count++;
    else m.set(k, { text: v, field, count: 1 });
  };
  for (const b of budget) {
    add(b.item, "item");
    add(b.sub, "sub");
  }
  for (const t of txs) add(t.category, "category");
  for (const b of balances) {
    add(b.name, "pos");
    add(b.sub, "pos");
  }
  return [...m.values()];
}

/** Seragamkan ejaan seluruh data menurut kamus: tulisan yang dianggap sama dengan entri kamus tetapi berbeda ejaan diganti
 *  ejaan baku. Mengembalikan data baru + jumlah penggantian. Keterangan (note) tidak diubah. */
export function applySpelling(entries: SpellEntry[], data: { budget: BudgetLine[]; txs: FinanceTx[]; balances: BalanceItem[] }) {
  const { canon } = makeSpeller(entries);
  let changed = 0;
  const fix = <T extends string | undefined>(v: T): T => {
    if (!v) return v;
    const c = canon(v);
    if (c !== v) changed++;
    return c as T;
  };
  const budget = data.budget.map((b) => ({ ...b, item: fix(b.item), sub: fix(b.sub) }));
  const txs = data.txs.map((t) => ({ ...t, category: fix(t.category) }));
  const balances = data.balances.map((b) => ({ ...b, ...(b.name !== undefined ? { name: fix(b.name) } : {}), ...(b.sub !== undefined ? { sub: fix(b.sub) } : {}) }));
  return { budget, txs, balances, changed };
}
