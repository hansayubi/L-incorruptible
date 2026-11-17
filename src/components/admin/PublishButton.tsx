import { useState, useTransition } from "react";
import type { ActionResult } from "@/lib/types";

export function PublishButton({ onPublish }: { onPublish: () => Promise<ActionResult> }) {
  const [status, setStatus] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className="btn btn-brass"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            setStatus(null);
            setStatus(await onPublish());
          })
        }
      >
        {pending ? "Mempublish…" : "⇪ Publish ke online"}
      </button>
      {status && (
        <span className={`text-sm ${status.ok ? "text-olive" : "text-red-800"}`}>{status.message}</span>
      )}
    </div>
  );
}
