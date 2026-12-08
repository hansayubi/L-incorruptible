# Portofolio, Hall of Fame, Sertifikat, Kredit

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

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

## Halaman Kredit (`/credits`)
- Dibuka dari baris "© … All rights reserved." di footer (Link). Bagian atas: Desain (nama) + palet (`PALETTE`, dulu di footer). `src/pages/CreditsPage.tsx`, data `content/credits.json`
  (5 bahasa; entri: name, by, license, href, note; bagian `pending` = sumber masih ditunggu). WAJIB diperbarui setiap menambah
  font, pustaka, suara, musik, gambar, atau teks pihak ketiga. Suara bel/detik/derau = sintesis Web Audio sendiri; grafis jam/ornamen
  = SVG sendiri. Musik gramofon: sumber & lisensi BELUM dicatat user (Quixotic = OST Lies of P, NEOWIZ).
