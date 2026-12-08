import { asset } from "@/lib/asset";
import { useEffect, useMemo, useState } from "react";
import { useParams } from "react-router";
import { Link } from "@/components/SiteLink";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { getSurah, getSurahs, type Surah } from "@/lib/content";
import { DICT } from "@/lib/i18n";
import { greetOnce, playBismillah, stopBismillah, useBismillahPlaying } from "@/lib/bismillah";
import { usePageTitle } from "@/lib/meta";
import {
  ayahsRead,
  isAyahRead,
  isComplete,
  khatam,
  setSurah,
  surahsDone,
  toggleAyah,
  totalAyahsRead,
  TOTAL_AYAHS,
  TOTAL_SURAHS,
  useQuranProgress,
} from "@/lib/quran-progress";
import NotFoundPage from "@/pages/NotFoundPage";

// /quran (daftar 114 surat) dan /quran/:n (satu surat) — dibuka dari tombol di widget Waktu Sholat.
// Daftar surat = content/quran-surahs.json (masuk bundle); teks ayat = public/quran/<n>.json, diambil di browser
// supaya bundle tetap kecil dan render server = client (hidrasi). Dibuat oleh scripts/fetch-quran.mjs (sumber: Tanzil).

type SurahText = { a: string[]; en: string[]; id: string[] };

const arNum = (n: number) => String(n).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
const BASMALA = "بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

// Tombol dengar Basmalah (Syekh Mishary Rashid Alafasy): putar ulang / hentikan.
function BismillahButton() {
  const { lang } = useLang();
  const playing = useBismillahPlaying();
  return (
    <button
      type="button"
      onClick={() => (playing ? stopBismillah() : void playBismillah().catch(() => {}))}
      aria-pressed={playing}
      aria-label={DICT[lang]["quran.bismillahPlay"]}
      title={DICT[lang]["quran.bismillahPlay"]}
      className={`inline-flex items-center gap-3 border border-ink/60 px-4 py-1.5 transition-colors ${playing ? "bg-ink text-paper" : "hover:bg-brass/10"}`}
    >
      <span aria-hidden className="text-xs">{playing ? "■" : "▶"}</span>
      <span lang="ar" dir="rtl" className="font-arabic text-2xl leading-[2] pt-1">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span>
    </button>
  );
}

function Bar({ value, total, label }: { value: number; total: number; label: string }) {
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={total}
      aria-valuenow={value}
      className="h-1.5 bg-fog/60 border border-ink/20"
    >
      <div className="h-full bg-brass" style={{ width: `${(value / total) * 100}%` }} />
    </div>
  );
}

// Panel progres di /quran: bar ayat, surat selesai, jumlah khatam, tombol Khatam (aktif hanya bila semua ayat sudah dibaca).
function KhatamPanel() {
  const { lang } = useLang();
  const t = DICT[lang];
  const p = useQuranProgress();
  const read = totalAyahsRead(p);
  const ready = isComplete(p);
  const onKhatam = () => {
    if (ready && window.confirm(t["quran.khatamConfirm"])) khatam();
  };
  return (
    <section className="max-w-xl mx-auto mb-8 border border-ink p-3 bg-paper shadow-[3px_3px_0_var(--color-fog)]">
      <Bar value={read} total={TOTAL_AYAHS} label={t["quran.versesRead"]} />
      <p className="mt-1.5 flex flex-wrap justify-between gap-x-4 text-[0.7rem] uppercase tracking-[0.12em] text-umber tabular-nums">
        <span>
          {read.toLocaleString("en-US")} / {TOTAL_AYAHS.toLocaleString("en-US")} {t["quran.versesRead"]}
        </span>
        <span>
          {surahsDone(p)} / {TOTAL_SURAHS} {t["quran.surahsRead"]}
        </span>
        <span className="text-brass">
          {t["quran.khatamDone"]}: {p.khatam} {t["quran.times"]}
        </span>
      </p>
      <div className="mt-3 flex flex-col items-center gap-1.5">
        <button
          type="button"
          disabled={!ready}
          onClick={onKhatam}
          className="border border-ink px-6 py-1.5 font-display font-bold tracking-wider transition-colors enabled:bg-ink enabled:text-paper enabled:hover:bg-brass enabled:hover:border-brass disabled:cursor-not-allowed disabled:opacity-40"
        >
          {t["quran.khatam"]}
        </button>
        {!ready && <p className="text-center text-xs italic text-umber">{t["quran.khatamHint"]}</p>}
      </div>
    </section>
  );
}

