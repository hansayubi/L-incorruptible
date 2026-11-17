import { useState } from "react";
import type { TimelineYear } from "@/lib/types";
import { T } from "./i18n/LangProvider";
import { Timeline } from "./Timeline";

export function PlansToggle({ plans }: { plans: TimelineYear[] }) {
  const [open, setOpen] = useState(false);

  return (
    <section className="mt-6">
      <div className="flex flex-wrap items-center gap-4 border-y border-dashed border-brass py-3">
        <span className="kicker"><T k="plans.badge" /></span>
        <button type="button" className="btn" onClick={() => setOpen((v) => !v)}>
          <T k={open ? "plans.hide" : "plans.show"} />
        </button>
      </div>
      {open && (
        <div className="mt-8">
          <Timeline years={plans} variant="plan" />
        </div>
      )}
    </section>
  );
}
