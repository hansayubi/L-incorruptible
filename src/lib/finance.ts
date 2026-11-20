// Helper murni untuk statistik keuangan (tanpa data; data pribadi hanya dibaca dari API dev).
export type FinanceTx = { id: string; date: string; type: "in" | "out"; category: string; amount: number; note: string };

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
