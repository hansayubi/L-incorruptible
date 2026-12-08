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

## ⚠ MODE PELUNCURAN TERBATAS (online) — 8 Des 2026, permintaan user (Catatan Edisi No. 31)
- Website ONLINE hanya membuka: Home · Portfolio · Certificates · Contact, bahasa EN. Mode dev (laptop) TIDAK terbatas.
- Sakelar: `LIMITED` di `src/lib/launch.ts` (`!DEV && VITE_FULL_SITE !== "1"`), daftar `OPEN_ROUTES`, `isOpenPath()`.
  Rute lain dibungkus `{!LIMITED && …}` di `App.tsx` (→ 404) dan tidak di-prerender (`isOpenPath` diekspor dari entry-server ke prerender.mjs).
- Tautan: SEMUA `Link`/`NavLink` di kode publik di-import dari `@/components/SiteLink` (BUKAN react-router) → tujuan tertutup = teks redup
  `.site-off` (globals.css) bertooltip `launch.soon`. Tombol fitur lain dibungkus `<Locked>` (redup + `inert`): musik, mata & roda gigi,
  bahasa, sembunyikan kertas, cetak, jam WIB, Meja Belajar. Tautan/tombol baru di halaman publik WAJIB lewat SiteLink/Locked.
- Membuka fitur: tambahkan rutenya ke `OPEN_ROUTES`; membuka semua: build dengan `VITE_FULL_SITE=1`. Tanyakan user dulu.

## Build & prerender
- BASE PATH (GitHub Pages, repo `hansayubi/l-incorruptible`): build & `vite preview` memakai `base: "/l-incorruptible/"` (`vite.config.ts`);
  dev tetap "/". Router `basename = ROUTER_BASE` (`src/lib/asset.ts`; main.tsx & entry-server). Alamat berkas `public/` di KODE WAJIB
  lewat `asset("/img/…")`; "/img/…" & "/music/…" di `content/*.json` diberi awalan otomatis (plugin `contentAssetBase`). Tautan antarhalaman cukup `Link`.
  Cek hasil build di `http://localhost:411/l-incorruptible/` (bukan akar).
- `npm run build` = `tsc` → `vite build` (client) → `vite build --ssr src/entry-server.tsx` → `scripts/prerender.mjs`.
- Prerender menulis `dist/index.html`, `dist/timeline/index.html`, `dist/gamma/index.html`, `dist/contact/index.html`, `dist/changelog/index.html`, `dist/calendar/index.html`, halaman hobi & belajar, `dist/404.html` (daftar di `ROUTES`),
  mengisi `<title>`/description dari `src/lib/meta.ts`. Client lalu `hydrateRoot` (`src/main.tsx`).
- Halaman publik baru: tambahkan `<Route>` di `src/App.tsx`, entri di `ROUTES` (prerender) dan `TITLES` (`meta.ts`),
  dan panggil `usePageTitle()` di halamannya.
- Render harus sama di server & client (hydration): jangan baca `window`/`localStorage`/`Date` saat render — pakai `useEffect`.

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

## 📚 Arsip catatan fitur (`docs/notes/`) — CLAUDE.md hanya memuat 3 edisi terbaru
- CLAUDE.md = aturan inti + catatan fitur yang tersentuh di **3 edisi Catatan Edisi terbaru** (kini No. 28–30). Catatan fitur lain
  dipindah UTUH ke `docs/notes/`. **WAJIB membaca berkas arsip yang relevan SEBELUM mengubah fitur itu** (aturannya tetap berlaku).
- ROTASI (permintaan user): setiap edisi baru dibuka, bagian fitur di "Fitur 3 edisi terbaru" yang tidak lagi tersentuh di 3 edisi
  terbaru dipindah utuh ke berkas arsip yang cocok (atau berkas baru + baris di tabel ini). Fitur arsip yang diubah lagi → bagiannya
  dipindah kembali ke CLAUDE.md. Jangan meringkas/membuang isi saat memindah.

