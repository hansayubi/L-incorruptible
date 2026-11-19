import { useEffect } from "react";
import { clamp, prefStore } from "./pref-store";

// Aksesibilitas & ukuran teks per pengunjung (/settings → Aksesibilitas, Ukuran Teks), localStorage "access-settings".
// Diterapkan di <html>: data-reduce-motion, data-contrast, data-underline, dan CSS var --text-scale (font-size akar →
// semua ukuran berbasis rem ikut membesar/mengecil). CSS di globals.css.

export type AccessSettings = {
  reduceMotion: boolean;
  contrast: boolean;
  underline: boolean;
  /** 0,8 … 1,5 (1 = normal) */
  textScale: number;
};

export const TEXT_SCALE = { min: 0.8, max: 1.5, step: 0.05 };

export const access = prefStore<AccessSettings>(
  "access-settings",
  { reduceMotion: false, contrast: false, underline: false, textScale: 1 },
  (r) => ({
    reduceMotion: r.reduceMotion === true,
    contrast: r.contrast === true,
    underline: r.underline === true,
    textScale: clamp(r.textScale, TEXT_SCALE.min, TEXT_SCALE.max, 1),
  }),
);

/** Dipasang sekali di App. */
export function useApplyAccess() {
  const a = access.use();
  useEffect(() => {
    const html = document.documentElement;
    const flag = (name: string, on: boolean) => (on ? html.setAttribute(name, "") : html.removeAttribute(name));
    flag("data-reduce-motion", a.reduceMotion);
    flag("data-contrast", a.contrast);
    flag("data-underline", a.underline);
    html.style.setProperty("--text-scale", String(a.textScale));
  }, [a]);
}
