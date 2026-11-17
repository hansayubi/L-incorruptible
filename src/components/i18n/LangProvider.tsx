import { useEffect, useState, type ReactNode } from "react";
import { DEFAULT_LANG, DICT, LANG_HTML, pick, type DictKey, type Lang, type Localized } from "@/lib/i18n";
import { LangContext, useLang } from "./lang-context";

// Bahasa disimpan di state layout: tetap terbawa saat pindah halaman,
// dan kembali ke EN setiap kali pengunjung membuka website dari awal.
export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(DEFAULT_LANG);

  useEffect(() => {
    document.documentElement.lang = LANG_HTML[lang];
  }, [lang]);

  return <LangContext.Provider value={{ lang, setLang }}>{children}</LangContext.Provider>;
}

/** Teks antarmuka dari kamus. */
export function T({ k }: { k: DictKey }) {
  const { lang } = useLang();
  return <>{DICT[lang][k]}</>;
}

/** Teks konten yang bisa berbeda per bahasa. */
export function L({ v }: { v: Localized | undefined }) {
  const { lang } = useLang();
  return <>{pick(v, lang)}</>;
}

/** Teks konten multi-paragraf (dipisah baris kosong). */
export function LParagraphs({ v, className }: { v: Localized; className?: string }) {
  const { lang } = useLang();
  return (
    <>
      {pick(v, lang)
        .split(/\n\s*\n/)
        .filter(Boolean)
        .map((p, i) => (
          <p key={i} className={className}>
            {p}
          </p>
        ))}
    </>
  );
}