| Berkas | Isi |
|---|---|
| [docs/notes/aplikasi-desktop.md](docs/notes/aplikasi-desktop.md) | Aplikasi desktop & peluncur 1-klik (L'Incorruptible.exe) |
| [docs/notes/contact-cv.md](docs/notes/contact-cv.md) | Halaman Contact & CV · Media sosial (halaman Contact) & Tampilan (Settings) |
| [docs/notes/habit-tracker.md](docs/notes/habit-tracker.md) | Habit Tracker (`/habits`) |
| [docs/notes/halaman-depan.md](docs/notes/halaman-depan.md) | Blok "Dispatches" (halaman depan: Proyek, Riwayat Pendidikan, Pengalaman Kerja) · Interests & Currently Learning (halaman depan) · Jam WIB & tahun "Anno" di masthead · Margin kanan halaman depan: Publikasi Terbaru + Surat Pengumuman · Lembar koran (kolom utama) · Margin kiri halaman depan: Daily Chores (MODE ADMIN saja) |
| [docs/notes/hobi-reading-writing.md](docs/notes/hobi-reading-writing.md) | Halaman hobi (`/hobbies/:slug`) · Tombol "+ Tambah" (Reading & Writing, mode admin) · Halaman buku (`/books/:slug`) — Reading → The Bookshelf |
| [docs/notes/jam-dinding-gamma.md](docs/notes/jam-dinding-gamma.md) | Jam dinding & ornamen latar (pengganti menara Big Ben) |
| [docs/notes/jam-dinding-settings.md](docs/notes/jam-dinding-settings.md) | Jam Dinding di Settings · Isi piringan jam dinding (Settings → Jam Dinding, di bawah pilihan model) · Roda gigi jam dinding (Settings → Grafis → panel "Roda Gigi") · Model jam dinding (Settings → Jam Dinding, paling atas) · Gerak jarum (Settings → Jam Dinding) · Gambar piringan (Settings → Jam Dinding, paling atas setelah model & gerak jarum) · Jarum tata surya (Settings → Jam Dinding, sakelar + lapisan) · Jam ke 2 (Settings → Jam Dinding, sakelar + isi) |
| [docs/notes/kalender.md](docs/notes/kalender.md) | Kalender (`/calendar`, "The Almanac") |
| [docs/notes/learning.md](docs/notes/learning.md) | Halaman belajar (`/learning/:slug`) = Learning Path · Meja Belajar (Study Desk) |
| [docs/notes/mind-palace.md](docs/notes/mind-palace.md) | Mind Palace (`/gamma/mind-palace`, PRIVAT — dev saja) |
| [docs/notes/musik.md](docs/notes/musik.md) | Pemutar musik (gramofon) |
| [docs/notes/portofolio-hof-sertifikat-kredit.md](docs/notes/portofolio-hof-sertifikat-kredit.md) | Halaman Portofolio (`/portfolio`, `/portfolio/:slug`) · Hall of Fame (`/hall-of-fame`) · Halaman Sertifikat (`/certificates`) · Halaman Kredit (`/credits`) |
| [docs/notes/quran.md](docs/notes/quran.md) | Al-Qur'an (`/quran`, `/quran/:n`) |
| [docs/notes/settings-suara-cetak.md](docs/notes/settings-suara-cetak.md) | Settings: 5 tab (`SettingsPage.tsx`, tab aktif di hash URL #display/#graphic/#audio/#access/#text) · Pengaturan suara (`/settings`) · Cetak Surat Kabar (PNG) · Navbar: ikon mata & roda gigi |

# Fitur 3 edisi terbaru (No. 28 · 28 Nov: Ayubinata, AYUBI Group · No. 29: alias · No. 30 · 8 Des: Timeline dirampingkan + Volitional Event; juga /finance dihapus → Monetea)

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
- Ringkasan Planning & Event (dulu `TimelineGlance.tsx` + `src/lib/upcoming.ts`, kolom 1 Year/Month/Week Ahead & Ago di bawah legenda) SUDAH DIHAPUS (8 Des 2026, permintaan user; Catatan Edisi No. 30) beserta kunci kamus `up.*`. Jangan dibuat ulang tanpa diminta.
- KALENDER TIMELINE (`TimelineCalendar.tsx`, di bawah tahun pada /timeline): 12 bulan tahun aktif + grid tanggal bulan aktif (6 baris tetap supaya tak ada loncatan) dengan angka Masehi + angka Hijriah kecil; keterangan bawah = tanggal terpilih "24 November 2026 / 4 Jumadil Akhir 1448 H" (`toHijri`; nama bulan Hijriah Latin: ID baku "Jumadil Akhir", bahasa lain transliterasi Inggris; Hijriah baru tampil setelah mount → hidrasi aman). Tahun = state `selected` YearTimeline (TANPA state tahun ganda); bulan/tanggal tersimpan bersama tahunnya (`cal`, otomatis kosong saat tahun ganti). Klik BULAN = hanya ganti tab bulan (TIDAK menggulir, permintaan user); klik TANGGAL BERTANDA → `scrollIntoView` ke `[data-tl-date]` (+ sorotan `.tl-flash`), tanggal tanpa catatan cukup dipilih; gulir → IntersectionObserver pada judul bulan memperbarui bulan aktif (dikunci ±1,1 dtk saat gulir otomatis). Marker: Canon Event = bulat hitam, Volitional = belah ketupat moss, Achievement = bulat brass, Planning = cincin putus-putus; UKURAN = bobot level tertinggi (volitional/achievement/planning Greater=5…Lesser=1; canon Origin=1…Destiny=5). Hanya catatan BERTANGGAL yang muncul di kalender.
- KARTU timeline: KLIK kartu (semua pengunjung) → pop-up LIHAT `EntryScroll.tsx` (gulungan; cerita/deskripsi di balik catatan; deskripsi TIDAK tampil di kartu lagi; kosong → "belum ada cerita"). Ikon EDIT (pena + kertas, `EditIcon` di Timeline.tsx) hanya admin, di kanan tag → `AchievementScroll` (edit/hapus). Props `onView`/`onEdit`.
- TOMBOL di /timeline, /gamma & pop-up gulungan = TOMBOL TEKS `.text-btn` (globals.css; tanpa border/latar, kapital berjarak, brass, garis bawah saat hover; varian `-muted` & `-danger`). Jangan pakai `.btn` berbingkai di area ini (permintaan user: konsisten, teks saja).
- EMPAT JENIS catatan di /timeline (8 Des 2026, No. 30; rumusan user): Canon Event = what life imposes · Volitional Event = what I choose · Achievement = what I accomplish · Planning = what I intend. Tagline = rumusan itu (`KINDS[].tagline`), kelas tag tiap jenis = `KINDS[].tag` (dipakai kartu, EntryScroll, PartHead — jangan tulis ulang kelasnya). Volitional: tag garis ink, marker kalender belah ketupat moss, skala level = LEVELS (sama dgn Achievement/Planning), ID "Peristiwa Pilihan". Server memvalidasi jenis lewat `cleanKind()`.
- PLANNING TERLAKSANA → VOLITIONAL (mode admin): tombol ✓ "Tandai terlaksana" di kartu Planning (`onFulfill`, Timeline.tsx) → `admin/FulfillScroll.tsx` (pilih tanggal terlaksana, default hari ini) → `updateTimelineEntry` dengan kind volitional; judul/cerita/level tetap, tanggal tahun lain → pindah tahun. Manual, BUKAN otomatis saat tanggal lewat (keputusan user).
- Dua bagian per tahun terpilih (`YearTimeline.tsx`): TAHUN besar di tengah paling atas + pembatas (`Divider`), lalu ATAS "What Has Been Lived" (Canon Event · Volitional Event · Achievement; `<Timeline only="lived">`), PEMBATAS elegan (garis gradasi brass + ornamen ❦, tanpa tulisan), BAWAH "What Is Yet to Come" (kind `planning`; `only="planning"`: garis putus-putus, titik kosong, tag putus-putus). Planning = rencana PUBLIK (bukan `private/plans.json`), memakai skala LEVELS seperti achievement. Titik/bintang di garis tahun hanya menghitung catatan yang sudah dijalani; tahun dengan rencana saja = cincin kosong brass. Tagline tiap jenis di `KINDS[].tagline` (timeline-levels.ts); teks bagian `tl.*`.
- COUNTDOWN (`LifeCountdown.tsx`, `src/lib/countdown.ts`): tepat DI BAWAH judul halaman "The Hours of Vanishing" di /timeline (lalu bagian "Timeline" = h2 `timeline.section` + subjudul petunjuk `timeline.hint`, legenda, dan garis tahun), sisa waktu hingga 4 November 2067 00:00 WIB — Tahun · Bulan · Minggu · Hari · Jam · Menit · Detik, selisih KALENDER (bulan penuh dulu, hari dipotong ke akhir bulan), berdetak lewat `useServerNow()` (prerender: "––"). Ubah tanggal akhir di `LIFE_END`. Teks `cd.*` 5 bahasa.
- JENIS catatan (`TimelineEntry.kind`: achievement | canon | volitional | planning; tanpa kind = achievement; `KINDS` di timeline-levels.ts): "Canon Event" = kejadian yang tak bisa dihindari & harus dihadapi; punya skala level SENDIRI (`CANON_LEVELS`, tingkat 1→5: Origin · Encounter · Turning Point · Life Defining · Destiny; default Origin; `levelOf(level, kind)`, `levelsFor(kind)`). Tag di sisi KANAN kartu, bertumpuk: JENIS (Achievement = garis brass, Canon Event = hitam penuh) + LEVEL di bawahnya (garis tipis redup, nama level sesuai bahasa; untuk kedua jenis); dropdown "Jenis" di pop-up gulungan (dropdown Level menampilkan skala sesuai jenis; ganti jenis → level kembali ke default jenis itu).
- LEVEL pencapaian (`TimelineEntry.level`: greater/major/notable/minor/lesser; tanpa level = lesser): nama & keterangan di SATU konstanta `src/lib/timeline-levels.ts` (`LEVELS`, Localized 5 bahasa; `KINDS` juga). Teks Indonesia di halaman Timeline WAJIB baku (EYD & KBBI): "Lini Masa", tanpa "lu/gue". Level ID: Agung · Besar · Berarti · Kecil · Awal; Canon Event ID = "Peristiwa Niscaya". Dropdown "Level" (hanya nama) di pop-up gulungan; keterangan level tampil kecil & redup di bagian bawah kartu pencapaian (`Timeline.tsx`). Server memvalidasi level (default lesser).
- Rencana privat TIDAK lagi ditampilkan di timeline (PlansToggle dihapus); `private/plans.json` & API `/plans` di server masih ada tapi tak dipakai klien.

## Halaman AYUBI Group (`/ayubi-group`)
- Dibuka dari "AYUBI Group ›" di judul Commercial Projects (`section.orgTo` di profile.json → Link di Dispatch.tsx).
- Data `content/ayubi-group.json` (struktur Hobby), halaman `GroupPage` di HobbyPage.tsx (kerangka TopicPage, kicker "The Business Desk").
  Bagian dengan `fromProfile: "AYUBI Group"` diisi otomatis dari proyek komersial grup di profile.json (`getGroupPage()`, content.ts)
  → usaha baru cukup ditambah di Commercial Projects. "About the Group" = ringkasan; profil lengkap grup belum ditulis user
  (JANGAN mengarang sejarah/visi grup).

## Halaman marga Ayubinata (`/ayubinata`)
- Dibuka dari "Ayubinata" (tulisan tangan, `nameScript`) di baris "By …" halaman depan (`ScriptName` di HomePage.tsx, kini `<Link>`).
- Data `content/ayubinata.json`, halaman `FamilyPage` (HobbyPage.tsx, kicker "The Family Name"). Isi dari user: marga diinisiasi
  sendiri oleh Hans (bukan warisan); terinspirasi Salahuddin Al-Ayyubi (Dinasti Ayyubiyah, dinamai dari ayahnya Najmuddin Ayyub)
  dan nilai-nilai kisah Nabi Ayyub; visi = bagian dari pembaharu dunia Islam, misi = dampak positif bagi kemajuan umat.
  Tegaskan PENGHORMATAN, bukan klaim keturunan.
  Origins → entri Saladin punya `read` (tombol kertas → Britannica) + `links` (Britannica, ringkasan di Reading Room).
- Lambang keluarga: `public/img/ayubinata-emblem.png` (900px, dipotong dari file asli user 5767px; kaligrafi Kufi persegi,
  teratai 8 kelopak, deretan buku). Bagian "The Emblem" (setelah "The Name") = TAFSIRAN REDAKSI per unsur
  (Kufi persegi, bintang 8 sudut/Rub el Hizb, teratai 8 kelopak ↔ kesabaran Nabi Ayyub, lingkaran ganda, buku ↔ Iqra', warna),
  ditandai sebagai satu penafsiran. Bunyi kaligrafi Kufi BELUM diketahui — jangan ditebak; tanyakan user. Tampil di bawah kicker "The Family Name", di atas judul, lewat `emblem: { src, caption }` pada data halaman (TopicPage).
- Bagian "Family Members" (setelah The Emblem) = SILSILAH (`layout: tree`, `TreeLayout` di HobbyPage.tsx, garis via CSS `.ftree`):
  Siti Walimah (Ayubinata) [id walimah] → Nurhanif Shiddiq Agustian Ayubinata [id hans, `highlight` = pendiri, tautan ke /] →
  "Heirs to come" [`pending`, bingkai putus-putus]. Istri [id wife, `spouse: hans`, `pending`, belum ada/nama belum diisi]: "Lady of the House of Ayubinata" + `body`
  "Awaited, in God's good time." (`body` tampil miring kecil di kotak). Ibu = "Mother of the founder" (BUKAN Matriarch —
  kepala keluarga adalah Hans: "Founder & Head of the House"). Pasangan tampil di
  kanan simpulnya (sm+) atau di bawahnya (mobile), disambung garis ganda; tidak ikut alur induk→anak. Anggota baru = entri dengan `id` + `parent` (id orang tua); saudara
  sekandung = beberapa entri dengan parent yang sama → otomatis bercabang.
- Bagian "The Family's Works" (karya/produk keluarga): (1) nama marga yang diwariskan ke keturunan, (2) AYUBI Group sebagai
  salah satu AMAL USAHA keluarga (tautan `to`). Halaman grup menautkan balik ke /ayubinata. Entri hobi/halaman mendukung `to` (judul jadi Link).

## Finance (halaman depan) & aplikasi Monetea — halaman /finance SUDAH DIHAPUS (8 Des 2026, permintaan user)
- Halaman `/finance` & `/finance/guide`, seluruh kodenya (finance*.ts, components/finance, FinanceStats, server finance-clean/export,
  API `/api/admin/finance*`, kamus `fin.*`, `npm run test:finance`, devDependency exceljs) DAN datanya (`private/finance*.json`) sudah dihapus.
  Keuangan pribadi kini dicatat di aplikasi desktop **Monetea** (di luar proyek ini). JANGAN membuat ulang halaman keuangan tanpa diminta.
- Halaman depan: Section "Finance"/"Keuangan" (kicker "The Ledger", judul h2 `type-section` + rule-thick, selebar halaman, di bawah blok
  Work Experience) TETAP ada sebagai placeholder: semua pengunjung (termasuk mode admin) melihat `home.finance.soon` ("menyusul"), tanpa tautan.
- Kartu "The Ledger" di /gamma (private/gamma.json, `"launch": "monetea"`) = TOMBOL yang membuka Monetea: `GammaItemCard` (prop item `launch`)
  → `adminApi.launchApp(name)` → `POST /api/admin/launch` → `server/launch.ts` (`assertAdmin`; nama → shortcut di daftar `APPS`,
  Monetea = `C:\ProgramData\Microsoft\Windows\Start Menu\Programs\Monetea.lnk`, dibuka lewat `explorer.exe`). Klien hanya mengirim NAMA,
  jalur tidak pernah dari request. Aplikasi baru = entri `APPS` + `"launch"` di item Gamma. Hanya jalan di laptop (dev server).
