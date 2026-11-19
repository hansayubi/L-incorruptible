import { L, T } from "@/components/i18n/LangProvider";
import { getCredits, getProfile } from "@/lib/content";
import { PALETTE } from "@/lib/palette";
import { usePageTitle } from "@/lib/meta";

// /credits — dibuka dari baris hak cipta di footer. Daftar semua yang dipinjam situs (huruf, perangkat lunak, suara,
// musik, gambar, teks & data) beserta pembuat dan lisensinya. Data: content/credits.json (5 bahasa).
// Bagian `pending` = keterangan sumber masih ditunggu dari pemilik situs.

export default function CreditsPage() {
  usePageTitle("Credits");
  const credits = getCredits();
  const name = getProfile().name;
  return (
    <article>
      <header className="text-center mb-10">
        <p className="kicker">
          <T k="credits.kicker" />
        </p>
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2">
          <T k="credits.title" />
        </h1>
        <p className="italic text-olive mt-3 max-w-2xl mx-auto leading-relaxed">
          <L v={credits.intro} />
        </p>
        <div className="rule-double mt-6" />
      </header>

      {/* Desain & palet (dulu di footer) */}
      <section className="mb-12 text-center">
        <p className="kicker">
          <T k="footer.design" />
        </p>
        <p className="font-display font-bold text-xl mt-1">{name}</p>
        <p className="kicker mt-4 mb-2">
          <T k="footer.palette" />
        </p>
        <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2 text-xs text-umber">
          {PALETTE.map((c) => (
            <li key={c.hex} className="flex items-center gap-1.5" title={c.name}>
              <span aria-hidden className="inline-block size-3.5 border border-ink/40" style={{ backgroundColor: c.hex }} />
              <span>{c.name}</span> <code className="font-mono tracking-wide">{c.hex}</code>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-x-10 gap-y-12 md:grid-cols-2">
        {credits.sections.map((sec, i) => (
          <section key={i}>
            <h2 className="font-display font-black text-2xl leading-tight">
              <L v={sec.heading} />
            </h2>
            <div className="rule-thick mt-2 mb-3" />
            <ol className="divide-y divide-fog">
              {sec.entries.map((e, j) => (
                <li key={j} className="py-2.5 text-sm leading-relaxed">
                  <p>
                    {e.href ? (
                      <a
                        href={e.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold underline decoration-fog underline-offset-2 hover:text-brass hover:decoration-brass"
                      >
                        <L v={e.name} /> ↗
                      </a>
                    ) : (
                      <span className="font-bold">
                        <L v={e.name} />
                      </span>
                    )}
                    {e.by && (
                      <span className="text-olive">
                        {" "}
                        — <L v={e.by} />
                      </span>
                    )}
                  </p>
                  {e.license && (
                    <p className="text-[0.65rem] uppercase tracking-[0.14em] text-brass">
                      <L v={e.license} />
                    </p>
                  )}
                  {e.note && (
                    <p className={`text-[0.82rem] italic ${sec.pending ? "text-umber" : "text-olive"}`}>
                      <L v={e.note} />
                    </p>
                  )}
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </article>
  );
}
