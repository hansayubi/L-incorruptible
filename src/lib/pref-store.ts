import { useSyncExternalStore } from "react";

// Pembuat store pengaturan per pengunjung (localStorage + useSyncExternalStore).
// `sanitize` merapikan data lama/rusak; snapshot server = bawaan → aman untuk prerender & hidrasi.

export function prefStore<T extends object>(key: string, defaults: T, sanitize: (raw: Partial<T>) => T) {
  const listeners = new Set<() => void>();
  let cache: T | null = null;

  const read = (): T => {
    if (cache) return cache;
    let next = defaults;
    try {
      const raw = JSON.parse(localStorage.getItem(key) ?? "null");
      if (raw && typeof raw === "object") next = sanitize({ ...defaults, ...raw });
    } catch {
      /* localStorage tak bisa dibaca → bawaan */
    }
    cache = next;
    return next;
  };

  const write = (next: T) => {
    cache = next;
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* penyimpanan diblokir — berlaku sampai halaman ditutup */
    }
    listeners.forEach((l) => l());
  };

  const subscribe = (l: () => void) => {
    listeners.add(l);
    return () => listeners.delete(l);
  };

  return {
    get: (): T => (typeof window === "undefined" ? defaults : read()),
    set: (patch: Partial<T>) => write(sanitize({ ...read(), ...patch })),
    reset: () => write(defaults),
    use: (): T => useSyncExternalStore(subscribe, read, () => defaults),
    /** Untuk kode non-React: panggil `cb` tiap nilai berubah; mengembalikan fungsi berhenti. */
    subscribe,
    defaults,
  };
}

export const clamp = (v: unknown, min: number, max: number, fallback: number) =>
  typeof v === "number" && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;

export const oneOf = <V extends string>(v: unknown, options: readonly V[], fallback: V): V =>
  options.includes(v as V) ? (v as V) : fallback;
