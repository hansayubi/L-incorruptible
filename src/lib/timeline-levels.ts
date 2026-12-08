import type { Localized } from "./i18n";

// Level pencapaian timeline (tingkat 1 → 5). SATU TEMPAT untuk nama & keterangan (5 bahasa): ubah teks di sini saja.
// Nama tampil di dropdown pop-up gulungan; keterangan tampil di bagian bawah kartu pencapaian (Timeline.tsx).
// Teks Indonesia mengikuti EYD & KBBI (bahasa baku, tanpa kata ganti cakapan).
export const LEVELS = [
  {
    id: "greater",
    name: { en: "Greater", id: "Agung", fr: "Capital", ja: "大成", shk: "Greater" },
    description: {
      en: "A turning point in life: it changes the course of one's life and is recognised far beyond one's own circle.",
      id: "Titik balik kehidupan: mengubah arah hidup dan diakui jauh di luar lingkungan sendiri.",
      fr: "Un tournant de la vie : il change le cours d’une existence et se voit reconnu bien au-delà de son propre cercle.",
      ja: "人生の転機である。生き方の向きを変え、身近な輪をはるかに越えて認められる。",
      shk: "A turning of life’s tide: it altereth the course of one’s days and is acknowledged far beyond one’s own circle.",
    },
  },
  {
    id: "major",
    name: { en: "Major", id: "Besar", fr: "Majeur", ja: "重大", shk: "Major" },
    description: {
      en: "A great achievement recognised by outside parties or institutions, such as passing a selection, winning an award, or becoming self-sufficient in business.",
      id: "Pencapaian besar yang diakui pihak luar atau lembaga, seperti lolos seleksi, meraih penghargaan, atau mandiri dalam berusaha.",
      fr: "Une grande réussite reconnue par des tiers ou des institutions : réussir une sélection, recevoir une distinction ou devenir autonome dans son activité.",
      ja: "外部の人々や機関に認められる大きな成果である。選考の通過、受賞、事業での自立などがこれにあたる。",
      shk: "A great feat acknowledged by those without or by institutions, as passing a trial of selection, winning an honour, or standing upon one’s own in trade.",
    },
  },
  {
    id: "notable",
    name: { en: "Notable", id: "Berarti", fr: "Notable", ja: "顕著", shk: "Notable" },
    description: {
      en: "A complete result that others use or see, such as a finished work, a working system, or a product sold.",
      id: "Hasil utuh yang dipakai atau dilihat orang lain, seperti karya yang rampung, sistem yang berjalan, atau produk yang terjual.",
      fr: "Un résultat abouti, utilisé ou vu par d’autres : une œuvre achevée, un système qui fonctionne ou un produit vendu.",
      ja: "他者が使い、あるいは目にする完成した成果である。仕上がった作品、動く仕組み、売れた製品などがこれにあたる。",
      shk: "A result made whole, which others do use or behold, as a work completed, a system that runneth, or a ware that is sold.",
    },
  },
  {
    id: "minor",
    name: { en: "Minor", id: "Kecil", fr: "Mineur", ja: "小成", shk: "Minor" },
    description: {
      en: "A small, concrete result that can be shown, such as one course completed or one work finished.",
      id: "Hasil kecil yang konkret dan dapat ditunjukkan, seperti satu kursus yang tuntas atau satu karya yang rampung.",
      fr: "Un petit résultat concret que l’on peut montrer : un cours mené à terme ou une œuvre achevée.",
      ja: "示すことのできる小さく具体的な成果である。講座を一つ修了する、作品を一つ仕上げるなどがこれにあたる。",
      shk: "A small and certain result that may be shown, as one course brought to its end or one work completed.",
    },
  },
  {
    id: "lesser",
    name: { en: "Lesser", id: "Awal", fr: "Modeste", ja: "第一歩", shk: "Lesser" },
    description: {
      en: "A first step or a personal victory whose effect is, for now, felt only by oneself.",
      id: "Langkah awal atau kemenangan pribadi yang dampaknya baru dirasakan oleh diri sendiri.",
      fr: "Un premier pas ou une victoire personnelle dont l’effet ne se fait encore sentir que pour soi-même.",
      ja: "最初の一歩、あるいは個人的な勝利である。その影響はまだ自分自身にしか及んでいない。",
      shk: "A first step or a private victory, whose fruit as yet is tasted by oneself alone.",
    },
  },
] as const satisfies readonly { id: string; name: Localized; description: Localized }[];

