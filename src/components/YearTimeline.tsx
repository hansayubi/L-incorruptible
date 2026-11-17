import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent } from "react";
import { T } from "@/components/i18n/LangProvider";
import { Timeline } from "@/components/Timeline";
import type { TimelineYear } from "@/lib/types";

// Timeline horizontal interaktif: satu titik per tahun di sepanjang garis.
// Sebelum di-hover semua titik kecil dan berjarak sama. Saat kursor bergerak di atas garis,
// dipakai efek "fisheye": titik di sekitar kursor saling menjauh (diberi ruang) dan titik yang
// jauh merapat. Ukuran tiap titik sebanding dengan ruang yang ia dapat, jadi titik di kursor
// paling besar, mengecil bertahap ke samping — dan tidak pernah tumpang-tindih.
// Klik titik = tampilkan catatan tahun itu.

const DOT = 7; // diameter titik normal (px). Harus < jarak antar titik (≥ 11px di layar tersempit).
// Kekuatan fisheye: jarak di sekitar kursor jadi (DISTORTION + 1)× lebih lebar,
// sehingga titik terbesar ≈ DOT × (DISTORTION + 1) = 7 × 2.6 ≈ 18px.
const DISTORTION = 1.6;
const MIN_DOT = 3; // titik di sisi yang merapat tidak lebih kecil dari ini
const MAX_DOT = 24; // titik di kursor tidak lebih besar dari ini

// Lensa fisheye (Sarkar–Brown) membentang dari kursor sampai ujung garis di tiap sisi.
// LENS_SHRINK (px) memperpendek lensa di tiap sisi → area titik yang membesar ikut menyempit
// (10px ≈ area membesar −10px rata-rata; user minta diameter efek dikecilkan 10px).
// Titik di luar lensa (dekat ujung garis) tidak bergeser. Makin besar angka ini, makin sempit lensanya.
const LENS_SHRINK = 10;

// Fungsi fisheye pada rentang 0..1: titik fokus `a` tetap di tempat, tepi lensa tetap.
// `shrink` = LENS_SHRINK dalam satuan 0..1.
const bend = (t: number) => ((DISTORTION + 1) * t) / (DISTORTION * t + 1);
function fisheye(x: number, a: number, shrink: number) {
  if (x >= a) {
    const rr = 1 - a - shrink;
    return rr <= 0 || x - a >= rr ? x : a + rr * bend((x - a) / rr);
  }
  const rr = a - shrink;
  return rr <= 0 || a - x >= rr ? x : a - rr * bend((a - x) / rr);
}

type Props = {
  start: number;
  end: number;
  years: TimelineYear[];
  /** Rencana privat (hanya mode admin). null = tidak ditampilkan. */
  plans?: TimelineYear[] | null;
  /** Tahun lahir → diberi bendera. */
  birthYear?: number;
  /** Tahun dengan pencapaian sebanyak ini atau lebih → titiknya jadi bintang kuning. */
  starMin: number;
};

const FLAG_H = 22; // tinggi bendera di atas garis (px)

// Tahun sekarang: saat prerender = null (tanpa bendera checkpoint), di browser = tahun dari jam pengunjung.
const noSubscribe = () => () => {};
const currentYear = () => new Date().getFullYear();
const noYearOnServer = () => null;

