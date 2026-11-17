// Mode admin HANYA aktif di `npm run dev` (vite dev server di 127.0.0.1).
// Plugin admin-api memanggil enableAdmin() saat dev server menyala; di build / preview
// plugin itu tidak pernah jalan, jadi semua fungsi di folder server/ menolak bekerja.
let enabled = false;

export function enableAdmin() {
  enabled = true;
}

export function assertAdmin() {
  if (!enabled) {
    throw new Error("Fitur admin hanya tersedia di localhost.");
  }
}
