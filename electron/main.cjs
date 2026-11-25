// L'Incorruptible — aplikasi desktop (Electron). Membungkus website lokal (Vite dev server, mode admin) dalam jendela native,
// dengan splash ala Photoshop selama menunggu server siap. Dijalankan oleh L'Incorruptible.exe atau `npm run app`.
const { app, BrowserWindow, dialog, shell, ipcMain, screen } = require("electron");
const { spawn, spawnSync } = require("node:child_process");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const PORT = 411;
const URL_APP = `http://localhost:${PORT}/`;
const PROJECT = path.resolve(__dirname, "..");
const DATA_DIR = path.join(process.env.LOCALAPPDATA || app.getPath("appData"), "LIncorruptible");
const LOG_FILE = path.join(DATA_DIR, "dev-server.log");
const BOUNDS_FILE = path.join(DATA_DIR, "window.json");

fs.mkdirSync(DATA_DIR, { recursive: true });
// Profil sendiri (profil Edge lama tidak dipakai: dikunci Edge selagi terbuka // Profil lama (jendela Edge --app) dipakai ulang supaya localStorage terbawa bila kompatibel. formatnya tidak dijamin kompatibel).
app.setPath("userData", path.join(DATA_DIR, "electron-profile"));
app.setName("L'Incorruptible");

// MIGRASI SEKALI JALAN: pengaturan situs (localStorage) & gambar latar/piringan (IndexedDB) milik profil Edge lama (app-profile)
// disalin ke profil Electron, karena Electron tidak bisa memakai profil Edge secara langsung. Penanda: electron-profile/.migrated-from-edge.
(function migrateFromEdge() {
  const marker = path.join(DATA_DIR, "electron-profile", ".migrated-from-edge");
  const src = path.join(DATA_DIR, "app-profile", "Default");
  const dst = path.join(DATA_DIR, "electron-profile");
  if (fs.existsSync(marker) || !fs.existsSync(src)) return;
  const copy = (from, to, filter) => {
    try {
      fs.rmSync(to, { recursive: true, force: true });
      fs.cpSync(from, to, { recursive: true, force: true, filter: (f) => path.basename(f) !== "LOCK" && (!filter || filter(f)) });
    } catch (e) {
      console.error("migrasi gagal:", from, e.message);
    }
  };
  fs.mkdirSync(dst, { recursive: true });
  copy(path.join(src, "Local Storage"), path.join(dst, "Local Storage"));
  // IndexedDB: hanya milik situs lokal (gambar latar, dll.), bukan YouTube/TikTok/ekstensi Edge
  const idb = path.join(src, "IndexedDB");
  if (fs.existsSync(idb)) {
    fs.rmSync(path.join(dst, "IndexedDB"), { recursive: true, force: true });
    for (const name of fs.readdirSync(idb)) {
      if (name.startsWith("http_localhost_411.")) copy(path.join(idb, name), path.join(dst, "IndexedDB", name));
    }
  }
  fs.writeFileSync(marker, new Date().toISOString());
})();

let splash = null;
let main = null;
let server = null; // proses yang kita nyalakan sendiri (null = server sudah ada sebelumnya)
let quitting = false;
let startMaximized = false;

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const w = main && !main.isDestroyed() ? main : splash;
    if (w && !w.isDestroyed()) {
      if (w.isMinimized()) w.restore();
      w.focus();
    }
  });
  app.whenReady().then(run);
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

function edition() {
  try {
    const list = JSON.parse(fs.readFileSync(path.join(PROJECT, "content", "changelog.json"), "utf8"));
    const last = list.reduce((a, b) => (b.volume > a.volume || (b.volume === a.volume && b.number > a.number) ? b : a));
    const roman = (n) => ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV"][n] || String(n);
    return `Vol. ${roman(last.volume)} · No. ${roman(last.number)}`;
  } catch {
    return "";
  }
}

function setStatus(text, progress) {
  if (splash && !splash.isDestroyed()) splash.webContents.send("status", { text, progress });
}

function probe(host) {
  return new Promise((resolve) => {
    const s = net.connect({ port: PORT, host });
    s.setTimeout(300);
    s.on("connect", () => (s.destroy(), resolve(true)));
    s.on("timeout", () => (s.destroy(), resolve(false)));
    s.on("error", () => resolve(false));
  });
}
// Vite memakai "localhost" → bisa IPv6 (::1) atau IPv4.
async function listening() {
  return (await probe("::1")) || (await probe("127.0.0.1"));
}

