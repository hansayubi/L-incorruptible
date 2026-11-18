import { useState, type CSSProperties, type ReactNode } from "react";
import { CvPreview } from "@/components/CvPreview";
import { SOCIAL_ICONS } from "@/lib/social-icons";
import { L, T } from "@/components/i18n/LangProvider";
import { useLang } from "@/components/i18n/lang-context";
import { Ph } from "@/components/Placeholder";
import { Section } from "@/components/Section";
import {
  cv,
  CV_LANG_NAMES,
  CV_LANGS,
  CV_VARIANTS,
  cvFileName,
  cvLangFor,
  cvUrl,
  cvVariant,
  DEFAULT_CV_VARIANT,
  isCvReady,
  isPlaceholder,
  type CvLang,
} from "@/lib/cv";
import type { DictKey } from "@/lib/i18n";
import { usePageTitle } from "@/lib/meta";

const withProtocol = (url: string) => (/^https?:\/\//.test(url) ? url : `https://${url}`);

type Channel = { label: DictKey; value?: string; href?: (v: string) => string };

const CHANNELS: Channel[] = [
  { label: "contact.email", value: cv.contact.email, href: (v) => `mailto:${v}` },
  { label: "contact.whatsapp", value: cv.contact.whatsapp, href: (v) => `https://wa.me/${v.replace(/\D/g, "")}` },
  { label: "contact.phone", value: cv.contact.phone, href: (v) => `tel:${v.replace(/[^\d+]/g, "")}` },
  { label: "contact.linkedin", value: cv.contact.linkedin, href: withProtocol },
  { label: "contact.portfolio", value: cv.contact.portfolio, href: withProtocol },
];

function ChannelValue({ value, href }: { value: string; href?: (v: string) => string }) {
  // Placeholder "[...]" belum punya tujuan yang valid → jangan dijadikan link.
  if (!href || isPlaceholder(value)) return <Ph text={value} />;
  const external = href(value).startsWith("http");
  return (
    <a
      href={href(value)}
      className="underline decoration-fog underline-offset-4 hover:text-brass hover:decoration-brass break-all"
      {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
    >
      {value}
    </a>
  );
}

export default function ContactPage() {
  usePageTitle("Contact");
  const { lang } = useLang();
  // Pratinjau mengikuti bahasa website, tapi bisa diganti sendiri (CV hanya EN & ID).
  const [picked, setPicked] = useState<CvLang | null>(null);
  const cvLang = picked ?? cvLangFor(lang);
  const [variantId, setVariantId] = useState(DEFAULT_CV_VARIANT.id);
  const variant = cvVariant(variantId);

  return (
    <article>
      <header className="text-center mb-10">
        <p className="kicker"><T k="contact.kicker" /></p>
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2"><T k="contact.title" /></h1>
        <p className="italic text-olive mt-3"><T k="contact.subtitle" /></p>
        <div className="rule-double mt-6" />
      </header>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] lg:gap-0 lg:divide-x lg:divide-fog">
        <aside className="space-y-10 lg:pr-10">
          <Section kicker="contact.channels.kicker" title="contact.channels.title">
            <dl className="space-y-3">
              {CHANNELS.filter((c) => c.value?.trim()).map((c) => (
                <div key={c.label}>
                  <dt className="kicker !text-[0.65rem]"><T k={c.label} /></dt>
                  <dd className="font-bold"><ChannelValue value={c.value!} href={c.href} /></dd>
                </div>
              ))}
              <div>
                <dt className="kicker !text-[0.65rem]"><T k="contact.location" /></dt>
                <dd className="font-bold"><L v={cv.contact.location} /></dd>
              </div>
            </dl>
          </Section>

          {cv.contact.openTo.length > 0 && (
            <Section kicker="contact.opento.kicker" title="contact.opento.title">
              <ul className="space-y-1.5">
                {cv.contact.openTo.map((item, i) => (
                  <li key={i} className="flex gap-2">
                    <span aria-hidden className="text-brass">✦</span>
                    <L v={item} />
                  </li>
                ))}
              </ul>
            </Section>
          )}

          {cv.contact.socials && cv.contact.socials.length > 0 && (
            <Section kicker="contact.social.kicker" title="contact.social.title">
              {/* Gaya teks seperti kanal kontak di atas: logo kecil + nama bergaris bawah, akun di sampingnya. */}
              <ul className="space-y-2">
                {cv.contact.socials.map((s) => {
                  const icon = SOCIAL_ICONS[s.platform];
                  return (
                    <li key={s.platform} className="flex items-center gap-2.5">
                      <svg
                        viewBox="0 0 24 24"
                        aria-hidden
                        className="social-icon size-4 shrink-0"
                        fill="currentColor"
                        style={{ "--brand": icon.color } as CSSProperties}
                      >
                        <path d={icon.path} />
                      </svg>
                      <a
                        href={s.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-bold underline decoration-fog underline-offset-4 hover:text-brass hover:decoration-brass"
                      >
                        {s.label}
                      </a>
                      <span className="text-sm italic text-umber truncate">{s.handle}</span>
                    </li>
                  );
                })}
              </ul>
            </Section>
          )}
        </aside>

        <section className="lg:pl-10 min-w-0">
          <p className="kicker"><T k="contact.cv.kicker" /></p>
          <h2 className="font-display font-bold text-3xl leading-tight mt-1"><T k="contact.cv.title" /></h2>
          <p className="text-sm italic text-olive mt-1"><T k="contact.cv.note" /></p>
          <div className="rule-thin mt-3 mb-4" />

          {/* Baris 1: versi CV */}
          <div className="flex flex-wrap items-center gap-3 mb-3">
            <span className="kicker"><T k="contact.cv.variant" /></span>
            <TextTabs
              label="CV"
              items={CV_VARIANTS.map((v) => ({
                key: v.id,
                label: <L v={v.label} />,
                active: variant.id === v.id,
                disabled: !isCvReady(v),
                onClick: () => setVariantId(v.id),
              }))}
            />
          </div>

          {/* Baris 2: bahasa + unduh */}
          <div className="flex flex-wrap items-center gap-3 mb-6">
            <span className="kicker"><T k="contact.cv.language" /></span>
            <TextTabs
              label="CV language"
              items={CV_LANGS.map((l) => ({
                key: l,
                label: l.toUpperCase(),
                title: CV_LANG_NAMES[l],
                active: cvLang === l,
                onClick: () => setPicked(l),
              }))}
            />
            <span aria-hidden className="text-fog">|</span>
            <a
              href={cvUrl(variant, cvLang)}
              download={cvFileName(variant, cvLang)}
              className="text-sm font-bold text-brass underline decoration-2 underline-offset-4 hover:text-ink"
            >
              ⤓ <T k="contact.cv.download" /> · {cvLang.toUpperCase()}
            </a>
            <span className="text-xs italic text-umber"><T k="contact.cv.langs" /></span>
          </div>

          <CvPreview variant={variant} lang={cvLang} />
        </section>
      </div>
    </article>
  );
}

type TextTab = {
  key: string;
  label: ReactNode;
  title?: string;
  active: boolean;
  /** Belum siap: dicoret dan tidak bisa diklik. */
  disabled?: boolean;
  onClick: () => void;
};

// Pilihan berupa teks polos tanpa border, dipisah "|":
// aktif = tebal + garis bawah brass, nonaktif = dicoret.
function TextTabs({ label, items }: { label: string; items: TextTab[] }) {
  return (
    <div role="tablist" aria-label={label} className="flex flex-wrap items-center gap-y-1 text-sm">
      {items.map((it, i) => {
        const style = it.disabled
          ? "line-through decoration-1 text-umber/60 cursor-not-allowed"
          : it.active
            ? "font-bold text-ink underline decoration-brass decoration-2 underline-offset-4"
            : "text-umber hover:text-ink";
        return (
          <span key={it.key} className="flex items-center">
            {i > 0 && <span aria-hidden className="mx-2.5 text-fog">|</span>}
            <button
              type="button"
              role="tab"
              aria-selected={it.active}
              aria-disabled={it.disabled}
              disabled={it.disabled}
              title={it.disabled ? "Not Ready Yet" : it.title}
              onClick={it.onClick}
              className={style}
            >
              {it.label}
            </button>
          </span>
        );
      })}
    </div>
  );
}
