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
- Mode admin = `import.meta.env.DEV` (`src/lib/admin.ts`). Saat build bernilai `false`, jadi route admin
  (lazy import di `src/App.tsx`) terbuang dari bundle dan `/admin*` jatuh ke halaman 404.
- Baca/tulis data lewat **API dev server** `server/admin-api.ts` (plugin Vite, `apply: "serve"`) di `/api/admin/*`.
  Plugin ini tidak ada di `vite build` / `vite preview` → tidak pernah online.
- Setiap handler API WAJIB memanggil `assertAdmin()` (`server/guard.ts`). Setiap pembacaan `private/` lewat
  `server/private-data.ts`; kode di `src/` TIDAK BOLEH meng-import apa pun dari `server/` atau membaca `private/`.
- API menolak request dengan Origin lain atau non-JSON (proteksi CSRF ke localhost).
- Client memanggil API lewat `src/lib/admin-api.ts`.
- Dev server dikunci ke `localhost:411` (`vite.config.ts`, `strictPort`).
- Tombol Publish (`publish()` di `server/admin-api.ts`) = `git add content` + commit + push.
- Setelah build, cek `dist/` tidak mengandung teks halaman admin (mis. "Jurnal Pribadi", "/api/admin").

## Build & prerender
- `npm run build` = `tsc` → `vite build` (client) → `vite build --ssr src/entry-server.tsx` → `scripts/prerender.mjs`.
- Prerender menulis `dist/index.html`, `dist/timeline/index.html`, `dist/contact/index.html`, `dist/changelog/index.html`, `dist/calendar/index.html`, halaman hobi & belajar, `dist/404.html` (daftar di `ROUTES`),
  mengisi `<title>`/description dari `src/lib/meta.ts`. Client lalu `hydrateRoot` (`src/main.tsx`).
- Halaman publik baru: tambahkan `<Route>` di `src/App.tsx`, entri di `ROUTES` (prerender) dan `TITLES` (`meta.ts`),
  dan panggil `usePageTitle()` di halamannya.
- Render harus sama di server & client (hydration): jangan baca `window`/`localStorage`/`Date` saat render — pakai `useEffect`.

## Timeline horizontal (`/timeline`)
- `src/components/YearTimeline.tsx`: satu titik per tahun di garis horizontal. Pengaturan di `timeline`
  pada `content/profile.json`: `start`/`end` (2002–2067 inklusif = 66 titik), `birthYear`, `starMin`.
  Efek fisheye saat hover (`DISTORTION`, lensa dipersempit `LENS_SHRINK` px per sisi): titik dekat kursor menjauh & membesar, ukuran = sebanding jarak ke
  tetangga terdekat → tidak pernah tumpang-tindih. Tahun tampil di atas titik yang di-hover.
  Klik/panah = pilih tahun → catatan tahun itu tampil di bawah (pakai komponen `Timeline` vertikal).
- Simbol: titik brass = ada catatan, ★ kuning (`--color-gold`) = ≥ `starMin` pencapaian, bendera brass =
  tahun lahir, bendera kotak-kotak = tahun sekarang (dibaca di browser via `useSyncExternalStore`,
  null saat prerender), ring brass = rencana (admin), abu-abu = kosong. Ada legenda di atas garis.
- Rencana privat ditampilkan lewat `PlansToggle` (mode admin saja) → diteruskan sebagai prop `plans`.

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

## Peluncur 1-klik (L'Incorruptible.exe)
- Sumber `tools/launcher/Launcher.cs`, kompilasi: `powershell -ExecutionPolicy Bypass -File tools/launcher/build.ps1`
  (csc.exe bawaan .NET Framework, ikon dari `public/favicon.ico`) → `L'Incorruptible.exe` di root (di .gitignore).
- Bila port 411 belum aktif: jalankan `npm run dev` TANPA jendela (log → `%LOCALAPPDATA%\LIncorruptible\dev-server.log`),
  tunggu siap (≤ 90 dtk). Lalu buka website di JENDELA APLIKASI sendiri: Edge (cadangan Chrome) `--app=http://localhost:411/`
  dengan profil terpisah `%LOCALAPPDATA%\LIncorruptible\app-profile` (tanpa tab/kolom alamat, tidak bercampur dengan
  browser biasa; localStorage pemutar/Pomodoro/Big Ben tersimpan di profil ini).
- Peluncur menunggu sampai semua proses berprofil itu tertutup (WMI, System.Management) lalu `taskkill /T` server yang
  ia nyalakan → tutup jendela aplikasi = server mati. Server yang sudah menyala sebelumnya tidak dimatikan.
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
  `useServerNow()` + `wibParts()` (WIB). Bingkai luar (`OuterFrame`: pita garis halus 240 garis, manik-manik, 6 jambul sulur `Crest` di 0/60/…/300°, digambar di LUAR viewBox
  dengan `overflow-visible` → ukuran piringan tetap; ikut warna `--clock-face`). Ornamen sulur di 4 sudut latar (SVG gambar sendiri — JANGAN pakai aset Freepik dll.).