export default function QuranPage() {
  const { n } = useParams();
  useEffect(greetOnce, []); // Basmalah dibacakan saat pertama kali masuk (sekali per pembukaan website)
  if (n === undefined) return <SurahIndex />;
  const surah = getSurah(n);
  return surah ? <SurahView key={surah.n} surah={surah} /> : <NotFoundPage />;
}

function SurahIndex() {
  usePageTitle("Qur’an");
  const { lang } = useLang();
  const t = DICT[lang];
  const [q, setQ] = useState("");
  const all = getSurahs();
  const progress = useQuranProgress();
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    if (!s) return all;
    return all.filter((x) => String(x.n) === s || x.name.toLowerCase().includes(s) || x.meaning.toLowerCase().includes(s) || x.ar.includes(s));
  }, [q, all]);
  return (
    <article>
      <header className="text-center mb-8">
        <p className="kicker">
          <T k="quran.kicker" />
        </p>
        <h1 className="type-page-title font-display mt-2">
          <T k="quran.title" />
        </h1>
        <p lang="ar" dir="rtl" className="font-arabic text-3xl text-brass mt-1">
          القرآن الكريم
        </p>
        <p className="italic text-olive mt-3 max-w-2xl mx-auto leading-relaxed">
          <T k="quran.intro" />
        </p>
        <div className="mt-4">
          <BismillahButton />
        </div>
        <div className="rule-double mt-6" />
      </header>

      <KhatamPanel />

      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t["quran.filter"]}
        aria-label={t["quran.filter"]}
        className="block w-full max-w-md mx-auto mb-8 border border-ink bg-transparent px-3 py-2 text-center font-body placeholder:italic placeholder:text-umber/70 focus:outline-none focus:bg-brass/10"
      />

      {list.length === 0 ? (
        <p className="text-center italic text-umber">
          <T k="quran.none" />
        </p>
      ) : (
        <ol className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((s) => (
            <li key={s.n} className="border-b border-fog">
              <Link to={`/quran/${s.n}`} className="flex items-center gap-3 py-2.5 no-underline text-ink hover:bg-brass/10 px-1">
                <span className="w-8 shrink-0 text-right font-display font-bold text-brass tabular-nums">{s.n}</span>
                <span className="min-w-0 flex-1">
                  <span className="block font-display font-bold leading-tight">{s.name}</span>
                  <span className="block text-xs italic text-umber">
                    {s.meaning} · {s.ayahs} <T k="quran.verses" />
                  </span>
                </span>
                {ayahsRead(progress, s.n) === s.ayahs ? (
                  <span aria-hidden className="grid size-5 place-items-center rounded-full bg-brass text-[0.7rem] text-paper">✓</span>
                ) : ayahsRead(progress, s.n) > 0 ? (
                  <span className="text-[0.65rem] tabular-nums text-brass">
                    {ayahsRead(progress, s.n)}/{s.ayahs}
                  </span>
                ) : null}
                <span lang="ar" dir="rtl" className="font-arabic text-xl text-ink">
                  {s.ar}
                </span>
              </Link>
            </li>
          ))}
        </ol>
      )}

      <p className="mt-10 text-xs italic text-umber leading-relaxed max-w-2xl mx-auto text-center">
        <T k="quran.source" />
      </p>
    </article>
  );
}