// Level CANON EVENT (peristiwa yang tak terelakkan), tingkat 1 → 5 menurut urutan daftar. Nama & makna 5 bahasa; teks Indonesia = rumusan pemilik.
export const CANON_LEVELS = [
  {
    id: "origin",
    name: { en: "Origin", id: "Asal Mula", fr: "Origine", ja: "起源", shk: "Origin" },
    description: {
      en: "The starting point of one's existence and identity.",
      id: "Titik awal keberadaan dan identitas seseorang.",
      fr: "Le point de départ de l’existence et de l’identité d’une personne.",
      ja: "人の存在とアイデンティティの出発点である。",
      shk: "The starting point of one’s being and one’s name.",
    },
  },
  {
    id: "encounter",
    name: { en: "Encounter", id: "Pertemuan", fr: "Rencontre", ja: "出会い", shk: "Encounter" },
    description: {
      en: "A meeting or experience that begins to shape the self.",
      id: "Pertemuan atau pengalaman yang mulai membentuk diri.",
      fr: "Une rencontre ou une expérience qui commence à façonner la personne.",
      ja: "自己を形づくり始める出会い、あるいは経験である。",
      shk: "A meeting or an experience that doth begin to fashion the self.",
    },
  },
  {
    id: "turning-point",
    name: { en: "Turning Point", id: "Titik Balik", fr: "Tournant", ja: "転換点", shk: "Turning Point" },
    description: {
      en: "An event that significantly changes the direction of one's life.",
      id: "Peristiwa yang mengubah arah hidup secara signifikan.",
      fr: "Un événement qui change de manière significative la direction de la vie.",
      ja: "人生の向きを大きく変える出来事である。",
      shk: "An event that doth greatly change the direction of one’s life.",
    },
  },
  {
    id: "life-defining",
    name: { en: "Life Defining", id: "Penentu Hidup", fr: "Déterminant", ja: "人生を決定づけるもの", shk: "Life Defining" },
    description: {
      en: "An event that greatly determines who a person becomes.",
      id: "Peristiwa yang sangat menentukan siapa seseorang menjadi.",
      fr: "Un événement qui détermine profondément qui une personne devient.",
      ja: "その人が何者になるかを大きく左右する出来事である。",
      shk: "An event that doth mightily determine who a man becometh.",
    },
  },
  {
    id: "destiny",
    name: { en: "Destiny", id: "Takdir", fr: "Destin", ja: "宿命", shk: "Destiny" },
    description: {
      en: "An event that feels like an inseparable part of one's path in life.",
      id: "Peristiwa yang terasa seperti bagian tak terpisahkan dari jalan hidup.",
      fr: "Un événement qui semble faire partie inséparable du chemin de vie.",
      ja: "人生の道のりと切り離せない一部のように感じられる出来事である。",
      shk: "An event that seemeth an inseparable part of one’s path in life.",
    },
  },
] as const satisfies readonly { id: string; name: Localized; description: Localized }[];
export type CanonLevelId = (typeof CANON_LEVELS)[number]["id"];
export const DEFAULT_CANON_LEVEL: CanonLevelId = "origin";

