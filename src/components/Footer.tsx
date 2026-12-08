import { Link } from "@/components/SiteLink";
import { T } from "@/components/i18n/LangProvider";

// Footer = satu baris hak cipta saja; diklik → halaman Kredit (/credits).
// Yang dulu ada di sini kini pindah: Sertifikat (menu navbar), Cetak & Administrator (ikon navbar, NavIcons.tsx),
// Timeline (halaman depan), Catatan Edisi (masthead), desain/palet/huruf/perangkat lunak (halaman Kredit).

type Props = { name: string; since: number };

export function Footer({ name, since }: Props) {
  return (
    <footer className="max-w-6xl w-full mx-auto px-4 sm:px-6 pb-10">
      <div className="rule-double pt-4 text-center text-xs text-umber">
        <Link to="/credits" title="Credits" className="hover:text-brass">
          © {since} <span className="font-bold text-ink">{name}</span>. <T k="footer.rights" />.
        </Link>
      </div>
    </footer>
  );
}
