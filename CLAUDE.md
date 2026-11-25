# Líncorruptible

Website personal bergaya surat kabar klasik (era Victoria / revolusi industri).
Vite 8 + React 19 + React Router 8 (SPA + prerender) + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`).

## ⚠ Catatan Edisi (patch notes) — WAJIB diperbarui setiap ada perubahan website
- Setiap perubahan yang terlihat pengunjung → catat di `content/changelog.json` (halaman `/changelog`, `src/pages/ChangelogPage.tsx`).
- Satu nomor = satu batch pembaruan (biasanya satu commit/push). Perubahan yang **belum di-commit** digabung ke
  nomor terbaru; setelah nomor itu ter-commit, perubahan berikutnya membuka nomor baru (`number` +1, tanggal hari itu).
  `volume` naik hanya untuk perombakan besar (nomor kembali ke 1) — tanyakan user dulu.
- Format entri: `volume`, `number`, `date` (YYYY-MM-DD), `headline` & `items` (Localized, isi kelima bahasa —
  ditulis gaya pengumuman redaksi koran; `shk` gaya Shakespeare, `ja` gaya だ・である). Hanya hal yang tampak di
  website publik — jangan sebut fitur admin/privat.
- Edisi terbaru otomatis tampil di masthead ("Vol. I · No. III", tautan ke `/changelog`) dan footer. Helper: `src/lib/changelog.ts`.

## Arsitektur publik vs privat
- **Publik**: `content/profile.json`, `content/timeline.json` → di-commit, di-`import` langsung ke bundle (`src/lib/content.ts`).
- **Privat**: `private/plans.json` (rencana), `private/journal.json` (jurnal) → **di .gitignore**, hanya di laptop.
- Mode admin = `import.meta.env.DEV` (`src/lib/admin.ts`). Saat build bernilai `false`, jadi kode admin
  (lazy import yang dijaga `import.meta.env.DEV`) terbuang dari bundle. HALAMAN ADMINISTRATOR (/admin, /admin/jurnal) SUDAH DIHAPUS atas
  permintaan user (24 Nov 2026) — fitur admin kini menempel di halaman publik saat dev: "+ Tambah pencapaian" di /timeline
  (`AddAchievementButton`, pojok kanan catatan tahun terpilih → `POST /api/admin/timeline/entry` → content/timeline.json) dan Publish di masthead.
  Editor rencana privat & jurnal ikut hilang (data `private/plans.json`/`journal.json` & API-nya tetap ada; tombol "Show future plans" / PlansToggle & prop `plans` SUDAH DIHAPUS dari timeline atas permintaan user).
- Baca/tulis data lewat **API dev server** `server/admin-api.ts` (plugin Vite, `apply: "serve"`) di `/api/admin/*`.
  Plugin ini tidak ada di `vite build` / `vite preview` → tidak pernah online.
- Setiap handler API WAJIB memanggil `assertAdmin()` (`server/guard.ts`). Setiap pembacaan `private/` lewat
  `server/private-data.ts`; kode di `src/` TIDAK BOLEH meng-import apa pun dari `server/` atau membaca `private/`.
- API menolak request dengan Origin lain atau non-JSON (proteksi CSRF ke localhost).
- Client memanggil API lewat `src/lib/admin-api.ts`.
- Dev server dikunci ke `localhost:411` (`vite.config.ts`, `strictPort`).
- Tombol Publish (`PublishEar`, baris kecil masthead, dev saja; `publish()` di `server/admin-api.ts`) = `git add content` + commit + push.
- Setelah build, cek `dist/` tidak mengandung teks admin (mis. "Tambah pencapaian", "/api/admin").

## Build & prerender
- `npm run build` = `tsc` → `vite build` (client) → `vite build --ssr src/entry-server.tsx` → `scripts/prerender.mjs`.
- Prerender menulis `dist/index.html`, `dist/timeline/index.html`, `dist/gamma/index.html`, `dist/contact/index.html`, `dist/changelog/index.html`, `dist/calendar/index.html`, halaman hobi & belajar, `dist/404.html` (daftar di `ROUTES`),
  mengisi `<title>`/description dari `src/lib/meta.ts`. Client lalu `hydrateRoot` (`src/main.tsx`).
- Halaman publik baru: tambahkan `<Route>` di `src/App.tsx`, entri di `ROUTES` (prerender) dan `TITLES` (`meta.ts`),
  dan panggil `usePageTitle()` di halamannya.
- Render harus sama di server & client (hydration): jangan baca `window`/`localStorage`/`Date` saat render — pakai `useEffect`.

## Timeline horizontal (`/timeline`; dibuka juga dari tombol di halaman Gamma)
- `src/components/YearTimeline.tsx`: satu titik per tahun di garis horizontal. Pengaturan di `timeline`
  pada `content/profile.json`: `start`/`end` (2002–2067 inklusif = 66 titik), `birthYear`, `starMin`.
  Efek fisheye saat hover (`DISTORTION`, lensa dipersempit `LENS_SHRINK` px per sisi): titik dekat kursor menjauh & membesar, ukuran = sebanding jarak ke
  tetangga terdekat → tidak pernah tumpang-tindih. Tahun tampil di atas titik yang di-hover.
  Klik/panah = pilih tahun → catatan tahun itu tampil di bawah (komponen `Timeline`): TAHUN besar di tengah, lalu pencapaian
  dikelompokkan per BULAN (`TimelineEntry.date` YYYY-MM-DD opsional, nama bulan Intl sesuai bahasa), tiap baris diawali angka tanggal;
  tanpa tanggal → kelompok "Tanpa tanggal" di akhir. MODE ADMIN: klik pencapaian → pop-up GULUNGAN (`AchievementScroll.tsx`,
  CSS `.scroll-dialog/.scroll-sheet`) untuk edit nama/deskripsi/tanggal (tanggal di tahun lain → entri pindah tahun) & hapus;
  server `POST /timeline/entry[/update|/delete]` (index = posisi asli di entries; server mengurutkan entri per tanggal).
- Simbol: titik brass = ada catatan, ★ kuning (`--color-gold`) = ≥ `starMin` pencapaian, bendera brass =
  tahun lahir, bendera kotak-kotak = tahun sekarang (dibaca di browser via `useSyncExternalStore`,
  null saat prerender), abu-abu = kosong. Ada legenda di atas garis.
- RINGKASAN PLANNING & EVENT (`TimelineGlance.tsx`, `src/lib/upcoming.ts` `glance()`): KECIL, tepat DI BAWAH LEGENDA garis tahun (/timeline). Dua kolom: "Planning" (kind `planning`, KE DEPAN: 1 Year / 1 Month / 1 Week Ahead — yang hendak dicapai) dan "Event" (kind `canon`, KE BELAKANG: 1 Year / 1 Month / 1 Week Ago — yang sudah terlewati). Tiap rentang = baris lipat `<details>` (tertutup: label + jumlah; klik → terbuka ke bawah). Rentang dari "hari ini" WIB: week = ±7 hari, month = sesudahnya s.d. ±1 bulan, year = sesudahnya s.d. ±12 bulan; tiap item TEPAT SATU rentang. Item: judul, level, tanggal Masehi + Hijriah, "N hari lagi/lalu"; klik → pop-up cerita (onView). Teks `up.*`.
- KALENDER TIMELINE (`TimelineCalendar.tsx`, di bawah tahun pada /timeline): 12 bulan tahun aktif + grid tanggal bulan aktif (6 baris tetap supaya tak ada loncatan) dengan angka Masehi + angka Hijriah kecil; keterangan bawah = tanggal terpilih "24 November 2026 / 4 Jumadil Akhir 1448 H" (`toHijri`; nama bulan Hijriah Latin: ID baku "Jumadil Akhir", bahasa lain transliterasi Inggris; Hijriah baru tampil setelah mount → hidrasi aman). Tahun = state `selected` YearTimeline (TANPA state tahun ganda); bulan/tanggal tersimpan bersama tahunnya (`cal`, otomatis kosong saat tahun ganti). Klik BULAN = hanya ganti tab bulan (TIDAK menggulir, permintaan user); klik TANGGAL BERTANDA → `scrollIntoView` ke `[data-tl-date]` (+ sorotan `.tl-flash`), tanggal tanpa catatan cukup dipilih; gulir → IntersectionObserver pada judul bulan memperbarui bulan aktif (dikunci ±1,1 dtk saat gulir otomatis). Marker: Canon Event = bulat hitam, Achievement = bulat brass, Planning = cincin putus-putus; UKURAN = bobot level tertinggi (achievement/planning Greater=5…Lesser=1; canon Origin=1…Destiny=5). Hanya catatan BERTANGGAL yang muncul di kalender.
- KARTU timeline: KLIK kartu (semua pengunjung) → pop-up LIHAT `EntryScroll.tsx` (gulungan; cerita/deskripsi di balik catatan; deskripsi TIDAK tampil di kartu lagi; kosong → "belum ada cerita"). Ikon EDIT (pena + kertas, `EditIcon` di Timeline.tsx) hanya admin, di kanan tag → `AchievementScroll` (edit/hapus). Props `onView`/`onEdit`.
- TOMBOL di /timeline, /gamma & pop-up gulungan = TOMBOL TEKS `.text-btn` (globals.css; tanpa border/latar, kapital berjarak, brass, garis bawah saat hover; varian `-muted` & `-danger`). Jangan pakai `.btn` berbingkai di area ini (permintaan user: konsisten, teks saja).
- TIGA JENIS catatan di /timeline, dipisah jadi dua bagian per tahun terpilih (`YearTimeline.tsx`): TAHUN besar di tengah paling atas + pembatas (`Divider`), lalu ATAS "What Has Been Lived" (Canon Event · Achievement; `<Timeline only="lived">`), PEMBATAS elegan (garis gradasi brass + ornamen ❦, tanpa tulisan), BAWAH "What Is Yet to Come" (kind `planning`; `only="planning"`: garis putus-putus, titik kosong, tag putus-putus). Planning = rencana PUBLIK (bukan `private/plans.json`), memakai skala LEVELS seperti achievement. Titik/bintang di garis tahun hanya menghitung catatan yang sudah dijalani; tahun dengan rencana saja = cincin kosong brass. Tagline tiap jenis di `KINDS[].tagline` (timeline-levels.ts); teks bagian `tl.*`.
- COUNTDOWN (`LifeCountdown.tsx`, `src/lib/countdown.ts`): tepat DI BAWAH judul halaman "The Hours of Vanishing" di /timeline (lalu bagian "Timeline" = h2 `timeline.section` + subjudul petunjuk `timeline.hint`, legenda, dan garis tahun), sisa waktu hingga 4 November 2067 00:00 WIB — Tahun · Bulan · Minggu · Hari · Jam · Menit · Detik, selisih KALENDER (bulan penuh dulu, hari dipotong ke akhir bulan), berdetak lewat `useServerNow()` (prerender: "––"). Ubah tanggal akhir di `LIFE_END`. Teks `cd.*` 5 bahasa.
- JENIS catatan (`TimelineEntry.kind`: achievement | canon; tanpa kind = achievement; `KINDS` di timeline-levels.ts): "Canon Event" = kejadian yang tak bisa dihindari & harus dihadapi; punya skala level SENDIRI (`CANON_LEVELS`, tingkat 1→5: Origin · Encounter · Turning Point · Life Defining · Destiny; default Origin; `levelOf(level, kind)`, `levelsFor(kind)`). Tag di sisi KANAN kartu, bertumpuk: JENIS (Achievement = garis brass, Canon Event = hitam penuh) + LEVEL di bawahnya (garis tipis redup, nama level sesuai bahasa; untuk kedua jenis); dropdown "Jenis" di pop-up gulungan (dropdown Level menampilkan skala sesuai jenis; ganti jenis → level kembali ke default jenis itu).
- LEVEL pencapaian (`TimelineEntry.level`: greater/major/notable/minor/lesser; tanpa level = lesser): nama & keterangan di SATU konstanta `src/lib/timeline-levels.ts` (`LEVELS`, Localized 5 bahasa; `KINDS` juga). Teks Indonesia di halaman Timeline WAJIB baku (EYD & KBBI): "Lini Masa", tanpa "lu/gue". Level ID: Agung · Besar · Berarti · Kecil · Awal; Canon Event ID = "Peristiwa Niscaya". Dropdown "Level" (hanya nama) di pop-up gulungan; keterangan level tampil kecil & redup di bagian bawah kartu pencapaian (`Timeline.tsx`). Server memvalidasi level (default lesser).
- Rencana privat TIDAK lagi ditampilkan di timeline (PlansToggle dihapus); `private/plans.json` & API `/plans` di server masih ada tapi tak dipakai klien.

## Halaman Contact & CV
- `/contact` (`src/pages/ContactPage.tsx`): kanal kontak bisnis + pratinjau CV (`CvPreview`) + tombol unduh PDF.
- Data: `content/cv.json`. Bersama: nama, kontak, pendidikan, bahasa. Per versi (`variants`: HR Analytics,
  Data Scientist, Web Development, Ilustrator Digital, Guru — sejalan dengan bidang Portfolio): label, headline, ringkasan, pengalaman, proyek (opsional), keahlian.
  Tipe & helper: `src/lib/cv.ts`. Halaman: tab versi (baris 1) di atas tab bahasa + tombol unduh (baris 2).
- Versi Web Development WAJIB jujur: situs dibangun lewat AI-assisted development (Claude Code); user pernah ikut pelatihan full stack
  MSIB Angkatan 6 di Celerates (16 Feb–30 Jun 2024; project manager tim + front-end & back-end), kini memperkuat HTML/CSS/JS.
  MSIB juga ada di `education` (berlaku untuk semua versi CV). Skripsi (hasil regresi) ada di versi HR, Data Scientist, Guru.
  Tahun masuk kuliah 2021 disimpulkan dari NIM; ilustrator sejak 2021 dari bio situs Art Flow’s ON.
- CV hanya EN & ID (`CV_LANGS`); website FR/JP → CV EN (Helvetica di PDF tidak punya huruf Jepang). Judul bagian standar ATS di `CV_HEADINGS`.
- PDF dibuat dengan pdfkit di `src/lib/cv-pdf.ts` (KHUSUS NODE — jangan di-import kode browser):
  saat build ditulis ke `dist/cv/<Nama>-CV-<Versi>-<EN|ID>.pdf` (`cvFiles()`) oleh prerender; saat dev dilayani `server/cv-dev.ts`.
  Font standar Helvetica (WinAnsi) → hindari karakter di luar Latin-1 di cv.json.
- Pratinjau (HTML) dan PDF harus tetap sama strukturnya: ubah keduanya bersamaan.
- Teks `[...]` di cv.json = placeholder yang belum diisi (ditandai garis putus-putus di pratinjau, tidak dijadikan link).

## Blok "Dispatches" (halaman depan: Proyek, Riwayat Pendidikan, Pengalaman Kerja)
- Komponen `src/components/Dispatch.tsx`; data di content/profile.json: `projects`, `education`, `experience`, masing-masing
  `{ kicker, updated, sections: [{ title, org?, groups: [{ title?, items: [{ title, org?, tagline?, body?, points? }] }] }] }`.
  Tiap blok: kicker + "Terakhir diperbarui" + judul besar (h2) per `section` (Personal/Commercial Projects setara).
  `section.org` = pemilik semua entri, tampil di samping judul ("Commercial Projects · Alayyubi Group" — semua proyek komersial milik Alayyubi Group).
  `group.title` = subjudul kecil (mis. "Handcrafted Fashion"), kosong = tanpa subjudul.
  Tiap entri = baris `<details>` yang bisa diklik (gaya Catatan Edisi); nomor Romawi dimulai ulang per section.
  `org` = induk kecil di atas judul; `tagline` = keterangan singkat di bawah judul (selalu tampil);
  `body`/`points` = isi saat diklik; kosong → "Rincian menyusul".
- Isi pendidikan/pekerjaan hanya fakta yang sudah ada di profil — JANGAN salin placeholder `[...]` dari cv.json.

## Interests & Currently Learning (halaman depan)
- `interests`, `learning` & `nextUp` (kolom Up Next) di profile.json = `ItemGroup[]` (`{ category, items: Item[] }`) → `GroupedItemList` (Section.tsx):
  subjudul kategori miring brass. Kategori: Data & Technology · Humanities · Economy & Business · Arts & Media/Arts · Education.
  Item baru masuk ke kategori yang cocok; `to` = judul jadi tautan.

## Halaman hobi (`/hobbies/:slug`)
- Data: `content/hobbies.json` (urutan = urutan tag "Hobbies" di halaman depan). Per hobi: `slug`, `title`, `intro`,
  `sections: [{ heading, summary?, layout, expandable?, entries, placeholders? }]` (Reading = The Bookshelf · The Periodicals Room
  · The Character Study). `summary` = ringkasan di bawah judul bagian (WAJIB untuk setiap bagian baru).
  `layout`: `list` = daftar bernomor | `books` = rak buku bersampul | `gallery` = kisi foto. `expandable` = baris bisa diklik → `body`/`points` (komponen `EntryBody`
  dari Dispatch.tsx; kosong → "Rincian menyusul"). Entri: `{ title, note?, author?, cover?, chapters?, chaptersRead?, body?, points?, src? }`. `placeholders` = jumlah
  baris/bingkai "Segera diisi" selama `entries` kosong.
- Buku: sampul di `public/img/books/` (Open Library Covers per ISBN; edisi Indonesia dari og:image Gramedia); `note` = subjudul.
  Rak: The Psychology of Emotion (David J. Lieberman, edisi Indonesia terbitan baca/Bentara Aksara Cahaya) · An Introduction to
  Game Theory (Martin J. Osborne) · Psychological Types (C. G. Jung) · The Power of Nunchi (Euny Hong) · The Psychology of Money
  (Morgan Housel) · How to Win Friends and Influence People (Dale Carnegie) · Emotional Intelligence (Daniel Goleman) ·
  Surrounded by Idiots (Thomas Erikson) · 12 Rules for Life (Jordan B. Peterson) · Talking to Strangers & David and Goliath
  (Malcolm Gladwell) · The Psychology of Love (Nevzat Tarhan, edisi Indonesia Penerbit Qaf, ISBN 978-623-6219-93-5).
  · The First Muslim (Lesley Hazleton; sampul edisi Riverhead, edisi Indonesia "Muslim Pertama" belum ketemu) · Sejarah Hidup
  Muhammad (M. H. Haekal, terj. Ali Audah; sampul Pustaka Jaya dari luk.staff.ugm.ac.id).
  The Periodicals Room: Bukalov (Konsep Dasar Sokionika), Boukalov (Once More on Conceptual Difference between Socionics and
  Myers-Briggs Typology), Pittenger 1993 (Measuring the MBTI… and Coming Up Short). Judul `id` = judul yang dibaca user.
  The Socionics Reader (setelah Periodicals Room): daftar tautan (`to: /articles/<slug>`) ke artikel socionics yang dibaca user.
  Artikel di `content/articles.json` (tipe `Article`: title, subtitle, author, year, dateline, source, original, license,
  sections[{heading, paragraphs}]), halaman `src/pages/ArticlePage.tsx` gaya halaman depan (kolom koran + dropcap) dengan kotak
  "Bukan tulisan saya" + sumber + lisensi (WAJIB). SETIAP artikel WAJIB diterjemahkan ke kelima bahasa
  (title, subtitle, dateline, heading, tiap paragraf = Localized; `en` = teks sumber; ja gaya だ・である, shk Early Modern English);
  di bahasa selain EN tampil keterangan "diterjemahkan redaksi dengan bantuan AI, teks Inggris yang berlaku". Prerender & judul tab otomatis.
  Artikel #1: Gulenko, The Clock of the Socion (Wikisocion, GNU FDL).
  Artikel juga bisa tulisan SENDIRI (`kind: "own"`, tanpa kotak "bukan tulisan saya", `sourceLang`, `kicker`, `back`, `summary`):
  studi kasus skripsi user (`thesis-teacher-performance`, sumber bahasa Indonesia) di Portfolio → HR Analytics → Case Studies.
  Isinya ringkasan, bukan naskah penuh; JANGAN muat NIM, tanggal/tempat lahir, alamat, email, atau nama orang dari skripsi.
  Bagian "Catatan Jujur" = kekurangan skripsi menurut user ("versi flawed") — boleh diperbarui bila user merevisi. Entri hobi juga mendukung `credit` (kotak disclaimer di baris expandable).
  The Reading Room (setelah Socionics Reader): artikel umum dari terbitan lain (#1 Saladin, Paul E. Walker, Encyclopædia Britannica).
  Reading Room #2: The Art of War (Sun Tzu, terj. Lionel Giles 1910, domain publik, Project Gutenberg) — artikel `art-of-war` dimuat UTUH (13 bab, 383 butir bernomor; pengantar, catatan Giles & daftar pustaka sengaja tidak dimuat), hanya `en` + `id` (id = terjemahan redaksi dengan bantuan AI); `Article.translatedNote` menggantikan keterangan terjemahan bawaan; keterangan hanya tampil bila bahasanya memang ada di judul artikel.
  Pola baris artikel (Socionics Reader & Reading Room): expandable → klik = ringkasan redaksi (`body`, 5 bahasa) + kotak `credit`
  (`summary: true` → "Ringkasan oleh redaksi"); tombol kertas terlipat (`read`, komponen `ReadFull`) di samping › = artikel penuh
  ("/articles/..." internal, atau situs sumber di tab baru). Britannica = hak cipta penuh → HANYA ringkasan + tautan, jangan muat teksnya.
  Hak cipta: muat utuh hanya bila lisensinya mengizinkan (mis. CC BY-SA wikisocion) atau ada izin; selain itu cukup ringkasan/kutipan + tautan.
- Progress baca (layout books): bar = `chaptersRead / chapters` (per BAB, bukan halaman — halaman beda tiap edisi).
  `chaptersRead` diisi user; kosong → "— / N bab" + bar kosong; penuh → "Selesai". Jumlah bab hasil riset (bab bernomor saja,
  tanpa pendahuluan/lampiran): Lieberman 7 (review Gramedia, belum pasti) · Osborne 16 (+ lampiran matematika) · Jung 11 · Nunchi 9
  · Housel 20 · Carnegie 30 · Goleman 16 · Erikson 21 · Peterson 12 · Talking to Strangers 12 · David and Goliath 9 · Tarhan 6 (daftar isi penerbit Qaf) · Hazleton 21 (3 bagian; dari analisis akademik, belum pasti) · Haekal 31 (Bab I–XXXI).
- Artikel boleh berisi `blocks` (p / h / list / table; `ArticleBlock` di types.ts, `Block` di ArticlePage.tsx; tabel `.article-table`
  = selebar halaman). Artikel sendiri #2: `why-entj` (studi kasus N=1 ENTJ, sumber bahasa Indonesia, tulisan user), dibuka dari entri
  ENTJ di The Character Study (`to` + `read` + ringkasan `body`).
- The Character Study (Reading): MBTI ENTJ · Enneagram 3w4 (tritype 358) · Socionics Model A LIE (sub LIE-Te) · Model K ILI-Q
  (sub LIE-Q, aksen LSE-Q) · Big Five RCOEI (skor & persentil di `points`). Alasan memilih tiap tipe = `body`, diisi user nanti. Tipe `Hobby` di types.ts, helper `getHobbies/getHobby` di content.ts.
- Halaman `src/pages/HobbyPage.tsx`; slug tak dikenal → NotFoundPage. Prerender membuat rutenya otomatis dari hobbies.json
  (`scripts/prerender.mjs`), judul tab dari `titleForPath` (meta.ts). Hobi baru = cukup tambah entri di JSON.
- Writing → bagian "The Inquiry Desk" / "Meja Riset" (setelah On the Writing Desk): hasil riset user tentang fenomena/hal yang
  membuatnya penasaran. List expandable, `placeholders: 3` selama kosong. Tiap entri = satu laporan: `title`, `note` (bidang/topik),
  `body`/`points` (pertanyaan, temuan), `links` (sumber). Bisa juga artikel sendiri (`kind: "own"`) di articles.json + `to`/`read`.
  Isi hanya riset nyata dari user — JANGAN mengarang temuan; cantumkan sumber.
  Laporan #1 = artikel `great-reset-2030-jiang` ("The Great Reset 2030 dan Jiang", 20 Nov 2026, naskah penuh dari PDF user: ringkasan, buku besar
  prediksi Jiang, risiko global, risiko Indonesia, 153 sumber). PENGECUALIAN permintaan user: hanya `id` (asli) + `en` (terjemahan); fr/ja/shk
  sementara jatuh ke EN — terjemahkan belakangan bila diminta. Kata ganti "kamu" di PDF diganti "penulis"/"pembaca". Blok artikel `sources`
  (`{ sources: [{ text, href? }], start? }`) = daftar sumber bernomor, baris jadi tautan luar. Kategori publikasi `research` ("Hasil Riset", `pubs.research`) → tampil di Publikasi Terbaru bersama journal & opinion.
- Fotografi (`/hobbies/photography`): dua bagian galeri `fit: "natural"` (foto utuh, tanpa potong 4:3) — "Tanah Lot" (8) & "Elsewhere/Lainnya" (25), tiap foto berjudul 5 bahasa sesuai isinya. Berkas di `public/img/photography/{tanah-lot,lainnya}/`. Foto Tanah Lot diperkecil 1600px & metadata (EXIF/GPS) dibuang; ASLI disimpan di `private/photo-originals/` (gitignored). Foto baru: perkecil dulu, buang EXIF.
- Writing memuat "Journal" hanya sebagai catatan ("disimpan pribadi") — isi `private/journal.json` TIDAK PERNAH ditampilkan.
- Catatan dev: file .tsx BARU kadang belum dipindai Tailwind (folder OneDrive) → kelas tak ter-generate; restart `npm run dev`.

## Halaman Portofolio (`/portfolio`, `/portfolio/:slug`)
- Data `content/portfolio.json` (struktur Hobby), satu entri per bidang = sejajar versi CV: `hr-analytics`, `data-science`,
  `web-development`, `illustration`, `teaching`. Web Development = karya AI-assisted development (vibe coding): ide/desain/keputusan
  dari user, kode ditulis bersama asisten AI — tulis jujur begitu; bagian "The Builds" urut waktu: No. I Art Flow's ON (proyek web pertama, artflowson.netlify.app,
  repo privat nurhanifshiddiqagustian-ux/artflowson), No. II website ini. Entri boleh punya `links` (label, href, note) di rinciannya. `/portfolio` = bidang pertama. Halaman `PortfolioPage` (HobbyPage.tsx, kerangka TopicPage, kicker
  "Works on Display") + `PortfolioSwitcher` = baris tombol ganti bidang di bawah intro (prop `switcher`). Tautan di Navbar.
- Bagian karya masih placeholder (`placeholders`) — isi dengan karya nyata dari user, JANGAN mengarang.
  Ilustrasi → tautan luar Art Flows ON (`href` pada entri = tab baru, ↗). Mengajar → Dapodik & PIP (fakta dari cv.json).
- Prerender & judul tab ("Portfolio: <bidang>") otomatis dari JSON. Bidang baru = cukup tambah entri.

## Hall of Fame (`/hall-of-fame`)
- Tautan "— Hall of Fame —" tepat di bawah judul besar masthead (`Masthead.tsx`). Data `content/hall-of-fame.json` (struktur Hobby):
  "The Laurels" (penghargaan, placeholder) & "Milestones" (No. I = Sarjana Manajemen UMB 2025, tautan ke studi kasus skripsi).
  Halaman `HallOfFamePage` (HobbyPage.tsx, kicker "The Honours Roll"). Isi hanya pencapaian nyata dari user — JANGAN mengarang.

## Halaman Sertifikat (`/certificates`)
- Data `content/certificates.json` (struktur Hobby, layout gallery): "Diplomas" (ijazah) & "Certifications". Halaman
  `CertificatesPage` (HobbyPage.tsx, kicker "Credentials on Record"), tautan di Footer. Gambar di `public/img/certificates/`.
- Ijazah/sertifikat WAJIB disensor dulu sebelum dipajang: tanggal/tempat lahir, NIK/NIM, nomor seri/PIN ijazah, foto,
  tanda tangan & stempel (atau perkecil resolusi + watermark). Jangan pajang file asli resolusi penuh.
- Bagian sertifikat `fit: "contain"` → gambar utuh (tidak dipotong 4:3). Sertifikat #1: MSIB Angkatan 6 (Kampus Merdeka), Full Stack
  Web Development di Celerates (kursus; peran user: project manager + front-end + back-end). File `msib-6-celerates-fullstack.jpg`
  1200px; disensor: NIM/ID kegiatan, kedua QR (tanda tangan & verifikasi), NIP pejabat. Entri punya `syllabus` (37 modul:
  Orientasi, Front-End, JavaScript, React, Back-End, UI/UX) → lipatan "Materi yang dipelajari" (`Syllabus` di HobbyPage.tsx).
  Topik yang dipelajari di MSIB dicentang di Learning Path Full Stack (HTML, CSS, JS, Git, GitHub, React, Tailwind, Node.js +
  topik tambahan Bootstrap, React Router/Hooks/Axios, MySQL, Express.js); checkpoint BELUM dicentang.

## Halaman Alayyubi Group (`/alayyubi-group`)
- Dibuka dari "Alayyubi Group ›" di judul Commercial Projects (`section.orgTo` di profile.json → Link di Dispatch.tsx).
- Data `content/alayyubi-group.json` (struktur Hobby), halaman `GroupPage` di HobbyPage.tsx (kerangka TopicPage, kicker "The Business Desk").
  Bagian dengan `fromProfile: "Alayyubi Group"` diisi otomatis dari proyek komersial grup di profile.json (`getGroupPage()`, content.ts)
  → usaha baru cukup ditambah di Commercial Projects. "About the Group" = ringkasan; profil lengkap grup belum ditulis user
  (JANGAN mengarang sejarah/visi grup).

## Halaman marga Alayyubi (`/alayyubi`)
- Dibuka dari "Alayyubi" (tulisan tangan, `nameScript`) di baris "By …" halaman depan (`ScriptName` di HomePage.tsx, kini `<Link>`).
- Data `content/alayyubi.json`, halaman `FamilyPage` (HobbyPage.tsx, kicker "The Family Name"). Isi dari user: marga diinisiasi
  sendiri oleh Hans (bukan warisan); terinspirasi Salahuddin Al-Ayyubi (Dinasti Ayyubiyah, dinamai dari ayahnya Najmuddin Ayyub)
  dan nilai-nilai kisah Nabi Ayyub; visi = bagian dari pembaharu dunia Islam, misi = dampak positif bagi kemajuan umat.
  Tegaskan PENGHORMATAN, bukan klaim keturunan.
  Origins → entri Saladin punya `read` (tombol kertas → Britannica) + `links` (Britannica, ringkasan di Reading Room).
- Lambang keluarga: `public/img/alayyubi-emblem.png` (900px, dipotong dari file asli user 5767px; kaligrafi Kufi persegi,
  teratai 8 kelopak, deretan buku). Bagian "The Emblem" (setelah "The Name") = TAFSIRAN REDAKSI per unsur
  (Kufi persegi, bintang 8 sudut/Rub el Hizb, teratai 8 kelopak ↔ kesabaran Nabi Ayyub, lingkaran ganda, buku ↔ Iqra', warna),
  ditandai sebagai satu penafsiran. Bunyi kaligrafi Kufi BELUM diketahui — jangan ditebak; tanyakan user. Tampil di bawah kicker "The Family Name", di atas judul, lewat `emblem: { src, caption }` pada data halaman (TopicPage).
- Bagian "Family Members" (setelah The Emblem) = SILSILAH (`layout: tree`, `TreeLayout` di HobbyPage.tsx, garis via CSS `.ftree`):
  Siti Walimah (Alayyubi) [id walimah] → Nurhanif Shiddiq Agustian Alayyubi [id hans, `highlight` = pendiri, tautan ke /] →
  "Heirs to come" [`pending`, bingkai putus-putus]. Istri [id wife, `spouse: hans`, `pending`, belum ada/nama belum diisi]: "Lady of the House of Alayyubi" + `body`
  "Awaited, in God's good time." (`body` tampil miring kecil di kotak). Ibu = "Mother of the founder" (BUKAN Matriarch —
  kepala keluarga adalah Hans: "Founder & Head of the House"). Pasangan tampil di
  kanan simpulnya (sm+) atau di bawahnya (mobile), disambung garis ganda; tidak ikut alur induk→anak. Anggota baru = entri dengan `id` + `parent` (id orang tua); saudara
  sekandung = beberapa entri dengan parent yang sama → otomatis bercabang.
- Bagian "The Family's Works" (karya/produk keluarga): (1) nama marga yang diwariskan ke keturunan, (2) Alayyubi Group sebagai
  salah satu AMAL USAHA keluarga (tautan `to`). Halaman grup menautkan balik ke /alayyubi. Entri hobi/halaman mendukung `to` (judul jadi Link).

## Halaman belajar (`/learning/:slug`) = Learning Path
- Kolom halaman depan "Learning Path" (dulu Currently Learning; kunci `home.learning.lead/word/tail`, kata `word` = tombol Meja Belajar).
  Item dengan `to: /learning/<slug>` otomatis mendapat progress bar + tahap berjalan (`learningProgress()` di content.ts, `PathProgress` di Section.tsx).
- Path (urutan learning.json): `data-science` (judul "AI & Data Science", roadmap.sh AI & Data Scientist) · `hr-analytics` (8 tahap,
  kurikulum usulan redaksi; tanda selesai dari skripsi: regresi, reliabilitas, desain kuesioner) · `fullstack-web` (roadmap.sh Full Stack
  dari user, 7 tahap + checkpoint; HTML/CSS/JS = progress, sisanya belum — kode situs selama ini ditulis AI) · `digital-illustration`
  (7 tahap usulan redaksi; Art Flow's ON & commission = selesai). Psikometri tetap item biasa tanpa halaman.
- Data: `content/learning.json` (struktur sama dengan hobbies.json, tipe `Hobby`); helper `getLearningPages/getLearningPage`.
  Halaman: `LearningPage` di `src/pages/HobbyPage.tsx` — hobi & belajar memakai kerangka `TopicPage` yang sama (kicker beda).
  Prerender & judul tab otomatis dari JSON. Item di "Currently Learning"/"Interests" dengan `to` → judul jadi tautan.
- `data-science`: bagian "The Roadmap" (`layout: roadmap`) = 8 tahap AI & Data Scientist roadmap.sh (sumber:
  github.com/nilbuild/developer-roadmap, roadmaps/ai-data-scientist/content): Mathematics, Statistics, Econometrics, Coding, EDA,
  Machine Learning, Deep Learning, MLOps. Sub-topik (17) + sumber belajar dari PDF roadmap yang dikirim user → `topics: [{ title,
  done, resources: [{ title, type }] }]` (checklist). Status tahap otomatis dari checklist (semua = done, sebagian = progress);
  kalau belum ada yang dicentang dipakai `status` di JSON (awal: Statistics, Coding, EDA, ML = progress, disimpulkan dari profil).
  Bar keseluruhan = topik dicentang / semua topik. User mencentang dengan `"done": true`.
  "Practice Projects" = list expandable, masih placeholder.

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

## Jam WIB & tahun "Anno" di masthead
- Sumber waktu tunggal: `src/lib/server-time.ts` (`useServerNow()` via useSyncExternalStore, berdetak tiap detik).
  Waktu server = header `Date` dari request HEAD ke halaman sendiri (website statis, tak ada API), dikoreksi waktu tempuh;
  gagal → jam perangkat. Snapshot server/prerender = null (hidrasi aman).
- `LiveClock` (setelah "Online Edition · Indonesia") = jam WIB; "--:--:--" sebelum siap.
- "Anno MMXXVI" = tahun SEKARANG menurut WIB (bukan tahun terakhir di timeline). Sebelum jam siap: tahun edisi terbaru di changelog.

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

## Aplikasi desktop & peluncur 1-klik (L'Incorruptible.exe)
- Berbasis JENDELA native (Electron, devDependency; BUKAN lagi Edge --app). `electron/main.cjs` (proses utama) + `electron/splash.html` & `splash-preload.cjs`.
  Jalankan manual: `npm run app`. Website tetap Vite dev server di localhost:411 (mode admin); build publik tidak memuat kode Electron (`electron/**` di-ignore ESLint).
- `L'Incorruptible.exe` (sumber `tools/launcher/Launcher.cs`, kompilasi: `powershell -ExecutionPolicy Bypass -File tools/launcher/build.ps1`, di .gitignore) kini TIPIS:
  cari folder project → jalankan `node_moduleselectrondistelectron.exe electronmain.cjs`. Butuh `npm install` (binary Electron; bila belum ada: `node node_modules/electron/install.js`).
  Catatan: build.ps1 gagal menimpa .exe bila .exe lama sedang berjalan — tutup dulu.
- Alur `main.cjs`: single-instance lock → SPLASH muncul seketika (560×340 tanpa bingkai, tengah layar, ala Photoshop: bingkai ganda gaya koran, masthead blackletter, edisi dari changelog,
  baris status miring + bar progres; status dikirim lewat IPC) → bila port 411 belum aktif jalankan `npm run dev` tanpa jendela (log `%LOCALAPPDATA%LIncorruptibledev-server.log`),
  polling HEAD tiap 400 ms (≤ 90 dtk; port dicek di ::1 DAN 127.0.0.1 karena Vite bind "localhost") → jendela utama dibuat tersembunyi, setelah `did-finish-load` splash memudar & jendela tampil.
  Keluar/tutup jendela → `taskkill /T` HANYA server yang dinyalakan app ini (server yang sudah menyala sebelumnya dibiarkan).
- Jendela: 1440×920 (ukuran/posisi terakhir di `%LOCALAPPDATA%LIncorruptiblewindow.json`), menu dihapus; pintasan manual F11 layar penuh, F12/Ctrl+Shift+I DevTools, Ctrl+R muat ulang, Ctrl +/−/0 zoom.
  Hanya localhost:411 yang dimuat di jendela; tautan http lain → browser bawaan. contextIsolation aktif, tanpa nodeIntegration.
- DATA DIBAGI Edge ⇄ Electron (permintaan user): profil browser keduanya terpisah (Edge `app-profile`, Electron `electron-profile`), jadi salinan INDUK pengaturan disimpan di laptop lewat API dev: `server/browser-state.ts` → `private/browser-state.json` (localStorage) + `private/browser-state-files/` (gambar latar/piringan), endpoint `/api/admin/browser-state[/file/:key]`. Klien `src/lib/state-sync.ts`, dijalankan paling awal dari `src/state-sync-boot.ts` (top-level await, diimpor pertama di main.tsx; `import.meta.env.DEV` → terbuang di build online): saat dibuka SERVER MENANG bila sudah ada data (localStorage & IndexedDB ditimpa; penanda `img-sync:*` lokal saja), bila server kosong data browser ini menjadi data awal; setelah itu `Storage.prototype.setItem/removeItem/clear` ditambal → tiap perubahan dikirim (debounce 400 ms), gambar lewat hook di `image-store.ts` (`pushImage`/`removeImage`). Server harus di-restart sekali setelah fitur ini ditambah. Tidak berlaku untuk pengunjung online. Migrasi awal profil Edge→Electron (`.migrated-from-edge`) tetap ada sebagai cadangan bila server sync belum tersedia.
- Profil browser-side (localStorage pemutar/Pomodoro/Settings, IndexedDB gambar latar) Electron = `%LOCALAPPDATA%LIncorruptibleelectron-profile`, awalnya disalin SEKALI dari Edge (migrasi di main.cjs).
- Shortcut di Desktop pengguna (`L'Incorruptible.lnk`).

## Meja Belajar (Study Desk)
- Kata kunci judul "Currently Learning" (`home.learning.lead` + `home.learning.word`, hanya `word` yang jadi tombol)
  → `StudyDeskButton` (`src/components/study/StudyDesk.tsx`) membuka popup (portal ke body): Pomodoro (focus/short/long
  + jumlah ronde + auto-start, bisa diatur), rekap hari ini (sesi & menit fokus), suara fokus brown/white (`src/lib/noise.ts`),
  daftar tugas. Store di luar React (`src/lib/study-store.ts`, useSyncExternalStore): timer SEJAJAR dengan jam utama — tidak punya interval sendiri,
  ikut `onServerSecond()` (server-time.ts); Start/fase baru dimulai di pergantian detik server terdekat (`alignedEnd`), sisa dibulatkan ke
  detik penuh → angka & detak Pomodoro berganti bersamaan dengan jam masthead/jam dinding. Timer tetap jalan saat popup ditutup /
  pindah halaman, sisa waktu tampil di samping tombol. Detak tiap detik → `tick()` (bisa dimatikan: `settings.ticking`).
  Pergantian sesi → `ding("break")` 3 dentang (fokus selesai) / `ding("focus")` 2 dentang (istirahat selesai), chime.ts.
  Data di localStorage (`study-*`).

## Margin kiri halaman depan: Daily Chores (MODE ADMIN saja)
- `src/components/DailyChores.tsx` (lazy + `import.meta.env.DEV` di HomePage.tsx → terbuang dari build online; isinya pribadi). Kartu `PaperCard` (`src/components/PaperCard.tsx`, dipakai juga kartu margin kanan) di margin KIRI:
  ≥ 106rem mengisi margin (`.margin-left-wide`), md–106rem = tab vertikal di tepi kiri (`.margin-narrow-left`), mobile tidak tampil; ikut sakelar "Hide papers" (`useCardsHidden`).
- Dua tugas tetap: (1) baca Qur'an minimal 10 ayat — hitungan HARIAN `daily` di `src/lib/quran-progress.ts` (kunci YYYY-MM-DD WIB, bertambah/berkurang saat ayat ditandai; ikut cadangan private/quran-progress.json;
  `DAILY_AYAH_GOAL`); (2) sholat 5 waktu penuh — dari Habit Tracker (`adminApi.getHabits()`, terlaksana = kode 1–4, kunci hari `dayKey` UTC dari tanggal WIB). Tiap kartu = tautan (/quran, /habits#prayer).
- "Kemajuan Terbaru": `server/activity.ts` membandingkan kondisi content/reading-notes.json, learning.json, articles.json, hobbies.json dengan SNAPSHOT terakhir (private/activity.json = { snapshot, events }) →
  kejadian bercap waktu: bab Reading selesai dibaca / diberi intisari, topik Learning DICENTANG (batal centang tidak dicatat), tulisan sendiri/entri Writing baru. Dipicu watcher dev server (`server.watcher`, debounce 600 ms,
  `ACTIVITY_FILES`), saat dev server menyala, dan tiap `GET /api/admin/activity`. Pertama kali = hanya baseline (tanpa kejadian); perubahan yang dibuat saat dev server mati tercatat pada waktu server menyala. Maks 300 kejadian.
  Widget memuat ulang tiap 30 dtk & saat jendela aktif.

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

## Jam dinding & ornamen latar (pengganti menara Big Ben)
- `src/components/BackgroundClock.tsx` (dipasang di App.tsx sebelum Navbar): `fixed inset-0 z-0` (DI BAWAH lembar koran; `.page-sheet` berlatar paper 78% transparan supaya jam tampak samar di belakang teks), pointer-events none,
  `data-snapshot-skip`, tidak dicetak. Jam dinding besar seukuran layar (`.bg-clock-face`: min(96vw, 100vh − 4.5rem)) di belakang
  lembar koran: angka Romawi (IIII), cincin menit 60 garis, SEMUA berwarna brass #775735 opacity 100% (jam + ornamen), jarum antik (jam = sulur hati, menit = tetesan Breguet, detik tipis + bobot), 6 roda gigi
  (`GEARS`: 2 terbesar = jam, 2 sedang = menit, 2 kecil = detik; berputar dengan KECEPATAN jarumnya (`HAND_RATE`),
  roda pertama tiap pasang searah & sama sudut dengan jarumnya, roda kedua cermin berlawanan arah; tidak berkait, celah ≥ 6 satuan;
  sudut tak dibatasi 0–360 (dihitung dari saat halaman dibuka), melangkah tiap detik, transisi 0,28 dtk berpantul) di dalam piringan, dari
  `useServerNow()` + `wibParts()` (WIB). Bingkai luar (`OuterFrame`, tema Thorn & Black Rose: batang tebal R_STEM=500 melingkari jam + duri melengkung, 6 lengkung mawar hitam `Crest` di 0/60/…/300° = GAMBAR PEMILIK `public/img/ornament/thorn-and-rose.png` (1600px; asli 3840px `thorn-and-rose_1.png`, sumber `.clip` di folder yang sama; `ROSE_W`/`ROSE_BOTTOM` mengatur ukuran & posisi); garis tepi berwarna `clock-border.ts` di r≈484, bawaan brass; digambar di LUAR viewBox
  dengan `overflow-visible` → ukuran piringan tetap; ikut warna `--clock-face`). Ornamen sulur di 4 sudut latar (SVG gambar sendiri — JANGAN pakai aset Freepik dll.).
- JARUM DETIK = tombol ke `/gamma` (`GammaHand.tsx`, dipakai BackgroundClock & AstroDial; satu-satunya bagian latar jam yang menangkap klik, `.gamma-hand` di globals.css: area klik transparan 26 satuan, hover = cahaya emas). Klik → layar transisi `.gamma-veil` (kertas penuh, "Te Ni Se Fi" font-display muncul bergiliran di atas γ besar opacity 30%, ±1,75 dtk) → mode mata dimatikan (`setBare(false)`) + pindah ke /gamma di balik layar → memudar. Halaman Gamma TIDAK ada di navbar. PRIVAT: isi (nilai-nilai pemilik, termasuk NAMA item) ada di `private/gamma.json` (gitignored), dibaca lewat API dev `GET /api/admin/gamma` → `useGamma()` (`src/lib/gamma.ts`) di `GammaPage.tsx` & `GammaItemPage.tsx`. Route /gamma dan /gamma/:slug hanya ada saat dev (App.tsx, `import.meta.env.DEV`), tidak ikut prerender, tidak ada di judul tab online. JANGAN tulis nama item atau isi nilai di dokumen/kode publik. Item boleh punya `children` = halaman PERANTARA (kartu induk → `/gamma/<slug>` berisi kartu anak; anak punya `to` atau halamannya sendiri; `desc` OPSIONAL; `findGammaItem` mengembalikan `parent`). Kartu bersama: `src/components/GammaItemCard.tsx`. Kunci ikon item BARU dibuat generik (mis. `incubator`) dan nama item hanya di private/gamma.json — jangan tulis nama item di kode/dokumen/commit publik. Kartu item tanpa `to` → `/gamma/<slug>` (sementara kosong "sedang disiapkan", ilustrasi SVG sementara `GammaIcons.tsx`). JANGAN mengarang isi item. (Dulu: ILUSTRASI tombol (`public/img/illustrated-button/vanishing-hourglass.png` — PNG TRANSPARAN (JANGAN dijadikan JPG), 1536×1024 LANDSCAPE (file sekarang; kartu Gamma memakai rasio asli, JANGAN paksa width/height potret) `private/illustrated-button-originals/`; `.gamma-illus` tanpa bingkai, hover = cahaya emas mengikuti bentuk gambar, mengarah ke /timeline) di atas tombol teks "The Hours of Vanishing →" (kunci `gamma.timeline`, + keterangan `gamma.timeline.note`) ke /timeline. Subjudul halaman Timeline (`timeline.subtitle`) = "A glimpse into the time that may remain, and a quiet reminder" (kalimat sengaja tanpa "to live well", persis permintaan user). Hanya bisa diklik di bagian jarum yang tidak tertutup lembar koran (margin / mode mata), dan HANYA saat dev (`GammaHand`: `if (!isAdmin) return children` → online jarum tampil tapi tidak bisa diklik).
- Menit 00 (toleransi 5 dtk, sekali per jam) → `ringHour()` (chime.ts). Matikan lonceng: Settings → Bel Jam (checkbox, `bigben-store`
  "muted"). Klik jam WIB di masthead (`LiveClock`) = sembunyikan/tampilkan jam dinding (`bigben-store` "hidden"; ornamen tetap).
- `src/lib/chime.ts`: Web Audio, tanpa file. Suara JAM PENDULUM (permintaan user): Westminster frasa 2–5 pada chime rods
  (G♯5 F♯5 E5 B4, parsial batang 1·2,76·5,40, gema pendek) + gong spiral C3 sebanyak jam (1–12, jeda 1,7 dtk) + klik palu.
  Audio baru diizinkan setelah interaksi pertama pengunjung (`unlockAudio` di pointerdown/keydown) — tanpa itu dilewati diam-diam.

## Finance (halaman depan) & Keuangan (`/finance`, HANYA dev)
- Halaman depan: Section "Finance"/"Keuangan" di kolom kiri bawah Hobbies (HomePage.tsx). Section SELEBAR HALAMAN, tepat di bawah blok Work Experience (judul h2 besar sama dengan Dispatch + rule-thick, didahului rule-double) berisi HANYA statistik: diagram GARIS pemasukan vs pengeluaran per tahun (`FinanceStats.tsx`, `yearlyTotals()` di src/lib/finance.ts; data dari API dev → tampil hanya `isAdmin`). Online = keterangan "menyusul" (angka pribadi TIDAK dipublikasikan; membukanya = keputusan user). Judulnya jadi tautan ke /finance HANYA saat `isAdmin`.
- `src/pages/FinancePage.tsx` (lazy, dijaga `import.meta.env.DEV` di App.tsx → online = 404, kode terbuang; TIDAK ada di prerender ROUTES). ENAM TAB (hash #dashboard / #cashflow / #wealth / #journal / #dictionary / #ledger; urutan kiri→kanan, BUKU KAS PALING KANAN). KAMUS EJAAN (#dictionary, data `spelling` = SpellEntry {id, word, aliases[], note?} di private/finance.json; helper makeSpeller/looseKey/spellingUses/applySpelling di finance.ts): satu ejaan baku per Item/Sub-item/Kategori/nama pos; tulisan yang hanya beda huruf besar/kecil, spasi, tanda hubung, atau terdaftar sebagai varian = kata yang sama → dibakukan saat diketik (Kategori Buku Kas, Item/Sub-item Cash Flow saat blur) dan dipakai allocateActuals untuk mencocokkan Kategori ↔ Item (Sub-item dicari di Keterangan beserta variannya). Tab: tambah entri, daftar (edit langsung, kolom "Dipakai di"), "Perlu diseragamkan" + tombol Seragamkan semua (tidak mengubah Keterangan), "Belum terdaftar" (merah = satu kata berbagai ejaan) + Daftarkan. Tidak ikut ekspor. ANGGARAN NOV 2026 diimpor dari sheet pemilik (25 Nov 2026): baris Pembayaran utang/paylater TIDAK dimasukkan (bayar utang = pergerakan utang, dipantau di Wealth), Pendapatan Freelance = satu baris rata-rata proyek Rp430.000, jatuh tempo digeser ke November, baris ## kosong dibuang; bila data sheet berbeda dengan data lama (mis. cicilan di Wealth) → DATA LAMA dipertahankan (keputusan pemilik): PERIODE GLOBAL di PALING ATAS (di atas tab): pemilih TAHUN (`<h3>` .type-year) di atas pemilih BULAN (`<h4>` .type-entry), bertumpuk = satu state `ym`; tahun (tren, neraca, aset Dashboard) diturunkan dari `ym`, bulan dipakai ringkasan Dashboard & semua tab bulanan → ganti tahun/bulan = SEMUA angka berganti; tombol "Bulan ini" mengembalikan ke bulan berjalan. MONTHLY CASH FLOW = FORMAT SHEET PEMILIK (anggaran vs aktual): ringkasan Projected · Actual · Variance (Incomes [Active, Other] + status Surplus/Deficit; Expenses [Fixed, Variable, Discretionary] + status Melebihi/Sesuai anggaran; baris "Tidak teranggarkan"; Bersih), lalu tabel per bagian: No · Item · Sub-item · Projected D/Q/P/T (T = Q×P) · Actual · Variance, diedit langsung di tabel (+ Tambah baris, ×, "Salin anggaran dari bulan sebelumnya"). Data `budget` (BudgetLine {ym, section, item, sub, due?, qty, price}) di private/finance.json. PROJECTED BERANTAI OTOMATIS (26 Nov 2026, `budgetAt/budgetPatch/budgetRemove/budgetGhost` di finance.ts): baris tersimpan JARANG (hanya di bulan ia diubah/ditambah/dihapus; rantai `key`, baris lama key = id); bulan tanpa baris sendiri mewarisi bulan terakhir ≤ bulan itu (mulai Nov 2026, bulan sebelumnya kosong), jatuh tempo digeser ke bulan itu; ubah angka = berlaku bulan itu & seterusnya; hapus = konfirmasi (Tidak / Ya, hapus selamanya) → penanda `removed`, bulan berikutnya muncul kotak "hantu" Masukkan lagi / Hapus juga (`ack`); tombol salin bulan lalu DIHAPUS; KONFIRMASI TURUNAN DATA: baris warisan (`from`) disorot kuning + banner "N baris menunggu dicek"; tombol ↻ per baris (di samping ×) dan "Konfirmasi Turunan Data (N)" sejajar tombol Ekspor → animasi ✓ 0,7 dtk lalu `budgetConfirm` menyimpan baris di bulan itu (nilai terkunci, tak lagi mengikuti bulan sebelumnya); panduan di halaman dev `/finance/guide` (`FinanceGuidePage.tsx`). Pemakai anggaran (cashflowView, finance-export) WAJIB lewat `budgetAt`, bukan `budget.filter(ym)`. Tabel Aset/Kewajiban di Dashboard dipecah per golongan + Subtotal. ACTUAL OTOMATIS dari Ledger (`allocateActuals`: Kategori = Item, Keterangan memuat Sub-item; tiap transaksi dihitung sekali). VARIANCE = Aktual − Anggaran (pengeluaran + = boros, merah). Dioptimalkan dari sheet (disetujui user): tanpa baris kosong ##/Rpxx, tanpa kolom Expected (= T), tanpa Actual/D/Q/P (sudah di Ledger/Jurnal). Isi anggaran contoh dari user SENGAJA tidak dimasukkan. WEALTH SYSTEM = FORMAT SHEET PEMILIK (diimpor dari sheet Nov 2026): kartu Aset · Kewajiban · Kekayaan bersih (vs bulan lalu) · Rasio utang · Kas dapat dipakai, porsi (aset per golongan, kewajiban per pos), lalu TABEL PER GOLONGAN yang diedit langsung (+ Tambah baris, ×, "Salin dari bulan sebelumnya"): aset Lancar · Investasi · Tidak Lancar · Produktif · Pribadi (`ASSET_GROUPS`; "Aset Tetap" sheet digabung ke Tidak Lancar), kewajiban Utang & Tunggakan · Paylater & Pinjaman Daring (`LIABILITY_GROUPS`). SALDO BERANTAI (`wealthSeries` di finance.ts): tiap pos punya `pid` tetap; baris pertama pos = definisi + saldo awal (Nov 2026 = SALDO PEMBUKA dari sheet, pencatatan otomatis mulai 25 Nov 2026), bulan tanpa baris = saldo akhir bulan lalu TERBAWA, baris perubahan di bulan lain = hanya kolom yang diubah (mengetik saldo akhir = rekonsiliasi → saldo awal bulan itu disesuaikan, tampil "Penyesuaian"; rekonsiliasi opsional); hapus pos lama = ditutup mulai bulan itu (`removed`). TRANSAKSI BUKU KAS punya 5 tombol jenis (Pengeluaran · Pemasukan · Belanja dengan utang · Bayar utang · Transfer/Menabung [type transfer]); Pengeluaran hanya boleh dari pos ASET (belanja memakai utang = tombol Belanja dengan utang). UTANG (keputusan pemilik 25 Nov 2026, menggantikan aturan lama "utang tidak dihitung"): SATU aturan pengeluaran `expenseParts()` di finance.ts dipakai SEMUA laporan (tahunan, bulanan, neraca saldo, Actual Cash Flow, Buku Kas, ekspor) → tidak ada hitungan ganda: out = jumlahnya · BELANJA DENGAN UTANG (type `debt` + `credit {source, cls consumptive|productive|unclassified, tenor, installment, firstDue, assetPid, ownLiab}`, amount = POKOK, `from` = pos utang KHUSUS pembelian itu [Bank → golongan Utang, lainnya → Paylater]) konsumtif/belum diklasifikasikan = pokok jadi pengeluaran pada tanggal belanja (kategori kosong → "Belum dikategorikan"), produktif = 0 (pokok jadi aset tertaut lewat `to` = aset, golongan bawaan Aset Produktif) · BAYAR UTANG (type `debt` tanpa credit; `split {principal, interest, fee}`, `planTx` = id pembelian) = bunga + denda saja, kategori "Biaya utang" (pokok tidak pernah dihitung lagi). Kas TIDAK berubah saat belanja dengan utang; saat bayar kas turun sebesar total, utang turun sebesar pokok saja (`wealthSeries`). Jadwal: pokok & bunga dibagi rata per tenor (`splitEven`, sisa pembulatan ke cicilan TERAKHIR), jatuh tempo tanggal sama tiap bulan (tak ada → akhir bulan, `dueDate`); cicilan × tenor < pokok ditolak. Operasi buku murni di `src/lib/finance-credit.ts` (addPurchase, makePayment, editPurchase, deleteTx): pembelian yang sudah dicicil TIDAK bisa dihapus & pokok/cicilan/tenor/tanggal pertama terkunci (klasifikasi, sumber, kategori, keterangan tetap boleh); hapus pembayaran boleh (sisa, cicilan ke-x, jatuh tempo dihitung ulang); keluar dari produktif = konfirmasi lalu aset tertaut dihapus (bolak-balik aman). Data lama "Belanja Paylater" (debt dari pos utang tanpa credit) → `normalizeTxs` menambah `credit: {cls: "unclassified"}`; filter "Belum diklasifikasikan" + tombol Ubah di Jurnal. Wealth > Kewajiban punya kolom Sumber · Klasifikasi · Tenor · Cicilan ke-x dari n · Jatuh tempo berikutnya. CSV Jurnal: kolom Sumber, Klasifikasi, Tenor, Pokok, Bunga, Denda. Validasi simpan di `server/finance-clean.ts` (`cleanFinance`, dipakai saveFinance) — kolom baru WAJIB didaftarkan di sana. Uji: `npm run test:finance` (scripts/test-finance-credit.ts, data buatan). Cadangan sebelum fitur ini: private/finance.backup-before-credit.json. TABEL ber-Item sama (Cash Flow, Wealth, rincian Dashboard, Buku Kas per Kategori) dikelompokkan jadi baris induk ▸/▾ (tertutup bawaan, `groupRows` di src/lib/finance-groups.ts, nama dibandingkan `looseKey`). Form Buku Kas: Pemasukan/Pengeluaran WAJIB memilih pos Dari/Ke bila bulan itu sudah punya pos Wealth (bulan rekap tanpa pos tetap boleh); Bayar utang ditolak bila melebihi sisa utang. Kartu Buku Kas = "Saldo kas (aset lancar)" dari Wealth System (tanpa pos → "Akumulasi surplus"); Neraca Saldo = akumulasi masuk−keluar dari nol (diberi keterangan, BUKAN saldo rekening). Angka Rupiah dibaca `parseRupiah` ("Rp12.500,00" = 12500), kuantitas `parseDecimal` (koma desimal). Simpan otomatis mencoba ulang tiap 5 dtk saat gagal; tidak pernah menyimpan bila pemuatan awal gagal dan pos Dari/Ke (`from`/`to` = pid): from aset −, to aset +, from kewajiban = utang baru (paylater), to kewajiban = terbayar +. Kolom jurnal Rekening/Kantong Jago/Rekening BSI diisi otomatis dari pos kas. Kolom tabel kas: Saldo awal · Mutasi · Saldo akhir · Saldo minimum (`locked`, mis. Mandiri Rp25.000, BSI Dana Darurat & E-mas Rp50.000) · Dapat dipakai = max(0, saldo − minimum); saldo tetap dihitung penuh sebagai kekayaan. Golongan bernilai: Nilai beli · Nilai kini · NILAI JUAL (= `amount`, yang dihitung — keputusan pemilik). Kewajiban: Kreditur · Total · Cicilan · Terbayar · Sisa (= `amount` = total − terbayar, otomatis) · Status Lunas/Berjalan otomatis. Nomor rekening TIDAK disimpan. Nilai iPhone 13 sementara (pemilik masih riset). Teks `fin.w.*`. JURNAL TRANSAKSI = FORMAT PEMILIK: ringkasan In · Out · Variance lalu tabel 12 kolom Timestamp · Tanggal (dd/mm/yyyy) · Kuantitas · Jumlah (Rp…,00) · Kategori · Keterangan Lainnya · Jenis · Rekening Transaksi · Kantong Bank Jago · Upload Invoice (tautan) · Platform Transaksi · Rekening BSI; datanya dari form Ledger (FinanceTx kolom opsional ts/qty/account/jagoPocket/invoice/platform/bsiAccount; ts otomatis saat dicatat). EKSPOR (tombol "⤓ Ekspor" di ATAS tab → popover `ExportDialog.tsx`): pilih TAB (satu/beberapa/semua) · PERIODE (bulan terpilih/rentang bulan/semua data) · FORMAT CSV/XLSX/PDF. Isi disusun `buildFinanceExport()` (src/lib/finance-export.ts, lembar = kolom bertipe + angka mentah; Dashboard ringkasan per bulan, Cash Flow baris + ringkasan, Wealth ringkasan/Aset/Kewajiban, Jurnal 12 kolom format pemilik, Buku Kas + per kategori). CSV dibuat di browser (beberapa tab = tabel berurutan); XLSX (exceljs, devDependency) & PDF (pdfkit, huruf Old Standard TT + Playfair dari @fontsource, A4 mendatar) dibuat dev server `server/finance-export.ts` lewat `POST /api/admin/finance/export` (balasan berkas). PDF bahasa Jepang → label Inggris (font tanpa aksara Jepang). DASHBOARD = diagram garis per tahun (`FinanceChart`, dipakai juga halaman depan) → pemilih tahun → Income Trend & Outcome Trend (tabel Jan–Des: jumlah + % perubahan dari bulan sebelumnya; Januari vs Desember tahun lalu, sebelumnya 0 → 0%; di samping judul total & rata-rata per bulan [tahun berjalan dibagi bulan yang sudah berjalan]) → pembatas → Ringkasan bulan terpilih (status Surplus/Defisit/Impas + selisih vs bulan lalu; rasio masuk-keluar) → Ringkasan Pemasukan & Pengeluaran (SUMBER DATA BELUM DITENTUKAN user, placeholder) → Neraca Saldo (saldo akumulatif per bulan: awal, masuk, keluar, akhir). → ASET lalu KEWAJIBAN (masing-masing, tepat di bawah judul: TABEL RINCIAN per pos × Jan–Des + baris Total; lalu diagram batang + diagram garis `MonthlyCharts.tsx` + tabel Pertumbuhan per bulan format Income Trend; di samping judul: Terakhir & rata-rata bulan bercatatan). Data aset/kewajiban = `balances` di private/finance.json (`BalanceItem` {ym, kind, group, name, sub, category, amount, purchase/current/locked | total/installment/paid} = nilai AKHIR BULAN), diisi di tab WEALTH SYSTEM (bukan lagi Buku Kas); tabel rincian Dashboard memakai label "Item · Sub-item"; server memvalidasi `balances` (angka ≥ 0). BUKU KAS = form catat + daftar per bulan. Helper di `src/lib/finance.ts`. Semua teks kamus `fin.*` 5 bahasa (bukan lagi khusus Indonesia); saran kategori tetap data Indonesia. Ledger pribadi: catat transaksi (tanggal, pemasukan/pengeluaran, kategori, jumlah Rp, catatan), navigasi bulan, saldo & ringkasan per kategori, Ekspor CSV. Data `private/finance.json` (API GET/PUT /api/admin/finance, simpan otomatis; gitignored). Bahasa halaman = Indonesia.

- PENGAMAN SIMPAN /finance (26 Nov 2026): GET /api/admin/finance mengembalikan `rev` (sha1 isi private/finance.json); PUT wajib membawa `baseRev` = rev saat dimuat/terakhir disimpan, bila berkas sudah berubah dari luar (tab lain, edit manual) server menolak `{ok:false, stale:true}` dan halaman berhenti menyimpan (pesan `fin.stale`, muat ulang). Halaman TIDAK menulis berkas bila data sama dengan yang dimuat (dulu: membuka halaman saja menimpa berkas). Edit berkas finance.json dari luar → muat ulang halaman /finance sesudahnya. Bayar utang/pengeluaran/transfer melebihi saldo pos asal = PERINGATAN (`fin.k.lowCash`), tidak memblokir.

- DEBT PAYMENTS di Monthly Cash Flow (26 Nov 2026): `dues` di private/finance.json = `DebtDue {id, pid, due YYYY-MM-DD, amount}` (tagihan terjadwal per pos utang, mis. detail paylater Kredivo; terdaftar di `cleanFinance`). Tagihan yang tanggalnya jatuh di bulan terpilih tampil OTOMATIS di bagian "Debt payments" (`debtDuesView`, FinancePage) — BUKAN pengeluaran, tidak masuk total Expenses (pokok utang sudah dihitung lewat `expenseParts`). Aktual = pokok transaksi Bayar utang ke pos itu, dialokasikan FIFO ke tagihan berurutan tanggal (`dueStatus`, finance.ts); status Paid/Partly paid/Upcoming/Overdue. Kredivo (dicatat 25 Nov 2026): 5 tagihan = Rp885.750 = total utang, belum ada yang dibayar; "N hari" dari user = N HARI DARI HARI INI (bukan tanggal) → jatuh tempo 30 Nov, 7 Des (2×), 19 Des, 20 Des 2026. Belum ikut ekspor.

## Habit Tracker (`/habits`)
- `src/pages/HabitsPage.tsx`, dibuka dari Learning Path → kategori "Self-Development" (paling bawah, profile.json `learning`) → "Habit Tracker". Dua tab lewat hash (#prayer, #restraint):
  Pelacak Sholat (5 sholat × 5 status buatan pemilik, `PRAYER_STATUS` di habit-store.ts: Di Masjid #d4ebc0 · Telat #ffc9a3 · Tepat Waktu #bcdff5 · Qada #fbcfcf · Bolos #b30000; terlaksana = 4 pertama, Bolos tidak; kode 0 = belum diisi, format lama dimigrasi; tabel STATISTIK setahun di atas kalender: jumlah per status, belum diisi, terlaksana/slot jatuh tempo, hari berjalan, target 100% = hari setahun × 5; MENGIKUTI WAKTU — hari ini hanya sholat yang waktunya sudah masuk (jadwal Cianjur, prayer.ts) yang bisa diisi, yang lewat & kosong disorot "Sudah sholat?"; hari lalu semua terbuka; ringkasan bulan) dan Pelacak Pengendalian Diri (nama netral; strukturnya SAMA dengan tab sholat: tabel statistik setahun, kartu streak, 2 grafik garis, kalender berwarna, CSV). Laporan harian = 4 kategori buatan pemilik (`RESTRAINT_STATUS`: Held Firm (Safe) #d4ebc0 · Only Watch #ffe29a · Only Nut #ffc9a3 · Both #b30000; panel: tombol Held Firm atau Slipped → muncul pilihan Only Watch/Only Nut/Both; kode 0 = belum diisi; format lama {status:clean|slip} dimigrasi → 1 / 4). Laporan Slipped punya kolom "Kapan terjadinya" (`when`, teks bebas + saran datalist: Sebelum Tidur, Mandi Pagi, & yang pernah dipakai; ikut CSV). Streak = hari beruntun Held Firm. Riwayat Excel 14 Feb–2 Nov 2026 (218 hari; PMO=Both, MO=Only Nut, P=Only Watch; "(Hesitate)" → catatan) sudah diimpor ke private/habit-tracker.json (cadangan: habit-tracker.backup.json). Komponen grafik bersama di src/components/habits/charts.tsx (PrayerInsights & RestraintInsights).
  Keduanya = kalender bulanan memakai `MonthView` (src/components/calendar/month.tsx) + `useSystem`/helper tanggal (src/lib/calendar-system.ts) yang dipakai bersama /calendar
  (diekstrak dari CalendarPage; MonthView punya prop `renderCell` & `selected`; MiniMonth punya `dayClass` & `selected`). Ada pilihan tampilan Bulan | Tahun (12 MiniMonth, warna sel menurut status). Klik tanggal → panel laporan; hari depan tak bisa diisi. Autosimpan.
  Penyimpanan: MODE ADMIN = berkas `private/habit-tracker.json` di laptop (sumber utama; API GET/PUT /api/admin/habits, muat saat /habits dibuka, simpan otomatis 0,5 dtk setelah berubah; bila berkas belum ada, bahan awal `private/habit-import.json` = riwayat Excel). PENGUNJUNG ONLINE: tracker TIDAK ditampilkan sama sekali (hanya keterangan "pribadi, tidak ada data yang dibagikan"); Tracker/DataBar dijaga `isAdmin` sehingga kodenya terbuang dari bundle. Data tidak pernah ada di repo (folder private/ di .gitignore). PRIBADI: tidak masuk repo/JSON publik/Publish, tidak ikut "reset semua". Di bawah tabel statistik: dua kartu STREAK (`prayerStreak`, per sholat berurutan + ≈hari penuh): Tepat Waktu (Di Masjid/Tepat Waktu; putus oleh Telat/Qada/Bolos) dan Sholat Terus (putus hanya oleh Qada/Bolos; Telat tidak). Sholat hari ini yang belum waktunya/belum diisi dilewati; hari lalu kosong memutus. Lalu dua grafik SVG (src/components/habits/PrayerInsights.tsx): porsi status per bulan (batang bertumpuk, warna status) dan tingkat tepat waktu rata-rata 7 hari. Tombol "Ekspor CSV" (toCsv: UTF-8+BOM, koma; sholat = baris per hari, kolom per waktu berisi nama status). Teks UI di kamus `habits.*`.

## Tombol "+ Tambah" (Reading & Writing, mode admin)
- Di samping judul tiap bagian bertipe list pada /hobbies/reading & /hobbies/writing (`AddEntryButton`, src/components/admin/, lazy di HobbyPage, hanya `import.meta.env.DEV`).
  Pop-up: judul, penulis, tahun, sumber URL (wajib di Reading = tulisan orang lain), isi teks 5 tab bahasa (+ pilihan bahasa asli); paragraf dipisah baris kosong.
  Simpan → `POST /api/admin/entry` → `addEntry()` (server/public-content.ts) membuat artikel di articles.json (Reading = reprint, Writing = own) + baris di hobbies.json (ringkasan otomatis dari 280 huruf pertama). Ikut tombol Publish. Bahasa yang kosong jatuh ke bahasa lain.

## Halaman buku (`/books/:slug`) — Reading → The Bookshelf
- Tiap buku di rak (layout books, punya `chapters`, bukan `live`) bisa diklik → `src/pages/BookPage.tsx`: daftar "Bab n" (judul bab TIDAK dikarang),
  lingkaran ✓ sudah dibaca, dan intisari per bab. Slug = `bookSlug()` (content.ts: judul EN huruf kecil bertanda hubung); prerender membuat rutenya otomatis.
- Data publik `content/reading-notes.json` `{ [slug]: { read: number[], notes: { "<bab>": "teks" } } }` (awalnya diisi dari `chaptersRead`;
  `bookChaptersRead()` memakai file ini, `chaptersRead` di hobbies.json tinggal cadangan). EDIT HANYA DI MODE ADMIN (npm run dev): tanda & textarea →
  `adminApi.saveReading` → `PUT /api/admin/reading/:slug` (server/admin-api.ts `saveReading`) → tulis file → ikut tombol Publish.
  Pengunjung online read-only; baris hanya bisa dibuka bila ada intisari. Intisari yang ditulis ikut PUBLIK saat di-Publish.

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

## Halaman Kredit (`/credits`)
- Dibuka dari baris "© … All rights reserved." di footer (Link). Bagian atas: Desain (nama) + palet (`PALETTE`, dulu di footer). `src/pages/CreditsPage.tsx`, data `content/credits.json`
  (5 bahasa; entri: name, by, license, href, note; bagian `pending` = sumber masih ditunggu). WAJIB diperbarui setiap menambah
  font, pustaka, suara, musik, gambar, atau teks pihak ketiga. Suara bel/detik/derau = sintesis Web Audio sendiri; grafis jam/ornamen
  = SVG sendiri. Musik gramofon: sumber & lisensi BELUM dicatat user (Quixotic = OST Lies of P, NEOWIZ).

## Media sosial (halaman Contact) & Tampilan (Settings)
- `contact.socials` di cv.json (platform, label, handle, url) → kolom "Social Media" di bawah "Open To" (ContactPage.tsx),
  tautan teks (gaya sama dengan kanal kontak) + logo kecil. Logo = path SVG Simple Icons (CC0) di `src/lib/social-icons.ts` (+ warna merek, CSS `.social-icon` / `--brand`).
  Akun diambil dari situs Art Flow's ON milik user (hansayyubi; LinkedIn hansalayyubi).
- Panel "Display/Tampilan" di /settings (paling atas): `src/lib/display-settings.ts` (localStorage `display-settings`,
  useSyncExternalStore, snapshot server "color") → `<html data-display>`: `color` | `mono-media` (img/svg/video/canvas
  grayscale, logo sosial ikut warna teks) | `mono-all` (filter di <html>). CSS di globals.css sebelum @media print.
  Slider "Kepekatan kertas" (`opacity` 0,3–1, bawaan 0,78) → CSS var `--sheet-alpha` di <html> → latar `.page-sheet` (color-mix paper); rendah = jam latar tembus di belakang teks.

## Navbar: ikon mata & roda gigi
- RODA GIGI tidak lagi tautan langsung: membuka popover "Quick Settings" (`QuickSettings.tsx`, dipakai `NavIcons.tsx`; id `quick-settings`; tombol MATA di navbar SUDAH DIHAPUS): sakelar Hide UI (= mode bare: SELURUH UI termasuk NAVBAR tersembunyi lewat `header[data-navbar]` `visibility:hidden`; saat aktif muncul roda gigi mengambang `BareGear` di pojok kanan atas = jalan kembali selain Escape) + Mute every sound, dan tombol teks "More Settings →" paling bawah menuju /settings. Tutup: klik di luar / Escape (bare-store `escapeIsFree()` melewati popup ber-`aria-expanded` di header). MUTE = `src/lib/mute-store.ts` (prefStore "mute-all", ikut "Kembalikan ke bawaan"): semua suara Web Audio lewat `masterOut(c)` di chime.ts (master gain; JANGAN sambung ke `c.destination` langsung), `<audio>` musik (MusicProvider) & basmalah ikut `muted`. Suara baru WAJIB lewat `masterOut`.

- `src/components/NavIcons.tsx` (absolute di pojok paling kanan Navbar) kini HANYA memuat roda gigi (`QuickSettingsMenu`). Mode HIDE UI (`src/lib/bare-store.ts`, tidak disimpan; `<html data-bare>` → `.page-sheet`, `.page-scrollbar` DAN `header[data-navbar]` `visibility:hidden`) dinyalakan dari popover roda gigi atau ESCAPE (sakelar nyala/mati, kecuali sedang mengetik atau ada popup terbuka [`#music-panel`, `#quick-settings`, modal Meja Belajar, dropdown navbar] — `escapeIsFree()` di bare-store.ts). Saat aktif, `BareGear` (roda gigi mengambang kanan atas, z-80) membuka popover yang sama. Cetak & Publish ada di baris kecil di atas masthead; timeline/tab lain tidak berubah.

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

## Bahasa (EN / ID / FR / JP / SHK)
- `LANGS = en, id, fr, ja, shk` (= kunci di content/*.json). Label tombol dari `LANG_SHORT` (Jepang "JP"),
  `<html lang>` dari `LANG_HTML` (`shk` → "en").
  Menambah bahasa: `LANGS`, `LANG_NAMES`, `LANG_SHORT`, `LANG_HTML`, kamus di `DICT`, lalu isi teks di `content/*.json`.
- `shk` = English Shakespearean (Early Modern English: thou/thee, -eth, 'tis). Pengunjung disapa "thou";
  profil memakai nama "Hans" (tanpa kata ganti bergender). CV tetap EN.
- Jepang: font cadangan Noto Serif JP (400/700, @fontsource, unicode-range); `.italic` dimatikan untuk `:lang(ja)`.
  Konten Jepang ditulis gaya koran (だ・である調), tanpa kata ganti bergender.
- Default EN. Bahasa disimpan di state `LangProvider` (client, di `App.tsx`): terbawa antar halaman,
  reset ke EN saat website dibuka ulang. Tidak ada routing per bahasa.
- Teks UI: kamus `DICT` di `src/lib/i18n.ts` → pakai `<T k="..." />`.
- Teks konten: tipe `Localized` (`string` atau `{en,id,fr}`) → pakai `<L v={...} />` / `<LParagraphs />`.
  Fallback ke EN bila bahasa kosong.
- Context + `useLang()` ada di `src/components/i18n/lang-context.ts` (file komponen hanya boleh export komponen — aturan fast refresh).
- Tombol `LangSwitcher` di navbar: klik = bahasa berikutnya, klik kanan = dropdown.
- Tombol & teks admin di /timeline (tombol tambah, pop-up gulungan, Publish di masthead) SUDAH diterjemahkan ke 5 bahasa: kunci `tl.*` di DICT (placeholder `{kind}` `{lang}` `{year}` diganti lewat `.replace`); pesan sukses disusun di klien. Admin lain (+ Tambah Reading/Writing, Habit, Keuangan, dll.) masih berbahasa Indonesia.

## Struktur
- `index.html` — template (placeholder `<!--app-head-->`, `<!--app-html-->` untuk prerender)
- `src/main.tsx` (entry client + import font & CSS), `src/entry-server.tsx` (render untuk prerender), `src/App.tsx` (layout + routes)
- `src/pages/` — `HomePage`, `TimelinePage`, `GammaPage`, `NotFoundPage` (folder `admin/` sudah dihapus)
- Navbar `sticky top-0` (menempel saat scroll). Menu: Home · Portfolio · Certificates · Contact, lalu bahasa; ikon MATA & RODA GIGI (Settings) menempel di pojok PALING KANAN navbar
  (absolute right, cermin tombol musik di kiri; `NavIcons.tsx`). Tombol cetak TIDAK ada di navbar (hanya di baris kecil masthead).
  Baris kecil DI ATAS baris tanggal masthead (Masthead.tsx, data-snapshot-skip): "Hide/Show papers" (md+, `cardsHidden` di display-settings,
  juga sakelar di Settings → Display) · Print (`PrintButton ear`) · **Publish** (dev saja; dulu "Quiller Realm" → /admin, halaman itu dihapus). FOOTER = hanya baris "© tahun Nama. All rights reserved." → /credits (permintaan user). Timeline ditautkan dari
  halaman depan, Catatan Edisi dari masthead, palet & desain di halaman Kredit.
- `src/components/` — Navbar, Masthead, Timeline, Section, Dispatch, Footer, PlansToggle; `admin/` editor; `i18n/`
- `src/lib/` — `types.ts`, `content.ts`, `admin.ts`, `admin-api.ts`, `meta.ts`, `i18n.ts`, `format.ts`, `palette.ts`
- `src/styles/globals.css` — token Tailwind + komponen CSS
- `server/` — kode Node khusus dev server (API admin, baca/tulis JSON, git). Import relatif pakai ekstensi `.ts`.
- `public/` — file statis (favicon)

## Desain
- STANDAR TIPOGRAFI = KATALOG kelas `.type-*` di globals.css (`@layer components`, blok "STANDAR TIPOGRAFI (katalog)"): ukuran ASLI situs (standar 48/40/32/24/20 px sempat dicoba lalu DIKEMBALIKAN atas permintaan user). Tiap `<h1>`–`<h4>` memakai SATU kelas `.type-*` (mis. `type-page-title`, `type-section`, `type-display`, `type-year`, `type-masthead`); JANGAN menulis `text-*`/`font-black`/`leading-*` langsung pada judul — ubah/ tambah kelas di katalog. Body tetap bawaan (16px/1.5).
- Palet (token Tailwind di `src/styles/globals.css`): `paper #f5eedc` (lembar koran, sepia terang), `parchment #ebdfc4` (latar luar), `fog #d6cab2`, `brass #775735`,
  `ink #1f1e18`, `olive #39372a`, `olive-deep #2d2c22`, `umber #544b3d`, `moss #454d32` (navbar),
  `gold #d4a72c` (bintang timeline).
  Efek buku tua (halus): `body::before` fixed (granul feTurbulence, vinyet tepi, bercak foxing) + `.page-sheet::before`;
  `.page-sheet` kini berlatar paper di atas body parchment. Tidak dicetak saat Ctrl+P.
  Daftar yang sama ada di `src/lib/palette.ts` (ditampilkan di footer) — jaga tetap sinkron
  (catatan: user menulis `544b3`, diasumsikan `#544b3d`).
- Font (self-host via paket `@fontsource/*`, di-import di `src/main.tsx`; nama family dipetakan di `:root` globals.css):
  UnifrakturMaguntia (masthead), Playfair Display (judul), Old Standard TT (isi),
  Mrs Saint Delafield (tulisan tangan untuk bagian nama `nameScript` di halaman depan;
  CSS var `--font-handwriting` → kelas `font-script`), Noto Serif JP (cadangan huruf Jepang).
  Daftar font juga ada di Footer — jaga sinkron.
- Scrollbar HALAMAN: bawaan browser disembunyikan (`html { scrollbar-width: none }` + `html::-webkit-scrollbar`) dan diganti
  `src/components/PageScrollbar.tsx` (dipasang di `App.tsx`): position fixed, melayang → lebar body tidak berubah, halaman tidak bergeser.
  Muncul saat scroll/hover tepi kanan/drag, memudar setelah 1,2 dtk. Thumb bisa di-drag, klik jalur = lompat 1 layar.
  Posisi ditulis langsung ke DOM (tanpa state). Tinggi halaman dipantau `ResizeObserver` di body.
- Scrollbar area gulir LAIN (popover musik, dll.): gaya klasik via `::-webkit-scrollbar` (JANGAN set `scrollbar-color` global —
  itu mematikan gaya webkit); Firefox: `scrollbar-width: thin` di `@supports (-moz-appearance: none)`. Kelas `.no-scrollbar` = bisa digulir tanpa scrollbar.

## Perintah
- `npm run dev` — http://localhost:411 (mode admin aktif)
- `npm run build` / `npm run preview` (alias `start`) — production (mode admin mati)
- `npm run lint`, `npx tsc --noEmit`

## Catatan
- User ngobrol pakai bahasa Indonesia kasual tapi pengen dijawab secara formal seakan akan claude adalah asisten dia (CEO).
- `@eslint/js` dikunci ke v9 (v10 butuh ESLint 10).

## Mind Palace (`/gamma/mind-palace`, PRIVAT — dev saja)
- Halaman `src/pages/MindPalacePage.tsx`, route dijaga `import.meta.env.DEV` di App.tsx (online = tidak ada). Tipe `src/lib/mind-palace.ts`.
- Catatan MANUAL = `private/mind-palace/<folder>/<judul>.md` (gaya vault Obsidian; `private/` di .gitignore). Judul = nama berkas; FOLDER boleh bersarang (subfolder sungguhan,
  jadi vault bisa dibuka di Obsidian). id = `m:<jalur tanpa .md>`. Judul catatan manual UNIK (tautan `[[judul]]` memakai judul saja). Berkas/folder berawalan titik (.obsidian) dilewati.
- Catatan OTOMATIS (tidak ditulis ke folder, dihitung saat dibuka di `server/mind-palace.ts`): tiap bab Reading yang sudah dibaca
  (`content/reading-notes.json`, judul "<Buku> · Bab n", isi = intisari bab) dan tiap artikel Writing `kind: "own"` (`content/articles.json`).
- Tautan `[[judul]]` di isi catatan (manual atau otomatis) → dihubungkan dua arah: "Tertaut dari" = backlink.
- API admin: `GET /api/admin/mind-palace`, `POST /api/admin/mind-palace/save` (`previousId` untuk ganti judul/pindah folder; `folder`), `POST /api/admin/mind-palace/delete`,
  `POST /api/admin/mind-palace/folder` & `/folder/delete` (hanya folder KOSONG). GET mengembalikan `{ notes, folders }`.
  Baca/tulis berkas lewat `server/private-data.ts` (`listVault`, `writeVaultNote`, `deleteVaultNote`, `createVaultFolder`, `deleteVaultFolder`; jalur divalidasi `vaultPath()` anti keluar-vault).
- Daftar catatan = POHON FOLDER dengan toolbar IKON (`MindIcons.tsx`): cari (buka/tutup kolom, hanya judul), catatan baru, folder baru, urutan A→Z/Z→A,
  buka/tutup semua folder (satu tombol), peta tautan. Reading dikelompokkan per buku (folder = judul buku, otomatis). Folder aktif (klik folder/catatan manual) =
  tujuan catatan/folder baru. Keadaan folder terbuka + arah urutan disimpan di localStorage `mind-palace-ui`. Pindah catatan antar folder = pilihan Folder di form Ubah.
- PETA OTAK 3D (tab `__brain__`, ikon otak di toolbar; `src/components/MindBrain.tsx`, bentuk di `src/lib/brain-shape.ts`): hologram otak (titik + garis jaring) di kanvas 2D dengan proyeksi
  perspektif buatan sendiri (tanpa library 3D). Bentuk PROSEDURAL (dua belahan elipsoid + celah tengah + lobus temporal + lipatan korteks + otak kecil + batang otak; ±1316 titik, 3016 garis).
  Tiap catatan = satu titik terang (posisi dari hash id → stabil, `assignNotePoints`); tautan = garis terang. Titik/garis latar tampil bertahap menurut urutan "terjauh-dulu"
  (`visibleDots`: 240 + 18×catatan, penuh ≈ 55 catatan) dan terang jaring ikut naik → makin banyak catatan makin jelas bentuk otaknya. Tidak berputar sendiri (hanya tarikan + kelembaman; putaran otomatis HANYA di transisi intro). GERAK DIHALUSKAN: yaw/pitch/zoom mengejar target (`yawT`…) dengan redaman eksponensial berbasis dt (tak bergantung frame rate; konstanta `follow` 13/24, zoom 9, peluruhan kelembaman 2,6),
  hover/label/cincin memudar halus (`hoverAmt`), titik catatan berdenyut, jaring bernapas, gelombang cahaya menyapu depan→belakang, denyut mengalir di garis tautan, otak "tumbuh" 1,5 dtk saat tab dibuka (semua dimatikan oleh mode kurangi-gerak). Klik ganda = kembali ke tampilan awal (jalur terpendek). Tarik = putar, gulir = zoom,
  klik titik = buka catatan. Peta 2D (`MindGraph`) tetap ada sebagai tab terpisah. Bila mengubah bentuk, render dulu ke gambar untuk memeriksa siluet.
- REMAKE VISUAL (26 Nov 2026, posisi elemen tetap): otak 3D = BACKGROUND utama layar penuh (`<MindBrain ambient>`, z-0; tab `__brain__` dihapus); SEMUA UI floating di atasnya (bilah atas, panel kiri, pane tengah, panel kanan) = kartu kaca `.neural-panel` (globals.css; tema Neural Network: simpul bercahaya di sudut, tab = simpul `.neural-tab`, baris catatan bertitik `.neural-dot`). Overlay `pointer-events-none`, hanya kartu `pointer-events-auto` → ruang kosong tetap bisa menarik/zoom/klik otak. Pane tanpa tab/catatan = tanpa kartu (otak terlihat). Tombol mata di bilah atas = sembunyikan UI (kembali: Esc / tombol mata pojok kanan atas).
  EFEK GYRO: `MindBrain` memakai `tilt` (kursor di window / `deviceorientation`, dihaluskan) → yaw ±0,1 rad, pitch ±0,07, geser pusat ±12 px + sway pelan; mati dengan kurangi-gerak.
  HOVER TITIK 3D → kartu pratinjau kecil `.peek-card` (kicker sumber/folder, judul, ±140 huruf isi, jumlah tautan) di dalam `MindBrain` (state `peekId`, posisi anchor `.peek-anchor` ditulis lewat ref tiap frame, membalik sisi dekat tepi); animasi HUD sci-fi murni CSS (clip-path membuka, siku, scanline, teks "mengetik", garis penghubung). Mati dengan kurangi-gerak.
  PENULISAN (klik kanan di editor): `MindEditor` (`MindEditorMenu.tsx`) = textarea + menu konteks (Level: Title/Subtitle/H1–H6/Teks biasa; Blok: Quote/Table/Math/Code/Footnote; Gaya: Bold/Italic/Strike/Highlight; Ctrl+B/I). Fungsi murni di `src/lib/md-format.ts` (teks+seleksi → teks+seleksi, toggle); diterapkan lewat `execCommand("insertText")` pada bagian yang berubah supaya undo/redo bawaan browser tetap jalan. Renderer `MindMarkdown.tsx` (menggantikan `Body`; parser sendiri + `katex` untuk math, CSS `.md-*` di globals.css). Sintaks di berkas .md: `@title `/`@subtitle ` (khusus), `#`–`######`, `> `, `- `, tabel pipa, ``` kode, `$$` math & `$x$`, `**b**` `*i*` `~~s~~` `==hl==`, footnote `[^n]` + `[^n]: isi`, `[[tautan]]`. KaTeX hanya di halaman privat (tidak masuk dist).
  TOMBOL PANEL: ciutkan panel = ikon di dalam tiap panel (kiri: ujung toolbar; kanan: atas); saat diciutkan muncul pegangan kecil di tepi untuk membuka lagi; "← Kembali" diganti tombol ✕ di ujung kanan bilah atas.
  PANEL SIKU (permintaan user: tanpa rounded): `.neural-panel` radius 0 + siku HUD tebal di sudut kiri-atas/kanan-bawah (seperti `.peek-card`). OTAK DI TENGAH RUANG BEBAS: panel samping sama lebar (`w-72`); `MindBrain` prop `inset={{left,right}}` (300 px bila panel terbuka, 0 saat UI disembunyikan) → pusat proyeksi digeser `(left−right)/2` dan ukuran memakai lebar bebas, dihaluskan eksponensial (mengikuti animasi panel).
  SETTINGS (roda gigi di bilah atas → `SettingsMenu`): tema font Sci-fi (default; `.mind-fonts`) | Classic (font situs: Playfair/Old Standard TT), disimpan di `mind-palace-ui.font`; label otak 3D (`labelFont`) ikut.
  ANIMASI HUD sci-fi (globals.css blok "Animasi HUD", `.hud-*`; mati dengan kurangi-gerak): sembunyi/tampil UI = tiap kartu `.hud-item` menutup/membuka dari garis tengah bertahap (`data-hidden` di `.hud-root`); collapse/expand panel samping = wipe `.hud-content` + baris `.hud-row` berurutan + `.hud-sweep`; kartu pane = `PaneCard` (tetap terpasang ±260 ms agar animasi keluar `hud-leaving` jalan; JANGAN setState saat render di sini — dulu memicu render ganda tiap ketikan; pane editor = `.hud-solid` tanpa backdrop-filter agar mengetik ringan); ganti catatan = judul `.hud-type` mengetik + isi `.hud-lines` terbuka per baris.
  FONT SCI-FI (`.mind-fonts` di globals.css, wrapper halaman bila tema Sci-fi): masthead "The Mind Palace" = Montserrat (`.mind-masthead`), heading & body = Google Sans (@fontsource/montserrat, @fontsource/google-sans, OFL; CSS-nya di-import di MindPalacePage.tsx agar tidak masuk bundle publik → TIDAK perlu entri /credits). Karena token font situs `@theme inline`, override lewat variabel dasar `--font-unifraktur/--font-playfair/--font-oldstandard`.
  MODE TERANG DIHAPUS: UI selalu gelap (`.mind-dark` tetap menimpa token warna di wrapper; `MindGraph` selalu `dark`).
- TRANSISI ANTAR HALAMAN (global): konten `<main>` dibungkus `<div key={pathname} className="page-fade">` di App.tsx → pudar 0,3 dtk (keyframe `page-fade`, tanpa geser). Mati dengan "kurangi gerak".
  Musik & jam tetap di luar kunci, jadi tidak ikut terputus. Halaman Mind Palace (layar penuh) tidak memakai wrapper ini.
- TRANSISI THE VANISHING HOURGLASS (kartu Ni di /gamma → /timeline): JAM PASIR 3D hologram yang PERLAHAN LENYAP JADI PARTIKEL (bukan jam saku). Model murni di `src/lib/hourglass.ts`
  (±2160 titik: kaca = cincin × meridian, rangka = 2 pelat + 4 tiang, pasir atas/bawah/aliran; tiap titik punya waktu lepas `start`, arah & jarak; `frame(t,out)` menghitung posisi & terang;
  muncul bertahap 0–0,8 dtk → pasir mengalir → mulai `T0`=1,0 dtk titik terlepas dari ATAS ke bawah, melayang naik berputar & memudar selama `DUR`=2,3 dtk; garis penghubung hilang lebih dulu).
  Digambar di `src/components/HourglassDissolve.tsx` (kanvas, perspektif, titik dikelompokkan per warna × terang). Store `src/lib/hourglass-transition.ts` (`startHourglassTransition`, 3400 ms sebelum pindah,
  600 ms pudar, KLIK = lewati → pudar 220 ms) + `HourglassTransitionLayer` (App.tsx, lazy + dev saja, di luar rute). Palet sama dengan transisi Mind Palace. Mode kurangi-gerak = langsung pindah.
  Periksa bentuk/lenyapnya dengan merender `frame()` ke gambar pada beberapa waktu sebelum mengubah.
- LOADING GAMMA ("Te Ni Se Fi" + γ): dipindah ke `src/lib/gamma-veil.ts` (store: `startGammaVeil(go)`, VEIL_IN 450 / VEIL_HOLD 1300 / VEIL_OUT 600 ms) dan `src/components/GammaVeil.tsx` (`GammaVeilLayer`, dipasang di App.tsx di luar rute).
  Dipakai jarum detik (GammaHand → /gamma) dan tombol "← Kembali" di Mind Palace (→ history back). Mode kurangi-gerak = langsung pindah.
  ISI 3D (kanvas, palet KERTAS dari token --color-ink/brass/gold): `src/components/GammaOrbit.tsx` + geometri `src/lib/gamma-orbit.ts` — γ = 3 kurva Bézier (2 lengan + ekor melengkung ke kiri-bawah) yang ditiup jadi TABUNG
  (penampang oktagon, ±890 titik, ±1320 garis); titik tersebar berkumpul membentuk γ (0,75 dtk) lalu γ berayun ±0,75 rad; Te · Ni · Se · Fi mengorbit di cincin miring (kata di depan menyala emas & membesar, di belakang meredup).
  KLIK di layar = lewati: `skipGammaVeil()` → pindah segera + pudar cepat (VEIL_SKIP_OUT 220 ms). Aturan CSS simbol/kata lama sudah dibuang. Periksa bentuk dengan merender geometri ke gambar sebelum mengubahnya.
- TRANSISI MASUK: klik kartu The Mind Palace di /gamma → `startMindTransition` (`src/lib/mind-transition.ts`, store di luar React) → `MindTransitionLayer` (App.tsx, lazy + dev saja, dipasang di LUAR rute
  supaya bertahan saat halaman berganti): layar gelap, hologram otak terbentuk (`MindBrain intro`) 2,6 dtk, pindah ke /gamma/mind-palace di baliknya, lalu memudar 0,8 dtk. Mode kurangi-gerak = langsung pindah.
- Catatan otomatis tidak bisa diubah/dihapus dari halaman ini. Backlink di halaman Reading/Writing belum dibuat.
- LAYOUT PENUH (gaya Obsidian): `/gamma/mind-palace` dirender LANGSUNG di App.tsx (early return, tanpa navbar/masthead/jam/footer; dev saja).
  Halaman `fixed inset-0`: bilah atas (label "The Mind Palace" pojok kiri atas + "← Kembali" ke /; tombol panel kiri, pisah pane, panel kanan).
  Panel kiri = daftar catatan (pohon folder, toolbar ikon); panel kanan = Tertaut dari / Menautkan ke untuk catatan aktif di pane fokus.
  Panel bisa disembunyikan (lebar 0 + transisi; area utama melebar). Area utama = pane (1, atau 2 bila Pisah); tiap pane punya bilah tab sendiri (tab = catatan atau Peta tautan `__graph__`).
  Mengubah judul/folder catatan mengganti tab lama. Keadaan panel & folder terbuka di localStorage `mind-palace-ui`.
- (Lama, sudah tidak dipakai) Layout margin kiri: daftar catatan = PANEL MARGIN KIRI lembar koran di layar ≥ 106rem (kartu `.paper-card`, CSS `.front-margin .margin-left-wide`,
  cermin margin kanan halaman depan); di layar lebih sempit tetap kolom kiri grid. Isi sama (`listPanel` di MindPalacePage.tsx). Margin KANAN (backlink/tautan) belum dipindah.
- Graph view (`src/components/MindGraph.tsx`, tombol Peta tautan): simulasi gaya hidup (tolak, pegas tautan, gravitasi, pendinginan alpha) lewat requestAnimationFrame;
  posisi ditulis LANGSUNG ke atribut SVG (bukan state) agar mulus. Node bisa ditarik, klik = buka catatan, hover = tetangga menyala. Mode kurangi-gerak (`data-reduce-motion`) = langsung tenang tanpa animasi.
