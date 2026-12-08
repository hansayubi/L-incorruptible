# Halaman depan (Dispatches, Interests, margin kanan, lembar koran, jam masthead)

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

## Blok "Dispatches" (halaman depan: Proyek, Riwayat Pendidikan, Pengalaman Kerja)
- Komponen `src/components/Dispatch.tsx`; data di content/profile.json: `projects`, `education`, `experience`, masing-masing
  `{ kicker, updated, sections: [{ title, org?, groups: [{ title?, items: [{ title, org?, tagline?, body?, points? }] }] }] }`.
  Tiap blok: kicker + "Terakhir diperbarui" + judul besar (h2) per `section` (Personal/Commercial Projects setara).
  `section.org` = pemilik semua entri, tampil di samping judul ("Commercial Projects · AYUBI Group" — semua proyek komersial milik AYUBI Group).
  `group.title` = subjudul kecil (mis. "Handcrafted Fashion"), kosong = tanpa subjudul.
  Tiap entri = baris `<details>` yang bisa diklik (gaya Catatan Edisi); nomor Romawi dimulai ulang per section.
  `org` = induk kecil di atas judul; `tagline` = keterangan singkat di bawah judul (selalu tampil);
  `body`/`points` = isi saat diklik; kosong → "Rincian menyusul".
- Isi pendidikan/pekerjaan hanya fakta yang sudah ada di profil — JANGAN salin placeholder `[...]` dari cv.json.

## Interests & Currently Learning (halaman depan)
- `interests`, `learning` & `nextUp` (kolom Up Next) di profile.json = `ItemGroup[]` (`{ category, items: Item[] }`) → `GroupedItemList` (Section.tsx):
  subjudul kategori miring brass. Kategori: Data & Technology · Humanities · Economy & Business · Arts & Media/Arts · Education.
  Item baru masuk ke kategori yang cocok; `to` = judul jadi tautan.

## Jam WIB & tahun "Anno" di masthead
- Sumber waktu tunggal: `src/lib/server-time.ts` (`useServerNow()` via useSyncExternalStore, berdetak tiap detik).
  Waktu server = header `Date` dari request HEAD ke halaman sendiri (website statis, tak ada API), dikoreksi waktu tempuh;
  gagal → jam perangkat. Snapshot server/prerender = null (hidrasi aman).
- `LiveClock` (setelah "Online Edition · Indonesia") = jam WIB; "--:--:--" sebelum siap.
- "Anno MMXXVI" = tahun SEKARANG menurut WIB (bukan tahun terakhir di timeline). Sebelum jam siap: tahun edisi terbaru di changelog.

## Margin kanan halaman depan: Publikasi Terbaru + Surat Pengumuman
- `src/components/LatestPublications.tsx`, dipasang di HomePage: dua kartu bertumpuk di margin kanan, DI LUAR lembar koran,
  `position: absolute` di dalam <main> → IKUT TER-SCROLL (bukan fixed). Lebar = margin kanan − 2 × `--gap` (jarak kiri ke koran =
  jarak kanan ke tepi layar), CSS `.front-margin` di globals.css. Layar ≥ 106rem selalu tampil; md–106rem = tab vertikal
  "Publications" di tepi kanan atas (klik buka/tutup); mobile disembunyikan. Tiap kartu berasio A4 (`aspect-[210/297]`), isi
  yang tak muat digulir di dalam kartu (kepala tetap); scrollbarnya setipis rambut (`.paper-scroll`, 2px).
- Kertas kecil = WIDGET (istilah user). Urutan: Publikasi Terbaru · Surat Pengumuman · **Waktu Sholat** (`PrayerTimesCard.tsx`): jadwal hari ini
  Cianjur (Imsak, Subuh, Terbit, Dhuha, Dzuhur/Jumat, Ashar, Maghrib, Isya; `src/lib/prayer.ts` `prayerTimes()`), sholat wajib berikutnya +
  hitung mundur, yang lewat dipudarkan. Kalibrasi Kemenag: ihtiyath per waktu, bulat ke menit TERDEKAT, ketinggian efektif 80 m →
  jadwal resmi Cianjur 10 Mar 2026 (04.31/04.41/05.53/06.20/12.05/15.10/18.10/19.18) cocok semua. Jangan ubah tanpa data resmi baru.
