import { useEffect, useRef } from "react";

// Scrollbar halaman buatan sendiri yang MELAYANG di atas konten (position: fixed).
// Scrollbar bawaan browser untuk halaman disembunyikan di globals.css, sehingga lebar body
// tidak berubah saat konten bertambah panjang (mis. membuka rincian di Catatan Edisi) → halaman tidak bergeser.
//
// Muncul saat menggulir / kursor di tepi kanan / sedang di-drag, lalu memudar setelah diam.
// Posisi diperbarui langsung ke DOM (tanpa state React) supaya tidak ada render ulang setiap scroll.
const MIN_THUMB = 36;
const HIDE_AFTER_MS = 1200;

export function PageScrollbar() {
  const railRef = useRef<HTMLDivElement>(null);
  const thumbRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const rail = railRef.current;
    const thumb = thumbRef.current;
    if (!rail || !thumb) return;
    const doc = document.documentElement;

    let hideTimer: ReturnType<typeof setTimeout> | undefined;
    let dragging = false;
    let hovering = false;
    let startY = 0;
    let startScroll = 0;

    const metrics = () => {
      const vh = window.innerHeight;
      const max = doc.scrollHeight - vh;
      const trackH = rail.clientHeight || vh;
      const thumbH = Math.max(MIN_THUMB, (trackH * vh) / doc.scrollHeight);
      return { max, trackH, thumbH };
    };

    const update = () => {
      if (doc.scrollHeight - window.innerHeight <= 1) {
        rail.dataset.hidden = "";
        return;
      }
      delete rail.dataset.hidden;
      const { max, trackH, thumbH } = metrics();
      const top = (Math.min(Math.max(window.scrollY, 0), max) / max) * (trackH - thumbH);
      thumb.style.height = `${thumbH}px`;
      thumb.style.transform = `translateY(${top}px)`;
    };

    const show = () => {
      rail.dataset.active = "";
      clearTimeout(hideTimer);
      hideTimer = setTimeout(() => {
        if (!dragging && !hovering) delete rail.dataset.active;
      }, HIDE_AFTER_MS);
    };

    const onScroll = () => {
      update();
      show();
    };

    // Drag batang (thumb)
    const onThumbDown = (e: PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      dragging = true;
      startY = e.clientY;
      startScroll = window.scrollY;
      thumb.setPointerCapture(e.pointerId);
      rail.dataset.dragging = "";
      show();
    };
    const onThumbMove = (e: PointerEvent) => {
      if (!dragging) return;
      const { max, trackH, thumbH } = metrics();
      const ratio = max / Math.max(1, trackH - thumbH);
      window.scrollTo({ top: startScroll + (e.clientY - startY) * ratio, behavior: "instant" });
    };
    const onThumbUp = () => {
      dragging = false;
      delete rail.dataset.dragging;
      show();
    };

    // Klik di jalur (track) = lompat satu layar ke arah klik
    const onRailDown = (e: PointerEvent) => {
      if (e.target === thumb) return;
      const r = thumb.getBoundingClientRect();
      const dir = e.clientY < r.top ? -1 : 1;
      window.scrollBy({ top: dir * window.innerHeight * 0.9, behavior: "smooth" });
    };

    const onEnter = () => {
      hovering = true;
      show();
    };
    const onLeave = () => {
      hovering = false;
      show();
    };

    // Tinggi halaman berubah (pindah halaman, buka <details>, gambar dimuat) → hitung ulang.
    const ro = new ResizeObserver(update);
    ro.observe(document.body);

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", update);
    thumb.addEventListener("pointerdown", onThumbDown);
    thumb.addEventListener("pointermove", onThumbMove);
    thumb.addEventListener("pointerup", onThumbUp);
    thumb.addEventListener("pointercancel", onThumbUp);
    rail.addEventListener("pointerdown", onRailDown);
    rail.addEventListener("pointerenter", onEnter);
    rail.addEventListener("pointerleave", onLeave);
    update();

    return () => {
      clearTimeout(hideTimer);
      ro.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", update);
      thumb.removeEventListener("pointerdown", onThumbDown);
      thumb.removeEventListener("pointermove", onThumbMove);
      thumb.removeEventListener("pointerup", onThumbUp);
      thumb.removeEventListener("pointercancel", onThumbUp);
      rail.removeEventListener("pointerdown", onRailDown);
      rail.removeEventListener("pointerenter", onEnter);
      rail.removeEventListener("pointerleave", onLeave);
    };
  }, []);

  return (
    <div ref={railRef} aria-hidden className="page-scrollbar" data-hidden="">
      <div ref={thumbRef} className="page-scrollbar-thumb" />
    </div>
  );
}
