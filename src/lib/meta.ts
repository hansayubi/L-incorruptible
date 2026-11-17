import { useEffect } from "react";
import { getProfile } from "./content";
import { DEFAULT_LANG, pick } from "./i18n";

// Nama website di tab browser: "Alias · Masthead" (mis. "Hans Ayyubi · L'Incorruptible").
export function siteTitle(): string {
  const { aliases, name, masthead } = getProfile();
  return `${aliases[0] ?? name} · ${masthead}`;
}

// Judul tab: nama website saja untuk halaman depan, "Halaman — nama website" untuk lainnya.
export function pageTitle(sub?: string): string {
  return sub ? `${sub} — ${siteTitle()}` : siteTitle();
}

export function siteDescription(): string {
  return pick(getProfile().motto, DEFAULT_LANG);
}

// Dipakai saat prerender (scripts/prerender.mjs) untuk mengisi <title> di HTML statis.
const TITLES: Record<string, string | undefined> = {
  "/": undefined,
  "/timeline": "Timeline",
  "/contact": "Contact",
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
