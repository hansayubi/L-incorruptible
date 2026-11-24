import { useEffect, useState } from "react";
import { FinanceChart } from "@/components/finance/FinanceChart";
import { T } from "@/components/i18n/LangProvider";
import { adminApi } from "@/lib/admin-api";
import type { FinanceTx } from "@/lib/finance";

// Statistik keuangan di halaman depan: diagram garis pemasukan vs pengeluaran per tahun (FinanceChart, dipakai juga dashboard /finance).
// Data dibaca dari private/finance.json lewat API dev → HANYA tampil di mode admin (isAdmin dijaga pemanggil,
// jadi kode & pemanggilan API terbuang saat build).
export function FinanceStats() {
  const [txs, setTxs] = useState<FinanceTx[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    adminApi
      .getFinance()
      .then((d) => setTxs(Array.isArray(d.transactions) ? (d.transactions as FinanceTx[]) : []))
      .catch(() => setFailed(true));
  }, []);

  if (failed) return <p className="italic text-umber"><T k="home.finance.soon" /></p>;
  if (txs == null) return <p className="italic text-umber">…</p>;
  return <FinanceChart txs={txs} />;
}