export function YearTimeline({ start, end, years, plans, birthYear, starMin }: Props) {
  const all = useMemo(() => Array.from({ length: end - start + 1 }, (_, i) => start + i), [start, end]);
  const n = all.length;
  const byYear = useMemo(() => new Map(years.map((y) => [y.year, y])), [years]);
  const planBy = useMemo(() => new Map((plans ?? []).map((y) => [y.year, y])), [plans]);
  const count = (y: number) => byYear.get(y)?.entries.length ?? 0;
  const has = (y: number) => count(y) > 0;
  const hasPlan = (y: number) => (planBy.get(y)?.entries.length ?? 0) > 0;

  // Tahun sekarang dibaca di browser setelah halaman tampil (bukan saat build/prerender),
  // supaya bendera checkpoint selalu di tahun yang benar dan hydration tetap cocok.
  const thisYear = useSyncExternalStore(noSubscribe, currentYear, noYearOnServer);
  const flagOf = (y: number) => (y === birthYear ? "birth" : y === thisYear ? "now" : null);

  // Awalnya terpilih: tahun terakhir yang punya catatan (atau tahun pertama).
  const initial = [...all].reverse().find((y) => has(y)) ?? start;
  const [selected, setSelected] = useState(initial);
  const [hover, setHover] = useState<number | null>(null); // posisi kursor dalam satuan indeks (pecahan)
  const [keyboard, setKeyboard] = useState(false);
  const trackRef = useRef<HTMLDivElement>(null);
  const [trackW, setTrackW] = useState(0); // lebar garis (px) → ubah LENS_SHRINK ke satuan 0..1

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setTrackW(e.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const dotRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const selectedIdx = all.indexOf(selected);
  const center = hover ?? (keyboard ? selectedIdx : null);
  const labelIdx = center == null ? null : Math.round(center);

  // Posisi tiap titik (0..1) dan diameternya (px).
  const base = 1 / (n - 1);
  const shrink = trackW > 0 ? LENS_SHRINK / trackW : 0;
  const pos = all.map((_, i) => (center == null ? i * base : fisheye(i * base, center * base, shrink)));
  const sizes = pos.map((_, i) => {
    if (center == null) return DOT;
    // Jarak ke tetangga terdekat (kiri atau kanan) — ukuran mengikuti ruang tersempit,
    // sehingga titik tidak pernah menyentuh tetangganya.
    const left = i > 0 ? pos[i] - pos[i - 1] : Infinity;
    const right = i < n - 1 ? pos[i + 1] - pos[i] : Infinity;
    const local = Math.min(left, right);
    return Math.min(MAX_DOT, Math.max(MIN_DOT, (DOT * local) / base));
  });

  function onPointerMove(e: PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "touch") return; // di layar sentuh: geser untuk scroll, ketuk untuk memilih
    const rect = trackRef.current!.getBoundingClientRect();
    const t = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    setHover(t * (n - 1));
  }

  function select(i: number, focus = false) {
    const idx = Math.min(n - 1, Math.max(0, i));
    setSelected(all[idx]);
    if (focus) dotRefs.current[idx]?.focus();
  }

  function onKeyDown(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n }[e.key];
    if (step === undefined) return;
    e.preventDefault();
    select(selectedIdx + step, true);
  }

  const record = byYear.get(selected);
  const plan = planBy.get(selected);

  return (
    <div>
      <p className="text-center text-xs italic text-umber mb-2"><T k="timeline.hint" /></p>

      {/* Legenda simbol */}
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-umber mb-1">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 rounded-full border bg-brass border-ink" />
          <T k="timeline.legend.entry" />
        </li>
        <li className="flex items-center gap-1.5">
          <StarIcon size={13} />
          <T k="timeline.legend.star" />
        </li>
        <li className="flex items-center gap-1.5">
          <BirthFlag height={14} />
          <T k="timeline.legend.birth" />
        </li>
        <li className="flex items-center gap-1.5">
          <CheckpointFlag height={14} />
          <T k="timeline.legend.now" />
        </li>
      </ul>

      <div className="overflow-x-auto overflow-y-hidden -mx-4 px-4 sm:mx-0 sm:px-0">
        <div className="min-w-[760px] px-6">
          <div
            ref={trackRef}
            role="listbox"
            aria-label="Timeline"
            aria-orientation="horizontal"
            className="relative h-36 select-none"
            onPointerMove={onPointerMove}
            onPointerLeave={() => setHover(null)}
            onKeyDown={onKeyDown}
          >
            {/* Garis horizontal */}
            <div aria-hidden className="absolute left-0 right-0 top-1/2 border-t-2 border-ink" />

            {/* Bendera: tahun lahir & tahun sekarang (checkpoint). Tiangnya berdiri di titik. */}
            {all.map((year, i) => {
              const flag = flagOf(year);
              if (!flag) return null;
              return (
                <span
                  key={`flag-${year}`}
                  aria-hidden
                  className="pointer-events-none absolute bottom-1/2 transition-[left] duration-100 ease-out"
                  style={{ left: `${pos[i] * 100}%`, transform: "translateX(-1px)" }}
                >
                  {flag === "birth" ? <BirthFlag height={FLAG_H} /> : <CheckpointFlag height={FLAG_H} />}
                </span>
              );
            })}

            {all.map((year, i) => {
              const size = sizes[i];
              const isSel = year === selected;
              const star = count(year) >= starMin;
              const color = has(year)
                ? "bg-brass border-ink"
                : hasPlan(year)
                  ? "bg-paper border-brass"
                  : "bg-fog border-umber/50";
              const flag = flagOf(year);
              const label = [
                String(year),
                flag === "birth" ? "birth" : flag === "now" ? "now" : null,
                star ? "★" : null,
              ]
                .filter(Boolean)
                .join(" · ");
              return (
                <button
                  key={year}
                  ref={(el) => {
                    dotRefs.current[i] = el;
                  }}
                  type="button"
                  role="option"
                  aria-selected={isSel}
                  aria-label={label}
                  tabIndex={isSel ? 0 : -1}
                  onClick={() => select(i)}
                  onFocus={(e) => setKeyboard(e.currentTarget.matches(":focus-visible"))}
                  onBlur={() => setKeyboard(false)}
                  className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2 h-10 w-3 flex items-center justify-center outline-none transition-[left] duration-100 ease-out"
                  style={{ left: `${pos[i] * 100}%`, zIndex: Math.round(size) }}
                >
                  {star ? (
                    // Tahun dengan banyak pencapaian: bintang kuning (sedikit lebih besar dari titik
                    // karena bentuk bintang terlihat lebih kecil daripada lingkaran berdiameter sama).
                    <span
                      aria-hidden
                      className={`block shrink-0 transition-[width,height] duration-100 ease-out ${
                        isSel ? "drop-shadow-[0_0_1.5px_var(--color-ink)]" : ""
                      }`}
                      style={{ width: size * 1.35, height: size * 1.35 }}
                    >
                      <StarIcon size="100%" />
                    </span>
                  ) : (
                    <span
                      aria-hidden
                      className={`block shrink-0 rounded-full border transition-[width,height] duration-100 ease-out ${color} ${
                        isSel ? "ring-1 ring-ink ring-offset-1 ring-offset-paper" : ""
                      }`}
                      style={{ width: size, height: size }}
                    />
                  )}
                </button>
              );
            })}

            {/* Angka tahun di atas titik yang di-hover (atau yang difokus lewat keyboard) */}
            {labelIdx != null && (
              <span
                aria-hidden
                className="pointer-events-none absolute -translate-x-1/2 font-display font-black text-lg text-brass leading-none"
                style={{
                  left: `${pos[labelIdx] * 100}%`,
                  // Di tahun yang berbendera, angka tahun naik di atas benderanya.
                  bottom: `calc(50% + ${Math.max(sizes[labelIdx] * 0.75, flagOf(all[labelIdx]) ? FLAG_H : 0) + 8}px)`,
                }}
              >
                {all[labelIdx]}
              </span>
            )}

            {/* Penanda dekade di bawah garis, untuk orientasi. Disembunyikan selama hover
                karena posisi titik sedang bergeser (fisheye). */}
            {all.map((year, i) =>
              year % 10 === 0 || i === 0 || i === n - 1 ? (
                <span
                  key={`tick-${year}`}
                  aria-hidden
                  className={`pointer-events-none absolute top-[calc(50%+18px)] -translate-x-1/2 text-[0.65rem] tracking-[0.15em] transition-opacity duration-150 ${
                    year === selected ? "text-ink font-bold" : "text-umber"
                  } ${center == null ? "opacity-100" : "opacity-0"}`}
                  style={{ left: `${(i / (n - 1)) * 100}%` }}
                >
                  {year}
                </span>
              ) : null,
            )}
          </div>
        </div>
      </div>

      {/* Catatan tahun yang dipilih */}
      <div className="rule-thin mt-2 pt-8">
        {record && record.entries.length > 0 ? (
          <Timeline years={[record]} />
        ) : !plan ? (
          <div className="text-center">
            <p className="font-display font-black text-4xl">{selected}</p>
            <p className="italic text-umber mt-2"><T k="timeline.noyear" /></p>
          </div>
        ) : null}
        {plan && plan.entries.length > 0 && (
          <div className={record ? "mt-8" : ""}>
            <Timeline years={[plan]} variant="plan" />
          </div>
        )}
      </div>
    </div>
  );
}


