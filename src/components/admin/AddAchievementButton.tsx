import { useState } from "react";
import { T } from "@/components/i18n/LangProvider";
import AchievementScroll from "./AchievementScroll";

// Tombol "+ Tambah pencapaian" di pojok kanan catatan tahun terpilih (/timeline) — HANYA mode admin (dev).
// Dipasang lewat lazy import yang dijaga import.meta.env.DEV di TimelinePage → terbuang dari bundle online.
// Membuka pop-up gulungan (AchievementScroll) → content/timeline.json (publik; naik online lewat Publish di masthead).
export default function AddAchievementButton({ year }: { year: number }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState("");
  return (
    <div className="flex items-center justify-end gap-3">
      {done && <span className="text-xs text-olive italic">{done}</span>}
      <button
        type="button"
        className="text-btn"
        onClick={() => {
          setDone("");
          setOpen(true);
        }}
      >
        <T k="tl.add" />
      </button>
      {open && (
        <AchievementScroll
          year={year}
          onClose={(msg) => {
            setOpen(false);
            if (msg) setDone(msg);
          }}
        />
      )}
    </div>
  );
}
