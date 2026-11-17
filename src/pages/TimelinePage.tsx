import { useEffect, useState } from "react";
import { T } from "@/components/i18n/LangProvider";
import { PlansToggle } from "@/components/PlansToggle";
import { YearTimeline } from "@/components/YearTimeline";
import { isAdmin } from "@/lib/admin";
import { adminApi } from "@/lib/admin-api";
import { getProfile, getTimeline } from "@/lib/content";
import { usePageTitle } from "@/lib/meta";
import type { TimelineYear } from "@/lib/types";

export default function TimelinePage() {
  usePageTitle("Timeline");
  const timeline = getTimeline();
  const { timeline: settings } = getProfile();
  // Rencana privat hanya diminta saat mode admin (localhost).
  // Di website online, `isAdmin` = false sejak build, jadi data ini tidak pernah diminta.
  const [plans, setPlans] = useState<TimelineYear[] | null>(null);
  const [showPlans, setShowPlans] = useState(false);

  useEffect(() => {
    if (!isAdmin) return;
    adminApi.getPlans().then(setPlans, () => setPlans(null));
  }, []);

  return (
    <article>
      <header className="text-center mb-10">
        <p className="kicker"><T k="timeline.kicker" /></p>
        <h1 className="font-display font-black text-[clamp(2.25rem,10vw,3.75rem)] mt-2"><T k="timeline.title" /></h1>
        <p className="italic text-olive mt-3"><T k="timeline.subtitle" /></p>
        <div className="rule-double mt-6" />
      </header>

      <YearTimeline
        start={settings.start}
        end={settings.end}
        birthYear={settings.birthYear}
        starMin={settings.starMin}
        years={timeline}
        plans={showPlans ? plans : null}
      />

      {plans && <PlansToggle open={showPlans} onToggle={() => setShowPlans((v) => !v)} />}
    </article>
  );
}