- Menit 00 (toleransi 5 dtk, sekali per jam) → `ringHour()` (chime.ts). Matikan lonceng: Settings → Bel Jam (checkbox, `bigben-store`
  "muted"). Klik jam WIB di masthead (`LiveClock`) = sembunyikan/tampilkan jam dinding (`bigben-store` "hidden"; ornamen tetap).
- `src/lib/chime.ts`: Web Audio, tanpa file. Suara JAM PENDULUM (permintaan user): Westminster frasa 2–5 pada chime rods
  (G♯5 F♯5 E5 B4, parsial batang 1·2,76·5,40, gema pendek) + gong spiral C3 sebanyak jam (1–12, jeda 1,7 dtk) + klik palu.
  Audio baru diizinkan setelah interaksi pertama pengunjung (`unlockAudio` di pointerdown/keydown) — tanpa itu dilewati diam-diam.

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
- `src/components/NavIcons.tsx` (absolute di pojok paling kanan Navbar): ikon MATA = mode "lihat latar saja" (`src/lib/bare-store.ts`, tidak
  disimpan; `<html data-bare>` → `.page-sheet` & `.page-scrollbar` visibility hidden, navbar tetap; Escape = keluar) dan RODA GIGI
  klasik = tautan /settings (dulu di Footer, kini dihapus dari sana).

## Jam Dinding di Settings
- Panel "Jam Dinding" (setelah Display): warna Piringan & roda gigi / Jarum jam / Jarum menit / Jarum detik (`src/lib/clock-settings.ts`,
  localStorage `clock-settings`, CSS var `--clock-face|hour|minute|second` di <html>, bawaan brass; nilai lama `hands` → ketiga jarum;
  poros tengah ikut warna jarum detik). Pemilih: `ClockColorPicker.tsx` = palet universal
  digulir ke samping (baris palet website, abu-abu, 24 rona × 7 terang) + kolom hex (#rgb/#rrggbb) + input color bawaan.
  Ornamen sudut TIDAK ikut (tetap brass).
- Sakelar on/off (komponen `Toggle` di SettingsPage, tuas kuningan role=switch): Display → ornamen sudut (`ornaments`), Jam Dinding →
  tampilkan jam (`bigben-store` hidden, sama dengan klik jam masthead) & bingkai ornamen (`frame`). `ornaments`/`frame` di display-settings.ts.
- Detak jam tiap detik: `clockTick` di sound-settings (bawaan MATI; gaya = TICK_STYLES, pitch, volume) → `clockTick()` chime.ts dipanggil
  BackgroundClock tiap detik. Dentang menit 00 = panel Bel Jam (gaya pendulum/menara/kotak musik).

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
- Halaman admin (editor, jurnal) tetap berbahasa Indonesia.

## Struktur
- `index.html` — template (placeholder `<!--app-head-->`, `<!--app-html-->` untuk prerender)
- `src/main.tsx` (entry client + import font & CSS), `src/entry-server.tsx` (render untuk prerender), `src/App.tsx` (layout + routes)
- `src/pages/` — `HomePage`, `TimelinePage`, `NotFoundPage`; `admin/` (`AdminLayout`, `AdminPage`, `JournalPage`)
- Navbar `sticky top-0` (menempel saat scroll). Menu: Home · Portfolio · Certificates · Contact, lalu bahasa; ikon MATA & RODA GIGI (Settings) menempel di pojok PALING KANAN navbar
  (absolute right, cermin tombol musik di kiri; `NavIcons.tsx`). Tombol cetak TIDAK ada di navbar (hanya di baris kecil masthead).
  Baris kecil DI ATAS baris tanggal masthead (Masthead.tsx, data-snapshot-skip): "Hide/Show papers" (md+, `cardsHidden` di display-settings,
  juga sakelar di Settings → Display) · Print (`PrintButton ear`) · **Quiller Realm** = tautan /admin (dev saja; nama pilihan user). FOOTER = hanya baris "© tahun Nama. All rights reserved." → /credits (permintaan user). Timeline ditautkan dari
  halaman depan, Catatan Edisi dari masthead, palet & desain di halaman Kredit.
- `src/components/` — Navbar, Masthead, Timeline, Section, Dispatch, Footer, PlansToggle; `admin/` editor; `i18n/`
- `src/lib/` — `types.ts`, `content.ts`, `admin.ts`, `admin-api.ts`, `meta.ts`, `i18n.ts`, `format.ts`, `palette.ts`
- `src/styles/globals.css` — token Tailwind + komponen CSS
- `server/` — kode Node khusus dev server (API admin, baca/tulis JSON, git). Import relatif pakai ekstensi `.ts`.
- `public/` — file statis (favicon)

## Desain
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
- User ngobrol pakai bahasa Indonesia kasual.
- Project ada di folder OneDrive → npm install lambat.
- `@eslint/js` dikunci ke v9 (v10 butuh ESLint 10).
