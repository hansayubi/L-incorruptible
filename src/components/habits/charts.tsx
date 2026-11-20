import type { ReactNode } from "react";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { LANG_HTML } from "@/lib/i18n";

// Komponen grafik garis (SVG murni) + kartu streak, dipakai Pelacak Sholat & Pelacak Pengendalian Diri.

const W = 640;
const H = 220;
const PAD = { l: 34, r: 10, t: 10, b: 24 };
const DAY_MS = 86_400_000;

export type Streak = { cur: number; best: number; curDays?: number; bestDays?: number };

export function StreakCard({ title, hint, s, unit }: { title: ReactNode; hint: ReactNode; s: Streak; unit: ReactNode }) {
  return (
    <div className="border border-ink p-3 sm:p-4">
      <p className="kicker !text-[0.62rem]">{title}</p>
      <p className="mt-1 flex items-baseline gap-2">
        <span className="font-display font-black text-5xl leading-none tabular-nums">{s.cur}</span>
        <span className="text-sm text-umber">{unit}</span>
      </p>
      {s.curDays != null && (
        <p className="text-xs text-olive mt-1">
          ≈ {s.curDays} <T k="habits.fullDays" />
        </p>
      )}
      <p className="mt-2 border-t border-fog pt-2 text-xs text-umber">
        <T k="habits.best" />: <b className="text-ink tabular-nums">{s.best}</b> {unit}
        {s.bestDays != null && (
          <>
            {" "}· <b className="text-ink tabular-nums">{s.bestDays}</b> <T k="habits.fullDays" />
          </>
        )}
      </p>
      <p className="mt-1 text-[0.7rem] italic text-umber/80">{hint}</p>
    </div>
  );
}

function Grid({ x1, x2, y }: { x1: number; x2: number; y: (v: number) => number }) {
  return (
    <>
      {[0, 25, 50, 75, 100].map((g) => (
        <g key={g}>
          <line x1={x1} x2={x2} y1={y(g)} y2={y(g)} stroke="currentColor" strokeOpacity={0.15} />
          <text x={x1 - 4} y={y(g) + 3} textAnchor="end" fontSize={9} fill="currentColor" opacity={0.6}>{g}%</text>
        </g>
      ))}
    </>
  );
}

export type Line = { key: string | number; label: string; color: string; values: (number | null)[]; hint: (m: number, v: number) => string };

/** Garis per kategori untuk 12 bulan (nilai 0–100 atau null = tanpa data → garis putus). */
export function MonthLines({ year, lines }: { year: number; lines: Line[] }) {
  const { lang } = useLang();
  const fmt = new Intl.DateTimeFormat(LANG_HTML[lang] === "en" ? "en-GB" : LANG_HTML[lang], { month: "short", timeZone: "UTC" });
  const pw = W - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  const x = (m: number) => PAD.l + ((m + 0.5) / 12) * pw;
  const y = (v: number) => PAD.t + ph - (v / 100) * ph;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img">
      <Grid x1={PAD.l} x2={W - PAD.r} y={y} />
      {Array.from({ length: 12 }, (_, m) => (
        <text key={m} x={x(m)} y={H - 8} textAnchor="middle" fontSize={10} fill="currentColor" opacity={0.75}>
          {fmt.format(Date.UTC(year, m, 1))}
        </text>
      ))}
      {lines.map((ln) => {
        const segs: string[][] = [];
        let cur: string[] = [];
        ln.values.forEach((v, m) => {
          if (v == null) {
            if (cur.length) segs.push(cur);
            cur = [];
          } else cur.push(`${x(m).toFixed(1)},${y(v).toFixed(1)}`);
        });
        if (cur.length) segs.push(cur);
        return (
          <g key={ln.key}>
            {segs.map((pts, k) => pts.length > 1 && <polyline key={k} points={pts.join(" ")} fill="none" stroke={ln.color} strokeWidth={2} strokeLinejoin="round" />)}
            {ln.values.map((v, m) =>
              v == null ? null : (
                <rect key={m} x={x(m) - 2.5} y={y(v) - 2.5} width={5} height={5} fill={ln.color}>
                  <title>{`${fmt.format(Date.UTC(year, m, 1))} · ${ln.hint(m, v)}`}</title>
                </rect>
              ),
            )}
          </g>
        );
      })}
    </svg>
  );
}

/** Garis harian sepanjang tahun (nilai 0–100 atau null). */
export function TrendLine({ year, values, color = "#3f7fae" }: { year: number; values: (number | null)[]; color?: string }) {
  const n = values.length;
  const pw = W - PAD.l - PAD.r;
  const ph = H - PAD.t - PAD.b;
  const x = (i: number) => PAD.l + (i / (n - 1)) * pw;
  const y = (v: number) => PAD.t + ph - (v / 100) * ph;
  const segs: string[] = [];
  let cur: string[] = [];
  values.forEach((v, i) => {
    if (v == null) {
      if (cur.length) segs.push(cur.join(" "));
      cur = [];
    } else cur.push(`${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  });
  if (cur.length) segs.push(cur.join(" "));
  const fmt = new Intl.DateTimeFormat("en-GB", { month: "short", timeZone: "UTC" });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img">
      <Grid x1={PAD.l} x2={W - PAD.r} y={y} />
      {Array.from({ length: 12 }, (_, m) => (
        <text key={m} x={x((Date.UTC(year, m, 1) - Date.UTC(year, 0, 1)) / DAY_MS)} y={H - 8} fontSize={10} fill="currentColor" opacity={0.75}>
          {fmt.format(Date.UTC(year, m, 1))}
        </text>
      ))}
      {segs.map((pts, k) => (
        <polyline key={k} points={pts} fill="none" stroke={color} strokeWidth={2} strokeLinejoin="round" />
      ))}
    </svg>
  );
}

/** Kotak grafik berjudul + isi + catatan. */
export function ChartBox({ title, empty, children, note }: { title: ReactNode; empty: boolean; children: ReactNode; note?: ReactNode }) {
  return (
    <figure className="border border-ink p-3">
      <figcaption className="font-display font-bold text-base mb-1">{title}</figcaption>
      {empty ? <p className="py-10 text-center italic text-umber/70"><T k="habits.noData" /></p> : children}
      {note && <div className="mt-1 text-[0.7rem]">{note}</div>}
    </figure>
  );
}