function SurahView({ surah }: { surah: Surah }) {
  usePageTitle(`Qur’an: ${surah.name}`);
  const { lang } = useLang();
  const t = DICT[lang];
  const progress = useQuranProgress();
  const doneCount = ayahsRead(progress, surah.n);
  const [text, setText] = useState<SurahText | null>(null);
  const [failed, setFailed] = useState(false);
  // terjemahan: bawaan mengikuti bahasa situs (ID → Indonesia, lainnya → Inggris); pembaca bisa mengubah
  const [override, setOverride] = useState<{ en: boolean; id: boolean } | null>(null);
  const show = override ?? { en: lang !== "id", id: lang === "id" };

  useEffect(() => {
    let live = true;
    fetch(asset(`/quran/${surah.n}.json`))
      .then((r) => (r.ok ? (r.json() as Promise<SurahText>) : Promise.reject(new Error(String(r.status)))))
      .then((d) => live && setText(d))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [surah.n]);

  const prev = getSurah(surah.n - 1);
  const next = getSurah(surah.n + 1);
  const toggle = (k: "en" | "id") => setOverride({ ...show, [k]: !show[k] });

  return (
    <article>
      <header className="text-center mb-8">
        <p className="kicker">
          <Link to="/quran" className="no-underline hover:underline">
            ← <T k="quran.all" />
          </Link>
        </p>
        <p lang="ar" dir="rtl" className="font-arabic text-[clamp(2.75rem,12vw,4.5rem)] leading-[1.8] mt-2 text-ink">
          سُورَةُ {surah.ar}
        </p>
        <h1 className="type-surah-title font-display mt-1">
          {surah.n}. {surah.name}
        </h1>
        <p className="italic text-olive mt-1">
          {surah.meaning} · {surah.ayahs} <T k="quran.verses" /> · {surah.place === "Makkiyah" ? t["quran.meccan"] : t["quran.medinan"]}
        </p>
        <div className="rule-double mt-5" />

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-sm">
          <span className="kicker !mb-0">
            <T k="quran.tr" />
          </span>
          {(["en", "id"] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={show[k]}
              onClick={() => toggle(k)}
              className={`border border-ink px-3 py-0.5 font-display font-bold tracking-wider transition-colors ${
                show[k] ? "bg-ink text-paper" : "hover:bg-brass/10"
              }`}
            >
              {k.toUpperCase()}
            </button>
          ))}
        </div>

        <div className="mt-5 max-w-sm mx-auto">
          <Bar value={doneCount} total={surah.ayahs} label={t["quran.versesRead"]} />
          <p className="mt-1 flex items-center justify-between gap-3 text-[0.7rem] uppercase tracking-[0.12em] text-umber tabular-nums">
            <span>
              {doneCount} / {surah.ayahs} {t["quran.versesRead"]}
            </span>
            <button
              type="button"
              onClick={() => setSurah(surah.n, doneCount !== surah.ayahs)}
              className="border border-ink/60 px-2 py-0.5 normal-case tracking-normal hover:bg-brass/10"
            >
              {doneCount === surah.ayahs ? t["quran.clearAll"] : t["quran.markAll"]}
            </button>
          </p>
        </div>
      </header>

      {surah.n !== 1 && surah.n !== 9 && (
        <p lang="ar" dir="rtl" className="font-arabic text-center text-3xl sm:text-4xl text-brass mb-8 leading-loose">
          {BASMALA}
        </p>
      )}

      {failed ? (
        <p className="text-center italic text-umber">
          <T k="quran.error" />
        </p>
      ) : !text ? (
        <p className="text-center italic text-umber">
          <T k="quran.loading" />
        </p>
      ) : (
        <ol className="max-w-3xl mx-auto">
          {text.a.map((ar, i) => (
            <li key={i} id={`v${i + 1}`} className="border-b border-fog py-4">
              <div className="flex items-start gap-3" dir="rtl" lang="ar">
                <button
                  type="button"
                  aria-pressed={isAyahRead(progress, surah.n, i + 1)}
                  aria-label={`${t["quran.markRead"]}: ${i + 1}`}
                  title={t["quran.markRead"]}
                  onClick={() => toggleAyah(surah.n, i + 1)}
                  className={`mt-3 grid size-6 shrink-0 place-items-center rounded-full border text-xs transition-colors ${
                    isAyahRead(progress, surah.n, i + 1) ? "border-brass bg-brass text-paper" : "border-ink/40 text-transparent hover:border-brass hover:text-brass/60"
                  }`}
                >
                  ✓
                </button>
                <p className="flex-1 font-arabic text-[1.65rem] sm:text-3xl leading-[2.3] text-ink">
                  {ar}
                  <span className="mx-2 text-brass whitespace-nowrap">﴿{arNum(i + 1)}﴾</span>
                </p>
              </div>
              {show.en && (
                <p lang="en" className="mt-2 leading-relaxed">
                  <span className="mr-1.5 font-display text-xs font-bold text-brass tabular-nums">{i + 1}</span>
                  {text.en[i]}
                </p>
              )}
              {show.id && (
                <p lang="id" className={`${show.en ? "mt-1.5 italic text-olive" : "mt-2"} leading-relaxed`}>
                  <span className="mr-1.5 font-display text-xs font-bold text-brass tabular-nums">{i + 1}</span>
                  {text.id[i]}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}

      <nav className="mt-10 flex items-center justify-between gap-4 text-sm">
        {prev ? (
          <Link to={`/quran/${prev.n}`} className="no-underline hover:underline">
            ← <T k="quran.prev" />: <span className="font-display font-bold">{prev.name}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link to={`/quran/${next.n}`} className="no-underline hover:underline text-right">
            <T k="quran.next" />: <span className="font-display font-bold">{next.name}</span> →
          </Link>
        ) : (
          <span />
        )}
      </nav>

      <p className="mt-8 text-xs italic text-umber leading-relaxed max-w-2xl mx-auto text-center">
        <T k="quran.source" />
      </p>
    </article>
  );
}
