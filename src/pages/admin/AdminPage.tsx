import { useEffect, useState } from "react";
import { PublishButton } from "@/components/admin/PublishButton";
import { TimelineEditor } from "@/components/admin/TimelineEditor";
import { adminApi } from "@/lib/admin-api";
import { getTimeline } from "@/lib/content";
import { usePageTitle } from "@/lib/meta";
import type { TimelineYear } from "@/lib/types";

export default function AdminPage() {
  usePageTitle("Administrator");
  const [plans, setPlans] = useState<TimelineYear[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    adminApi.getPlans().then(setPlans, (err: Error) => setError(err.message));
  }, []);

  return (
    <div className="space-y-14">
      <header>
        <p className="kicker">Meja Redaksi</p>
        <h1 className="font-display font-black text-4xl sm:text-5xl mt-1">Administrator</h1>
        <div className="rule-double mt-4" />
      </header>

      <section>
        <TimelineEditor
          kicker="Publik"
          title="Timeline Pencapaian"
          description="Tampil di website online. Setelah disimpan, klik Publish agar perubahan naik ke internet."
          initial={getTimeline()}
          onSave={adminApi.saveTimeline}
        />
        <div className="mt-6 border border-ink p-4 flex flex-wrap items-center gap-4">
          <PublishButton onPublish={adminApi.publish} />
          <p className="text-sm text-olive">
            Commit & push folder <code>content/</code> ke GitHub. Jurnal dan rencana tidak ikut.
          </p>
        </div>
      </section>

      <section>
        {plans ? (
          <TimelineEditor
            kicker="Privat"
            title="Rencana ke Depan"
            description="Hanya tersimpan di laptop ini (folder private/). Tidak pernah ikut ke GitHub maupun website online."
            initial={plans}
            onSave={adminApi.savePlans}
            variant="plan"
          />
        ) : (
          <p className={error ? "text-red-800" : "italic text-umber"}>{error ?? "Memuat rencana…"}</p>
        )}
      </section>
    </div>
  );
}
