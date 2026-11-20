import { useEffect, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import { yearlyTotals, type FinanceTx } from "@/lib/finance";
import { T } from "@/components/i18n/LangProvider";

// Statistik keuangan di halaman depan: diagram garis pemasukan vs pengeluaran per tahun.
// Data dibaca dari private/finance.json lewat API dev → HANYA tampil di mode admin (isAdmin dijaga pemanggil,
// jadi kode & pemanggilan API terbuang saat build).

const compact = new Intl.NumberFormat("id-ID", { notation: "compact", maximumFractionDigits: 1 });
const INCOME = "#454d32";
const EXPENSE = "#991b1b";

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
  const years = yearlyTotals(txs);
  if (years.length === 0) return <p className="italic text-umber"><T k="home.finance.empty" /></p>;

  const W = 1000, H = 280, PAD_L = 64, PAD_B = 34, PAD_T = 14;
  const max = Math.max(...years.flatMap((y) => [y.income, y.expense]), 1);
  const innerH = H - PAD_B - PAD_T;
  const slot = (W - PAD_L) / years.length;
  const yOf = (v: number) => PAD_T + innerH - (v / max) * innerH;
  const ticks = [0, 0.25, 0.5, 0.75, 1];

  return (
    <figure>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Pendapatan dan pengeluaran per tahun">
        {ticks.map((t) => {
          const y = yOf(max * t);
          return (
            <g key={t}>
              <line x1={PAD_L} x2={W} y1={y} y2={y} stroke="currentColor" strokeOpacity={0.15} />
              <text x={PAD_L - 8} y={y + 4} textAnchor="end" fontSize={13} fill="currentColor" opacity={0.7}>{compact.format(max * t)}</text>
            </g>
          );
        })}
        {(["income", "expense"] as const).map((k) => {
          const col = k === "income" ? INCOME : EXPENSE;
          const pts = years.map((y, i) => [PAD_L + slot * i + slot / 2, yOf(y[k])] as const);
          return (
            <g key={k}>
              <polyline points={pts.map((p) => p.join(",")).join(" ")} fill="none" stroke={col} strokeWidth={2.5} strokeLinejoin="round" />
              {years.map((y, i) => (
                <g key={y.year}>
                  <circle cx={pts[i][0]} cy={pts[i][1]} r={4.5} fill={col} />
                  <text x={pts[i][0]} y={pts[i][1] + (k === "income" ? -11 : 20)} textAnchor="middle" fontSize={12} fill="currentColor">{compact.format(y[k])}</text>
                </g>
              ))}
            </g>
          );
        })}
        {years.map((y, i) => (
          <text key={y.year} x={PAD_L + slot * i + slot / 2} y={H - 10} textAnchor="middle" fontSize={15} fontWeight={700} fill="currentColor">{y.year}</text>
        ))}
      </svg>
      <figcaption className="mt-2 flex justify-center gap-6 text-xs uppercase tracking-[0.14em] text-umber">
        <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-5" style={{ background: INCOME }} /><T k="home.finance.income" /></span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-5" style={{ background: EXPENSE }} /><T k="home.finance.expense" /></span>
      </figcaption>
    </figure>
  );
}
