# Halaman hobi, Reading/Writing, buku

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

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
