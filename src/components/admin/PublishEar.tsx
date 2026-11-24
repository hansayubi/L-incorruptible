import { useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { DICT } from "@/lib/i18n";
import { adminApi } from "@/lib/admin-api";

// "Publish" di baris kecil masthead (pengganti halaman Administrator yang dihapus) — HANYA mode admin (dev), lazy di Masthead.
// Commit & push folder content/ (server/admin-api.ts publish()). Data private/ tidak ikut.
export default function PublishEar({ className }: { className: string }) {
  const t = DICT[useLang().lang];
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <span className="inline-flex items-center gap-2">
      <button
        type="button"
        className={className}
        disabled={busy}
        onClick={async () => {
          if (!window.confirm(t["tl.publishConfirm"])) return;
          setBusy(true);
          setMsg(null);
          const res = await adminApi.publish().catch((e: Error) => ({ ok: false, message: e.message }));
          setBusy(false);
          setMsg({ ok: res.ok, text: res.message });
        }}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <path d="M12 16V4M7 9l5-5 5 5M5 20h14" />
        </svg>
        {busy ? t["tl.publishing"] : t["tl.publish"]}
      </button>
      {msg && <span className={`normal-case tracking-normal ${msg.ok ? "text-olive" : "text-red-800"}`}>{msg.text}</span>}
    </span>
  );
}
