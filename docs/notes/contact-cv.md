# Contact, CV & media sosial

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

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

## Media sosial (halaman Contact) & Tampilan (Settings)
- `contact.socials` di cv.json (platform, label, handle, url) → kolom "Social Media" di bawah "Open To" (ContactPage.tsx),
  tautan teks (gaya sama dengan kanal kontak) + logo kecil. Logo = path SVG Simple Icons (CC0) di `src/lib/social-icons.ts` (+ warna merek, CSS `.social-icon` / `--brand`).
  Akun diambil dari situs Art Flow's ON milik user (hansayyubi; LinkedIn hansalayyubi).
- Panel "Display/Tampilan" di /settings (paling atas): `src/lib/display-settings.ts` (localStorage `display-settings`,
  useSyncExternalStore, snapshot server "color") → `<html data-display>`: `color` | `mono-media` (img/svg/video/canvas
  grayscale, logo sosial ikut warna teks) | `mono-all` (filter di <html>). CSS di globals.css sebelum @media print.
  Slider "Kepekatan kertas" (`opacity` 0,3–1, bawaan 0,78) → CSS var `--sheet-alpha` di <html> → latar `.page-sheet` (color-mix paper); rendah = jam latar tembus di belakang teks.