// JENIS catatan timeline — empat dimensi (rumusan pemilik): Canon Event = what life imposes · Volitional Event = what I choose ·
// Achievement = what I accomplish · Planning = what I intend. Tanpa `kind` = achievement.
// canon punya skala level SENDIRI (CANON_LEVELS); volitional, achievement & planning memakai LEVELS (level Planning terbawa saat terlaksana).
// planning = rencana ke depan (BELUM terjadi; bagian "What Is Yet to Come"). Planning yang TERLAKSANA → volitional
// (tombol "Tandai terlaksana" di kartu, mode admin; FulfillScroll.tsx). Tampil sebagai tag di sisi kanan kartu (Timeline.tsx).
// `tagline` = keterangan singkat jenis, tampil di kepala bagian timeline. `tag` = kelas tag jenis (kartu, pop-up, kepala bagian).
export const KINDS = [
  {
    id: "canon",
    name: { en: "Canon Event", id: "Peristiwa Niscaya", fr: "Événement inéluctable", ja: "宿命の出来事", shk: "Event Fore-ordained" },
    tagline: { en: "What life imposes.", id: "Yang ditetapkan kehidupan.", fr: "Ce que la vie impose.", ja: "人生が課すもの。", shk: "What life imposeth." },
    tag: "border-ink bg-ink text-paper",
  },
  {
    id: "volitional",
    name: { en: "Volitional Event", id: "Peristiwa Pilihan", fr: "Événement choisi", ja: "選択の出来事", shk: "Volitional Event" },
    tagline: { en: "What I choose.", id: "Yang saya pilih.", fr: "Ce que je choisis.", ja: "自ら選ぶもの。", shk: "What I do choose." },
    tag: "border-ink text-ink",
  },
  {
    id: "achievement",
    name: { en: "Achievement", id: "Pencapaian", fr: "Réussite", ja: "成果", shk: "Achievement" },
    tagline: { en: "What I accomplish.", id: "Yang saya capai.", fr: "Ce que j’accomplis.", ja: "成し遂げるもの。", shk: "What I accomplish." },
    tag: "border-brass text-brass",
  },
  {
    id: "planning",
    name: { en: "Planning", id: "Perencanaan", fr: "Planification", ja: "計画", shk: "Planning" },
    tagline: { en: "What I intend.", id: "Yang saya niatkan.", fr: "Ce que je projette.", ja: "志すもの。", shk: "What I intend." },
    tag: "border-dashed border-brass text-brass",
  },
] as const satisfies readonly { id: string; name: Localized; tagline: Localized; tag: string }[];
/** Catatan rencana (belum terjadi) — bagian "What Is Yet to Come". */
export const isPlanning = (e: { kind?: string }) => e.kind === "planning";
export type KindId = (typeof KINDS)[number]["id"];
export const kindOf = (v: unknown): (typeof KINDS)[number] => KINDS.find((k) => k.id === v) ?? KINDS.find((k) => k.id === "achievement")!; // tanpa jenis = achievement
/** Nilai `kind` yang sah untuk disimpan (server); tak dikenal → achievement. */
export const cleanKind = (v: unknown): KindId => kindOf(v).id;

export type LevelId = (typeof LEVELS)[number]["id"];
export const DEFAULT_LEVEL: LevelId = "lesser";

/** Skala level menurut jenis catatan (canon → CANON_LEVELS; volitional, achievement, planning → LEVELS). */
export const levelsFor = (kind: unknown): readonly { id: string; name: Localized; description: Localized }[] =>
  kind === "canon" ? CANON_LEVELS : LEVELS;
export const defaultLevelFor = (kind: unknown): string => (kind === "canon" ? DEFAULT_CANON_LEVEL : DEFAULT_LEVEL);

/** Level sah menurut jenisnya; catatan lama / nilai tak dikenal → default jenis itu (achievement: Lesser · canon: Origin). */
export function levelOf(v: unknown, kind?: unknown) {
  const list = levelsFor(kind);
  return list.find((l) => l.id === v) ?? list.find((l) => l.id === defaultLevelFor(kind))!;
}
