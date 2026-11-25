import { useSyncExternalStore } from "react";

// Penyimpanan gambar pilihan pengunjung (gambar latar, gambar piringan jam, …).
// Berkas TIDAK pernah diunggah ke mana pun: diperkecil di browser (sisi terpanjang ≤ maxSide) lalu disimpan di
// IndexedDB browser ini ("lincorruptible" → "files" → <key>). Ditampilkan lewat object URL.
// Snapshot server = null → aman untuk prerender & hidrasi; dimuat saat pertama kali ada yang berlangganan.

export type StoredImage = { url: string; name: string; width: number; height: number };
type Stored = { blob: Blob; name: string; width: number; height: number };

const DB = "lincorruptible";
const STORE = "files";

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

/** Perkecil gambar di browser (kanvas) supaya ringan; transparansi tetap (WebP). */
async function shrink(file: File, maxSide: number): Promise<Stored> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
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

export function createImageStore(key: string, maxSide: number) {
  let current: StoredImage | null = null;
  let loaded = false;
  const listeners = new Set<() => void>();
  const emit = () => listeners.forEach((l) => l());

  const show = (s: Stored | null) => {
    if (current) URL.revokeObjectURL(current.url);
    current = s ? { url: URL.createObjectURL(s.blob), name: s.name, width: s.width, height: s.height } : null;
    emit();
  };

  const load = () => {
    if (loaded || typeof indexedDB === "undefined") return;
    loaded = true;
    tx<Stored | undefined>("readonly", (s) => s.get(key))
      .then((s) => show(s ?? null))
      .catch(() => {});
  };

  const subscribe = (l: () => void) => {
    listeners.add(l);
    load();
    return () => listeners.delete(l);
  };

  return {
    /** Simpan gambar baru (mengganti yang lama). Melempar error bila berkas bukan gambar. */
    async set(file: File): Promise<void> {
      if (!file.type.startsWith("image/")) throw new Error("not-image");
      const stored = await shrink(file, maxSide);
      await tx("readwrite", (s) => s.put(stored, key));
      show(stored);
      // mode admin: teruskan ke server agar Edge & Electron memakai gambar yang sama
      if (import.meta.env.DEV) void import("./state-sync").then((m) => m.pushImage(key, stored));
    },
    async remove(): Promise<void> {
      await tx("readwrite", (s) => s.delete(key));
      show(null);
      if (import.meta.env.DEV) void import("./state-sync").then((m) => m.removeImage(key));
    },
    use: (): StoredImage | null =>
      useSyncExternalStore(
        subscribe,
        () => current,
        () => null,
      ),
  };
}
