import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import { Timeline } from "@/components/Timeline";
import { TimelineCalendar } from "@/components/TimelineCalendar";
import { TimelineGlance } from "@/components/TimelineGlance";
import { L } from "@/components/i18n/LangProvider";
import type { DictKey } from "@/lib/i18n";
import { KINDS, isPlanning } from "@/lib/timeline-levels";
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
  /** Isi pojok kanan di atas catatan tahun terpilih (mode admin: tombol tambah pencapaian). */
  addSlot?: (year: number) => ReactNode;
  onView?: (year: number, index: number) => void;
  /** Mode admin: ikon pena di kanan tag → edit/hapus. */
  onEdit?: (year: number, index: number) => void;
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

export function YearTimeline({ start, end, years, birthYear, starMin, addSlot, onView, onEdit }: Props) {
  const all = useMemo(() => Array.from({ length: end - start + 1 }, (_, i) => start + i), [start, end]);
  const n = all.length;
  const byYear = useMemo(() => new Map(years.map((y) => [y.year, y])), [years]);
  // titik & bintang di garis hanya menghitung catatan yang SUDAH dijalani; rencana punya penanda sendiri (cincin kosong)
  const count = (y: number) => byYear.get(y)?.entries.filter((e) => !isPlanning(e)).length ?? 0;
  const has = (y: number) => count(y) > 0;
  const hasPlan = (y: number) => byYear.get(y)?.entries.some(isPlanning) ?? false;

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

  // ── Kalender navigasi (TimelineCalendar): tahun = state `selected` di atas (tanpa state tahun ganda). Bulan/tanggal terpilih disimpan
  // bersama tahunnya → ganti tahun otomatis mengosongkannya (turunan saat render, tanpa efek). Dua arah: klik bulan/tanggal → gulir catatan;
  // gulir catatan (IntersectionObserver pada judul bulan) → bulan aktif kalender.
  const notesRef = useRef<HTMLDivElement>(null);
  const lock = useRef(0); // sampai kapan pengamat gulir diabaikan (selama gulir otomatis akibat klik kalender)
  const [cal, setCal] = useState<{ year: number; month: number | null; day: string | null }>({ year: selected, month: null, day: null });
  const firstMonth = useMemo(() => {
    const ms = (record?.entries ?? []).filter((e) => e.date).map((e) => Number(e.date!.slice(5, 7)));
    return ms.length ? Math.min(...ms) : 1;
  }, [record]);
  const calMonth = (cal.year === selected ? cal.month : null) ?? firstMonth;
  const calDay = cal.year === selected ? cal.day : null;

  function flash(el: Element) {
    el.classList.remove("tl-flash");
    void (el as HTMLElement).offsetWidth; // mulai ulang animasi
    el.classList.add("tl-flash");
    window.setTimeout(() => el.classList.remove("tl-flash"), 1900);
  }
  // Ganti bulan di kalender = hanya berpindah tab bulan (TIDAK menggulir — permintaan user, menggulir terasa mengganggu).
  function jumpToMonth(m: number) {
    setCal({ year: selected, month: m, day: null });
  }
  // Klik tanggal: menggulir ke catatannya HANYA bila tanggal itu bertanda (punya catatan); tanggal kosong cukup dipilih.
  function jumpToDay(iso: string) {
    setCal({ year: selected, month: Number(iso.slice(5, 7)), day: iso });
    const el = notesRef.current?.querySelector(`[data-tl-date="${iso}"]`);
    if (!el) return;
    lock.current = Date.now() + 1100;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    flash(el);
  }

  useEffect(() => {
    const root = notesRef.current;
    const heads = root?.querySelectorAll("[data-tl-month]");
    if (!root || !heads || heads.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (Date.now() < lock.current) return;
        const hit = entries.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (!hit) return;
        const m = Number((hit.target as HTMLElement).dataset.tlMonth);
        setCal((c) => (c.year === selected && c.month === m ? c : { year: selected, month: m, day: null }));
      },
      { rootMargin: "-70px 0px -70% 0px" },
    );
    heads.forEach((h) => io.observe(h));
    return () => io.disconnect();
  }, [selected, record]);

  return (
    <div>
      {/* judul bagian + subjudul (petunjuk) di atas legenda & garis tahun */}
      <h2 className="type-section text-center font-display"><T k="timeline.section" /></h2>
      <p className="text-center text-xs italic text-umber mt-1 mb-3"><T k="timeline.hint" /></p>

      {/* Legenda simbol */}
      <ul className="flex flex-wrap justify-center gap-x-5 gap-y-1 text-xs text-umber mb-1">
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 rounded-full border bg-brass border-ink" />
          <T k="timeline.legend.entry" />
        </li>
        <li className="flex items-center gap-1.5">
          <span aria-hidden className="inline-block size-2.5 rounded-full border bg-paper border-brass" />
          <T k="timeline.legend.plan" />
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

      {/* Ringkasan lipat tepat di bawah legenda: Planning (ke depan) · Event (ke belakang) */}
      <TimelineGlance years={years} onView={onView} />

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
              const color = has(year) ? "bg-brass border-ink" : hasPlan(year) ? "bg-paper border-brass" : "bg-fog border-umber/50";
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
      <div ref={notesRef} className="rule-thin mt-2 pt-8">
        {/* pojok kanan: "+ Tambah pencapaian" (mode admin saja, diisi TimelinePage) */}
        {addSlot && <div className="mb-4">{addSlot(selected)}</div>}

        {/* TAHUN yang dipilih: besar di tengah, DI ATAS bagian "What Has Been Lived", dipisah pembatas */}
        <header className="text-center">
          <div className="flex items-center justify-center gap-5 sm:gap-10">
            <YearStep dir={-1} disabled={selectedIdx <= 0} onStep={(d) => select(selectedIdx + d)} />
            <h3 className="type-year min-w-[4.5ch] font-display tabular-nums">{selected}</h3>
            <YearStep dir={1} disabled={selectedIdx >= n - 1} onStep={(d) => select(selectedIdx + d)} />
          </div>
          <div className="rule-double mt-3 mx-auto max-w-xs" />
        </header>

        {/* KALENDER tepat di bawah tahun: Tahun → Kalender (bulan, tanggal; Masehi + Hijriah) → Timeline */}
        <TimelineCalendar year={selected} entries={record?.entries ?? []} month={calMonth} day={calDay} onMonth={jumpToMonth} onDay={jumpToDay} />
        <Divider className="my-10" />

        {/* ATAS: yang sudah dijalani (Canon Event · Achievement) */}
        <PartHead title="tl.lived" tagline="tl.past" kinds={["canon", "achievement"]} />
        {has(selected) && record ? (
          <Timeline years={[record]} only="lived" showYear={false} onView={onView} onEdit={onEdit} />
        ) : (
          <p className="text-center italic text-umber"><T k="timeline.noyear" /></p>
        )}

        {/* PEMBATAS masa kini: dari masa lalu menuju masa depan */}
        <Divider className="my-14" />

        {/* BAWAH: yang akan datang (Planning) */}
        <PartHead title="tl.future" tagline="tl.futureLine" kinds={["planning"]} />
        {hasPlan(selected) && record ? (
          <Timeline years={[record]} only="planning" showYear={false} onView={onView} onEdit={onEdit} />
        ) : (
          <p className="text-center italic text-umber"><T k="tl.noplans" /></p>
        )}
      </div>
    </div>
  );
}


