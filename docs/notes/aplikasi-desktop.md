# Aplikasi desktop Electron & peluncur 1-klik

> Arsip catatan proyek, dipindah dari CLAUDE.md (8 Des 2026). Baca sebelum mengubah fitur ini; perbarui di sini bila fiturnya berubah.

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
