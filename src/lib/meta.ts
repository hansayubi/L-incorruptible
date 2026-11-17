import { useEffect } from "react";
import { getProfile } from "./content";
import { DEFAULT_LANG, pick } from "./i18n";

// Judul tab: "Halaman · Masthead", atau Masthead saja untuk halaman depan.
export function pageTitle(sub?: string): string {
  const { masthead } = getProfile();
  return sub ? `${sub} · ${masthead}` : masthead;
}

export function siteDescription(): string {
  return pick(getProfile().motto, DEFAULT_LANG);
}

// Dipakai saat prerender (scripts/prerender.mjs) untuk mengisi <title> di HTML statis.
const TITLES: Record<string, string | undefined> = {
  "/": undefined,
  "/timeline": "Timeline",
};

export function titleForPath(pathname: string): string {
  return pageTitle(pathname in TITLES ? TITLES[pathname] : "Not Found");
}

/** Mengganti judul tab browser saat halaman dibuka. */
export function usePageTitle(sub?: string) {
  useEffect(() => {
    document.title = pageTitle(sub);
  }, [sub]);
}
