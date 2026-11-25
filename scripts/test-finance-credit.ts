// Uji wajib fitur "Belanja dengan utang" (lihat CLAUDE.md → Finance). Menguji fungsi yang SAMA dengan yang dipakai FinancePage:
// src/lib/finance.ts (aturan pengeluaran, saldo berantai), src/lib/finance-credit.ts (operasi buku), server/finance-clean.ts (validasi simpan).
// Jalankan: npm run test:finance   (data uji buatan; TIDAK menyentuh private/finance.json)
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cleanFinance } from "../server/finance-clean.ts";
import { addPurchase, deleteTx, editPurchase, failed, makePayment, type Books, type Result } from "../src/lib/finance-credit.ts";
import { allocateActuals, dueDate, dueStatus, expenseOf, expenseParts, normalizeTxs, planStatus, splitEven, wealthSeries, type BalanceItem, type FinanceTx } from "../src/lib/finance.ts";

let pass = 0;
let fail = 0;
const check = (name: string, ok: boolean, detail = "") => {
  if (ok) pass++;
  else fail++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${ok || !detail ? "" : `  → ${detail}`}`);
};
/** JSON dengan kunci objek terurut → perbandingan nilai, tidak peka urutan kunci (server menyusun ulang urutan kolom) */
const canon = (v: unknown): string =>
  JSON.stringify(v, (_k, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x));
const eq = (name: string, got: unknown, want: unknown) => check(name, canon(got) === canon(want), `dapat ${canon(got)}, harusnya ${canon(want)}`);
const must = (r: Result): Books => {
  if (failed(r)) throw new Error("operasi gagal: " + r.error);
  return r;
};
let n = 0;
const newId = () => `id${++n}`;

/** Buku awal: dua pos kas (BCA 10 jt, Jago 2 jt) dibuka Nov 2026 + satu pengeluaran biasa. */
const start = (): Books => ({
  balances: [
    { id: "bca", pid: "bca", ym: "2026-11", kind: "asset", group: "current", name: "BCA", sub: "", category: "", amount: 10_000_000 },
    { id: "jago", pid: "jago", ym: "2026-11", kind: "asset", group: "current", name: "Jago", sub: "", category: "", amount: 2_000_000 },
  ],
  txs: [{ id: "makan", date: "2026-11-02", type: "out", from: "bca", category: "Makan", amount: 50_000, note: "" }],
});
/** Potret akhir bulan `ym`: saldo tiap pos kas, total aset, kewajiban, kekayaan bersih, dan total pengeluaran sampai bulan itu. */
const snap = (b: Books, ym: string) => {
  const pos = wealthSeries(b.balances, b.txs, ym, ym).get(ym) ?? [];
  const cash = Object.fromEntries(pos.filter((p) => p.group === "current").map((p) => [p.pid, p.amount]));
  const assets = pos.filter((p) => p.kind === "asset").reduce((s, p) => s + p.amount, 0);
  const liab = pos.filter((p) => p.kind === "liability").reduce((s, p) => s + p.amount, 0);
  const expense = b.txs.filter((t) => t.date.slice(0, 7) <= ym).reduce((s, t) => s + expenseOf(t), 0);
  const debtCost = b.txs.filter((t) => t.date.slice(0, 7) <= ym).flatMap(expenseParts).filter((p) => p.category === "Biaya utang").reduce((s, p) => s + p.amount, 0);
  return { cash, assets, liab, nw: assets - liab, expense, debtCost, pos };
};
const laptop = (cls: "productive" | "consumptive") => ({
  id: "laptop", date: "2026-11-26", source: "SPayLater", cls, category: cls === "consumptive" ? "Elektronik" : "Peralatan Kerja",
  note: "Laptop", principal: 3_000_000, installment: 1_050_000, tenor: 3, firstDue: "2026-12-26", assetGroup: "productive" as const,
});
/** Bayar cicilan berikutnya persis seperti form (isi otomatis dari jadwal). */
const payNext = (b: Books, id: string): Books => {
  const plan = b.txs.find((t) => t.id === "laptop")!;
  const st = planStatus(plan, b.txs);
  if (!st.next) throw new Error("tidak ada cicilan berikutnya");
  const tx = makePayment({ id, date: st.next.due, from: "bca", to: plan.from!, principal: st.next.principal, interest: st.next.interest, fee: 0, planTx: plan.id, category: "SPayLater", note: "" });
  return { ...b, txs: [...b.txs, tx] };
};
const PAY_MONTHS = ["2026-12", "2027-01", "2027-02"];

// ── 0. aturan dasar ──
console.log("\n# Aturan dasar");
eq("pembulatan: sisa masuk ke bagian terakhir", splitEven(100, 3), [33, 33, 34]);
eq("jatuh tempo tgl 31 → akhir Februari", dueDate("2027-01-31", 1), "2027-02-28");
eq("jatuh tempo tahun kabisat", dueDate("2028-01-31", 1), "2028-02-29");
eq("jatuh tempo kembali ke tgl 31 di Maret", dueDate("2027-01-31", 2), "2027-03-31");

// ── 1. PRODUKTIF ──
console.log("\n# Uji 1 — Produktif (laptop Rp3.000.000, SPayLater, Rp1.050.000 × 3)");
{
  const b0 = start();
  const before = snap(b0, "2026-11");
  let b = must(addPurchase(b0, laptop("productive"), newId));
  const after = snap(b, "2026-11");
  eq("aset +3.000.000", after.assets - before.assets, 3_000_000);
  eq("liabilitas +3.000.000", after.liab - before.liab, 3_000_000);
  eq("pengeluaran +0", after.expense - before.expense, 0);
  eq("kas tidak berubah (tiap pos)", after.cash, before.cash);
  eq("kekayaan bersih tetap", after.nw, before.nw);
  let prev = after;
  PAY_MONTHS.forEach((m, i) => {
    b = payNext(b, `pay${i + 1}`);
    const s = snap(b, m);
    eq(`cicilan ${i + 1}: kas BCA −1.050.000`, s.cash.bca - prev.cash.bca, -1_050_000);
    eq(`cicilan ${i + 1}: liabilitas −1.000.000`, s.liab - prev.liab, -1_000_000);
    eq(`cicilan ${i + 1}: Biaya utang +50.000`, s.debtCost - prev.debtCost, 50_000);
    eq(`cicilan ${i + 1}: pengeluaran total +50.000 saja`, s.expense - prev.expense, 50_000);
    eq(`cicilan ${i + 1}: kekayaan bersih −50.000`, s.nw - prev.nw, -50_000);
    prev = s;
  });
  const lid = b.txs.find((t) => t.id === "laptop")!.from!;
  const liabPos = prev.pos.find((p) => p.pid === lid)!;
  check("setelah 3 kali bayar: status Lunas (sisa 0, total > 0)", liabPos.amount === 0 && liabPos.total > 0, JSON.stringify(liabPos));
  eq("total bunga tercatat 150.000", prev.debtCost, 150_000);
  eq("tidak ada cicilan berikutnya", planStatus(b.txs.find((t) => t.id === "laptop")!, b.txs).next, null);
}

// ── 2. KONSUMTIF ──
console.log("\n# Uji 2 — Konsumtif (laptop yang sama)");
{
  const b0 = start();
  const before = snap(b0, "2026-11");
  let b = must(addPurchase(b0, laptop("consumptive"), newId));
  const after = snap(b, "2026-11");
  eq("pengeluaran +3.000.000 saat belanja", after.expense - before.expense, 3_000_000);
  eq("kategori pengeluaran = Elektronik", expenseParts(b.txs.find((t) => t.id === "laptop")!), [{ amount: 3_000_000, category: "Elektronik" }]);
  eq("tidak ada aset baru", after.assets - before.assets, 0);
  eq("liabilitas +3.000.000", after.liab - before.liab, 3_000_000);
  eq("TAMBAHAN: kas tidak berubah di pos mana pun", after.cash, before.cash);
  eq("kekayaan bersih −3.000.000 (barang habis dipakai)", after.nw - before.nw, -3_000_000);
  let prev = after;
  PAY_MONTHS.forEach((m, i) => {
    b = payNext(b, `pay${i + 1}`);
    const s = snap(b, m);
    eq(`cicilan ${i + 1}: kas −1.050.000, liabilitas −1.000.000, pengeluaran +50.000`, [s.cash.bca - prev.cash.bca, s.liab - prev.liab, s.expense - prev.expense], [-1_050_000, -1_000_000, 50_000]);
    prev = s;
  });
  eq("tidak dobel: total pengeluaran = pokok + bunga (+ makan 50.000)", prev.expense - before.expense, 3_150_000);
  const lid = b.txs.find((t) => t.id === "laptop")!.from!;
  check("Lunas setelah 3 kali bayar", prev.pos.find((p) => p.pid === lid)!.amount === 0);
  // Cash Flow: pengeluaran konsumtif & biaya utang masuk ke Actual sesuai kategori
  const lines = [
    { id: "L1", ym: "2026-11", section: "variable" as const, item: "Elektronik", sub: "", qty: 1, price: 3_000_000 },
    { id: "L2", ym: "2026-12", section: "fixed" as const, item: "Biaya utang", sub: "", qty: 1, price: 50_000 },
  ];
  eq("Cash Flow: Actual Elektronik Nov = 3.000.000", allocateActuals(lines, b.txs, "2026-11").actual.get("L1"), 3_000_000);
  eq("Cash Flow: Actual Biaya utang Des = 50.000", allocateActuals(lines, b.txs, "2026-12").actual.get("L2"), 50_000);
}

// ── 3. VALIDASI ──
console.log("\n# Uji 3 — Validasi");
{
  const r = addPurchase(start(), { ...laptop("consumptive"), installment: 900_000 }, newId);
  eq("cicilan × tenor < pokok ditolak", failed(r) ? r.error : "diterima", "short");
  const z = addPurchase(start(), { ...laptop("consumptive"), installment: 1_000_000 }, newId);
  check("bunga 0 boleh", !failed(z));
  const c = addPurchase(start(), { ...laptop("consumptive"), category: "" }, newId);
  eq("konsumtif tanpa kategori ditolak", failed(c) ? c.error : "diterima", "needCat");
}

// ── 4. DATA LAMA "Belanja Paylater" ──
console.log("\n# Uji 4 — Data lama");
{
  const old: Books = {
    balances: [
      ...start().balances,
      { id: "spl", pid: "spl", ym: "2026-11", kind: "liability", group: "paylater", name: "SPayLater", sub: "", category: "", total: 0, paid: 0 },
    ],
    txs: [...start().txs, { id: "lama", date: "2026-11-10", type: "out", from: "spl", category: "", amount: 500_000, note: "Sepatu" }],
  };
  const liab = new Set(["spl"]);
  const b: Books = { ...old, txs: normalizeTxs(old.txs, liab) };
  const lama = b.txs.find((t) => t.id === "lama")!;
  eq("klasifikasi awal = Belum diklasifikasikan", lama.credit, { cls: "unclassified" });
  eq("tanpa diubah: langsung dihitung pengeluaran (Belum dikategorikan)", expenseParts(lama), [{ amount: 500_000, category: "Belum dikategorikan" }]);
  check("data lama tidak diubah selain field baru", JSON.stringify({ ...lama, credit: undefined, type: "out" }) === JSON.stringify({ ...old.txs[1], credit: undefined }));
  const s0 = snap(b, "2026-11");
  const prod = must(editPurchase(b, "lama", { cls: "productive", source: "SPayLater", category: "", note: "Sepatu", amount: 500_000, assetGroup: "personal" }, newId));
  const s1 = snap(prod, "2026-11");
  eq("ke Produktif: keluar dari pengeluaran", s1.expense - s0.expense, -500_000);
  eq("ke Produktif: aset tertaut +500.000", s1.assets - s0.assets, 500_000);
  eq("ke Produktif: liabilitas tetap", s1.liab, s0.liab);
  const back = must(editPurchase(prod, "lama", { cls: "consumptive", source: "SPayLater", category: "Belum dikategorikan", note: "Sepatu", amount: 500_000, assetGroup: "personal" }, newId));
  const s2 = snap(back, "2026-11");
  eq("kembali ke Konsumtif: angka kembali seperti semula", { e: s2.expense, a: s2.assets, l: s2.liab, nw: s2.nw, cash: s2.cash }, { e: s0.expense, a: s0.assets, l: s0.liab, nw: s0.nw, cash: s0.cash });
  eq("aset tertaut terhapus", back.balances.length, b.balances.length);
  // tenor diisi belakangan: hanya pembayaran BERIKUTNYA yang dipecah
  const payOld: FinanceTx = { id: "bayarLama", date: "2026-11-20", type: "debt", from: "bca", to: "spl", category: "SPayLater", amount: 100_000, note: "" };
  const withPay = { ...back, txs: [...back.txs, payOld] };
  const later = must(editPurchase(withPay, "lama", { cls: "consumptive", source: "SPayLater", category: "Fashion", note: "Sepatu", amount: 500_000, installment: 110_000, tenor: 5, firstDue: "2026-12-10", assetGroup: "personal" }, newId));
  eq("pembayaran lama tetap utuh (tanpa split)", later.txs.find((t) => t.id === "bayarLama"), payOld);
  const st = planStatus(later.txs.find((t) => t.id === "lama")!, later.txs);
  eq("cicilan berikutnya dipecah pokok/bunga sesuai jadwal", st.next && [st.next.principal, st.next.interest], [100_000, 10_000]);
}

// ── 5. HAPUS BAYAR UTANG ──
console.log("\n# Uji 5 — Hapus pembayaran yang tertaut");
{
  let b = must(addPurchase(start(), laptop("productive"), newId));
  b = payNext(b, "pay1");
  const afterOne = snap(b, "2027-01");
  const st1 = planStatus(b.txs.find((t) => t.id === "laptop")!, b.txs);
  b = payNext(b, "pay2");
  const del = must(deleteTx(b, "pay2"));
  const s = snap(del, "2027-01");
  const st = planStatus(del.txs.find((t) => t.id === "laptop")!, del.txs);
  const lid = del.txs.find((t) => t.id === "laptop")!.from!;
  eq("sisa pokok kembali 2.000.000", s.pos.find((p) => p.pid === lid)!.amount, 2_000_000);
  eq("cicilan ke-x kembali 1 dari 3", [st.paid, st.tenor], [1, 3]);
  eq("jatuh tempo berikutnya kembali", st.next?.due, st1.next?.due);
  eq("kas & pengeluaran kembali", [s.cash.bca, s.expense], [afterOne.cash.bca, afterOne.expense]);
}

// ── 6. HAPUS & EDIT PEMBELIAN ──
console.log("\n# Uji 6 — Hapus / edit pembelian");
{
  const fresh = must(addPurchase(start(), laptop("productive"), newId));
  const gone = must(deleteTx(fresh, "laptop"));
  eq("belum dicicil: hapus ikut membuang pos utang & aset tertaut", gone.balances, start().balances);
  const paid = payNext(fresh, "pay1");
  const blocked = deleteTx(paid, "laptop");
  eq("sudah dicicil: hapus ditolak", failed(blocked) ? blocked.error : "dihapus", "delBlocked");
  const edited = must(editPurchase(paid, "laptop", { cls: "productive", source: "Kredivo", category: "Kantor", note: "Laptop kerja", amount: 9_999_999, installment: 1, tenor: 12, firstDue: "2030-01-01", assetGroup: "productive" }, newId));
  const tx = edited.txs.find((t) => t.id === "laptop")!;
  eq("terkunci: pokok/cicilan/tenor/tanggal tetap", [tx.amount, tx.credit!.installment, tx.credit!.tenor, tx.credit!.firstDue], [3_000_000, 1_050_000, 3, "2026-12-26"]);
  eq("tetap boleh: sumber/kategori/keterangan berubah", [tx.credit!.source, tx.category, tx.note], ["Kredivo", "Kantor", "Laptop kerja"]);
  const freshEdit = must(editPurchase(fresh, "laptop", { cls: "productive", source: "SPayLater", category: "Kantor", note: "Laptop", amount: 3_300_000, installment: 1_150_000, tenor: 3, firstDue: "2026-12-26", assetGroup: "productive" }, newId));
  eq("belum dicicil: pokok boleh diubah", freshEdit.txs.find((t) => t.id === "laptop")!.amount, 3_300_000);
}

// ── 7. SIMPAN–MUAT ──
console.log("\n# Uji 7 — Simpan & muat ulang (cleanFinance = validasi saveFinance)");
{
  let b = must(addPurchase(start(), laptop("productive"), newId));
  b = payNext(b, "pay1");
  const withFee = { ...b, txs: b.txs.map((t) => (t.id === "pay1" ? { ...t, amount: t.amount + 25_000, split: { ...t.split!, fee: 25_000 } } : t)) };
  const dir = mkdtempSync(join(tmpdir(), "fin-test-"));
  const file = join(dir, "finance.json");
  writeFileSync(file, JSON.stringify(cleanFinance(JSON.parse(JSON.stringify({ transactions: withFee.txs, balances: withFee.balances, budget: [], spelling: [] })))));
  const loaded = JSON.parse(readFileSync(file, "utf8")) as { transactions: FinanceTx[]; balances: BalanceItem[] };
  const liab = new Set(loaded.balances.filter((x) => x.kind === "liability").map((x) => x.pid));
  const txs = normalizeTxs(loaded.transactions, liab);
  const get = (list: FinanceTx[], id: string) => list.find((t) => t.id === id)!;
  eq("credit utuh", get(txs, "laptop").credit, get(withFee.txs, "laptop").credit);
  eq("split utuh (termasuk denda)", get(txs, "pay1").split, { principal: 1_000_000, interest: 50_000, fee: 25_000 });
  eq("planTx utuh", get(txs, "pay1").planTx, "laptop");
  eq("from/to utuh", [get(txs, "laptop").from, get(txs, "laptop").to, get(txs, "pay1").from, get(txs, "pay1").to], [get(withFee.txs, "laptop").from, get(withFee.txs, "laptop").to, "bca", get(withFee.txs, "laptop").from]);
  eq("pos Wealth utuh", loaded.balances, withFee.balances);
  eq("hasil hitungan sama setelah dimuat", snap({ txs, balances: loaded.balances }, "2026-12").nw, snap(withFee, "2026-12").nw);
}

// ── Uji 8 — Tagihan utang berjadwal (Cash Flow → Debt payments) ──
console.log("\n# Uji 8 — Tagihan utang berjadwal");
{
  const dues = [
    { id: "a", pid: "kdv", due: "2026-11-05", amount: 100 },
    { id: "b", pid: "kdv", due: "2026-11-12", amount: 200 },
    { id: "c", pid: "kdv", due: "2026-11-25", amount: 300 },
  ];
  const pay = (id: string, date: string, principal: number): FinanceTx => ({ id, date, type: "debt", to: "kdv", from: "bca", category: "", amount: principal, note: "", split: { principal, interest: 0, fee: 0 } });
  const st = (txs: FinanceTx[], today: string) => dueStatus(dues, txs, "2026-11", today).map((x) => `${x.due.id}:${x.state}:${x.paid}`);
  eq("tanpa pembayaran: lewat hari ini = overdue, sisanya open", st([], "2026-11-20"), ["a:overdue:0", "b:overdue:0", "c:open:0"]);
  eq("bayar 150: tagihan awal lunas, kedua sebagian (FIFO)", st([pay("p1", "2026-11-06", 150)], "2026-11-20"), ["a:paid:100", "b:partial:50", "c:open:0"]);
  eq("bayar 600: semua lunas", st([pay("p1", "2026-11-06", 600)], "2026-11-20"), ["a:paid:100", "b:paid:200", "c:paid:300"]);
  eq("tagihan baru Rp0 belum dianggap lunas", dueStatus([{ id: "z", pid: "kdv", due: "2026-11-30", amount: 0 }], [], "2026-11", "2026-11-20").map((x) => x.state), ["open"]);
  eq("tanpa today (prerender): tidak ada overdue", st([], ""), ["a:open:0", "b:open:0", "c:open:0"]);
  const cleaned = cleanFinance({ transactions: [], dues: [...dues, { id: "x", pid: "kdv", due: "bukan-tanggal", amount: 5 }, { id: "y", pid: "kdv", due: "2026-11-30", amount: -1 }] });
  eq("validasi simpan: hanya tagihan sah yang lolos", (cleaned as { dues: unknown[] }).dues, dues);
}

console.log(`\n${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
