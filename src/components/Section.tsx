import type { ReactNode } from "react";
import { L, T } from "@/components/i18n/LangProvider";
import type { DictKey, Localized } from "@/lib/i18n";
import type { Item } from "@/lib/types";

export function Section({
  kicker,
  title,
  children,
}: {
  kicker: DictKey;
  title: DictKey;
  children: ReactNode;
}) {
  return (
    <section>
      <p className="kicker"><T k={kicker} /></p>
      <h3 className="font-display font-bold text-2xl leading-tight mt-1 mb-3"><T k={title} /></h3>
      <div className="rule-thin mb-3" />
      {children}
    </section>
  );
}

export function ItemList({ items }: { items: Item[] }) {
  if (items.length === 0) {
    return <p className="italic text-umber"><T k="list.empty" /></p>;
  }
  return (
    <ul className="space-y-3">
      {items.map((item, i) => (
        <li key={i}>
          <p className="font-bold"><L v={item.title} /></p>
          {item.note && (
            <p className="text-sm text-olive leading-relaxed"><L v={item.note} /></p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function TagList({ tags }: { tags: Localized[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {tags.map((tag, i) => (
        <li key={i} className="border border-olive px-2.5 py-0.5 text-sm">
          <L v={tag} />
        </li>
      ))}
    </ul>
  );
}
