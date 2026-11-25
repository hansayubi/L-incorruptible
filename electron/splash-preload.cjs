const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("splash", {
  onStatus: (fn) => ipcRenderer.on("status", (_e, d) => fn(d)),
  onFade: (fn) => ipcRenderer.on("fade", () => fn()),
});
