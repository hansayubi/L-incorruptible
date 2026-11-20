import { useDialImage, useDialImageSettings } from "@/lib/dial-image";
import { FILTER_CSS } from "@/lib/graphic-settings";

/** Gambar pilihan pengunjung di dalam piringan jam (lingkaran jari-jari r), dipotong bulat; opacity & filter warna dari Settings. */
export function DialImage({ r }: { r: number }) {
  const img = useDialImage();
  const s = useDialImageSettings();
  if (!img || !s.on || s.opacity <= 0) return null;
  return (
    <g>
      <defs>
        <clipPath id="dial-image-clip">
          <circle r={r} />
        </clipPath>
      </defs>
      <image
        href={img.url}
        x={-r}
        y={-r}
        width={2 * r}
        height={2 * r}
        preserveAspectRatio="xMidYMid slice"
        clipPath="url(#dial-image-clip)"
        opacity={s.opacity}
        style={{ filter: s.filter === "none" ? undefined : FILTER_CSS[s.filter] }}
      />
    </g>
  );
}
