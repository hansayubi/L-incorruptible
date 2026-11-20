import type { ReactNode } from "react";
import { T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { arDate, toHijri } from "@/lib/hijri";
import { DICT, LANG_HTML, type DictKey } from "@/lib/i18n";
import { CIANJUR, OBLIGATORY, PRAYER_ORDER, prayerTimes, wibHm, type PrayerKey } from "@/lib/prayer";
import { useServerNow, wibDate } from "@/lib/server-time";

// Widget "Waktu Sholat" (kertas kecil ketiga di margin halaman depan): jadwal hari ini untuk Cianjur (src/lib/prayer.ts,
// kriteria Kemenag RI, dikalibrasi ke jadwal resmi), sholat wajib berikutnya + hitung mundur langsung, waktu yang sudah
// lewat dipudarkan. Hari Jumat: Dzuhur ditulis Jumat. Sesudah Isya → Subuh besok.

const DAY = 86_400_000;
const NAME: Record<PrayerKey, DictKey> = {
  imsak: "prayer.imsak",
  fajr: "prayer.fajr",
  sunrise: "prayer.sunrise",
  dhuha: "prayer.dhuha",
  dhuhr: "prayer.dhuhr",
  asr: "prayer.asr",
  maghrib: "prayer.maghrib",
  isha: "prayer.isha",
};
const AR: Record<PrayerKey, string> = {
  imsak: "الإِمْسَاك",
  fajr: "الفَجْر",
  sunrise: "الشُّرُوق",
  dhuha: "الضُّحَى",
  dhuhr: "الظُّهْر",
  asr: "العَصْر",
  maghrib: "المَغْرِب",
  isha: "العِشَاء",
};

function hms(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${String(Math.floor(s / 3600)).padStart(2, "0")}:${String(Math.floor((s % 3600) / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

export function PrayerTimesCard({ Card }: { Card: (p: { kicker: DictKey; title: DictKey; titleTo?: string; children: ReactNode }) => ReactNode }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const now = useServerNow();

  let body: ReactNode = <p className="text-sm italic text-umber">…</p>;
  if (now != null) {
    const w = wibDate(now);
    const today = Date.UTC(w.y, w.m, w.d);
    const friday = new Date(today).getUTCDay() === 5;
    const times = prayerTimes(today);
    const tomorrow = prayerTimes(today + DAY);
    // sholat wajib berikutnya (sesudah Isya → Subuh besok)
    const nextKey = OBLIGATORY.find((k) => times[k] > now);
    const next = nextKey ? { key: nextKey, at: times[nextKey] } : { key: "fajr" as PrayerKey, at: tomorrow.fajr };
    const evening = now >= times.maghrib;
    const nameOf = (k: PrayerKey) => (k === "dhuhr" && friday ? t["prayer.jumuah"] : t[NAME[k]]);
    const arOf = (k: PrayerKey) => (k === "dhuhr" && friday ? "الجُمُعَة" : AR[k]);
    const dateFmt = new Intl.DateTimeFormat(LANG_HTML[lang] === "en" ? "en-GB" : LANG_HTML[lang], {
      timeZone: "UTC",
      weekday: "long",
      day: "numeric",
      month: "long",
    });

    body = (
      <div className="text-sm">
        <p className="text-center">
          <span className="block text-[0.62rem] uppercase tracking-[0.14em] text-umber">
            {CIANJUR.name} · {dateFmt.format(today)}
          </span>
          <span lang="ar" dir="rtl" className="block font-arabic text-base text-ink">
            {arDate(toHijri(evening ? today + DAY : today))}
          </span>
        </p>

        {/* sholat berikutnya */}
        <div className="mt-2 border-y-[3px] border-double border-ink py-[0.2rem] text-center">
          <p className="kicker !text-[0.6rem]">
            <T k="prayer.next" />
          </p>
          <p className="flex items-baseline justify-center gap-2">
            <span className="font-display font-black text-xl leading-tight">{nameOf(next.key)}</span>
            <span lang="ar" dir="rtl" className="font-arabic text-lg text-brass">
              {arOf(next.key)}
            </span>
          </p>
          <p className="tabular-nums">
            <span className="font-display font-bold text-lg">{wibHm(next.at)}</span>
            <span className="ml-2 text-umber">−{hms(next.at - now)}</span>
          </p>
        </div>

        {/* jadwal hari ini */}
        <table className="mt-1.5 w-full tabular-nums text-[0.82rem]">
          <tbody>
            {PRAYER_ORDER.map((k) => {
              const past = times[k] <= now;
              const isNext = !nextKey ? false : k === nextKey;
              const minor = !OBLIGATORY.includes(k);
              return (
                <tr
                  key={k}
                  className={`border-b border-fog ${isNext ? "bg-brass/10 font-bold" : ""} ${past ? "text-umber/55" : ""}`}
                >
                  <td className={`py-[0.2rem] pl-1 ${minor ? "italic text-[0.8rem]" : ""}`}>{nameOf(k)}</td>
                  <td lang="ar" dir="rtl" className="py-[0.2rem] text-right font-arabic text-[0.9rem] text-brass/90">
                    {arOf(k)}
                  </td>
                  <td className="py-[0.2rem] pr-1 text-right font-display">{wibHm(times[k])}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!nextKey && (
          <p className="mt-1.5 text-right text-[0.72rem] text-olive">
            <T k="prayer.tomorrowFajr" /> <span className="font-display font-bold tabular-nums">{wibHm(tomorrow.fajr)}</span>
          </p>
        )}
        <p className="mt-2 text-[0.6rem] italic leading-snug text-umber/80">
          <T k="prayer.source" />
        </p>
      </div>
    );
  }

  return (
    <Card kicker="prayer.kicker" title="prayer.title" titleTo="/quran">
      {body}
    </Card>
  );
}
