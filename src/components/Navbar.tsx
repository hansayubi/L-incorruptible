import { Link, NavLink } from "react-router";
import { T } from "@/components/i18n/LangProvider";
import { LangSwitcher } from "@/components/i18n/LangSwitcher";
import { isAdmin } from "@/lib/admin";
import type { DictKey } from "@/lib/i18n";

// Menu berupa tulisan saja (tanpa border):
// hover = garis bawah tipis, halaman aktif = garis bawah tebal.
const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block py-2 underline-offset-[6px] decoration-white ${
    isActive ? "underline decoration-2" : "hover:underline hover:decoration-1"
  }`;

const LINKS: { to: string; label: DictKey; end?: boolean }[] = [
  { to: "/", label: "nav.home", end: true },
  { to: "/timeline", label: "nav.timeline" },
  { to: "/contact", label: "nav.contact" },
];

function NavLinks({ className }: { className: string }) {
  return (
    <ul className={className}>
      {LINKS.map((l) => (
        <li key={l.to}>
          <NavLink to={l.to} end={l.end} className={linkClass}>
            <T k={l.label} />
          </NavLink>
        </li>
      ))}
      {isAdmin && (
        <li>
          <NavLink to="/admin" className={linkClass}>
            <T k="nav.admin" />
          </NavLink>
        </li>
      )}
    </ul>
  );
}

// Desktop: satu baris (logo · menu · bahasa).
// Mobile : baris 1 logo + bahasa, baris 2 menu — tanpa hamburger, semua langsung terlihat.
export function Navbar({ masthead }: { masthead: string }) {
  return (
    <header className="bg-moss text-white border-b-4 border-double border-brass">
      <nav className="max-w-6xl mx-auto px-4 sm:px-6">
        <div className="h-14 flex items-center justify-between gap-3">
          <Link to="/" className="font-masthead text-2xl leading-none whitespace-nowrap truncate">
            {masthead}
          </Link>
          <div className="flex items-center gap-6">
            <NavLinks className="hidden sm:flex items-center gap-6 text-xs uppercase tracking-[0.2em]" />
            <LangSwitcher />
          </div>
        </div>
        <NavLinks className="sm:hidden flex items-center justify-center gap-6 border-t border-white/15 py-1 text-[0.7rem] uppercase tracking-[0.18em]" />
      </nav>
    </header>
  );
}
