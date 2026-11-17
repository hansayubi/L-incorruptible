# L'Incorruptible

Website personal bergaya surat kabar klasik, dibangun dengan Vite, React, TypeScript, dan Tailwind CSS.

## Menjalankan

```bash
npm install
npm run dev
```

Buka http://127.0.0.1:3000.

## Bagian publik & privat

| | Isi | Lokasi data | Online? |
|---|---|---|---|
| Profil | nama, alias, hobi, minat, dll | `content/profile.json` | ✅ |
| Timeline | pencapaian per tahun | `content/timeline.json` | ✅ |
| Rencana | rencana ke depan | `private/plans.json` | ❌ hanya laptop |
| Jurnal | jurnal pribadi | `private/journal.json` | ❌ hanya laptop |

- Tombol **Administrator** hanya muncul saat `npm run dev` (localhost).
- Halaman admin dan API-nya (`/api/admin/*`) hanya ada di dev server. Di hasil build keduanya tidak ikut sama sekali: `/admin` jadi 404 dan data privat tidak pernah ikut.
- Folder `private/` ada di `.gitignore`. **Backup sendiri secara rutin** (mis. ke flashdisk atau cloud terenkripsi).

## Alur update

1. `npm run dev` → klik **Administrator**.
2. Edit timeline → **Simpan**.
3. Klik **Publish ke online** → otomatis commit & push ke GitHub → hosting build ulang.

Profil (`content/profile.json`) saat ini diedit langsung di file.

## Deploy

`npm run build` menghasilkan folder `dist/` berisi file statis: halaman `/` dan `/timeline` sudah di-prerender jadi HTML, plus `404.html`. Folder ini bisa di-host di hosting statis mana pun (Vercel, Netlify, GitHub Pages, Cloudflare Pages). Build command `npm run build`, output directory `dist`.

## Scripts

| Perintah          | Fungsi                                        |
| ----------------- | --------------------------------------------- |
| `npm run dev`     | Dev server + mode admin (localhost)           |
| `npm run build`   | Build production + prerender ke `dist/`       |
| `npm run preview` | Jalankan hasil build (alias: `npm run start`) |
| `npm run lint`    | Cek kode dengan ESLint                        |
