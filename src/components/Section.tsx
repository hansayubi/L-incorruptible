import type { ReactNode } from "react";
import { Link } from "react-router";
import { L, T } from "@/components/i18n/LangProvider";
import type { DictKey, Localized } from "@/lib/i18n";
import { learningProgress } from "@/lib/content";
import type { Item, ItemGroup } from "@/lib/types";

export function Section({
  kicker,
  title,
  heading,
  children,
}: {
  kicker: DictKey;
  title: DictKey;
  /** Isi judul kustom (mis. dengan tombol di dalamnya); default = teks `title`. */
  heading?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <p className="kicker"><T k={kicker} /></p>
      <h3 className="font-display font-bold text-2xl leading-tight mt-1 mb-3">{heading ?? <T k={title} />}</h3>
      <div className="rule-thin mb-3" />
      {children}
    </section>
  );
}

export function ItemList({ items, progress = false }: { items: Item[]; progress?: boolean }) {
  if (items.length === 0) {
    return <p className="italic text-umber"><T k="list.empty" /></p>;
  }
  return (
    <ul className="space-y-3">
      {items.map((item, i) => (
        <li key={i}>
          {item.to ? (
            <Link
              to={item.to}
              className="font-bold underline decoration-fog underline-offset-4 hover:text-brass hover:decoration-brass"
            >
              <L v={item.title} />
              <span aria-hidden className="ml-1 text-brass no-underline">›</span>
            </Link>
          ) : (
            <p className="font-bold"><L v={item.title} /></p>
          )}
          {item.note && (
            <p className="text-sm text-olive leading-relaxed"><L v={item.note} /></p>
          )}
          {progress && item.to?.startsWith("/learning/") && <PathProgress slug={item.to.slice("/learning/".length)} />}
        </li>
      ))}
    </ul>
  );
}

/** Progres learning path (topik dicentang) + tahap yang sedang berjalan, di bawah item kolom Learning Path. */
function PathProgress({ slug }: { slug: string }) {
  const p = learningProgress(slug);
  if (!p) return null;
  return (
    <div className="mt-1.5">
      <div className="h-1 bg-fog/70" role="progressbar" aria-valuenow={p.pct} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full bg-brass" style={{ width: `${p.pct}%` }} />
      </div>
      <p className="mt-1 flex justify-between gap-3 text-[0.68rem] uppercase tracking-[0.12em] text-umber">
        <span className="truncate">
          {p.current && (
            <>
              <T k="learning.now" />: <L v={p.current.title} />
            </>
          )}
        </span>
        <span className="tabular-nums shrink-0">{p.pct}%</span>
      </p>
    </div>
  );
}

/** Daftar item per kategori: subjudul kecil berwarna brass di atas tiap kelompok. */
/** `progress` = tampilkan progress bar learning path (kolom Learning Path saja). */
export function GroupedItemList({ groups, progress = false }: { groups: ItemGroup[]; progress?: boolean }) {
  if (groups.length === 0) return <ItemList items={[]} />;
  return (
    <div className="space-y-6">
      {groups.map((g, i) => (
        <div key={i}>
          <p className="font-display font-bold italic text-brass text-sm border-b border-fog pb-1 mb-2.5">
            <L v={g.category} />
          </p>
          <ItemList items={g.items} progress={progress} />
        </div>
      ))}
    </div>
  );
}

/** Tag berbingkai. Dengan `to` → tautan ke halamannya sendiri. */
export function TagList({ tags }: { tags: { label: Localized; to?: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-2">
      {tags.map((tag, i) => (
        <li key={i}>
          {tag.to ? (
            <Link
              to={tag.to}
              className="inline-block border border-olive px-2.5 py-0.5 text-sm transition-colors hover:bg-ink hover:text-paper hover:border-ink"
            >
              <L v={tag.label} />
              <span aria-hidden className="ml-1 text-brass">›</span>
            </Link>
          ) : (
            <span className="inline-block border border-olive px-2.5 py-0.5 text-sm">
              <L v={tag.label} />
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}
