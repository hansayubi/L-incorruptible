import { Link } from "react-router";
import { T } from "@/components/i18n/LangProvider";
import { LangSwitcher } from "@/components/i18n/LangSwitcher";
import { isAdmin } from "@/lib/admin";

const ADMIN_DESKTOP = "block border border-brass bg-brass/20 px-3 py-1.5 hover:bg-brass transition-colors";
const ADMIN_MOBILE = "block py-2 underline decoration-brass decoration-2 underline-offset-4 hover:text-fog";

function NavLinks({ className, adminClass }: { className: string; adminClass: string }) {
  return (
    <ul className={className}>
      <li>
        <Link to="/" className="block py-2 hover:text-fog"><T k="nav.home" /></Link>
      </li>
      <li>
        <Link to="/timeline" className="block py-2 hover:text-fog"><T k="nav.timeline" /></Link>
      </li>
      {isAdmin && (
        <li>
          <Link to="/admin" className={adminClass}>
            <T k="nav.admin" />
          </Link>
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
            <NavLinks
              className="hidden sm:flex items-center gap-6 text-xs uppercase tracking-[0.2em]"
              adminClass={ADMIN_DESKTOP}
            />
            <LangSwitcher />
          </div>
        </div>
        <NavLinks
          className="sm:hidden flex items-center justify-center gap-6 border-t border-white/15 py-1 text-[0.7rem] uppercase tracking-[0.18em]"
          adminClass={ADMIN_MOBILE}
        />
      </nav>
    </header>
  );
}
