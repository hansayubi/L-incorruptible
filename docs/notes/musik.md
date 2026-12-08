# Pemutar musik (gramofon) & autoplay

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

## Pemutar musik (gramofon)
- Tombol di pojok paling kiri navbar (`MusicButton`, absolute di `<header>`, bukan di samping logo) → popover kecil vertikal (lebar 18rem) di bawah tombol (`MusicPanel`):
  dari atas: turntable SVG mini (`Turntable`), judul, progres, prev/play/next, volume, daftar lagu bernomor Romawi.
  Tutup dengan ×, tombol navbar, klik di luar, atau Escape — musik tetap jalan. Tombol pin (`pinned`) = panel tidak tertutup
  oleh klik di luar/Escape. Shuffle (acak selain lagu sekarang) & repeat `off → all → one` di MusicProvider (onEnded).
- `MusicProvider` (dipasang di `App.tsx`, di dalam `LangProvider`) memegang satu `<audio>` untuk seluruh website
  → lagu terus berputar saat pindah halaman. Context + `useMusic()` di `src/components/music/music-context.ts`.
- Turntable: piringan berputar 33⅓ rpm (CSS `.tt-spin`, dijeda via `animation-play-state`), klik piringan = play/pause.
  Tonearm berporos di kanan atas: sandaran (0°) saat berhenti, turun ke alur luar (`ARM_START`) lalu bergeser ke
  dalam sampai `ARM_END` mengikuti progres lagu.
- AUTOPLAY AUDIO (roda gigi → sakelar "Autoplay audio", `src/lib/autoplay-store.ts`, localStorage "autoplay-audio", bawaan NYALA): matikan lagu tema otomatis di /gamma (GammaPage) dan basmalah otomatis di /quran (`greetOnce` di bismillah.ts). Tombol manual tetap bekerja. Ikut "Kembalikan semua".
- Anak halaman perantara boleh punya `to` ke halaman publik (mis. /quran, /habits); `GammaItemCard` memutar basmalah (`greetOnce`) bila tujuannya /quran. Kunci ikon anak dibuat generik (book-open, calendar-check).
- Halaman /gamma MEMUTAR OTOMATIS lagu "The Hour of Scattering" saat dibuka (`GammaPage.tsx`, lewat `useMusic().select`; bila diblokir autoplay → diulang pada interaksi pertama di luar panel musik). Lagu ke-4 di music.json; nama berkas di public/music/ berawalan nomor "01. …" (jaga `src` sinkron). Sumber/lisensi & artis lagu ini BELUM dicatat.
- Daftar lagu: `content/music.json` (`tracks`: `title` Localized, `artist`, `year`, `src`), file audio di `public/music/`
  (`src: "/music/nama.mp3"`). Helper & tipe: `src/lib/music.ts`. Daftar kosong = panel menampilkan "lemari kosong".
