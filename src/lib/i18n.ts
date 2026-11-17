export const LANGS = ["en", "id", "fr"] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = "en";

export const LANG_NAMES: Record<Lang, string> = {
  en: "English",
  id: "Bahasa Indonesia",
  fr: "Français",
};

// Teks konten yang bisa diisi per bahasa. String biasa = dipakai untuk semua bahasa.
export type Localized = string | Partial<Record<Lang, string>>;

export function pick(value: Localized | undefined, lang: Lang): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  return value[lang] || value[DEFAULT_LANG] || value.id || value.fr || "";
}

export function nextLang(lang: Lang): Lang {
  return LANGS[(LANGS.indexOf(lang) + 1) % LANGS.length];
}

const en = {
  "nav.home": "Home",
  "nav.timeline": "Timeline",
  "nav.admin": "Administrator",
  "lang.label": "Language",
  "lang.hint": "Click to switch language · Right-click or long-press for options",
  "masthead.edition": "Online Edition",
  "home.lead": "Feature Profile",
  "home.by": "By",
  "home.aka": "also known as",
  "home.interests.kicker": "Interests Desk",
  "home.interests.title": "Interests & Fascinations",
  "home.hobbies.kicker": "Leisure Pages",
  "home.hobbies.title": "Hobbies",
  "home.learning.kicker": "Special Report",
  "home.learning.title": "Currently Learning",
  "home.working.kicker": "From the Workshop",
  "home.working.title": "Currently Working On",
  "home.next.kicker": "Coming Soon",
  "home.next.title": "Up Next",
  "home.archive.kicker": "Archive",
  "home.archive.title": "Yearly Records",
  "home.archive.link": "Read the full timeline →",
  "list.empty": "Nothing recorded yet.",
  "timeline.kicker": "Annual Archive",
  "timeline.title": "Timeline",
  "timeline.subtitle": "A record of the journey and its achievements, year by year.",
  "timeline.empty": "No entries in this timeline yet.",
  "plans.badge": "✶ Confidential · Administrator Only",
  "plans.show": "Show future plans",
  "plans.hide": "Hide plans",
  "footer.printed": "❦ Printed online ❦",
  "footer.rights": "All rights reserved",
  "footer.design": "Design & words",
  "footer.built": "Built with",
  "footer.type": "Typefaces",
  "footer.palette": "Palette",
  "notfound.title": "Page Not Found",
  "notfound.subtitle": "This page was never printed, or has been lost to the archives.",
  "notfound.link": "Back to the front page",
};

export type DictKey = keyof typeof en;

const id: Record<DictKey, string> = {
  "nav.home": "Beranda",
  "nav.timeline": "Timeline",
  "nav.admin": "Administrator",
  "lang.label": "Bahasa",
  "lang.hint": "Klik untuk ganti bahasa · Klik kanan atau tekan lama untuk pilihan",
  "masthead.edition": "Edisi Daring",
  "home.lead": "Profil Utama",
  "home.by": "Oleh",
  "home.aka": "juga dikenal sebagai",
  "home.interests.kicker": "Rubrik Minat",
  "home.interests.title": "Minat & Ketertarikan",
  "home.hobbies.kicker": "Rubrik Waktu Luang",
  "home.hobbies.title": "Hobi",
  "home.learning.kicker": "Laporan Khusus",
  "home.learning.title": "Sedang Dipelajari",
  "home.working.kicker": "Dari Bengkel",
  "home.working.title": "Sedang Dikerjakan",
  "home.next.kicker": "Kabar Mendatang",
  "home.next.title": "Akan Dikerjakan",
  "home.archive.kicker": "Arsip",
  "home.archive.title": "Catatan Tahunan",
  "home.archive.link": "Baca timeline lengkap →",
  "list.empty": "Belum ada catatan.",
  "timeline.kicker": "Arsip Tahunan",
  "timeline.title": "Timeline",
  "timeline.subtitle": "Jejak perjalanan dan pencapaian dari tahun ke tahun.",
  "timeline.empty": "Belum ada catatan di timeline ini.",
  "plans.badge": "✶ Rahasia · Hanya Administrator",
  "plans.show": "Lihat rencana ke depan",
  "plans.hide": "Sembunyikan rencana",
  "footer.printed": "❦ Dicetak secara daring ❦",
  "footer.rights": "Hak cipta dilindungi undang-undang",
  "footer.design": "Desain & tulisan",
  "footer.built": "Dibangun dengan",
  "footer.type": "Huruf",
  "footer.palette": "Palet warna",
  "notfound.title": "Halaman Tidak Ditemukan",
  "notfound.subtitle": "Halaman ini tidak pernah dicetak, atau sudah hilang dari arsip.",
  "notfound.link": "Kembali ke halaman depan",
};

const fr: Record<DictKey, string> = {
  "nav.home": "Accueil",
  "nav.timeline": "Chronologie",
  "nav.admin": "Administrateur",
  "lang.label": "Langue",
  "lang.hint": "Cliquez pour changer de langue · Clic droit ou appui long pour les options",
  "masthead.edition": "Édition en ligne",
  "home.lead": "Portrait à la une",
  "home.by": "Par",
  "home.aka": "également connu sous le nom de",
  "home.interests.kicker": "Rubrique Curiosités",
  "home.interests.title": "Centres d'intérêt",
  "home.hobbies.kicker": "Pages Loisirs",
  "home.hobbies.title": "Passe-temps",
  "home.learning.kicker": "Rapport spécial",
  "home.learning.title": "En cours d'apprentissage",
  "home.working.kicker": "Depuis l'atelier",
  "home.working.title": "En chantier",
  "home.next.kicker": "Prochainement",
  "home.next.title": "À venir",
  "home.archive.kicker": "Archives",
  "home.archive.title": "Chroniques annuelles",
  "home.archive.link": "Lire la chronologie complète →",
  "list.empty": "Rien de consigné pour l'instant.",
  "timeline.kicker": "Archives annuelles",
  "timeline.title": "Chronologie",
  "timeline.subtitle": "Le récit du parcours et de ses réussites, année après année.",
  "timeline.empty": "Aucune entrée dans cette chronologie pour l'instant.",
  "plans.badge": "✶ Confidentiel · Administrateur uniquement",
  "plans.show": "Voir les projets à venir",
  "plans.hide": "Masquer les projets",
  "footer.printed": "❦ Imprimé en ligne ❦",
  "footer.rights": "Tous droits réservés",
  "footer.design": "Conception & textes",
  "footer.built": "Réalisé avec",
  "footer.type": "Polices",
  "footer.palette": "Palette",
  "notfound.title": "Page introuvable",
  "notfound.subtitle": "Cette page n'a jamais été imprimée, ou s'est perdue dans les archives.",
  "notfound.link": "Retour à la une",
};

export const DICT: Record<Lang, Record<DictKey, string>> = { en, id, fr };
