// Waktu sholat Cianjur (Jawa Barat), dihitung sendiri secara astronomis — tanpa layanan luar.
// Dipakai widget "Waktu Sholat" dan hitung mundur hari besar Islam (hari Hijriah dimulai saat maghrib).
//
// Rumus posisi matahari mengikuti PrayTimes.org (Hamid Zarrabi-Zadeh, LGPL). Kriteria Kemenag RI:
// Subuh = matahari 20° di bawah ufuk · Isya 18° · Ashar = bayangan 1× tinggi benda (Syafi'i) · Imsak = Subuh − 10 menit
// · Terbit & Maghrib = piringan matahari tepat di ufuk (0,833° + koreksi ketinggian tempat) · Dhuha = matahari 4,5° di atas
// ufuk. Tiap waktu diberi ihtiyath (waktu pengaman) seperti jadwal Kemenag, lalu dibulatkan ke menit terdekat.
// Dikalibrasi dengan jadwal Kemenag Kab. Cianjur yang dikutip media (lihat CALIBRATION di bawah).

// Ketinggian EFEKTIF 80 m (bukan ±450 m ketinggian kota): dikalibrasi supaya terbit & maghrib sama dengan jadwal Kemenag.
export const CIANJUR = { lat: -6.8172, lng: 107.1425, elevation: 80, name: "Cianjur" };

export type PrayerKey = "imsak" | "fajr" | "sunrise" | "dhuha" | "dhuhr" | "asr" | "maghrib" | "isha";
export const PRAYER_ORDER: PrayerKey[] = ["imsak", "fajr", "sunrise", "dhuha", "dhuhr", "asr", "maghrib", "isha"];
/** Waktu yang benar-benar sholat wajib (untuk "sholat berikutnya"). */
export const OBLIGATORY: PrayerKey[] = ["fajr", "dhuhr", "asr", "maghrib", "isha"];

/**
 * Ihtiyath (menit) per waktu, ditambahkan ke hasil astronomis sebelum dibulatkan ke menit.
 * Dicocokkan dengan jadwal Kemenag Kab. Cianjur 10 Maret 2026: Imsak 04.31 · Subuh 04.41 · Terbit 05.53 · Dhuha 06.20 ·
 * Dzuhur 12.05 · Ashar 15.10 · Maghrib 18.10 · Isya 19.18 (dan Maghrib 9 Maret 2026 = 18.11).
 */
const IHTIYATH: Record<PrayerKey, number> = { imsak: 2, fajr: 2, sunrise: -2, dhuha: 2, dhuhr: 3, asr: 2, maghrib: 2, isha: 2 };
// (hasil + ihtiyath lalu dibulatkan ke menit terdekat → 10 & 9 Maret 2026 cocok semua dengan jadwal Kemenag)

const rad = (d: number) => (d * Math.PI) / 180;
const deg = (r: number) => (r * 180) / Math.PI;
const fix = (a: number, b: number) => a - b * Math.floor(a / b);

/** Deklinasi matahari & persamaan waktu untuk tanggal Julian jd. */
function sun(jd: number) {
  const D = jd - 2451545.0;
  const g = fix(357.529 + 0.98560028 * D, 360);
  const q = fix(280.459 + 0.98564736 * D, 360);
  const L = fix(q + 1.915 * Math.sin(rad(g)) + 0.02 * Math.sin(rad(2 * g)), 360);
  const e = 23.439 - 0.00000036 * D;
  const RA = fix(deg(Math.atan2(Math.cos(rad(e)) * Math.sin(rad(L)), Math.cos(rad(L)))) / 15, 24);
  return { decl: deg(Math.asin(Math.sin(rad(e)) * Math.sin(rad(L)))), eqt: q / 15 - RA };
}

type Place = typeof CIANJUR;

/** Jam matahari lokal saat matahari berada `alt` derajat DI ATAS ufuk (negatif = di bawah); pagi bila `morning`. */
function altitudeTime(jd: number, place: Place, alt: number, morning: boolean, guess: number): number {
  let hours = guess;
  for (let i = 0; i < 2; i++) {
    const s = sun(jd + hours / 24);
    const noon = fix(12 - s.eqt, 24);
    const cosH =
      (Math.sin(rad(alt)) - Math.sin(rad(s.decl)) * Math.sin(rad(place.lat))) / (Math.cos(rad(s.decl)) * Math.cos(rad(place.lat)));
    const H = deg(Math.acos(Math.min(1, Math.max(-1, cosH)))) / 15;
    hours = morning ? noon - H : noon + H;
  }
  return hours;
}

const jdOf = (day: number, place: Place) => day / 86_400_000 + 2440587.5 - place.lng / 360;
/** Jam matahari lokal → ms epoch (tanggal `day` = tengah malam UTC dari tanggal WIB). */
const toEpoch = (day: number, hours: number, place: Place) => day + (hours - place.lng / 15) * 3_600_000;
/** Dibulatkan ke menit TERDEKAT (aturan yang cocok dengan jadwal Kemenag). */
const roundMin = (t: number) => Math.round(t / 60_000) * 60_000;

/** Semua waktu sholat (ms epoch, sudah dibulatkan ke menit) untuk tanggal `day` (tengah malam UTC dari tanggal WIB). */
export function prayerTimes(day: number, place: Place = CIANJUR): Record<PrayerKey, number> {
  const jd = jdOf(day, place);
  const horizon = -(0.833 + 0.0347 * Math.sqrt(place.elevation));
  const noonS = sun(jd + 0.5);
  const noon = fix(12 - noonS.eqt, 24);
  // Ashar: tinggi matahari saat bayangan = 1× tinggi benda + bayangan tengah hari
  const asrAlt = deg(Math.atan(1 / (1 + Math.tan(rad(Math.abs(place.lat - noonS.decl))))));
  const raw: Record<PrayerKey, number> = {
    fajr: altitudeTime(jd, place, -20, true, 5),
    imsak: 0,
    sunrise: altitudeTime(jd, place, horizon, true, 6),
    dhuha: altitudeTime(jd, place, 4.5, true, 6.5),
    dhuhr: noon,
    asr: altitudeTime(jd, place, asrAlt, false, 15),
    maghrib: altitudeTime(jd, place, horizon, false, 18),
    isha: altitudeTime(jd, place, -18, false, 19),
  };
  raw.imsak = raw.fajr - 10 / 60;
  const out = {} as Record<PrayerKey, number>;
  for (const k of PRAYER_ORDER) out[k] = roundMin(toEpoch(day, raw[k], place) + IHTIYATH[k] * 60_000);
  return out;
}

/** Waktu maghrib (ms epoch) di Cianjur untuk tanggal `day`. */
export function maghrib(day: number, place: Place = CIANJUR): number {
  return prayerTimes(day, place).maghrib;
}

/** "17:47" (WIB) */
export function wibHm(t: number): string {
  const d = new Date(t + 7 * 3_600_000);
  return `${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}`;
}
