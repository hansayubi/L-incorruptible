import { L, T } from "@/components/i18n/LangProvider";
import { toRoman } from "@/lib/format";
import type { Localized } from "@/lib/i18n";

type Props = {
  title: string;
  motto: Localized;
  location: Localized;
  volume: number;
  latestYear?: number;
};

export function Masthead({ title, motto, location, volume, latestYear }: Props) {
  return (
    <div className="text-center mb-8">
      <div className="rule-thin pt-1.5 pb-1.5 flex justify-between text-[0.65rem] sm:text-xs uppercase tracking-[0.2em] text-umber">
        <span>Vol. {toRoman(volume)}</span>
        <span className="hidden sm:inline">
          <T k="masthead.edition" /> · <L v={location} />
        </span>
        <span>{latestYear ? `Anno ${toRoman(latestYear)}` : "—"}</span>
      </div>
      <div className="rule-double" />
      <h1 className="font-masthead text-[clamp(2.4rem,12vw,6rem)] leading-none py-4 sm:py-6 break-words">
        {title}
      </h1>
      <div className="rule-thin" />
      <p className="py-2 italic text-sm sm:text-base text-olive">
        “<L v={motto} />”
      </p>
      <div className="rule-double" />
    </div>
  );
}