function ready() {
  return new Promise((resolve) => {
    const req = http.request(URL_APP, { method: "HEAD", timeout: 1500 }, (res) => {
      res.resume();
      resolve(res.statusCode < 500);
    });
    req.on("timeout", () => (req.destroy(), resolve(false)));
    req.on("error", () => resolve(false));
    req.end();
  });
}

function stopServer() {
  if (!server || !server.pid) return;
  try {
    spawnSync("taskkill", ["/T", "/F", "/PID", String(server.pid)], { windowsHide: true, timeout: 10000 });
  } catch {
    /* sudah mati */
  }
  server = null;
}

function createSplash() {
  splash = new BrowserWindow({
    width: 560,
    height: 340,
    frame: false,
    resizable: false,
    movable: true,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    center: true,
    show: false,
    backgroundColor: "#f5eedc",
    icon: path.join(PROJECT, "public", "favicon.ico"),
    webPreferences: { preload: path.join(__dirname, "splash-preload.cjs"), contextIsolation: true, nodeIntegration: false },
  });
  splash.loadFile(path.join(__dirname, "splash.html"), {
    query: { edition: edition(), year: String(new Date().getFullYear()) },
  });
  splash.once("ready-to-show", () => splash.show());
  return new Promise((resolve) => splash.webContents.once("did-finish-load", resolve));
}

function loadBounds() {
  try {
    const b = JSON.parse(fs.readFileSync(BOUNDS_FILE, "utf8"));
    const ok = screen.getAllDisplays().some((d) => {
      const a = d.workArea;
      return b.x >= a.x - 50 && b.y >= a.y - 50 && b.x < a.x + a.width - 100 && b.y < a.y + a.height - 100;
    });
    return ok ? b : { width: b.width, height: b.height, maximized: b.maximized };
  } catch {
    return {};
  }
}

function saveBounds() {
  if (!main || main.isDestroyed()) return;
  try {
    const maximized = main.isMaximized();
    const r = maximized ? main.getNormalBounds() : main.getBounds();
    fs.writeFileSync(BOUNDS_FILE, JSON.stringify({ ...r, maximized }));
  } catch {
    /* abaikan */
  }
}

function createMain() {
  const b = loadBounds();
  main = new BrowserWindow({
    width: b.width || 1440,
    height: b.height || 920,
    x: b.x,
    y: b.y,
    minWidth: 900,
    minHeight: 600,
    show: false,
    title: "L'Incorruptible",
    backgroundColor: "#f5eedc",
    autoHideMenuBar: true,
    // Bilah judul digambar halaman web (DesktopTitleBar); tombol native tetap ada & warnanya mengikuti tema (IPC "titlebar").
    titleBarStyle: "hidden",
    titleBarOverlay: { color: "#f5eedc", symbolColor: "#1f1e18", height: 36 },
    icon: path.join(PROJECT, "public", "favicon.ico"),
    webPreferences: { preload: path.join(__dirname, "preload.cjs"), contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false },
  });
  main.setMenuBarVisibility(false);
  main.removeMenu();

  // Hanya situs lokal yang boleh dimuat di jendela ini; tautan luar dibuka di browser bawaan.
  const isLocal = (u) => u.startsWith(URL_APP) || u.startsWith(`http://127.0.0.1:${PORT}/`);
  main.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/.test(url) && !isLocal(url)) shell.openExternal(url);
    return { action: "deny" };
  });
  main.webContents.on("will-navigate", (e, url) => {
    if (!isLocal(url)) {
      e.preventDefault();
      if (/^https?:/.test(url)) shell.openExternal(url);
    }
  });

  // Menu dihapus → pintasan umum ditangani manual.
  main.webContents.on("before-input-event", (e, input) => {
    if (input.type !== "keyDown") return;
    const ctrl = input.control || input.meta;
    const wc = main.webContents;
    if (input.key === "F11") {
      main.setFullScreen(!main.isFullScreen());
      e.preventDefault();
    } else if (input.key === "F12" || (ctrl && input.shift && input.key.toLowerCase() === "i")) {
      wc.toggleDevTools();
      e.preventDefault();
    } else if (ctrl && !input.shift && input.key.toLowerCase() === "r") {
      wc.reload();
      e.preventDefault();
    } else if (ctrl && (input.key === "=" || input.key === "+")) {
      wc.setZoomLevel(wc.getZoomLevel() + 0.5);
      e.preventDefault();
    } else if (ctrl && input.key === "-") {
      wc.setZoomLevel(wc.getZoomLevel() - 0.5);
      e.preventDefault();
    } else if (ctrl && input.key === "0") {
      wc.setZoomLevel(0);
      e.preventDefault();
    }
  });

  main.on("enter-full-screen", () => main.webContents.send("fullscreen", true));
  main.on("leave-full-screen", () => main.webContents.send("fullscreen", false));
  main.on("close", saveBounds);
  main.on("closed", () => {
    main = null;
  });
  // JANGAN maximize() di sini: pada jendela tersembunyi maximize() ikut menampilkannya (muncul bersamaan dengan splash).
  startMaximized = !!b.maximized;
  main.loadURL(URL_APP);
  return main;
}

