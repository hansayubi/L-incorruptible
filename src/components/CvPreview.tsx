import type { ReactNode } from "react";
import { Ph } from "@/components/Placeholder";
import { cv, CV_HEADINGS, cvContactLine, cvText, type CvLang, type CvVariant } from "@/lib/cv";

// Pratinjau CV dengan tata letak yang sama seperti PDF (src/lib/cv-pdf.ts):
// satu kolom, font standar, judul bagian standar — format ramah ATS.
// Ubah keduanya bersamaan agar tetap sinkron.
export function CvPreview({ variant: v, lang }: { variant: CvVariant; lang: CvLang }) {
  const h = CV_HEADINGS[lang];
  const t = (x: Parameters<typeof cvText>[0]) => cvText(x, lang);

  return (
    <div
      lang={lang}
      className="bg-white text-neutral-900 border border-ink shadow-[6px_6px_0_var(--color-ink)] px-5 py-6 sm:px-10 sm:py-9 text-[0.82rem] sm:text-sm leading-relaxed"
      style={{ fontFamily: "Arial, Helvetica, sans-serif" }}
    >
      <header>
        <h3 className="text-xl sm:text-2xl font-bold leading-tight">{cv.name}</h3>
        <p className="text-neutral-800 mt-0.5"><Ph text={t(v.headline)} /></p>
        <p className="text-neutral-600 text-xs mt-1.5 flex flex-wrap gap-x-2 gap-y-0.5">
          {cvContactLine(lang, v).map((item, i) => (
            <span key={i}>
              {i > 0 && <span aria-hidden className="mr-2">|</span>}
              <Ph text={item} />
            </span>
          ))}
        </p>
      </header>

      <CvSection title={h.summary}>
        <p className="text-justify hyphens-auto"><Ph text={t(v.summary)} /></p>
      </CvSection>

      <CvSection title={h.experience}>
        <div className="space-y-3">
          {v.experience.map((e, i) => (
            <div key={i}>
              <EntryHead left={t(e.role)} right={t(e.period)} />
              <p className="italic text-neutral-700">
                <Ph text={[t(e.org), t(e.place)].filter(Boolean).join(", ")} />
              </p>
              <Bullets items={e.bullets.map(t)} />
            </div>
          ))}
        </div>
      </CvSection>

      {v.projects && v.projects.length > 0 && (
        <CvSection title={h.projects}>
          <div className="space-y-3">
            {v.projects.map((p, i) => (
              <div key={i}>
                <EntryHead left={t(p.title)} right={t(p.period)} />
                <Bullets items={p.bullets.map(t)} />
              </div>
            ))}
          </div>
        </CvSection>
      )}

      <CvSection title={h.education}>
        {cv.education.map((e, i) => (
          <div key={i} className={i > 0 ? "mt-3" : ""}>
            <EntryHead left={t(e.degree)} right={t(e.period)} />
            <p className="italic text-neutral-700">{e.school}</p>
            {e.notes && <Bullets items={e.notes.map(t)} />}
          </div>
        ))}
      </CvSection>

      <CvSection title={h.skills}>
        <ul className="space-y-0.5">
          {v.skills.map((s, i) => (
            <li key={i}><span className="font-bold">{t(s.group)}:</span> <Ph text={t(s.items)} /></li>
          ))}
        </ul>
      </CvSection>

      <CvSection title={h.languages}>
        <ul className="space-y-0.5">
          {cv.languages.map((l, i) => (
            <li key={i}><span className="font-bold">{t(l.name)}:</span> <Ph text={t(l.level)} /></li>
          ))}
        </ul>
      </CvSection>
    </div>
  );
}

function CvSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5">
      <h4 className="font-bold uppercase tracking-wider text-[0.8rem] border-b border-neutral-900 pb-0.5 mb-2">
        {title}
      </h4>
      {children}
    </section>
  );
}

function EntryHead({ left, right }: { left: string; right: string }) {
  return (
    <div className="flex flex-wrap justify-between gap-x-4">
      <p className="font-bold"><Ph text={left} /></p>
      {right && <p><Ph text={right} /></p>}
    </div>
  );
}

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc pl-5 mt-1 space-y-0.5">
      {items.map((b, j) => <li key={j}><Ph text={b} /></li>)}
    </ul>
  );
}
