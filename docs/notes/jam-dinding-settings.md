# Jam dinding — pengaturan (model, roda gigi, piringan, jarum, Jam ke 2)

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

## Jam Dinding di Settings
- Panel "Jam Dinding" (setelah Display): warna Piringan & roda gigi / Jarum jam / Jarum menit / Jarum detik (`src/lib/clock-settings.ts`,
  localStorage `clock-settings`, CSS var `--clock-face|hour|minute|second` di <html>, bawaan brass; nilai lama `hands` → ketiga jarum;
  poros tengah ikut warna jarum detik). Pemilih: `ClockColorPicker.tsx` = HANYA palet website
  (sama dengan halaman Kredit; permintaan user supaya ringkas) + kolom hex (#rgb/#rrggbb) + input color bawaan.
  Ornamen sudut TIDAK ikut (tetap brass).
- Sakelar on/off (komponen `Toggle` di SettingsPage, tuas kuningan role=switch): Display → ornamen sudut (`ornaments`), Jam Dinding →
  tampilkan jam (`bigben-store` hidden, sama dengan klik jam masthead) & bingkai ornamen (`frame`). `ornaments`/`frame` di display-settings.ts.
- Detak jam tiap detik: `clockTick` di sound-settings (bawaan MATI; gaya = TICK_STYLES, pitch, volume) → `clockTick()` chime.ts dipanggil
  BackgroundClock tiap detik. Dentang menit 00 = panel Bel Jam (gaya pendulum/menara/kotak musik).

## Isi piringan jam dinding (Settings → Jam Dinding, di bawah pilihan model)
- `src/lib/dial-fill.ts` (prefStore "dial-fill", ikut "Kembalikan ke bawaan"): `color` (null = `var(--color-paper)`, ikut Kertas & Tulisan) + `opacity` (null = bawaan model: 0,4 untuk
  classic/minimal/arabic seperti dulu, 0 untuk astro yang garis saja). Berlaku untuk SEMUA model: `dialFillFor(model, setelan)` → lingkaran isi di BackgroundClock (r = R_OUT) dan
  di AstroDial (prop `fill`, r = R_RING). URUTAN LAPISAN (permintaan user), bawah → atas: roda gigi → ISI PIRINGAN → cincin/garis → angka → jarum (isi semi-transparan menyelubungi roda gigi). Slider menampilkan nilai efektif; tombol "Isi bawaan" mengembalikan keduanya ke null.

## Roda gigi jam dinding (Settings → Grafis → panel "Roda Gigi")
- `src/lib/gear-settings.ts` (prefStore "gear-settings", ikut "Kembalikan ke bawaan"): `on` (bawaan nyala), `color` (null = ikut warna piringan; tombol "Ikuti warna piringan"), `opacity`
  (semua roda, bawaan 1) dan `lum` = LUMINOSITAS PER RODA (−1…+1, bawaan 0: gelap ↔ terang; dicampur putih/hitam lewat `color-mix` di `gearTone()`, dipasang sebagai `color` tiap <Gear>). Berlaku untuk SEMUA model jam (classic, minimal, arabic, astro): `gearsEl` di
  BackgroundClock dipasang di tempat lamanya untuk classic/arabic/minimal, dan diteruskan sebagai `children` ke `AstroDial` (digambar paling belakang). Tanpa warna pilihan → `var(--clock-face)`.
- `GEARS` di BackgroundClock.tsx: roda `center` = roda BESAR di tengah (87 gigi, ujung gigi 354 → celah 6 dari lingkaran dalam R_IN = 360; cincin tipis; jari-jari HARUS sampai ke lubang cincin: `holeFactor()` dipakai gearPath dan panjang jari-jari), berputar seperti jarum detik (6°/detik, melangkah) —
  digambar paling belakang; A/D (jam) · C/F (menit) · B/E (detik). LAPISAN (permintaan user), bawah → atas: roda besar tengah → roda jam (A,D) → roda menit (C,F) → roda detik (B,E); `GEARS_BY_LAYER` mengurutkan, bukan urutan array. Id roda = `GEAR_IDS` (urut tampil di Settings). Warna & opacity semua roda diterapkan pada grup (opacity grup → tumpang-tindih tidak
  menggelap dua kali); luminositas per roda = `gearTone(warnaDasar, lum)`. Roda baru = entri GEARS + GEAR_IDS + kunci kamus `settings.gears.name.<id>`.

## Model jam dinding (Settings → Jam Dinding, paling atas)
- `src/lib/clock-model.ts` (prefStore "clock-model"): `CLOCK_MODELS` = daftar model (id, `ready`, kunci kamus nama/keterangan). Siap: `classic` (bawaan), `minimal`
  (cincin polos + garis jam + jarum sederhana), `arabic` (klasik dengan angka Arab-Indik, tegak), `astro` (`AstroDial.tsx`: Orloj Praha, GAMBAR SENDIRI, gaya klasik dipertahankan — cincin 24 jam berangka Romawi [XII atas = tengah hari WIB] + angka jam klasik 12 jam (Romawi IIII, melingkar di antara cincin zodiak dan garis menit, `R_NUM`); cakram astrolab
  (langit siang, pita fajar/senja nuansa tipis, lingkaran malam eksentrik, ORTVS/OCCASVS, lingkaran tropis, berkas "jam Babilonia"); cincin zodiak EKSENTRIK berlambang ♈–♓ berputar
  sidereal; tangan Matahari (= penunjuk 24 jam) & Bulan (fase nyata) berporos di pusat cakram, ujungnya = perpotongan arah tangan dengan lingkaran ekliptika (panjang berubah seperti
  aslinya, tanda zodiak di bawahnya selalu benar); jarum JAM pendek berbentuk tombak (jam hybrid, permintaan user: menunjuk angka Romawi 12 jam; tangan Matahari tetap 24 jam) + jarum menit Breguet & detik klasik. Rumus Meeus ringkas, akurasi ≈ 1°. Lambang zodiak = Unicode + U+FE0E dengan font simbol sistem). TANPA ISIAN WARNA (permintaan user: "kosong aja, garis hitam doang"): cakram/cincin/langit/malam hanya garis; semua garis & teks = tinta `#2c2b21` (`INK`; `PARCH` `#ebdfc4` hanya boss tengah);
  hanya jarum (menit, detik, tangan Matahari/Bulan) yang tetap mengikuti warna jam di Settings. Placeholder (`ready: false`, tampil pudar "Segera hadir",
  belum bisa dipilih): `skeleton`, `sundial`. Dipakai `BackgroundClock.tsx` (`model`/`minimal`/`numerals`); warna jam (clock-settings) berlaku untuk semua model;
  ikut "Kembalikan ke bawaan". Model baru = entri CLOCK_MODELS + 10 teks kamus (nama & keterangan, 5 bahasa) + gambar variannya + `ready: true`.

## Gerak jarum (Settings → Jam Dinding)
- `src/lib/hand-motion.ts` (prefStore "hand-motion", ikut "Kembalikan ke bawaan"): `tick` (bawaan, melangkah tiap detik) | `sweep` (mengalir seperti jam mekanik: CSS transition linear 1 dtk
  lewat `HandRot.tsx`, sudut TAK dibatasi dari `handAngles()` supaya tidak berputar balik di XII; roda gigi ikut linear). `setHandMotion()` menyalakan/mematikan `clockTick.enabled` otomatis
  (permintaan user: sweep → suara detak mati, tick → nyala lagi); BackgroundClock juga tidak memanggil `clockTick()` saat sweep. Berlaku untuk semua model jam.

## Gambar piringan (Settings → Jam Dinding, paling atas setelah model & gerak jarum)
- `src/lib/dial-image.ts` (berkas: IndexedDB "dial-image" lewat `src/lib/image-store.ts` = pabrik penyimpanan gambar yang juga dipakai `bg-image.ts`; ≤ 1600 px WebP, TIDAK pernah diunggah)
  + setelan prefStore "dial-image-settings" (`on`, `opacity` bawaan 0,5, `filter` = daftar BG_FILTERS/FILTER_CSS yang sama dengan gambar latar). Komponen `DialImage` (`r`): `<image>` dipotong bulat
  (clipPath), `preserveAspectRatio slice`; dipasang di BackgroundClock (r = R_OUT) & AstroDial (r = R_RING) tepat SESUDAH isi piringan, SEBELUM cincin/angka/jarum. Pemilih: `DialImagePicker` di SettingsPage.
  "Kembalikan semua ke bawaan" juga menghapus gambar piringan.

## Jarum tata surya (Settings → Jam Dinding, sakelar + lapisan)
- `src/components/SolarIndicator.tsx` + `src/lib/solar-indicator.ts` (prefStore "solar-indicator": `on` bawaan MATI, `layer`; ikut "Kembalikan ke bawaan"). Berlaku di SEMUA model jam.
  Matahari (SVG sendiri) di poros → jarum berujung Bumi menunjuk posisi orbit sebenarnya (bujur Bumi = bujur Matahari + 180°, 1 putaran/tahun, SEARAH jarum jam (permintaan user; orbit asli sebenarnya berlawanan); XII ≈ 15 Januari (`FRAME` = 245°), jadi 20 Nov = jam 10 lewat sedikit, lalu maju ke XI, XII (~15 Jan); rumus ringkas ≈ 1°) →
  dari Bumi jarum tipis ke Bulan (bujur Bulan geosentris, 1 putaran/bulan). Lapisan bawah → atas: `bottom` (paling bawah, di belakang roda gigi) < `between` (di atas cakram, di bawah
  penunjuk Matahari/Bulan jam Astronomi) < `under` (bawaan; di atas penunjuk astronomi, tepat di bawah jarum utama). Selain model astro, between = under. Slot dirender lewat prop `solarBottom/Between/Under` di AstroDial.

## Jam ke 2 (Settings → Jam Dinding, sakelar + isi)
- `src/components/SecondClock.tsx` + `src/lib/second-clock.ts` (prefStore "second-clock": `on` bawaan MATI, `fill` hex bawaan Parchment #ebdfc4, `fillOpacity` bawaan 0,7; ikut
  "Kembalikan ke bawaan"): jam digital WIB (jj : mm : dd) di tengah layar. Lapisan fixed z-0 dipasang SESUDAH `BackgroundClock` di App.tsx → di atas jam dinding besar, tetap di
  bawah lembar koran (tembus lewat kertas; penuh di mode mata). Huruf = `font-masthead` (blackletter UnifrakturMaguntia, sama dengan judul; angkanya memang polos di font itu).
- Bingkai BERORNAMEN gambar sendiri (hanya garis): garis luar tebal, pita tick, baris manik-manik, garis dalam, siku sulur+daun di 4 sudut (`Corner`), belah ketupat tengah sisi
  atas/bawah, manik tengah sisi kiri/kanan; warna garis = piringan jam. ISI bingkai = `fill` + `fillOpacity` (Settings: pemilih warna `ClockColorPicker` + slider; opacity 0 = kosong).
  Jam/menit/detik = warna jarum masing-masing. Waktu dari `useServerNow()`.
- POSISI: titik tengah (X,Y) HARUS sama dengan jam dinding besar — keduanya `left/top 50%` + translate −50% + `margin-top: 1.75rem` (kompensasi navbar, lihat `.bg-clock-face` di globals.css). Ubah offset di satu tempat → ubah di keduanya.
