# Settings, pengaturan suara, Cetak PNG

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

## Settings: 5 tab (`SettingsPage.tsx`, tab aktif di hash URL #display/#graphic/#audio/#access/#text)
- **Display**: mode warna (berwarna · B&W media · B&W seluruh · Sepia seluruh `sepia-all`), kepekatan kertas, ornamen sudut.
- **Grafis**: Gambar Latar (`src/lib/bg-image.ts` = IndexedDB "lincorruptible/files/bg-image", diperkecil ≤2560 px WebP di browser,
  TIDAK pernah diunggah) + `graphic-settings.ts` (tampil, opacity, blur, fit cover/contain/tile, filter none/sepia/bw/warm/cool/faded);
  Vignette global (on, kekuatan, jangkauan); Jam Dinding (tampil, bingkai, warna).
  Lapisan (`BackgroundLayers.tsx`): warna dasar body → `BackgroundImage` (fixed z-0, sebelum BackgroundClock; opacity menyatu ke warna
  dasar) → jam & ornamen → lembar koran → `Vignette` (fixed z-70, di atas navbar, pointer-events none).
- **Audio**: Detak Jam Dinding, Bel Jam, Detik Pomodoro. **Aksesibilitas** (`access-settings.ts` → html data-reduce-motion /
  data-contrast / data-underline). **Ukuran Teks**: `--text-scale` (0,8–1,5) → `html { font-size }` (semua rem ikut).
- Warna KERTAS & TULISAN (Display → panel "Kertas & Tulisan", `src/lib/paper-settings.ts`, null = palet bawaan): menimpa token `--color-paper` /
  `--color-ink` di <html>; kertas KECIL (`.paper-card`) punya warna sendiri `--card-color` (kosong = ikut paper); olive/umber diturunkan (color-mix ink+paper). Agar utilitas ikut berubah, warna di globals.css memakai `@theme`
  (BUKAN `@theme inline`) → bg-paper dll. = var(); blok font tetap inline. Jangan kembalikan warna ke inline.