// ---------- Ikon ----------

/** Bintang kuning untuk tahun dengan banyak pencapaian. */
function StarIcon({ size }: { size: number | string }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={size} height={size} className="block">
      <path
        d="M12 1.8l3 6.9 7.5.7-5.7 5 1.7 7.4L12 17.9l-6.5 3.9 1.7-7.4-5.7-5 7.5-.7z"
        fill="var(--color-gold)"
        stroke="var(--color-ink)"
        strokeWidth="1.3"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/** Bendera tahun lahir: panji brass berkibar di tiang. Tiang di x=1 (rata kiri). */
function BirthFlag({ height }: { height: number }) {
  return (
    <svg aria-hidden viewBox="0 0 16 22" height={height} width={(height * 16) / 22} className="block">
      <line x1="1" y1="0.5" x2="1" y2="22" stroke="var(--color-ink)" strokeWidth="1.5" />
      <path d="M1.75 1.5h12.5l-3.2 4 3.2 4H1.75z" fill="var(--color-brass)" stroke="var(--color-ink)" strokeWidth="0.9" />
    </svg>
  );
}

/** Bendera checkpoint (kotak-kotak) untuk tahun sekarang. Tiang di x=1 (rata kiri). */
function CheckpointFlag({ height }: { height: number }) {
  const cells = [];
  for (let r = 0; r < 3; r++)
    for (let c = 0; c < 4; c++)
      if ((r + c) % 2 === 0) cells.push(<rect key={`${r}-${c}`} x={1.75 + c * 3} y={1.5 + r * 2.7} width="3" height="2.7" />);
  return (
    <svg aria-hidden viewBox="0 0 16 22" height={height} width={(height * 16) / 22} className="block">
      <line x1="1" y1="0.5" x2="1" y2="22" stroke="var(--color-ink)" strokeWidth="1.5" />
      <rect x="1.75" y="1.5" width="12" height="8.1" fill="var(--color-paper)" />
      <g fill="var(--color-ink)">{cells}</g>
      <rect x="1.75" y="1.5" width="12" height="8.1" fill="none" stroke="var(--color-ink)" strokeWidth="0.9" />
    </svg>
  );
}