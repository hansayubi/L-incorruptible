import { Link, Outlet } from "react-router";

// Hanya di-load saat `npm run dev` (lihat App.tsx); tidak ada di hasil build.
export default function AdminLayout() {
  return (
    <div>
      <div className="bg-olive-deep text-paper px-4 py-3 mb-8 flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs uppercase tracking-[0.2em]">
          ✶ Ruang Administrator — hanya bisa dibuka di localhost
        </p>
        <nav className="flex gap-4 text-xs uppercase tracking-[0.2em]">
          <Link to="/admin" className="hover:text-brass">Timeline & Rencana</Link>
          <Link to="/admin/jurnal" className="hover:text-brass">Jurnal</Link>
        </nav>
      </div>
      <Outlet />
    </div>
  );
}
