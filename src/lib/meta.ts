import { useEffect } from "react";
import { getBook, getSurah, getArticle, getHobby, getLearningPage, getPortfolio, getProfile } from "./content";
import { getGammaItem } from "./gamma";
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
  "/timeline": "The Vanishing Hourglass",
  "/gamma": "Gamma",
  "/contact": "Contact",
  "/changelog": "Edition Notes",
  "/calendar": "Calendar",
  "/settings": "Settings",
  "/credits": "Credits",
  "/habits": "Habit Tracker",
  "/alayyubi-group": "Alayyubi Group",
  "/alayyubi": "Alayyubi",
  "/certificates": "Certificates",
  "/hall-of-fame": "Hall of Fame",
  "/quran": "Qur’an",
};

export function titleForPath(pathname: string): string {
  const gItem = pathname.startsWith("/gamma/") ? getGammaItem(pathname.slice("/gamma/".length)) : undefined;
  if (gItem) return pageTitle(pick(gItem.item.name, DEFAULT_LANG));
  const book = pathname.startsWith("/books/") ? getBook(pathname.slice("/books/".length)) : undefined;
  if (book) return pageTitle(pick(book.entry.title, DEFAULT_LANG));
  const surah = pathname.startsWith("/quran/") ? getSurah(pathname.slice("/quran/".length)) : undefined;
  if (surah) return pageTitle(`Qur’an: ${surah.name}`);
  const hobby = pathname.startsWith("/hobbies/") ? getHobby(pathname.slice("/hobbies/".length)) : undefined;
  if (hobby) return pageTitle(pick(hobby.title, DEFAULT_LANG));
  const learn = pathname.startsWith("/learning/") ? getLearningPage(pathname.slice("/learning/".length)) : undefined;
  if (learn) return pageTitle(pick(learn.title, DEFAULT_LANG));
  const article = pathname.startsWith("/articles/") ? getArticle(pathname.slice("/articles/".length)) : undefined;
  if (article) return pageTitle(pick(article.title, DEFAULT_LANG));
  const porto =
    pathname === "/portfolio" || pathname.startsWith("/portfolio/")
      ? getPortfolio(pathname === "/portfolio" ? undefined : pathname.slice("/portfolio/".length))
      : undefined;
  if (porto) return pageTitle(`Portfolio: ${pick(porto.title, DEFAULT_LANG)}`);
  return pageTitle(pathname in TITLES ? TITLES[pathname] : "Not Found");
}

/** Mengganti judul tab browser saat halaman dibuka. */
export function usePageTitle(sub?: string) {
  useEffect(() => {
    document.title = pageTitle(sub);
  }, [sub]);
}