- Surat Pengumuman = 4 kategori (`NOTICE_TABS`): Acara · Hari Besar Islam · Catatan Edisi (edisi terbaru changelog + tautan /changelog) · Kabar Terbitan
  (publikasi sendiri bulan ini, atau yang terakhir). Ganti dengan panah ‹ ›, swipe (pointer, >40px), atau tombol panah; titik penanda.
- Acara: acara bulan berjalan (WIB, `useServerNow`) dari `content/holidays.json` = kalender PUBLIK Google "Hari Libur
  di Indonesia" (id + en), dibuat `node scripts/fetch-holidays.mjs` (2026–2027; jalankan ulang awal tahun). Kalender pribadi user
  TIDAK PERNAH dipakai di sini. Bulan kosong → "tidak ada hari libur/perayaan" + acara berikutnya.
- Isi = `getPublications()` (content.ts): artikel `kind: "own"` yang punya `category` ("journal" = Tulisan Jurnal | "opinion" = Jurnal Opini)
  + `date`, terbaru di atas. Kini: why-entj (2026-11-19), thesis-teacher-performance (2025-09-19). Opini masih kosong ("segera terbit").

## Lembar koran (kolom utama)
- App.tsx membungkus <main> + Footer dalam `.page-sheet` (max-w-6xl): garis tipis hitam + bayangan 10% di sisi kiri/kanan
  (globals.css), disembunyikan di layar < 74rem. Lebar/padding kolom ada di wrapper ini, bukan di <main>.

## Margin kiri halaman depan: Daily Chores (MODE ADMIN saja)
- `src/components/DailyChores.tsx` (lazy + `import.meta.env.DEV` di HomePage.tsx → terbuang dari build online; isinya pribadi). Kartu `PaperCard` (`src/components/PaperCard.tsx`, dipakai juga kartu margin kanan) di margin KIRI:
  ≥ 106rem mengisi margin (`.margin-left-wide`), md–106rem = tab vertikal di tepi kiri (`.margin-narrow-left`), mobile tidak tampil; ikut sakelar "Hide papers" (`useCardsHidden`).
- Dua tugas tetap: (1) baca Qur'an minimal 10 ayat — hitungan HARIAN `daily` di `src/lib/quran-progress.ts` (kunci YYYY-MM-DD WIB, bertambah/berkurang saat ayat ditandai; ikut cadangan private/quran-progress.json;
  `DAILY_AYAH_GOAL`); (2) sholat 5 waktu penuh — dari Habit Tracker (`adminApi.getHabits()`, terlaksana = kode 1–4, kunci hari `dayKey` UTC dari tanggal WIB). Tiap kartu = tautan (/quran, /habits#prayer).
- "Kemajuan Terbaru": `server/activity.ts` membandingkan kondisi content/reading-notes.json, learning.json, articles.json, hobbies.json dengan SNAPSHOT terakhir (private/activity.json = { snapshot, events }) →
  kejadian bercap waktu: bab Reading selesai dibaca / diberi intisari, topik Learning DICENTANG (batal centang tidak dicatat), tulisan sendiri/entri Writing baru. Dipicu watcher dev server (`server.watcher`, debounce 600 ms,
  `ACTIVITY_FILES`), saat dev server menyala, dan tiap `GET /api/admin/activity`. Pertama kali = hanya baseline (tanpa kejadian); perubahan yang dibuat saat dev server mati tercatat pada waktu server menyala. Maks 300 kejadian.
  Widget memuat ulang tiap 30 dtk & saat jendela aktif.
