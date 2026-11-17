# Líncorruptible

Website personal bergaya surat kabar klasik (era Victoria / revolusi industri).
Vite 8 + React 19 + React Router 8 (SPA + prerender) + TypeScript + Tailwind CSS v4 (`@tailwindcss/vite`).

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
- Prerender menulis `dist/index.html`, `dist/timeline/index.html`, `dist/404.html` (daftar di `ROUTES`),
  mengisi `<title>`/description dari `src/lib/meta.ts`. Client lalu `hydrateRoot` (`src/main.tsx`).
- Halaman publik baru: tambahkan `<Route>` di `src/App.tsx`, entri di `ROUTES` (prerender) dan `TITLES` (`meta.ts`),
  dan panggil `usePageTitle()` di halamannya.
- Render harus sama di server & client (hydration): jangan baca `window`/`localStorage`/`Date` saat render — pakai `useEffect`.

## Timeline horizontal (`/timeline`)
- `src/components/YearTimeline.tsx`: satu titik per tahun di garis horizontal. Pengaturan di `timeline`
  pada `content/profile.json`: `start`/`end` (2002–2067 inklusif = 66 titik), `birthYear`, `starMin`.
  Efek fisheye saat hover (`DISTORTION`): titik dekat kursor menjauh & membesar, ukuran = sebanding jarak ke
  tetangga terdekat → tidak pernah tumpang-tindih. Tahun tampil di atas titik yang di-hover.
  Klik/panah = pilih tahun → catatan tahun itu tampil di bawah (pakai komponen `Timeline` vertikal).
- Simbol: titik brass = ada catatan, ★ kuning (`--color-gold`) = ≥ `starMin` pencapaian, bendera brass =
  tahun lahir, bendera kotak-kotak = tahun sekarang (dibaca di browser via `useSyncExternalStore`,
  null saat prerender), ring brass = rencana (admin), abu-abu = kosong. Ada legenda di atas garis.
- Rencana privat ditampilkan lewat `PlansToggle` (mode admin saja) → diteruskan sebagai prop `plans`.

## Halaman Contact & CV
- `/contact` (`src/pages/ContactPage.tsx`): kanal kontak bisnis + pratinjau CV (`CvPreview`) + tombol unduh PDF.
- Data: `content/cv.json`. Bersama: nama, kontak, pendidikan, bahasa. Per versi (`variants`: HR Analytics,
  Data Scientist, Ilustrator Digital, Guru): label, headline, ringkasan, pengalaman, proyek (opsional), keahlian.
  Tipe & helper: `src/lib/cv.ts`. Halaman: tab versi (baris 1) di atas tab bahasa + tombol unduh (baris 2).
- CV hanya EN & ID (`CV_LANGS`); website FR/JP → CV EN (Helvetica di PDF tidak punya huruf Jepang). Judul bagian standar ATS di `CV_HEADINGS`.
- PDF dibuat dengan pdfkit di `src/lib/cv-pdf.ts` (KHUSUS NODE — jangan di-import kode browser):
  saat build ditulis ke `dist/cv/<Nama>-CV-<Versi>-<EN|ID>.pdf` (`cvFiles()`) oleh prerender; saat dev dilayani `server/cv-dev.ts`.
  Font standar Helvetica (WinAnsi) → hindari karakter di luar Latin-1 di cv.json.
- Pratinjau (HTML) dan PDF harus tetap sama strukturnya: ubah keduanya bersamaan.
- Teks `[...]` di cv.json = placeholder yang belum diisi (ditandai garis putus-putus di pratinjau, tidak dijadikan link).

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
- `src/components/` — Navbar, Masthead, Timeline, Section, Footer, PlansToggle; `admin/` editor; `i18n/`
- `src/lib/` — `types.ts`, `content.ts`, `admin.ts`, `admin-api.ts`, `meta.ts`, `i18n.ts`, `format.ts`, `palette.ts`
- `src/styles/globals.css` — token Tailwind + komponen CSS
- `server/` — kode Node khusus dev server (API admin, baca/tulis JSON, git). Import relatif pakai ekstensi `.ts`.
- `public/` — file statis (favicon)

## Desain
- Palet (token Tailwind di `src/styles/globals.css`): `paper #fcfcfc`, `fog #d1d0d0`, `brass #775735`,
  `ink #1f1e18`, `olive #39372a`, `olive-deep #2d2c22`, `umber #544b3d`, `moss #454d32` (navbar),
  `gold #d4a72c` (bintang timeline).
  Daftar yang sama ada di `src/lib/palette.ts` (ditampilkan di footer) — jaga tetap sinkron
  (catatan: user menulis `544b3`, diasumsikan `#544b3d`).
- Font (self-host via paket `@fontsource/*`, di-import di `src/main.tsx`; nama family dipetakan di `:root` globals.css):
  UnifrakturMaguntia (masthead), Playfair Display (judul), Old Standard TT (isi),
  Mrs Saint Delafield (tulisan tangan untuk bagian nama `nameScript` di halaman depan;
  CSS var `--font-handwriting` → kelas `font-script`), Noto Serif JP (cadangan huruf Jepang).
  Daftar font juga ada di Footer — jaga sinkron.

## Perintah
- `npm run dev` — http://localhost:411 (mode admin aktif)
- `npm run build` / `npm run preview` (alias `start`) — production (mode admin mati)
- `npm run lint`, `npx tsc --noEmit`

## Catatan
- User ngobrol pakai bahasa Indonesia kasual.
- Project ada di folder OneDrive → npm install lambat.
- `@eslint/js` dikunci ke v9 (v10 butuh ESLint 10).
