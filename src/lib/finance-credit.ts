// BELANJA DENGAN UTANG & BAYAR UTANG — operasi murni atas buku (transaksi + pos Wealth). Dipakai FinancePage.tsx dan
// skrip uji scripts/test-finance-credit.ts (supaya yang diuji = yang dijalankan aplikasi). Aturan pengeluaran: expenseParts (finance.ts).
import { creditPlan, isPurchase, planPayments, type AssetGroup, type BalanceItem, type CreditCls, type FinanceTx, type LiabilityGroup, type PaySplit } from "./finance";

export type Books = { txs: FinanceTx[]; balances: BalanceItem[] };
export type CreditError = "short" | "needCat" | "needAmount" | "needSource" | "needCls" | "needPlan" | "delBlocked" | "assetUsed" | "notFound";
export type Result = Books | { error: CreditError };
export const failed = (r: Result): r is { error: CreditError } => "error" in r;

/** golongan kewajiban menurut sumber utang: Bank → Utang, lainnya → Paylater & pinjaman daring */
export const liabGroupOf = (source: string): LiabilityGroup => (/^bank(\s|$)/i.test(source.trim()) ? "debt" : "paylater");

/** baris definisi (bulan pertama) sebuah pos */
const bornYm = (bal: BalanceItem[], pid: string) => bal.filter((b) => b.pid === pid).reduce((m, b) => (b.ym < m ? b.ym : m), "9999-99");

export type PurchaseInput = {
  id: string;
  ts?: string;
  date: string;
  source: string;
  cls: CreditCls | "";
  category: string;
  note: string;
  principal: number;
  installment: number;
  tenor: number;
  firstDue: string;
  assetGroup: AssetGroup;
  /** kolom jurnal lain (qty, invoice, platform) */
  extra?: Partial<FinanceTx>;
};

/**
 * Catat belanja dengan utang. Membuat pos utang KHUSUS pembelian ini (+ aset tertaut bila produktif); nilai keduanya masuk
 * lewat transaksi (from = utang → total +pokok; to = aset → nilai +pokok), jadi kas tidak berubah. Bunga tidak dicatat di sini.
 */
export function addPurchase(b: Books, i: PurchaseInput, newId: () => string): Result {
  const source = i.source.trim();
  if (!source) return { error: "needSource" };
  if (i.cls !== "consumptive" && i.cls !== "productive") return { error: "needCls" };
  if (i.cls === "consumptive" && !i.category.trim()) return { error: "needCat" };
  if (!(i.principal > 0)) return { error: "needAmount" };
  const plan = creditPlan(i.principal, i.installment, i.tenor);
  if (plan.shortfall) return { error: "short" };
  if (!plan.ok || !i.firstDue) return { error: "needPlan" };
  const ym = i.date.slice(0, 7);
  const lid = newId();
  const aid = i.cls === "productive" ? newId() : undefined;
  const label = i.note.trim() || i.category.trim() || source;
  const balances: BalanceItem[] = [
    ...b.balances,
    { id: lid, pid: lid, ym, kind: "liability", group: liabGroupOf(source), name: source, sub: label, category: "", total: 0, paid: 0, installment: i.installment },
    ...(aid ? [{ id: aid, pid: aid, ym, kind: "asset" as const, group: i.assetGroup, name: label, sub: source, category: i.category.trim(), amount: 0, purchase: i.principal }] : []),
  ];
  const tx: FinanceTx = {
    ...i.extra,
    id: i.id,
    ...(i.ts ? { ts: i.ts } : {}),
    date: i.date,
    type: "debt",
    from: lid,
    ...(aid ? { to: aid } : {}),
    category: i.category.trim(),
    amount: i.principal,
    note: i.note.trim(),
    credit: { source, cls: i.cls, tenor: i.tenor, installment: i.installment, firstDue: i.firstDue, ...(aid ? { assetPid: aid } : {}), ownLiab: true },
  };
  return { txs: [...b.txs, tx], balances };
}

export type PaymentInput = { id: string; ts?: string; date: string; from: string; to: string; principal: number; interest: number; fee: number; planTx?: string; category: string; note: string; extra?: Partial<FinanceTx> };
/** Transaksi bayar utang: kas turun sebesar pokok + bunga + denda; utang turun sebesar pokok; bunga + denda = "Biaya utang". */
export function makePayment(i: PaymentInput): FinanceTx {
  const split: PaySplit = { principal: i.principal, interest: i.interest, fee: i.fee };
  return {
    ...i.extra,
    id: i.id,
    ...(i.ts ? { ts: i.ts } : {}),
    date: i.date,
    type: "debt",
    from: i.from,
    to: i.to,
    category: i.category,
    amount: i.principal + i.interest + i.fee,
    note: i.note,
    ...(i.interest + i.fee > 0 ? { split } : {}),
    ...(i.planTx ? { planTx: i.planTx } : {}),
  };
}

