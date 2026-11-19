import { useEffect, useSyncExternalStore } from "react";

// Pengaturan tampilan per pengunjung (/settings → Tampilan), disimpan di localStorage "display-settings".
// mode: "color" = berwarna (bawaan) · "mono-media" = foto, gambar & ikon hitam-putih · "mono-all" = seluruh halaman
// hitam-putih · "sepia-all" = seluruh halaman sepia vintage.
// Diterapkan lewat atribut data-display pada <html> (CSS di globals.css). Snapshot server = "color" → aman untuk hidrasi.
// ornaments: ornamen sudut melayang (bawaan MATI) · frame: bingkai ornamen jam dinding (bawaan tampil).
// Semua bawaan = DISPLAY_DEFAULTS (pengaturan pilihan pemilik situs).
// opacity: kepekatan kertas lembar koran utama (0,3–1; bawaan 0,78) → CSS var --sheet-alpha pada <html>.
// Makin rendah, jam dinding di latar makin tembus pandang di belakang teks.

export type DisplayMode = "color" | "mono-media" | "mono-all" | "sepia-all";
const KEY = "display-settings";
const listeners = new Set<() => void>();
export const SHEET_OPACITY = { min: 0.3, max: 1, step: 0.01, default: 0.97 };
/** Bawaan tampilan (= pengaturan pilihan pemilik situs). */
export const DISPLAY_DEFAULTS = { mode: "color" as DisplayMode, opacity: SHEET_OPACITY.default, cardOpacity: 1, cardsHidden: false, ornaments: false, frame: true };
type DisplayState = { mode: DisplayMode; opacity: number; cardOpacity: number; cardsHidden: boolean; ornaments: boolean; frame: boolean };
let cache: DisplayState | null = null;

function state(): DisplayState {
  if (cache) return cache;
  let mode: DisplayMode = DISPLAY_DEFAULTS.mode;
  let opacity = DISPLAY_DEFAULTS.opacity;
  let cardOpacity = DISPLAY_DEFAULTS.cardOpacity;
  let cardsHidden = DISPLAY_DEFAULTS.cardsHidden;
  let ornaments = DISPLAY_DEFAULTS.ornaments;
  let frame = DISPLAY_DEFAULTS.frame;
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (raw?.mode === "mono-media" || raw?.mode === "mono-all" || raw?.mode === "sepia-all") mode = raw.mode;
    if (typeof raw?.opacity === "number") opacity = Math.min(SHEET_OPACITY.max, Math.max(SHEET_OPACITY.min, raw.opacity));
    if (typeof raw?.cardOpacity === "number") cardOpacity = Math.min(SHEET_OPACITY.max, Math.max(SHEET_OPACITY.min, raw.cardOpacity));
    if (typeof raw?.cardsHidden === "boolean") cardsHidden = raw.cardsHidden;
    if (typeof raw?.ornaments === "boolean") ornaments = raw.ornaments;
    if (typeof raw?.frame === "boolean") frame = raw.frame;
  } catch {
    /* localStorage tak bisa dibaca → bawaan */
  }
  cache = { mode, opacity, cardOpacity, cardsHidden, ornaments, frame };
  return cache;
}

function save(next: DisplayState) {
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* penyimpanan diblokir — berlaku sampai halaman ditutup */
  }
  listeners.forEach((l) => l());
}

const read = () => state().mode;
const readOpacity = () => state().opacity;
const readCardOpacity = () => state().cardOpacity;
const readCardsHidden = () => state().cardsHidden;
const readOrnaments = () => state().ornaments;
const readFrame = () => state().frame;

export function setDisplayMode(mode: DisplayMode) {
  save({ ...state(), mode });
}

export function setSheetOpacity(opacity: number) {
  save({ ...state(), opacity });
}

/** Kepekatan kertas kecil di margin halaman depan (Publikasi Terbaru & Surat Pengumuman). */
export function setCardOpacity(cardOpacity: number) {
  save({ ...state(), cardOpacity });
}

/** Sembunyikan kertas kecil di margin halaman depan (tombol "Hide Papers" di masthead & Settings → Display). */
export function setCardsHidden(cardsHidden: boolean) {
  save({ ...state(), cardsHidden });
}

export function useCardsHidden(): boolean {
  return useSyncExternalStore(subscribe, readCardsHidden, () => DISPLAY_DEFAULTS.cardsHidden);
}

export function useCardOpacity(): number {
  return useSyncExternalStore(subscribe, readCardOpacity, () => DISPLAY_DEFAULTS.cardOpacity);
}

/** Ornamen sulur melayang di keempat sudut layar (latar). */
/** Kembalikan semua pengaturan tampilan ke bawaan. */
export function resetDisplay() {
  save({ ...DISPLAY_DEFAULTS });
}

export function setOrnaments(ornaments: boolean) {
  save({ ...state(), ornaments });
}

/** Bingkai ornamen luar jam dinding (pita, manik-manik, jambul sulur). */
export function setClockFrame(frame: boolean) {
  save({ ...state(), frame });
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export function useDisplayMode(): DisplayMode {
  return useSyncExternalStore(subscribe, read, () => "color");
}

export function useOrnaments(): boolean {
  return useSyncExternalStore(subscribe, readOrnaments, () => DISPLAY_DEFAULTS.ornaments);
}

export function useClockFrame(): boolean {
  return useSyncExternalStore(subscribe, readFrame, () => true);
}

export function useSheetOpacity(): number {
  return useSyncExternalStore(subscribe, readOpacity, () => SHEET_OPACITY.default);
}

/** Dipasang sekali di App: menyalin mode ke <html data-display>. */
export function useApplyDisplayMode() {
  const mode = useDisplayMode();
  const opacity = useSheetOpacity();
  const cardOpacity = useCardOpacity();
  useEffect(() => {
    document.documentElement.dataset.display = mode;
  }, [mode]);
  useEffect(() => {
    document.documentElement.style.setProperty("--sheet-alpha", `${Math.round(opacity * 100)}%`);
  }, [opacity]);
  useEffect(() => {
    document.documentElement.style.setProperty("--card-alpha", `${Math.round(cardOpacity * 100)}%`);
  }, [cardOpacity]);
}
