// Sinkron pengaturan browser antara jendela Edge dan aplikasi Electron (MODE ADMIN saja, dev server).
// Edge & Electron punya profil browser TERPISAH (localStorage/IndexedDB tidak bisa dibagi langsung), jadi salinan INDUK disimpan
// di laptop lewat API dev (server/browser-state.ts → private/browser-state.json + browser-state-files/):
//  - Saat dibuka (sebelum aplikasi dirender): bila server sudah punya data → server MENANG (localStorage & gambar ditimpa);
//    bila server masih kosong → data browser ini menjadi data awal (diunggah).
//  - Sesudahnya tiap perubahan localStorage / gambar langsung diteruskan ke server (localStorage ditunda 400 ms).
// Tidak dimuat di build online (hanya dipanggil dari src/state-sync-boot.ts dan image-store lewat guard import.meta.env.DEV).
const BASE = "/api/admin/browser-state";
const JSON_HEAD = { "Content-Type": "application/json" };

type FileMeta = { name: string; width: number; height: number; updatedAt: number };
type ServerState = { local: Record<string, string>; files: Record<string, FileMeta>; updatedAt: number };
type Stored = { blob: Blob; name: string; width: number; height: number };

let ready = false; // true setelah sinkron awal → baru mulai meneruskan perubahan

// Kunci `img-sync:*` = penanda versi gambar di profil INI saja → tidak ikut dibagi.
const LOCAL_ONLY = "img-sync:";
const snapshotLocal = (): Record<string, string> => {
  const out: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)!;
    if (k.startsWith(LOCAL_ONLY)) continue;
    out[k] = localStorage.getItem(k) ?? "";
  }
  return out;
};

let timer: number | undefined;
function pushLocalSoon() {
  if (!ready) return;
  window.clearTimeout(timer);
  timer = window.setTimeout(() => {
    fetch(BASE, { method: "PUT", headers: JSON_HEAD, body: JSON.stringify({ local: snapshotLocal() }) }).catch(() => {});
  }, 400);
}

function patchStorage() {
  const proto = Storage.prototype;
  const { setItem, removeItem, clear } = proto;
  proto.setItem = function (k: string, v: string) {
    setItem.call(this, k, v);
    if (this === localStorage) pushLocalSoon();
  };
  proto.removeItem = function (k: string) {
    removeItem.call(this, k);
    if (this === localStorage) pushLocalSoon();
  };
  proto.clear = function () {
    clear.call(this);
    if (this === localStorage) pushLocalSoon();
  };
}

// ---- IndexedDB (gambar) — format sama dengan src/lib/image-store.ts ----
function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("lincorruptible", 1);
    req.onupgradeneeded = () => req.result.createObjectStore("files");
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idb<R>(mode: IDBTransactionMode, run: (s: IDBObjectStore) => IDBRequest<R>): Promise<R> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const req = run(db.transaction("files", mode).objectStore("files"));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const toB64 = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
const fromB64 = (b64: string, type: string) => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
};

/** Dipanggil image-store setelah gambar disimpan/dihapus di browser ini. */
export async function pushImage(key: string, s: Stored) {
  if (!ready) return;
  try {
    await fetch(`${BASE}/file/${key}`, {
      method: "PUT",
      headers: JSON_HEAD,
      body: JSON.stringify({ data: await toB64(s.blob), name: s.name, width: s.width, height: s.height }),
    });
  } catch {
    /* server tak terjangkau — tetap tersimpan lokal */
  }
}
export async function removeImage(key: string) {
  if (!ready) return;
  fetch(`${BASE}/file/${key}`, { method: "DELETE", headers: JSON_HEAD, body: "{}" }).catch(() => {});
}

export async function initStateSync() {
  let server: ServerState | null = null;
  try {
    const res = await fetch(BASE, { signal: AbortSignal.timeout(4000) });
    if (res.ok) server = (await res.json()) as ServerState;
  } catch {
    /* dev server belum siap / tak terjangkau → jalan dengan data lokal saja */
  }
  if (!server) return;

  const hasServer = server.updatedAt > 0;
  if (hasServer) {
    // server menang: samakan localStorage persis dengan server
    const remote = server.local;
    for (const k of Object.keys(snapshotLocal())) if (!(k in remote)) localStorage.removeItem(k);
    for (const [k, v] of Object.entries(remote)) if (localStorage.getItem(k) !== v) localStorage.setItem(k, v);

    // gambar: unduh yang baru/berbeda dari server, hapus yang sudah dihapus di sisi lain
    try {
      const localKeys = (await idb<IDBValidKey[]>("readonly", (s) => s.getAllKeys())).map(String);
      for (const key of localKeys) if (!server.files[key]) await idb("readwrite", (s) => s.delete(key));
      for (const [key, meta] of Object.entries(server.files)) {
        const have = localStorage.getItem(`img-sync:${key}`);
        if (have === String(meta.updatedAt) && localKeys.includes(key)) continue;
        const res = await fetch(`${BASE}/file/${key}`);
        const f = res.ok ? ((await res.json()) as (FileMeta & { data: string }) | null) : null;
        if (!f) continue;
        const stored: Stored = { blob: fromB64(f.data, "image/webp"), name: f.name, width: f.width, height: f.height };
        await idb("readwrite", (s) => s.put(stored, key));
        Storage.prototype.setItem.call(localStorage, `img-sync:${key}`, String(meta.updatedAt));
      }
    } catch {
      /* IndexedDB tak tersedia → lewati */
    }
  } else {
    // server masih kosong → data browser ini jadi data awal
    ready = true;
    patchStorage();
    await fetch(BASE, { method: "PUT", headers: JSON_HEAD, body: JSON.stringify({ local: snapshotLocal() }) }).catch(() => {});
    try {
      for (const key of (await idb<IDBValidKey[]>("readonly", (s) => s.getAllKeys())).map(String)) {
        const s = await idb<Stored | undefined>("readonly", (st) => st.get(key));
        if (s) await pushImage(key, s);
      }
    } catch {
      /* abaikan */
    }
    return;
  }
  ready = true;
  patchStorage();
}
