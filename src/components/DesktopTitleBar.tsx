import { asset } from "@/lib/asset";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router";
import { Link } from "@/components/SiteLink";
import { getDesktop, type DesktopBridge } from "@/lib/desktop";

// Bilah judul jendela aplikasi desktop (ala Photoshop/Adobe). Tombol minimize/maximize/close tetap NATIVE (titleBarOverlay,
// snap layout Windows 11), tetapi warnanya disamakan dengan tema web lewat `desktop.setTitleBar`. Bilah ini hanya ada di
// aplikasi Electron: di browser/website online `window.desktop` tidak ada → tidak dirender (hidrasi aman, state diisi setelah mount).
// Layar penuh (F11) menyembunyikan bilah (--tb: 0). Halaman Mind Palace = palet gelap (.mind-dark).

/** Normalkan warna CSS apa pun (rgb, color(srgb…), color-mix hasil hitung) menjadi #rrggbb lewat kanvas. */
function toHex(css: string): string | null {
  try {
    const c = document.createElement("canvas").getContext("2d");
    if (!c) return null;
    c.fillStyle = "#000";
    c.fillStyle = css;
    c.fillRect(0, 0, 1, 1);
    const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
    return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
  } catch {
    return null;
  }
}

export function DesktopTitleBar() {
  const [desktop, setDesktop] = useState<DesktopBridge | undefined>();
  const [title, setTitle] = useState("");
  const barRef = useRef<HTMLDivElement>(null);
  const { pathname } = useLocation();
  const dark = pathname === "/gamma/mind-palace";

  useEffect(() => {
    const d = getDesktop();
    if (!d) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- deteksi lingkungan sekali setelah mount (hidrasi aman)
    setDesktop(d);
    const root = document.documentElement;
    root.setAttribute("data-desktop", "");
    const off = d.onFullscreen((on) => root.toggleAttribute("data-desktop-fs", on));
    return () => {
      off();
      root.removeAttribute("data-desktop");
      root.removeAttribute("data-desktop-fs");
    };
  }, []);

  // judul halaman aktif (ikut <title>)
  useEffect(() => {
    if (!desktop) return;
    const el = document.querySelector("title");
    const read = () => setTitle(document.title);
    read();
    if (!el) return;
    const mo = new MutationObserver(read);
    mo.observe(el, { childList: true, characterData: true, subtree: true });
    return () => mo.disconnect();
  }, [desktop]);

  // sinkron warna tombol native dengan tema (kertas/tinta, atau palet gelap di Mind Palace)
  useEffect(() => {
    if (!desktop) return;
    const sync = () => {
      const el = barRef.current;
      if (!el) return;
      const cs = getComputedStyle(el);
      const bg = toHex(cs.backgroundColor);
      const fg = toHex(cs.color);
      if (bg && fg) desktop.setTitleBar(bg, fg);
    };
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "class", "data-display"] });
    return () => mo.disconnect();
  }, [desktop, dark]);

  if (!desktop) return null;
  return (
    <div
      ref={barRef}
      data-snapshot-skip
      className={`desktop-titlebar print:hidden ${dark ? "mind-dark" : ""}`}
    >
      <Link to="/" className="desktop-tb-brand" title="Beranda">
        <img src={asset("/favicon.ico")} alt="" width={16} height={16} />
        <span className="font-masthead">L’Incorruptible</span>
      </Link>
      <span className="desktop-tb-title">{title}</span>
      <button type="button" className="desktop-tb-btn" title="Muat ulang (Ctrl+R)" aria-label="Muat ulang" onClick={() => window.location.reload()}>
        ↻
      </button>
    </div>
  );
}
