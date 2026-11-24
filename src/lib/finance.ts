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
  type: "in" | "out";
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
};

/**
 * Posisi ASET / KEWAJIBAN per bulan (nilai akhir bulan, dicatat manual di tab Buku Kas):
 * satu baris per pos per bulan. Total bulan = jumlah semua pos jenis itu pada bulan tsb.
 */
export type BalanceItem = { id: string; ym: string; kind: "asset" | "liability"; name: string; amount: number };

/** Total aset / kewajiban per bulan (Jan–Des = 0–11) satu tahun; bulan tanpa catatan = 0. */
export function monthlyBalances(items: BalanceItem[], year: number, kind: "asset" | "liability"): number[] {
  const out = Array<number>(12).fill(0);
  const y = `${year}-`;
  for (const b of items) if (b.kind === kind && b.ym.startsWith(y)) out[Number(b.ym.slice(5, 7)) - 1] += b.amount;
  return out;
}

export function yearlyTotals(txs: FinanceTx[]): { year: string; income: number; expense: number }[] {
  const by = new Map<string, { income: number; expense: number }>();
  for (const t of txs) {
    const y = t.date.slice(0, 4);
    const r = by.get(y) ?? { income: 0, expense: 0 };
    if (t.type === "in") r.income += t.amount;
    else r.expense += t.amount;
    by.set(y, r);
  }
  return [...by.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([year, r]) => ({ year, ...r }));
}

/** Jumlah per bulan (Jan–Des = indeks 0–11) untuk satu jenis transaksi di satu tahun. */
export function monthlyTotals(txs: FinanceTx[], year: number, type: "in" | "out"): number[] {
  const out = Array<number>(12).fill(0);
  const y = String(year);
  for (const t of txs) if (t.type === type && t.date.startsWith(y)) out[Number(t.date.slice(5, 7)) - 1] += t.amount;
  return out;
}

/** Total satu jenis transaksi pada bulan "YYYY-MM". */
export function monthTotal(txs: FinanceTx[], ym: string, type: "in" | "out"): number {
  return txs.reduce((s, t) => (t.type === type && t.date.startsWith(ym) ? s + t.amount : s), 0);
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
  const before = txs.reduce((s, t) => (t.date < `${year}-01-01` ? s + (t.type === "in" ? t.amount : -t.amount) : s), 0);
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
export type BudgetLine = { id: string; ym: string; section: CfSection; item: string; sub: string; due?: string; qty: number; price: number };

/**
 * Bagi transaksi bulan `ym` ke baris anggaran: per transaksi, cari baris dengan Item = Kategori (tanpa beda huruf besar/kecil) di
 * bagian yang jenisnya cocok; utamakan baris yang Sub-item-nya ada di Keterangan, lalu baris tanpa Sub-item. Tiap transaksi
 * dihitung SEKALI. Yang tak cocok dengan baris mana pun = "tidak teranggarkan" (per jenis).
 */
export function allocateActuals(lines: BudgetLine[], txs: FinanceTx[], ym: string) {
  const actual = new Map<string, number>();
  const unbudgeted = { in: 0, out: 0 };
  const norm = (s: string) => s.trim().toLowerCase();
  const mine = lines.filter((l) => l.ym === ym);
  for (const t of txs) {
    if (!t.date.startsWith(ym)) continue;
    const cands = mine.filter((l) => cfType(l.section) === t.type && l.item.trim() && norm(l.item) === norm(t.category));
    const bySub = cands.find((l) => l.sub.trim() && norm(t.note).includes(norm(l.sub)));
    const line = bySub ?? cands.find((l) => !l.sub.trim()) ?? null;
    if (line) actual.set(line.id, (actual.get(line.id) ?? 0) + t.amount);
    else unbudgeted[t.type] += t.amount;
  }
  return { actual, unbudgeted };
}