/** Tombol ‹ / › di samping tahun: klik = 1 tahun; TAHAN = berjalan cepat (setelah jeda singkat, 1 tahun tiap ±90 ms). */
function YearStep({ dir, disabled, onStep }: { dir: 1 | -1; disabled: boolean; onStep: (d: 1 | -1) => void }) {
  const { lang } = useLang();
  const timer = useRef<number | null>(null);
  const stop = () => {
    if (timer.current != null) window.clearTimeout(timer.current);
    timer.current = null;
  };
  // satu-satunya langkah berulang memakai ref terbaru supaya tidak terjebak state lama
  const step = useRef(onStep);
  useEffect(() => {
    step.current = onStep;
  });
  useEffect(() => stop, []);
  const loop = () => {
    step.current(dir);
    timer.current = window.setTimeout(loop, 90);
  };
  return (
    <button
      type="button"
      disabled={disabled}
      aria-label={DICT[lang][dir < 0 ? "tl.prevYear" : "tl.nextYear"]}
      title={DICT[lang][dir < 0 ? "tl.prevYear" : "tl.nextYear"]}
      onPointerDown={(e) => {
        if (disabled || e.button !== 0) return;
        step.current(dir);
        stop();
        timer.current = window.setTimeout(loop, 380); // jeda sebelum mode cepat
      }}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onClick={(e) => {
        if (e.detail === 0 && !disabled) step.current(dir); // Enter / Spasi (keyboard); klik mouse sudah ditangani pointerdown
      }}
      className="text-btn shrink-0 !p-1 font-display !text-3xl !tracking-normal leading-none touch-manipulation select-none hover:!no-underline"
    >
      <span aria-hidden>{dir < 0 ? "‹" : "›"}</span>
    </button>
  );
}

/** Pembatas elegan: garis gradasi brass yang menguat ke tengah + ornamen ◆ ❦ ◆ (+ keterangan kecil bila ada). */
function Divider({ className = "", caption }: { className?: string; caption?: DictKey }) {
  return (
    <div role="separator" className={`flex flex-col items-center gap-3 ${className}`}>
      <div className="flex w-full items-center gap-4">
        <span aria-hidden className="h-px flex-1 bg-gradient-to-r from-transparent via-brass/50 to-brass" />
        <span aria-hidden className="flex items-center gap-2 text-brass">
          <span className="text-[0.5rem]">◆</span>
          <span className="font-display text-xl leading-none">❦</span>
          <span className="text-[0.5rem]">◆</span>
        </span>
        <span aria-hidden className="h-px flex-1 bg-gradient-to-l from-transparent via-brass/50 to-brass" />
      </div>
      {caption && <p className="text-[0.65rem] uppercase tracking-[0.3em] text-umber"><T k={caption} /></p>}
    </div>
  );
}

/** Kepala satu bagian: judul + baris waktu (Past / Future) + keterangan tiap jenis catatan di bagian itu. */
function PartHead({ title, tagline, kinds }: { title: DictKey; tagline: DictKey; kinds: ("canon" | "achievement" | "planning")[] }) {
  return (
    <div className="mb-8 text-center">
      <p className="kicker tracking-[0.3em]"><T k={title} /></p>
      <p className="mt-1 text-xs italic text-umber"><T k={tagline} /></p>
      <ul className="mt-3 flex flex-wrap justify-center gap-x-6 gap-y-2 text-xs text-olive">
        {kinds.map((id) => {
          const k = KINDS.find((x) => x.id === id)!;
          return (
            <li key={id} className="flex items-center gap-2">
              <span
                className={`border px-1.5 py-0.5 text-[0.6rem] uppercase tracking-[0.14em] leading-none ${
                  id === "canon" ? "border-ink bg-ink text-paper" : id === "planning" ? "border-dashed border-brass text-brass" : "border-brass text-brass"
                }`}
              >
                <L v={k.name} />
              </span>
              <em><L v={k.tagline} /></em>
            </li>
          );
        })}
      </ul>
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