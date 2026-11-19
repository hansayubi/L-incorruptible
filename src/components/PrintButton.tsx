import { useEffect, useState } from "react";
import { useLang } from "@/components/i18n/lang-context";
import { latestIssue } from "@/lib/changelog";
import { getProfile } from "@/lib/content";
import { captureRoot, downloadSnapshot } from "@/lib/snapshot";
import { toRoman } from "@/lib/format";
import { DICT } from "@/lib/i18n";

// "Cetak Surat Kabar": mengunduh gambar PNG dari seluruh isi halaman yang sedang dibuka,
// persis seperti tampil di layar (lihat src/lib/snapshot.ts).
// Ctrl+P tetap memakai tampilan cetak di globals.css (@media print); saat itu semua <details>
// dibuka dulu supaya isinya ikut tercetak, lalu dikembalikan.
function snapshotName(): string {
  const issue = latestIssue();
  const page = location.pathname.replace(/^\/+|\/+$/g, "").replace(/\//g, "-") || "front-page";
  const parts = [
    getProfile().masthead,
    issue ? `Vol-${toRoman(issue.volume)}-No-${toRoman(issue.number)}` : "",
    page,
  ];
  return `${parts
    .filter(Boolean)
    .join("_")
    .replace(/[^\w-]+/g, "-")}.png`;
}

/** Tombol cetak PNG. `ear` = tulisan kecil di baris atas masthead. */
export function PrintButton({ ear = false }: { ear?: boolean }) {
  const { lang } = useLang();
  const t = DICT[lang];
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let opened: HTMLDetailsElement[] = [];
    const before = () => {
      opened = [...document.querySelectorAll<HTMLDetailsElement>("details:not([open])")];
      opened.forEach((d) => (d.open = true));
    };
    const after = () => {
      opened.forEach((d) => (d.open = false));
      opened = [];
    };
    window.addEventListener("beforeprint", before);
    window.addEventListener("afterprint", after);
    return () => {
      window.removeEventListener("beforeprint", before);
      window.removeEventListener("afterprint", after);
    };
  }, []);

  const onClick = async () => {
    try {
      // Salin halaman dulu (sinkron), baru ubah tombol → tulisan "Mencetak…" tidak ikut terfoto.
      const cap = captureRoot();
      setBusy(true);
      setFailed(false);
      await downloadSnapshot(cap, snapshotName());
    } catch (err) {
      console.error(err);
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  if (ear) {
    // baris kecil di atas masthead: tulisan saja, bergaya baris tanggal
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        title={t["footer.print.hint"]}
        className={`inline-flex items-center gap-1.5 uppercase tracking-[0.2em] underline-offset-4 decoration-brass hover:underline hover:text-brass ${failed ? "text-brass" : ""}`}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-3.5" fill="none" stroke="currentColor" strokeWidth="1.6">
          <path d="M7 9V3h10v6" />
          <rect x="3" y="9" width="18" height="8" rx="1" />
          <path d="M7 14h10v7H7z" fill="var(--color-paper)" />
        </svg>
        {busy ? t["footer.print.busy"] : failed ? t["footer.print.error"] : t["footer.print"]}
      </button>
    );
  }

  return (
    <span className="inline-flex flex-col items-center gap-1">
      <button type="button" onClick={onClick} disabled={busy} title={t["footer.print.hint"]} className="btn">
        <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="1.5">
          <path d="M7 9V3h10v6" />
          <rect x="3" y="9" width="18" height="8" rx="1" />
          <path d="M7 14h10v7H7z" fill="var(--color-paper)" />
          <path d="M9.5 17h5M9.5 19h3" />
        </svg>
        {busy ? t["footer.print.busy"] : t["footer.print"]}
      </button>
      {failed && (
        <span role="alert" className="normal-case tracking-normal italic text-brass">
          {t["footer.print.error"]}
        </span>
      )}
    </span>
  );
}
