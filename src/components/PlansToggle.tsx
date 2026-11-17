import { T } from "./i18n/LangProvider";

// Bar khusus mode admin: tampilkan/sembunyikan rencana privat di timeline.
export function PlansToggle({ open, onToggle }: { open: boolean; onToggle: () => void }) {
  return (
    <div className="mt-10 flex flex-wrap items-center gap-4 border-y border-dashed border-brass py-3">
      <span className="kicker"><T k="plans.badge" /></span>
      <button type="button" className="btn" onClick={onToggle}>
        <T k={open ? "plans.hide" : "plans.show"} />
      </button>
    </div>
  );
}
