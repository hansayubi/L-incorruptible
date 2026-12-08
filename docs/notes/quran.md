# Al-Qur'an (/quran)

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

## Al-Qur'an (`/quran`, `/quran/:n`)
- Dibuka dari tombol "Baca Al-Qur'an / القرآن الكريم" di widget Waktu Sholat (`PrayerTimesCard.tsx`). Halaman `src/pages/QuranPage.tsx`
  (daftar 114 surat + pencarian nama/nomor; tampilan satu surat: basmalah, ayat Arab Amiri besar, terjemahan EN & ID bisa di-toggle,
  bawaan mengikuti bahasa situs; surat sebelumnya/berikutnya).
- Data dibuat `node scripts/fetch-quran.mjs` (sumber Tanzil lewat api.alquran.cloud: Uthmani + Saheeh International + Kemenag RI):
  `content/quran-surahs.json` (meta, masuk bundle) + `public/quran/<n>.json` (`{a, en, id}`, diambil di browser lewat fetch di useEffect
  → bundle kecil & hidrasi aman). Teks Arab JANGAN diketik/diubah manual (CC BY 3.0, wajib utuh + atribusi di Kredit). Basmalah di ayat 1
  dibuang oleh skrip dan ditampilkan terpisah (kecuali Al-Fatihah & At-Taubah). Prerender: /quran + 114 surat otomatis.
- Sampul rak: `public/img/books/the-noble-quran.jpg` = lembar naskah mushaf ca. 1180 (Met Museum Open Access, CC0, objek 448283, diperkecil 900px; dikreditkan di /credits).
- Basmalah: `src/lib/bismillah.ts` — Syekh Mishary Rashid Alafasy (everyayah.com/data/Alafasy_128kbps/001001.mp3, DI-STREAM, tidak disalin ke repo), diputar
  otomatis SEKALI per sesi (modul; reset saat refresh). `greetOnce` dipanggil dari KLIK tautan ke /quran (judul widget Waktu Sholat & kartu Al-Qur'an di rak — di dalam
  gestur pengguna, lolos autoplay) dan dari QuranPage (masuk langsung via URL → bila diblokir browser, ditunda ke interaksi pertama). Tombol "▶ بِسْمِ ٱللَّهِ" di header /quran = putar ulang/hentikan. Lisensi rekaman qari belum diverifikasi formal; dikreditkan di /credits.
- Terjemahan HANYA EN & ID (bukan 5 bahasa — terjemahan Qur'an tidak ditulis sendiri/AI). Audio murottal penuh BELUM ada (user masih mencari qari; baru Basmalah Alafasy).
  Belum ada: pencarian ayat, tafsir.
- CADANGAN progres (mode admin saja): tiap perubahan juga ditulis ke `private/quran-progress.json` (gitignored, tapi folder proyek ada di OneDrive) lewat
  `GET/PUT /api/admin/quran-progress`; saat dibuka `updatedAt` yang lebih baru menang → profil browser terhapus / ganti browser / laptop baru = progres pulih dari file.
  TIDAK perlu database. Jangan tulis data uji ke file itu (akan dipulihkan ke browser).
- Progres baca (`src/lib/quran-progress.ts`, prefStore localStorage "quran-progress", PER BROWSER — bukan data situs): ayat dibaca per surat + jumlah khatam.
  /quran: tombol ✓ per ayat, "tandai seluruh surat", panel progres + tombol **Khatam** (disabled sampai 6.236 ayat tertandai; klik → konfirmasi → khatam +1 &
  tanda baca dikosongkan). Rak Reading punya bagian paling atas "The Holy Book" (hobbies.json) berisi entri `live: "quran"` + `to: "/quran"`:
  bar = surat selesai / 114 (`QuranShelfProgress` di HobbyPage.tsx), di bawahnya ayat dibaca & ×khatam. Entri `to` di layout books = judul + kartu jadi tautan.