const SPLASH_MIN_MS = 2200; // splash tampil minimal segini (server yang sudah menyala hampir seketika siap)

async function run() {
  await createSplash();
  const splashAt = Date.now();
  setStatus("Memulai…", 0.05);

  const already = await listening();
  if (!already) {
    setStatus("Menyalakan server…", 0.12);
    try {
      server = spawn("cmd.exe", ["/c", `npm run dev > "${LOG_FILE}" 2>&1`], { cwd: PROJECT, windowsHide: true, stdio: "ignore" });
    } catch (e) {
      return fail(`Gagal menjalankan npm run dev:\n${e.message}`);
    }
    const deadline = Date.now() + 90000;
    const t0 = Date.now();
    let spawnExited = false;
    server.on("exit", () => (spawnExited = true));
    while (Date.now() < deadline && !(await ready())) {
      if (spawnExited) break;
      const el = (Date.now() - t0) / 1000;
      setStatus(el < 4 ? "Menyalakan server…" : "Menyiapkan modul…", Math.min(0.7, 0.12 + el * 0.04));
      await wait(400);
    }
    if (!(await ready())) return fail(`Server tidak menyala.\n\nLihat catatan error di:\n${LOG_FILE}`);
  } else {
    setStatus("Menghubungkan ke server…", 0.6);
  }

  setStatus("Memuat halaman…", 0.8);
  const win = createMain();
  let shown = false;
  const reveal = async () => {
    if (shown) return;
    shown = true;
    setStatus("Siap", 1);
    await wait(Math.max(350, SPLASH_MIN_MS - (Date.now() - splashAt)));
    if (win.isDestroyed()) return;
    if (startMaximized) win.maximize(); // maximize() sekaligus menampilkan jendela
    else win.show();
    win.focus();
    if (splash && !splash.isDestroyed()) {
      splash.webContents.send("fade");
      await wait(300);
      if (!splash.isDestroyed()) splash.close();
    }
    splash = null;
  };
  win.webContents.once("did-finish-load", () => setTimeout(reveal, 250));
  win.webContents.once("did-fail-load", (_e, code, desc) => {
    if (!shown) fail(`Gagal memuat ${URL_APP}\n${desc} (${code})`);
  });
  setTimeout(reveal, 20000); // jaga-jaga bila did-finish-load tak pernah datang
}

function fail(message) {
  if (splash && !splash.isDestroyed()) splash.close();
  splash = null;
  dialog.showErrorBox("L'Incorruptible", message);
  stopServer();
  app.quit();
}

ipcMain.on("splash-close", () => app.quit());

const COLOR = /^#[0-9a-f]{6}$/i;
ipcMain.on("titlebar", (e, d) => {
  if (!main || main.isDestroyed() || e.sender !== main.webContents) return;
  if (!d || !COLOR.test(d.color) || !COLOR.test(d.symbolColor)) return;
  try {
    main.setTitleBarOverlay({ color: d.color, symbolColor: d.symbolColor, height: 36 });
  } catch {
    /* platform tanpa overlay */
  }
});

app.on("window-all-closed", () => app.quit());
app.on("before-quit", () => {
  quitting = true;
  stopServer();
});
process.on("exit", () => {
  if (!quitting) stopServer();
});
