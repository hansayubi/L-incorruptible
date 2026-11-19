import { useSyncExternalStore } from "react";

// Gambar latar pilihan pengunjung (/settings → Grafis → Gambar Latar).
// Berkas TIDAK pernah diunggah ke mana pun: diperkecil di browser (sisi terpanjang ≤ 2560 px) lalu disimpan di
// IndexedDB browser ini ("lincorruptible" → "files" → "bg-image"). Ditampilkan lewat object URL.
// Snapshot server = null → aman untuk prerender & hidrasi; dimuat saat pertama kali ada yang berlangganan.

export type BgImage = { url: string; name: string; width: number; height: number };
type Stored = { blob: Blob; name: string; width: number; height: number };

const DB = "lincorruptible";
const STORE = "files";
const KEY = "bg-image";
const MAX_SIDE = 2560;

let current: BgImage | null = null;
let loaded = false;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx<R>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = run(db.transaction(STORE, mode).objectStore(STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function show(s: Stored | null) {
  if (current) URL.revokeObjectURL(current.url);
  current = s ? { url: URL.createObjectURL(s.blob), name: s.name, width: s.width, height: s.height } : null;
  emit();
}

function load() {
  if (loaded || typeof indexedDB === "undefined") return;
  loaded = true;
  tx<Stored | undefined>("readonly", (s) => s.get(KEY))
    .then((s) => show(s ?? null))
    .catch(() => {});
}

/** Perkecil gambar di browser (kanvas) supaya ringan; transparansi tetap (WebP, cadangan PNG). */
async function shrink(file: File): Promise<Stored> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height));
  const width = Math.round(bmp.width * k);
  const height = Math.round(bmp.height * k);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, width, height);
  bmp.close();
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("encode"))), "image/webp", 0.9),
  );
  return { blob, name: file.name, width, height };
}

/** Simpan gambar baru (mengganti yang lama). Melempar error bila berkas bukan gambar. */
export async function setBgImage(file: File): Promise<void> {
  if (!file.type.startsWith("image/")) throw new Error("not-image");
  const stored = await shrink(file);
  await tx("readwrite", (s) => s.put(stored, KEY));
  show(stored);
}

export async function removeBgImage(): Promise<void> {
  await tx("readwrite", (s) => s.delete(KEY));
  show(null);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  load();
  return () => listeners.delete(l);
};

export function useBgImage(): BgImage | null {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
}
