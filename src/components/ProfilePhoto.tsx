import { T } from "@/components/i18n/LangProvider";

// Foto berbingkai ala surat kabar lama, dengan keterangan di bawahnya.
// Tanpa `src` → placeholder bergaris arsir (seperti ukiran) sampai foto asli tersedia.
export function ProfilePhoto({ src, name }: { src?: string; name: string }) {
  return (
    <figure className="break-inside-avoid mb-5">
      <div className="border border-ink p-1 bg-paper">
        {src ? (
          <img
            src={src}
            alt={name}
            className="block w-full aspect-[4/5] object-cover object-[50%_30%] grayscale-[35%] sepia-[15%]"
          />
        ) : (
          <div
            role="img"
            aria-label={name}
            className="aspect-[4/5] flex flex-col items-center justify-center gap-3 text-umber"
            style={{
              backgroundColor: "var(--color-fog)",
              backgroundImage:
                "repeating-linear-gradient(135deg, rgb(31 30 24 / 0.07) 0 1px, transparent 1px 6px)," +
                "radial-gradient(ellipse at center, transparent 45%, rgb(31 30 24 / 0.18))",
            }}
          >
            <svg aria-hidden viewBox="0 0 64 64" className="w-1/3 text-olive/60" fill="currentColor">
              <circle cx="32" cy="22" r="11" />
              <path d="M10 60c0-13 10-21 22-21s22 8 22 21z" />
            </svg>
            <span className="kicker !text-umber"><T k="home.photo.placeholder" /></span>
          </div>
        )}
      </div>
      <figcaption className="rule-thin mt-1.5 pt-1 text-xs italic text-umber leading-snug">
        <span className="not-italic font-bold text-ink">{name}</span> — <T k="home.photo.caption" />
      </figcaption>
    </figure>
  );
}
