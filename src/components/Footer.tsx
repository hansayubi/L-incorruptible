import { Link, NavLink } from "react-router";
import { T } from "@/components/i18n/LangProvider";
import { PrintButton } from "@/components/PrintButton";
import { isAdmin } from "@/lib/admin";
import { issueLabel, latestIssue } from "@/lib/changelog";
import { PALETTE } from "@/lib/palette";

type Props = { masthead: string; name: string; since: number };

const linkClass = "underline decoration-fog underline-offset-2 hover:text-brass hover:decoration-brass";
// hover = garis bawah tipis, halaman aktif = garis bawah tebal (sama seperti menu navbar)
const navClass = ({ isActive }: { isActive: boolean }) =>
  `py-1 underline-offset-[5px] decoration-ink hover:text-ink ${
    isActive ? "underline decoration-2 text-ink" : "hover:underline hover:decoration-1"
  }`;

export function Footer({ masthead, name, since }: Props) {
  const issue = latestIssue();
  return (
    <footer className="max-w-6xl w-full mx-auto px-4 sm:px-6 pb-10">
      <div className="rule-double pt-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs uppercase tracking-[0.2em] text-umber">
        <div className="flex flex-col sm:flex-row items-center gap-2 sm:gap-6">
          <span className="font-masthead normal-case tracking-normal text-lg text-ink">{masthead}</span>
          {/* Tautan yang dipindah dari navbar: tulisan saja, tanpa border. Administrator hanya di mode dev. */}
          <nav className="flex items-center gap-5">
            <NavLink to="/timeline" className={navClass}>
              <T k="nav.timeline" />
            </NavLink>
            <NavLink to="/certificates" className={navClass}>
              <T k="nav.certificates" />
            </NavLink>
            <NavLink to="/settings" className={navClass}>
              <T k="nav.settings" />
            </NavLink>
            {isAdmin && (
              <NavLink to="/admin" className={navClass}>
                <T k="nav.admin" />
              </NavLink>
            )}
          </nav>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-3 sm:gap-5">
          <span><T k="footer.printed" /></span>
          <PrintButton />
        </div>
      </div>

      <div className="rule-thin mt-4 pt-3 flex flex-col md:flex-row md:items-start md:justify-between gap-3 text-xs text-umber text-center md:text-left">
        <p>
          © {since} <span className="font-bold text-ink">{name}</span>. <T k="footer.rights" />.
          {issue && (
            <>
              <br />
              <Link to="/changelog" className={linkClass}>
                {issueLabel(issue)} — <T k="footer.changelog" />
              </Link>
            </>
          )}
        </p>

        <ul className="flex flex-col sm:flex-row sm:flex-wrap justify-center md:justify-end gap-x-4 gap-y-1">
          <li>
            <span className="kicker !text-[0.65rem]"><T k="footer.design" /></span> {name}
          </li>
          <li>
            <span className="kicker !text-[0.65rem]"><T k="footer.built" /></span>{" "}
            <a className={linkClass} href="https://vite.dev" target="_blank" rel="noopener noreferrer">Vite</a>
            {", "}
            <a className={linkClass} href="https://react.dev" target="_blank" rel="noopener noreferrer">React</a>
            {" & "}
            <a className={linkClass} href="https://tailwindcss.com" target="_blank" rel="noopener noreferrer">Tailwind CSS</a>
          </li>
          <li>
            <span className="kicker !text-[0.65rem]"><T k="footer.type" /></span>{" "}
            <a className={linkClass} href="https://fonts.google.com" target="_blank" rel="noopener noreferrer">
              UnifrakturMaguntia, Playfair Display, Old Standard TT, Mrs Saint Delafield, Noto Serif JP
            </a>{" "}
            (SIL OFL)
          </li>
        </ul>
      </div>

      <div className="mt-3 flex flex-col sm:flex-row items-center sm:items-start gap-2 sm:gap-4 text-xs text-umber">
        <span className="kicker !text-[0.65rem] sm:pt-0.5 shrink-0"><T k="footer.palette" /></span>
        <ul className="flex flex-wrap justify-center sm:justify-start gap-x-4 gap-y-2">
          {PALETTE.map((c) => (
            <li key={c.hex} className="flex items-center gap-1.5" title={c.name}>
              <span
                aria-hidden
                className="inline-block size-3.5 border border-ink/40"
                style={{ backgroundColor: c.hex }}
              />
              <code className="font-mono tracking-wide">{c.hex}</code>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
