import { useEffect, useRef } from "react";
import { KIND_FRAME, KIND_GLASS, frame, getHourglass, makeFrameOut } from "@/lib/hourglass";

// Jam pasir 3D hologram yang perlahan lenyap jadi partikel (kanvas, proyeksi perspektif buatan sendiri; model di lib/hourglass.ts).
// Terbentuk dari titik & garis emas berputar pelan; pasir mengalir; lalu titik-titik terlepas dari atas ke bawah, melayang naik berputar,
// dan memudar menjadi debu. Dipakai di HourglassTransitionLayer (animasi transisi The Vanishing Hourglass).
const CAM = 4.6;
const RGB = ["242,199,92", "255,232,160", "255,190,90"]; // kaca, rangka, pasir
const BASE_R = [1.15, 1.35, 1.1];
const LEVELS = 6; // tingkat terang titik (satu fill per warna × tingkat)

export function HourglassDissolve() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;
    const m = getHourglass();
    const out = makeFrameOut(m.n);
    const X = new Float32Array(m.n);
    const Y = new Float32Array(m.n);
    const K = new Float32Array(m.n);
    const A = new Float32Array(m.n);
    const dots: number[][] = Array.from({ length: RGB.length * LEVELS }, () => []);
    const lines: number[][] = Array.from({ length: 4 }, () => []);

    let w = 1;
    let h = 1;
    const resize = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = Math.max(1, r.width);
      h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    const ro = new ResizeObserver(resize);
    ro.observe(wrap);
    resize();

    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const t = (now - start) / 1000;
      frame(t, out);
      // proyeksi perspektif; berputar pelan
      const yaw = 0.3 + 0.5 * t;
      const pitch = 0.18;
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const S = Math.min(w, h) * 0.17;
      for (let i = 0; i < m.n; i++) {
        const x1 = out.x[i] * cy + out.z[i] * sy;
        const z1 = -out.x[i] * sy + out.z[i] * cy;
        const y2 = out.y[i] * cp - z1 * sp;
        const z2 = out.y[i] * sp + z1 * cp;
        const k = CAM / (CAM - z2);
        X[i] = w / 2 + x1 * k * S;
        Y[i] = h / 2 - y2 * k * S;
        K[i] = k * out.s[i];
        A[i] = out.a[i] * (0.55 + 0.45 * Math.min(1, Math.max(0, (z2 + 1.3) / 2.6))); // yang di depan lebih terang
      }

      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter"; // cahaya hologram

      // garis penghubung kaca & rangka (hilang lebih dulu saat titik mulai terlepas)
      for (const b of lines) b.length = 0;
      for (let e = 0; e < m.edges.length; e += 2) {
        const a = m.edges[e];
        const b = m.edges[e + 1];
        const l = Math.min(out.l[a], out.l[b]);
        if (l < 0.03) continue;
        lines[Math.min(3, Math.floor(l * 4))].push(a, b);
      }
      ctx.lineWidth = 0.8;
      lines.forEach((bk, bi) => {
        if (!bk.length) return;
        ctx.strokeStyle = `rgba(${RGB[0]},${0.3 * ((bi + 1) / 4)})`;
        ctx.beginPath();
        for (let j = 0; j < bk.length; j += 2) {
          ctx.moveTo(X[bk[j]], Y[bk[j]]);
          ctx.lineTo(X[bk[j + 1]], Y[bk[j + 1]]);
        }
        ctx.stroke();
      });

      // titik: dikelompokkan per warna × tingkat terang
      for (const b of dots) b.length = 0;
      for (let i = 0; i < m.n; i++) {
        if (A[i] < 0.03) continue;
        const ci = m.kind[i] === KIND_GLASS ? 0 : m.kind[i] === KIND_FRAME ? 1 : 2;
        dots[ci * LEVELS + Math.min(LEVELS - 1, Math.floor(A[i] * LEVELS))].push(i);
      }
      ctx.shadowColor = "rgba(242,199,92,0.8)";
      ctx.shadowBlur = 5;
      dots.forEach((bk, bi) => {
        if (!bk.length) return;
        const ci = Math.floor(bi / LEVELS);
        const lv = bi % LEVELS;
        ctx.fillStyle = `rgba(${RGB[ci]},${(lv + 0.7) / LEVELS})`;
        ctx.beginPath();
        for (const i of bk) {
          const r = BASE_R[ci] * K[i];
          ctx.moveTo(X[i] + r, Y[i]);
          ctx.arc(X[i], Y[i], r, 0, Math.PI * 2);
        }
        ctx.fill();
      });
      ctx.shadowBlur = 0;
      ctx.globalCompositeOperation = "source-over";
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div ref={wrapRef} className="absolute inset-0">
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  );
}
