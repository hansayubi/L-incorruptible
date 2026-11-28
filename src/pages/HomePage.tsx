import { lazy, Suspense } from "react";
import { Link } from "react-router";
import { L, LParagraphs, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import { LatestPublications } from "@/components/LatestPublications";
import { Masthead } from "@/components/Masthead";
import { ProfilePhoto } from "@/components/ProfilePhoto";
import { Dispatch } from "@/components/Dispatch";
import { FinanceStats } from "@/components/FinanceStats";
import { GroupedItemList, Section, TagList } from "@/components/Section";
import { isAdmin } from "@/lib/admin";
import { StudyDeskButton } from "@/components/study/StudyDesk";
import { getHobbies, getProfile, getTimeline } from "@/lib/content";
import { usePageTitle } from "@/lib/meta";

// Daily Chores (margin kiri) memuat data pribadi → hanya mode admin; kodenya terbuang dari build online.
const DailyChores = import.meta.env.DEV ? lazy(() => import("@/components/DailyChores")) : null;

// Menulis bagian `script` dari nama dengan huruf tulisan tangan.
function ScriptName({ name, script }: { name: string; script?: string }) {
  const { lang } = useLang();
  const at = script ? name.lastIndexOf(script) : -1;
  if (!script || at < 0) return <>{name}</>;
  return (
    <>
      {name.slice(0, at)}
      {/* nama marga (tulisan tangan) → halaman /ayubinata */}
      <Link
        to="/ayubinata"
        title={DICT[lang]["family.visit"]}
        className="font-script font-normal text-[1.5em] leading-none align-[-0.12em] text-brass px-0.5 underline decoration-brass/40 decoration-1 underline-offset-[0.15em] hover:text-ink hover:decoration-ink"
      >
        {script}
      </Link>
      {name.slice(at + script.length)}
    </>
  );
}

export default function HomePage() {
  usePageTitle();
  const profile = getProfile();
  const timeline = getTimeline();
  const recent = [...timeline].reverse().slice(0, 3);

  return (
    <article>
      <LatestPublications />
      {DailyChores && (
        <Suspense fallback={null}>
          <DailyChores />
        </Suspense>
      )}
      <Masthead
        title={profile.masthead}
        motto={profile.motto}
        location={profile.location}
      />

      {/* Berita utama: profil */}
      <header className="text-center mb-8">
        <p className="kicker"><T k="home.lead" /></p>
        <h2 className="type-front-headline font-display mt-2 text-balance">
          <L v={profile.headline} />
        </h2>
        <p className="mt-4 italic text-base sm:text-lg text-olive">
          <T k="home.by" />{" "}
          <span className="not-italic font-bold text-ink">
            <ScriptName name={profile.name} script={profile.nameScript} />
          </span>
          {profile.aliases.length > 0 && (
            <> — <T k="home.aka" /> {profile.aliases.join(", ")}</>
          )}
        </p>
      </header>

      <div className="rule-thick mb-6" />

      <div className="dropcap newspaper-columns md:columns-2 lg:columns-3 text-[1.05rem] leading-relaxed text-news [text-align-last:start] mb-10">
        <ProfilePhoto src={profile.photo || undefined} name={profile.aliases[0] ?? profile.name} />
        <LParagraphs v={profile.about} className="mb-1.5 indent-6 first-of-type:indent-0" />
      </div>

      <div className="rule-double mb-8" />

      {/* Blok "Dispatches": proyek, riwayat pendidikan, pengalaman kerja */}
      <Dispatch data={profile.projects} />

      <div className="rule-double mt-10 mb-8" />
      <Dispatch data={profile.education} />

      <div className="rule-double mt-10 mb-8" />
      <Dispatch data={profile.experience} />

      <div className="rule-double mt-10 mb-8" />
      {/* Finance: selebar halaman, level judul = h2 besar seperti blok Dispatch; hanya statistik (garis per tahun). Data pribadi → hanya dev. */}
      <section>
        <p className="kicker"><T k="home.finance.kicker" /></p>
        <h2 className="type-section font-display mt-1">
          {isAdmin ? (
            <Link to="/finance" className="underline decoration-brass/40 decoration-1 underline-offset-[0.2em] hover:text-brass hover:decoration-brass">
              <T k="home.finance.title" />
              <span aria-hidden className="ml-1 text-brass">›</span>
            </Link>
          ) : (
            <T k="home.finance.title" />
          )}
        </h2>
        <div className="rule-thick mt-3" />
        <div className="mt-5">
          {isAdmin ? <FinanceStats /> : <p className="italic text-umber"><T k="home.finance.soon" /></p>}
        </div>
      </section>

      <div className="rule-double mt-10 mb-8" />

      {/* Kolom-kolom berita */}
      <div className="grid gap-10 md:grid-cols-3 md:gap-0 md:divide-x md:divide-fog">
        <div className="md:pr-8">
          <Section kicker="home.interests.kicker" title="home.interests.title">
            <GroupedItemList groups={profile.interests} />
          </Section>
          <div className="mt-10">
            <Section kicker="home.hobbies.kicker" title="home.hobbies.title">
              <TagList tags={getHobbies().map((h) => ({ label: h.title, to: `/hobbies/${h.slug}` }))} />
            </Section>
          </div>
        </div>

        <div className="md:px-8">
          <Section
            kicker="home.learning.kicker"
            title="home.learning.title"
            heading={
              <>
                <T k="home.learning.lead" />
                <StudyDeskButton>
                  <T k="home.learning.word" />
                </StudyDeskButton>
                <T k="home.learning.tail" />
              </>
            }
          >
            <GroupedItemList groups={profile.learning} progress />
          </Section>
        </div>

        <div className="md:pl-8">
          <Section kicker="home.next.kicker" title="home.next.title">
            <GroupedItemList groups={profile.nextUp} />
          </Section>
          <div className="mt-10 bg-ink text-paper p-5">
            <p className="kicker !text-fog"><T k="home.archive.kicker" /></p>
            <h3 className="type-subsection-plain font-display mt-1 mb-3"><T k="home.archive.title" /></h3>
            <ul className="space-y-2 mb-4">
              {recent.map((y) => (
                <li key={y.year} className="flex gap-3">
                  <span className="font-display font-black text-brass">{y.year}</span>
                  <span className="text-sm text-fog"><L v={y.entries[0]?.title} /></span>
                </li>
              ))}
            </ul>
            <Link to="/timeline" className="text-xs uppercase tracking-[0.2em] underline underline-offset-4 hover:text-brass">
              <T k="home.archive.link" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
