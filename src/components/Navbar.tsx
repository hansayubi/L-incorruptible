import { Link, Locked, NavLink } from "@/components/SiteLink";
import { T } from "@/components/i18n/LangProvider";
import { LangSwitcher } from "@/components/i18n/LangSwitcher";
import { MusicButton } from "@/components/music/MusicButton";
import { MusicPanel } from "@/components/music/MusicPanel";
import { NavIcons } from "@/components/NavIcons";
import type { DictKey } from "@/lib/i18n";

// Menu navbar: Home · Portfolio · Certificates · Contact, lalu bahasa; ikon mata (lihat latar saja) & roda gigi (Settings)
// di pojok paling kanan.
// Footer kini hanya baris hak cipta (→ /credits).
// Menu berupa tulisan saja (tanpa border):
// hover = garis bawah tipis, halaman aktif = garis bawah tebal.
const linkClass = ({ isActive }: { isActive: boolean }) =>
  `block py-2 underline-offset-[6px] decoration-white ${
    isActive ? "underline decoration-2" : "hover:underline hover:decoration-1"
  }`;

const LINKS: { to: string; label: DictKey; end?: boolean }[] = [
  { to: "/", label: "nav.home", end: true },
  { to: "/portfolio", label: "nav.portfolio" },
  { to: "/certificates", label: "nav.certificates" },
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
    </ul>
  );
}

// Desktop: satu baris (logo · menu · bahasa).
// Mobile : baris 1 logo + bahasa, baris 2 menu — tanpa hamburger, semua langsung terlihat.
export function Navbar({ masthead }: { masthead: string }) {
  return (
    <header data-navbar data-snapshot-skip className="sticky top-0 z-40 bg-moss text-white border-b-4 border-double border-brass">
      {/* Tombol musik menempel di pojok kiri navbar (bukan ikut kontainer menu).
          Layar < 80rem: kontainer diberi padding kiri ekstra supaya logo tidak tertimpa. */}
      <div className="absolute left-3 sm:left-4 top-0 h-14 flex items-center z-10">
        <Locked><MusicButton /></Locked>
      </div>
      {/* Mata & roda gigi menempel di pojok PALING KANAN navbar (cermin tombol musik di kiri).
          Layar < 80rem: kontainer diberi padding kanan ekstra supaya bahasa tidak tertimpa. */}
      <div className="absolute right-3 sm:right-4 top-0 h-14 flex items-center z-10">
        <Locked><NavIcons /></Locked>
      </div>
      <nav className="max-w-6xl mx-auto pl-16 pr-[5.5rem] sm:pl-[4.5rem] sm:pr-24 min-[80rem]:px-6">
        <div className="h-14 flex items-center justify-between gap-3">
          <Link to="/" className="font-masthead text-2xl leading-none whitespace-nowrap truncate">
            {masthead}
          </Link>
          <div className="flex items-center gap-6">
            <NavLinks className="hidden sm:flex items-center gap-6 text-xs uppercase tracking-[0.2em]" />
            <Locked><LangSwitcher /></Locked>
          </div>
        </div>
        {/* Baris menu mobile: melebar penuh (menembus padding kiri-kanan kontainer) supaya 4 menu muat */}
        <NavLinks className="sm:hidden -ml-16 -mr-[5.5rem] flex items-center justify-center gap-4 border-t border-white/15 px-2 py-1 text-[0.62rem] uppercase tracking-[0.14em]" />
      </nav>
      <MusicPanel masthead={masthead} />
    </header>
  );
}