/**
 * Hapus transaksi. Pembelian dengan utang: ditolak bila sudah ada cicilan dibayar; bila belum, pos utang khusus & aset tertaut
 * ikut dihapus (selama tidak dipakai transaksi lain). Bayar utang & lainnya: dihapus biasa (sisa, cicilan ke-x & jatuh tempo
 * dihitung ulang dari transaksi yang tersisa).
 */
export function deleteTx(b: Books, id: string): Result {
  const x = b.txs.find((y) => y.id === id);
  if (!x) return { error: "notFound" };
  const rest = b.txs.filter((y) => y.id !== id);
  if (!isPurchase(x)) return { txs: rest, balances: b.balances };
  if (planPayments(x, b.txs).length) return { error: "delBlocked" };
  const used = (pid: string) => rest.some((y) => y.from === pid || y.to === pid);
  const drop = new Set<string>();
  if (x.credit?.ownLiab && x.from && !used(x.from)) drop.add(x.from);
  if (x.credit?.assetPid && !used(x.credit.assetPid)) drop.add(x.credit.assetPid);
  return { txs: rest, balances: drop.size ? b.balances.filter((bb) => !drop.has(bb.pid)) : b.balances };
}

export type PurchaseEdit = { cls: CreditCls; source: string; category: string; note: string; amount: number; installment?: number; tenor?: number; firstDue?: string; assetGroup: AssetGroup };
/** true = pembelian sudah punya cicilan dibayar → pokok, cicilan, tenor & tanggal cicilan pertama dikunci */
export const purchaseLocked = (b: Books, id: string) => {
  const x = b.txs.find((y) => y.id === id);
  return !!x && planPayments(x, b.txs).length > 0;
};
/** true = simpan edit ini akan menghapus aset tertaut (keluar dari produktif) → UI meminta konfirmasi dulu */
export const editDropsAsset = (b: Books, id: string, cls: CreditCls) => {
  const x = b.txs.find((y) => y.id === id);
  return !!x?.credit?.assetPid && cls !== "productive";
};

/**
 * Ubah pembelian dengan utang. Sudah ada cicilan dibayar → pokok/cicilan/tenor/tanggal pertama TETAP (nilai di `d` diabaikan).
 * Konsumtif/belum ⇄ produktif membuat / menghapus aset tertaut (bisa dibolak-balik; angka kembali seperti semula).
 */
export function editPurchase(b: Books, id: string, d: PurchaseEdit, newId: () => string): Result {
  const x = b.txs.find((y) => y.id === id);
  if (!x || !x.credit) return { error: "notFound" };
  const locked = planPayments(x, b.txs).length > 0;
  const amount = locked ? x.amount : d.amount;
  const installment = locked ? x.credit.installment : d.installment || undefined;
  const tenor = locked ? x.credit.tenor : d.tenor || undefined;
  const firstDue = locked ? x.credit.firstDue : d.firstDue || undefined;
  const category = d.category.trim();
  const source = d.source.trim();
  if (!(amount > 0)) return { error: "needAmount" };
  if (d.cls === "consumptive" && !category) return { error: "needCat" };
  if (installment || tenor) {
    const p = creditPlan(amount, installment ?? 0, tenor ?? 0);
    if (p.shortfall) return { error: "short" };
    if (!p.ok) return { error: "needPlan" };
  }
  const ym = x.date.slice(0, 7);
  const label = d.note.trim() || category || source;
  let bal = b.balances;
  let to = x.to;
  let assetPid = x.credit.assetPid;
  if (d.cls === "productive" && !assetPid) {
    const aid = newId();
    bal = [...bal, { id: aid, pid: aid, ym, kind: "asset", group: d.assetGroup, name: label, sub: source, category, amount: 0, purchase: amount }];
    to = aid;
    assetPid = aid;
  } else if (d.cls !== "productive" && assetPid) {
    const pid = assetPid;
    if (b.txs.some((y) => y.id !== x.id && (y.from === pid || y.to === pid))) return { error: "assetUsed" };
    bal = bal.filter((bb) => bb.pid !== pid);
    to = undefined;
    assetPid = undefined;
  } else if (assetPid) {
    // aset tertaut tetap: nilai beli & golongan mengikuti pembelian
    const pid = assetPid;
    const born = bornYm(bal, pid);
    bal = bal.map((bb) => (bb.pid === pid && bb.ym === born ? { ...bb, purchase: amount, group: d.assetGroup } : bb));
  }
  if (x.credit.ownLiab && x.from) {
    const pid = x.from;
    const born = bornYm(bal, pid);
    bal = bal.map((bb) => (bb.pid === pid && bb.ym === born ? { ...bb, name: source || bb.name, group: liabGroupOf(source || bb.name || ""), sub: label, installment } : bb));
  }
  const credit = { ...x.credit, cls: d.cls, installment, tenor, firstDue, assetPid };
  if (source) credit.source = source;
  else delete credit.source;
  const next: FinanceTx = { ...x, amount, category, note: d.note.trim(), credit };
  if (to) next.to = to;
  else delete next.to;
  return { txs: b.txs.map((y) => (y.id === x.id ? next : y)), balances: bal };
}
