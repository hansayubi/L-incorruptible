import { useEffect, useMemo, useState } from "react";
import { adminApi } from "@/lib/admin-api";
import { usePageTitle } from "@/lib/meta";
import { useServerNow, wibDate } from "@/lib/server-time";

// /finance — pencatatan keuangan pribadi. HANYA mode admin (npm run dev): didaftarkan lewat lazy import yang dijaga
// import.meta.env.DEV di App.tsx, jadi di website online route ini tidak ada (404) dan kodenya terbuang.
// Data: private/finance.json di laptop (tidak masuk git). Dimuat saat dibuka, disimpan otomatis tiap berubah.
// Halaman admin tetap berbahasa Indonesia.

type Tx = { id: string; date: string; type: "in" | "out"; category: string; amount: number; note: string };

const rupiah = new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 });
const monthName = new Intl.DateTimeFormat("id-ID", { month: "long", year: "numeric", timeZone: "UTC" });
const field = "w-full border border-ink bg-paper px-2 py-1.5 text-base";
const label = "block text-xs uppercase tracking-[0.14em] text-umber mb-1";
const DEFAULT_CATS = ["Gaji", "Usaha", "Makan", "Transport", "Tagihan", "Belanja", "Sedekah", "Tabungan", "Lainnya"];

const csvCell = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
function toCsv(txs: Tx[]) {
  const rows = [["Tanggal", "Jenis", "Kategori", "Jumlah", "Catatan"], ...[...txs].sort((a, b) => a.date.localeCompare(b.date)).map((t) => [t.date, t.type === "in" ? "Pemasukan" : "Pengeluaran", t.category, String(t.amount), t.note])];
  return "﻿" + rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

function sumBy(txs: Tx[], type: "in" | "out") {
  const by = new Map<string, number>();
  for (const t of txs) if (t.type === type) by.set(t.category || "(tanpa kategori)", (by.get(t.category || "(tanpa kategori)") ?? 0) + t.amount);
  return [...by.entries()].sort((a, b) => b[1] - a[1]);
}

export default function FinancePage() {
  usePageTitle("Keuangan");
  const now = useServerNow();
  const td = now != null ? wibDate(now) : null;
  const todayIso = td ? `${td.y}-${String(td.m + 1).padStart(2, "0")}-${String(td.d).padStart(2, "0")}` : "";

  const [txs, setTxs] = useState<Tx[] | null>(null);
  const [status, setStatus] = useState<"loading" | "ok" | "error">("loading");
  const [ym, setYm] = useState<string | null>(null); // "YYYY-MM"
  const [form, setForm] = useState({ date: "", type: "out" as "in" | "out", category: "", amount: "", note: "" });

  // muat dari berkas di laptop
  useEffect(() => {
    adminApi
      .getFinance()
      .then((d) => {
        setTxs(Array.isArray(d.transactions) ? (d.transactions as Tx[]) : []);
        setStatus("ok");
      })
      .catch(() => setStatus("error"));
  }, []);
  // simpan otomatis (setelah termuat)
  useEffect(() => {
    if (txs == null || status === "error") return;
    const id = setTimeout(() => void adminApi.saveFinance({ transactions: txs }).then((r) => setStatus(r.ok ? "ok" : "error")), 500);
    return () => clearTimeout(id);
  }, [txs, status]);

  const month = ym ?? todayIso.slice(0, 7);
  const all = useMemo(() => txs ?? [], [txs]);
  const cats = useMemo(() => [...new Set([...DEFAULT_CATS, ...all.map((t) => t.category).filter(Boolean)])], [all]);

  if (!todayIso || txs == null) {
    return <p className="italic text-umber">{status === "error" ? "Tidak bisa memuat berkas keuangan (private/finance.json)." : "Memuat…"}</p>;
  }

  const inMonth = all.filter((t) => t.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
  const inc = inMonth.filter((t) => t.type === "in").reduce((s, t) => s + t.amount, 0);
  const out = inMonth.filter((t) => t.type === "out").reduce((s, t) => s + t.amount, 0);
  const balance = all.reduce((s, t) => s + (t.type === "in" ? t.amount : -t.amount), 0);
  const shift = (n: number) => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setYm(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  };

  const add = () => {
    const amount = Math.round(Number(form.amount.replace(/[^\d]/g, "")));
    const date = form.date || todayIso;
    if (!amount) return;
    setTxs([...all, { id: crypto.randomUUID().slice(0, 12), date, type: form.type, category: form.category.trim(), amount, note: form.note.trim() }]);
    setForm({ ...form, amount: "", note: "" });
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([toCsv(all)], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `keuangan-${todayIso}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <article>
      <header className="text-center mb-8">
        <p className="kicker">The Ledger · Mode admin</p>
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2">Keuangan</h1>
        <p className="italic text-olive mt-3">Pencatatan keuangan pribadi. Tersimpan di laptop ini, tidak pernah dipublikasikan.</p>
        <div className="rule-double mt-6" />
      </header>

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs text-umber">
        <span>{status === "ok" ? "Tersimpan otomatis di berkas pada komputer ini." : status === "loading" ? "…" : "Berkas lokal tidak terjangkau — perubahan belum tersimpan."}</span>
        <button type="button" className="btn" onClick={download}>⤓ Ekspor CSV</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-6">
        <div className="border border-ink p-3"><p className="kicker !text-[0.62rem]">Saldo (semua transaksi)</p><p className={`font-display font-black text-2xl mt-1 tabular-nums ${balance < 0 ? "text-red-800" : ""}`}>{rupiah.format(balance)}</p></div>
        <div className="border border-ink p-3"><p className="kicker !text-[0.62rem]">Pemasukan bulan ini</p><p className="font-display font-black text-2xl mt-1 tabular-nums text-olive">{rupiah.format(inc)}</p></div>
        <div className="border border-ink p-3"><p className="kicker !text-[0.62rem]">Pengeluaran bulan ini</p><p className="font-display font-black text-2xl mt-1 tabular-nums text-red-800">{rupiah.format(out)}</p></div>
      </div>

      <section className="border border-ink p-4 mb-8">
        <h2 className="font-display font-bold text-lg border-b border-fog pb-2 mb-3">Catat transaksi</h2>
        <form onSubmit={(e) => { e.preventDefault(); add(); }} className="grid gap-3 sm:grid-cols-6">
          <div className="sm:col-span-2"><label className={label} htmlFor="f-date">Tanggal</label><input id="f-date" type="date" className={field} value={form.date || todayIso} onChange={(e) => setForm({ ...form, date: e.target.value })} /></div>
          <div className="sm:col-span-2">
            <span className={label}>Jenis</span>
            <div className="flex border border-ink">
              {(["out", "in"] as const).map((t) => (
                <button key={t} type="button" onClick={() => setForm({ ...form, type: t })} className={`flex-1 py-1.5 text-sm ${form.type === t ? (t === "in" ? "bg-olive text-paper" : "bg-red-900 text-paper") : "hover:bg-fog/40"}`}>{t === "in" ? "Pemasukan" : "Pengeluaran"}</button>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2"><label className={label} htmlFor="f-cat">Kategori</label><input id="f-cat" list="cats" className={field} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} /><datalist id="cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></div>
          <div className="sm:col-span-2"><label className={label} htmlFor="f-amt">Jumlah (Rp)</label><input id="f-amt" inputMode="numeric" className={field} value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} placeholder="50000" /></div>
          <div className="sm:col-span-3"><label className={label} htmlFor="f-note">Catatan</label><input id="f-note" className={field} maxLength={300} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} /></div>
          <div className="sm:col-span-1 flex items-end"><button type="submit" className="btn btn-brass w-full">Simpan</button></div>
        </form>
      </section>

      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1">
          <button type="button" className="btn" onClick={() => shift(-1)}>‹</button>
          <button type="button" className="btn" onClick={() => shift(1)}>›</button>
          <button type="button" className="btn ml-2" onClick={() => setYm(null)}>Bulan ini</button>
        </div>
        <h2 className="font-display font-bold text-xl">{monthName.format(Date.parse(month + "-01"))}</h2>
        <span className="text-sm text-olive tabular-nums">Selisih: <b className={inc - out < 0 ? "text-red-800" : ""}>{rupiah.format(inc - out)}</b></span>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_16rem]">
        <div className="border border-ink overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="bg-fog/30 text-left"><th className="px-2 py-1.5">Tanggal</th><th className="px-2">Kategori</th><th className="px-2">Catatan</th><th className="px-2 text-right">Jumlah</th><th /></tr></thead>
            <tbody>
              {inMonth.length === 0 && <tr><td colSpan={5} className="px-2 py-8 text-center italic text-umber/70">Belum ada transaksi bulan ini.</td></tr>}
              {inMonth.map((t) => (
                <tr key={t.id} className="border-t border-fog">
                  <td className="px-2 py-1.5 whitespace-nowrap tabular-nums">{t.date}</td>
                  <td className="px-2">{t.category || "—"}</td>
                  <td className="px-2 text-umber">{t.note}</td>
                  <td className={`px-2 text-right tabular-nums font-bold ${t.type === "in" ? "text-olive" : "text-red-800"}`}>{t.type === "in" ? "+" : "−"}{rupiah.format(t.amount)}</td>
                  <td className="px-2 text-right"><button type="button" aria-label="Hapus" className="text-umber hover:text-red-800" onClick={() => setTxs(all.filter((x) => x.id !== t.id))}>×</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <aside className="space-y-4 text-sm">
          {(["out", "in"] as const).map((type) => (
            <div key={type} className="border border-ink p-3">
              <p className="kicker !text-[0.62rem]">{type === "out" ? "Pengeluaran per kategori" : "Pemasukan per kategori"}</p>
              <ul className="mt-1 space-y-0.5">
                {sumBy(inMonth, type).map(([c, v]) => <li key={c} className="flex justify-between gap-2"><span>{c}</span><b className="tabular-nums">{rupiah.format(v)}</b></li>)}
                {sumBy(inMonth, type).length === 0 && <li className="italic text-umber/70">—</li>}
              </ul>
            </div>
          ))}
        </aside>
      </div>
    </article>
  );
}
