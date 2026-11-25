// Jembatan aman (contextIsolation) antara halaman web dan proses utama untuk bilah judul bertema.
const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("desktop", {
  platform: process.platform,
  /** Ubah warna latar & ikon tombol native (minimize/maximize/close) mengikuti tema web. */
  setTitleBar: (color, symbolColor) => ipcRenderer.send("titlebar", { color, symbolColor }),
  /** Dipanggil saat masuk/keluar layar penuh (F11). */
  onFullscreen: (cb) => {
    const fn = (_e, on) => cb(!!on);
    ipcRenderer.on("fullscreen", fn);
    return () => ipcRenderer.removeListener("fullscreen", fn);
  },
});
