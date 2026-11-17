// Mode admin HANYA aktif saat `npm run dev` (localhost).
// `import.meta.env.DEV` diganti jadi `false` saat build, jadi di website online semua
// kode admin terbuang dari bundle: halaman admin tidak ada (404), data privat tidak pernah
// diminta, dan API admin memang tidak ada (lihat server/admin-api.ts).
export const isAdmin = import.meta.env.DEV;