- BAWAAN = pengaturan pilihan user (diambil dari profil jendela aplikasi, 19 Nov 2026): kertas 97%, ornamen sudut MATI, bingkai jam
  nyala; warna jam `CLOCK_DEFAULTS` (#605548 / jam #6f5c49 / menit #433628 / detik #271f16); bel menara pitch +9 tempo 0,6 gema ×2
  vol 130% reverb 100%; detik Pomodoro click 97%; detak jam dinding NYALA click pitch −12 vol 110% reverb 85% echo 18%; vignette nyala
  36% jangkauan 7%; teks 100%. Tombol "Kembalikan semua ke bawaan" (`resetAllSettings()`, `src/lib/reset-settings.ts`, konfirmasi;
  juga menghapus gambar latar). Mengubah bawaan = ubah konstanta bawaan di tiap store, bukan di sini.
- Store baru memakai `prefStore()` (`src/lib/pref-store.ts`). Sakelar = `Toggle` (label On/Off ikut bahasa: settings.on/off).

## Pengaturan suara (`/settings`)
- `src/pages/SettingsPage.tsx` (tautan di Footer, di samping Timeline). Per pengunjung, localStorage `sound-settings`
  (`src/lib/sound-settings.ts`: `useSoundSettings()`, `getSoundSettings()` untuk kode non-React, `sound.setBell/setTick/reset*`).
- Bel jam (jam dinding latar): sakelar nyala/mati (`bigben-store` muted); gaya `pendulum` (bawaan: chime rods + gong spiral + klik palu) | `tower` (lonceng menara) | `musicbox`;
  melodi Westminster on/off; pitch (semiton ±12), tempo (×0,6–1,6), panjang gema (×0,5–2), volume. Preset di `PRESETS` (chime.ts).
- Detik Pomodoro: `desk` (bawaan) | `pendulum` (tok kayu) | `click` (mekanis) | `soft`; pitch & volume. `previewTicks()` = 4 detak.
- Volume bel/detik 0–200% (slider max 2). Semua keluaran lewat `bus()` = DynamicsCompressor sebagai limiter (−2 dB, rasio 20)
  → keras tanpa clipping; detak diberi penguat dasar ×2,5. `ding()` Pomodoro tidak lewat bus.
- Reverb & echo (0–100%) untuk bel, detik Pomodoro, detik jam dinding (`Fx` di sound-settings): rantai efek per jenis di chime.ts
  (`fxChain`: kering + Convolver dengan impuls ruangan buatan 2,8 dtk + Delay berumpan balik → master → limiter). Bawaan 0.
- Contoh bel di Settings: tombol Putar berganti jadi Hentikan selama berbunyi → `stopBell()` (chime.ts, meredam semua `activeBells`).
- chime.ts membaca pengaturan SETIAP kali berbunyi (tanpa muat ulang). Tombol Putar pakai `ensureAudio()` (menunggu resume).
  `ding()` (bel pergantian sesi Pomodoro) tidak ikut pengaturan.

## Cetak Surat Kabar (PNG)
- Tombol di footer (`src/components/PrintButton.tsx`) mengunduh PNG seluruh isi halaman persis seperti di layar,
  TANPA navbar (atribut `data-snapshot-skip` di <header> Navbar) dan dipotong kiri-kanan pas kolom <main> (max-w-6xl + padding)
  lewat viewBox SVG — halaman tetap dirender selebar layar asli supaya layout tidak berubah.
  Nama file: `<Masthead>_Vol-I-No-III_<halaman>.png`.
- `src/lib/snapshot.ts` (tanpa library): salin DOM #root → dokumen XHTML berisi SEMUA CSS website apa adanya → `<foreignObject>` SVG
  → canvas → PNG. Jangan pakai html-to-image/html2canvas: keduanya menyalin style per elemen sehingga `::first-letter`
  (dropcap) hilang dan kolom koran meluber. Foto & font disematkan sebagai data URL; font disaring: hanya yang sudah
  dimuat (`document.fonts`) DAN unicode-range-nya mengenai teks halaman. `.page-scrollbar`, `#music-panel`, `audio` tidak ikut.
- Tinggi PNG = tinggi #root − elemen `data-snapshot-skip` yang memakan ruang alur (navbar, baris kecil masthead). Lapisan fixed/absolute
  (jam, gambar latar, vignette, kartu margin) JANGAN ikut dikurangi — dulu ini memotong PNG beberapa layar.
- `captureRoot()` dipanggil SINKRON sebelum `setBusy` → tulisan "Mencetak…" tidak ikut terfoto.
- Ctrl+P tetap ada: `@media print` di akhir globals.css (kertas 1280px → layout desktop); `<details>` dibuka saat `beforeprint`.

## Navbar: ikon mata & roda gigi
- RODA GIGI tidak lagi tautan langsung: membuka popover "Quick Settings" (`QuickSettings.tsx`, dipakai `NavIcons.tsx`; id `quick-settings`; tombol MATA di navbar SUDAH DIHAPUS): sakelar Hide UI (= mode bare: SELURUH UI termasuk NAVBAR tersembunyi lewat `header[data-navbar]` `visibility:hidden`; saat aktif muncul roda gigi mengambang `BareGear` di pojok kanan atas = jalan kembali selain Escape) + Mute every sound, dan tombol teks "More Settings →" paling bawah menuju /settings. Tutup: klik di luar / Escape (bare-store `escapeIsFree()` melewati popup ber-`aria-expanded` di header). MUTE = `src/lib/mute-store.ts` (prefStore "mute-all", ikut "Kembalikan ke bawaan"): semua suara Web Audio lewat `masterOut(c)` di chime.ts (master gain; JANGAN sambung ke `c.destination` langsung), `<audio>` musik (MusicProvider) & basmalah ikut `muted`. Suara baru WAJIB lewat `masterOut`.

- `src/components/NavIcons.tsx` (absolute di pojok paling kanan Navbar) kini HANYA memuat roda gigi (`QuickSettingsMenu`). Mode HIDE UI (`src/lib/bare-store.ts`, tidak disimpan; `<html data-bare>` → `.page-sheet`, `.page-scrollbar` DAN `header[data-navbar]` `visibility:hidden`) dinyalakan dari popover roda gigi atau ESCAPE (sakelar nyala/mati, kecuali sedang mengetik atau ada popup terbuka [`#music-panel`, `#quick-settings`, modal Meja Belajar, dropdown navbar] — `escapeIsFree()` di bare-store.ts). Saat aktif, `BareGear` (roda gigi mengambang kanan atas, z-80) membuka popover yang sama. Cetak & Publish ada di baris kecil di atas masthead; timeline/tab lain tidak berubah.
