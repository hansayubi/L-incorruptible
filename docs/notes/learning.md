# Learning Path & Meja Belajar

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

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
