# Kalender (/calendar)

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

## Kalender (`/calendar`, "The Almanac")
- `src/pages/CalendarPage.tsx`, dibuka dari "Anno MMXXVI" di Masthead (kini `<Link>`). Tampilan: tahun (12 mini-bulan) · bulan
  (grid 6×7) · minggu / 3 hari / 1 hari (kolom per jam, garis merah = waktu sekarang). Minggu mulai Senin.
- Tanggal disimpan sebagai tengah malam UTC (`Date.UTC`) + formatter `timeZone: "UTC"` → bebas zona perangkat.
  "Hari ini" = `wibDate(useServerNow())` (server-time.ts). Prerender: jam null → bingkai kosong, diisi di browser.
- Nama bulan/hari dari Intl sesuai bahasa (`LANG_HTML`, en → en-GB).
- DUA TAB sistem kalender: Masehi | "التَّقْوِيم الهِجْرِي" (label Arab di semua bahasa). Semua tampilan memakai adaptor `CalSystem`
  (`useSystem` di CalendarPage). **Tab Hijriah**: teks Arab (bulan, hari, angka Arab-Indik, huruf Amiri `font-arabic`; tanggal Masehi kecil
  di sel), hari Jumat diberi warna, agenda hari besar Islam untuk SEMUA pengunjung (tanpa agenda pribadi / Google).
- `src/lib/hijri.ts`: Umm al-Qura (Intl `islamic-umalqura`) + geseran per bulan dari tanggal RESMI Indonesia di holidays.json (1 Ramadan,
  Idul Fitri, Idul Adha, 1 Muharram [entri holiday], Isra Mikraj, Maulid) — Indonesia sering sehari lebih lambat. `ISLAMIC_EVENTS` (12 hari
  besar; `major` = Ramadan, Idul Fitri, Idul Adha). Surat Pengumuman → kategori "Hari Besar Islam" (`IslamicNote`): hitung mundur langsung
  (hari + jj:mm:dd menuju MAGHRIB CIANJUR malam sebelumnya — hari Hijriah dimulai saat maghrib; `src/lib/prayer.ts`, rumus PrayTimes,
  dikalibrasi ke jadwal Kemenag Cianjur (lihat Waktu Sholat); sesudah maghrib tanggal Hijriah
  di kartu sudah hari berikutnya) untuk ketiga hari major SELALU, + hari besar lain ≤ 60 hari; saat Ramadan tampil "رَمَضَان مُبَارَك · hari ke-n".
  Jalankan ulang `scripts/fetch-holidays.mjs` tiap awal tahun agar penetapan resmi tahun berikutnya ikut terbaca.
- **Google Calendar & Tasks — KHUSUS MODE ADMIN** (Pilihan A: hanya terlihat di laptop, tidak pernah online; pengunjung
  melihat kalender kosong). Server: `server/google-calendar.ts` (dipanggil dari admin-api: `GET /calendar/status`,
  `GET /calendar/feed?from&to`, `GET /google/auth` & `/google/callback` = OAuth redirect). Client: `src/lib/agenda.ts`
  (feed → agenda per hari WIB, lajur untuk acara bertumpuk), `src/components/calendar/Agenda.tsx` (chip, blok jam,
  `AdminCalendarBar`), dirender hanya bila `isAdmin` → kode admin terbuang saat build.
  - Event: alamat iCal rahasia di `private/google.json` → `icalUrls` (dibaca `node-ical`, devDependency; acara berulang
    via `expandRecurringEvent`, cache 5 menit). Acara seharian tanpa TZID dibaca dengan getter LOKAL (bukan UTC) supaya
    tanggal tidak mundur sehari. Saat ini terisi kalender publik Hari Libur Nasional Indonesia.
  - Tugas/pengingat: Google Tasks API (scope `tasks.readonly`). Setup sekali: Google Cloud Console → project baru →
    aktifkan "Google Tasks API" → OAuth consent screen (External, tambahkan email sendiri sebagai test user) →
    Credentials → OAuth client ID tipe **Web application**, redirect URI `http://localhost:411/api/admin/google/callback`
    → isi `oauth.clientId` & `oauth.clientSecret` di `private/google.json` → klik "Hubungkan Google Tasks" di /calendar.
    Refresh token → `private/google-token.json`. App berstatus "Testing" → token bisa kedaluwarsa ±7 hari (pesan
    "Sambungan … kedaluwarsa" → klik Hubungkan lagi).
  - Satu arah (baca saja). Tidak dicatat di changelog (fitur admin).
