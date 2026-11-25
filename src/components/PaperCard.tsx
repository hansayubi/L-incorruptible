import type { ReactNode } from "react";

/**
 * Kertas kecil (widget) di margin halaman depan: berasio A4 (210 × 297); kepala tetap (kicker + judul), isi yang tak muat digulir
 * di dalam kartu (scrollbar tipis `.paper-scroll`). Dipakai kartu margin kanan (LatestPublications) dan margin kiri (DailyChores).
 */
export function PaperCard({ kicker, title, children }: { kicker: ReactNode; title: ReactNode; children: ReactNode }) {
  return (
    <div className="paper-card flex aspect-[210/297] flex-col border border-ink p-4 shadow-[4px_4px_0_rgb(31_30_24_/_0.15)] sm:p-5">
      <div className="shrink-0 border-y-[3px] border-double border-ink py-1.5 text-center">
        <p className="kicker !text-[0.62rem]">{kicker}</p>
        <p className="font-display text-xl font-black leading-tight">{title}</p>
      </div>
      <div className="paper-scroll mt-3 min-h-0 flex-1 overflow-y-auto pr-1.5">{children}</div>
    </div>
  );
}
