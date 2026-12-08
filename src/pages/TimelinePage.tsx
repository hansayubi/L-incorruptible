import { lazy, Suspense, useState } from "react";
import { T } from "@/components/i18n/LangProvider";
import { LifeCountdown } from "@/components/LifeCountdown";
import EntryScroll from "@/components/EntryScroll";
import { YearTimeline } from "@/components/YearTimeline";
import { getProfile, getTimeline } from "@/lib/content";
import { usePageTitle } from "@/lib/meta";

// "+ Tambah pencapaian" hanya di mode admin (dev): lazy + dijaga import.meta.env.DEV → terbuang dari bundle online.
const AddAchievementButton = import.meta.env.DEV ? lazy(() => import("@/components/admin/AddAchievementButton")) : null;
// Ikon pena di kartu → pop-up gulungan untuk edit (nama, deskripsi, tanggal) / hapus — juga mode admin saja.
// Klik kartu (semua pengunjung) → pop-up LIHAT (EntryScroll): cerita/deskripsi di balik catatan.
const AchievementScroll = import.meta.env.DEV ? lazy(() => import("@/components/admin/AchievementScroll")) : null;
// Tombol ✓ di kartu Planning → "Tandai terlaksana": Planning → Volitional Event (pilih tanggal terlaksana) — mode admin saja.
const FulfillScroll = import.meta.env.DEV ? lazy(() => import("@/components/admin/FulfillScroll")) : null;

export default function TimelinePage() {
  usePageTitle("The Vanishing Hourglass");
  const timeline = getTimeline();
  const { timeline: settings } = getProfile();
  const [editing, setEditing] = useState<{ year: number; index: number } | null>(null);
  const [viewing, setViewing] = useState<{ year: number; index: number } | null>(null);
  const [fulfilling, setFulfilling] = useState<{ year: number; index: number } | null>(null);
  const viewEntry = viewing ? timeline.find((y) => y.year === viewing.year)?.entries[viewing.index] : undefined;
  const fulfillEntry = fulfilling ? timeline.find((y) => y.year === fulfilling.year)?.entries[fulfilling.index] : undefined;
  const editEntry = editing ? timeline.find((y) => y.year === editing.year)?.entries[editing.index] : undefined;

  return (
    <article>
      <header className="text-center mb-10">
        <p className="kicker"><T k="timeline.kicker" /></p>
        <h1 className="type-page-title font-display mt-2"><T k="timeline.title" /></h1>
        <p className="italic text-olive mt-3"><T k="timeline.subtitle" /></p>
        <div className="rule-double mt-6" />
      </header>

      <LifeCountdown />

      <YearTimeline
        start={settings.start}
        end={settings.end}
        birthYear={settings.birthYear}
        starMin={settings.starMin}
        years={timeline}
        addSlot={
          AddAchievementButton
            ? (year) => (
                <Suspense fallback={null}>
                  <AddAchievementButton key={year} year={year} />
                </Suspense>
              )
            : undefined
        }
        onView={(year, index) => setViewing({ year, index })}
        onEdit={AchievementScroll ? (year, index) => setEditing({ year, index }) : undefined}
        onFulfill={FulfillScroll ? (year, index) => setFulfilling({ year, index }) : undefined}
      />

      {viewing && viewEntry && <EntryScroll key={`${viewing.year}-${viewing.index}`} entry={viewEntry} onClose={() => setViewing(null)} />}

      {AchievementScroll && editing && editEntry && (
        <Suspense fallback={null}>
          <AchievementScroll
            key={`${editing.year}-${editing.index}`}
            year={editing.year}
            index={editing.index}
            initial={editEntry}
            onClose={() => setEditing(null)}
          />
        </Suspense>
      )}
      {FulfillScroll && fulfilling && fulfillEntry && (
        <Suspense fallback={null}>
          <FulfillScroll
            key={`${fulfilling.year}-${fulfilling.index}`}
            year={fulfilling.year}
            index={fulfilling.index}
            entry={fulfillEntry}
            onClose={() => setFulfilling(null)}
          />
        </Suspense>
      )}
    </article>
  );
}
