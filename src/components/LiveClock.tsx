import { useLang } from "@/components/i18n/lang-context";
import { setBigBenHidden, useBigBenHidden } from "@/lib/bigben-store";
import { DICT } from "@/lib/i18n";
import { formatWibTime, useServerNow } from "@/lib/server-time";

// Jam realtime WIB di masthead, mengikuti waktu SERVER (lihat src/lib/server-time.ts).
// Sekaligus tombol: klik = tampilkan/sembunyikan jam dinding latar (BackgroundClock).
// Saat prerender/hidrasi tampil "--:--:--" supaya HTML server & client sama.
export function LiveClock() {
  const now = useServerNow();
  const hidden = useBigBenHidden();
  const { lang } = useLang();
  const label = DICT[lang][hidden ? "bigben.show" : "bigben.hide"];
  return (
    <button
      type="button"
      onClick={() => setBigBenHidden(!hidden)}
      title={label}
      aria-label={label}
      aria-pressed={!hidden}
      className="tabular-nums whitespace-nowrap uppercase tracking-[inherit] underline-offset-4 decoration-brass hover:text-brass hover:underline"
    >
      <time>{now == null ? "--:--:--" : formatWibTime(now)}</time> WIB
    </button>
  );
}
