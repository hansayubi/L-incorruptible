import { useEffect, useRef } from "react";
import { RING_R, WORDS, getGamma, ringPoint, wordAngle } from "@/lib/gamma-orbit";

// Animasi loading Gamma 3D (kanvas, perspektif buatan sendiri; geometri di lib/gamma-orbit.ts), warna mengikuti palet kertas:
// titik-titik tersebar berkumpul membentuk huruf γ (tabung kawat) yang berayun pelan di ruang 3D, sementara Te · Ni · Se · Fi
// mengorbit di cincin miring di sekelilingnya; kata yang sedang di depan menyala emas, yang di belakang meredup & mengecil.
const CAM = 4.2;
const FALLBACK = { ink: "31,30,24", brass: "119,87,53", gold: "212,167,44" };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const easeOut = (x: number) => 1 - Math.pow(1 - x, 3);

/** Warna dari token CSS (--color-*), "r,g,b"; bila bukan hex (mis. color-mix) pakai cadangan. */
function rgbVar(name: string, fallback: string): string {
  const raw = getComputedStyle(document.documentElement).getPropertyValue(name).trim();
  const m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(raw);
  if (!m) return fallback;
  const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
  return `${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)}`;
}

export function GammaOrbit() {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext("2d");
    if (!wrap || !canvas || !ctx) return;
    const g = getGamma();
    const ink = rgbVar("--color-ink", FALLBACK.ink);
    const brass = rgbVar("--color-brass", FALLBACK.brass);
    const gold = rgbVar("--color-gold", FALLBACK.gold);
    const X = new Float32Array(g.n);
    const Y = new Float32Array(g.n);
    const Z = new Float32Array(g.n);
    const K = new Float32Array(g.n);
    const lineBuckets: number[][] = [[], [], []];
    const dotBuckets: number[][] = [[], [], []];
    const RING = 96;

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
    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const asm = easeOut(clamp(t / 0.75, 0, 1)); // titik berkumpul membentuk γ
      const yaw = 0.75 * Math.sin(t * 1.5); // γ berayun (tetap terbaca dari depan)
      const pitch = 0.12 + 0.05 * Math.sin(t * 1.1);
      const cy = Math.cos(yaw);
      const sy = Math.sin(yaw);
      const cp = Math.cos(pitch);
      const sp = Math.sin(pitch);
      const S = Math.min(w, h) * 0.28;
      const P = (x: number, y: number, z: number, o: number[]) => {
        const x1 = x * cy + z * sy;
        const z1 = -x * sy + z * cy;
        const y2 = y * cp - z1 * sp;
        const z2 = y * sp + z1 * cp;
        const k = CAM / (CAM - z2);
        o[0] = w / 2 + x1 * k * S;
        o[1] = h / 2 - y2 * k * S;
        o[2] = z2;
        o[3] = k;
      };
      const q = [0, 0, 0, 0];
      for (let i = 0; i < g.n; i++) {
        const u = 1 - asm;
        P(g.x[i] + g.sx[i] * u, g.y[i] + g.sy[i] * u, g.z[i] + g.sz[i] * u, q);
        X[i] = q[0];
        Y[i] = q[1];
        Z[i] = q[2];
        K[i] = q[3];
      }

      ctx.clearRect(0, 0, w, h);
      ctx.lineCap = "round";

      // cincin orbit (garis putus halus, titik di sepanjang cincin)
      const ringA = clamp(t / 0.4, 0, 1);
      ctx.fillStyle = `rgba(${ink},${0.28 * ringA})`;
      ctx.beginPath();
      for (let i = 0; i < RING; i++) {
        const p = ringPoint((i / RING) * Math.PI * 2);
        P(p[0], p[1], p[2], q);
        ctx.moveTo(q[0] + 1.1 * q[3], q[1]);
        ctx.arc(q[0], q[1], 1.1 * q[3], 0, Math.PI * 2);
      }
      ctx.fill();

      // tubuh γ: garis (muncul setelah titik berkumpul), 3 lapis kedalaman
      const la = clamp((t - 0.35) / 0.4, 0, 1);
      for (const b of lineBuckets) b.length = 0;
      for (let e = 0; e < g.edges.length; e += 2) {
        const a = g.edges[e];
        const b = g.edges[e + 1];
        const d = (Z[a] + Z[b]) / 2;
        lineBuckets[d < -0.04 ? 0 : d < 0.04 ? 1 : 2].push(a, b);
      }
      ctx.lineWidth = 0.9;
      lineBuckets.forEach((bk, bi) => {
        if (!bk.length) return;
        ctx.strokeStyle = `rgba(${ink},${[0.16, 0.3, 0.5][bi] * la})`;
        ctx.beginPath();
        for (let j = 0; j < bk.length; j += 2) {
          ctx.moveTo(X[bk[j]], Y[bk[j]]);
          ctx.lineTo(X[bk[j + 1]], Y[bk[j + 1]]);
        }
        ctx.stroke();
      });
      // titik
      for (const b of dotBuckets) b.length = 0;
      for (let i = 0; i < g.n; i++) dotBuckets[Z[i] < -0.04 ? 0 : Z[i] < 0.04 ? 1 : 2].push(i);
      dotBuckets.forEach((bk, bi) => {
        ctx.fillStyle = `rgba(${brass},${[0.45, 0.75, 1][bi]})`;
        ctx.beginPath();
        for (const i of bk) {
          const r = 1.35 * K[i];
          ctx.moveTo(X[i] + r, Y[i]);
          ctx.arc(X[i], Y[i], r, 0, Math.PI * 2);
        }
        ctx.fill();
      });

      // kata yang mengorbit (yang di belakang digambar lebih dulu)
      const words = WORDS.map((text, k) => {
        const p = ringPoint(wordAngle(k, t));
        P(p[0], p[1], p[2], q);
        return { text, k, x: q[0], y: q[1], z: q[2], s: q[3] };
      }).sort((a, b) => a.z - b.z);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (const wd of words) {
        const appear = clamp((t - 0.4 - 0.12 * wd.k) / 0.3, 0, 1);
        if (appear <= 0) continue;
        const lit = clamp((wd.z / RING_R + 0.4) / 1.4, 0, 1); // 0 = di belakang, 1 = di depan
        const px = 0.2 * S * wd.s * (0.8 + 0.3 * lit);
        ctx.font = `700 ${px}px 'Playfair Display', Georgia, serif`;
        ctx.globalAlpha = appear * (0.22 + 0.78 * lit);
        if (lit > 0.7) {
          ctx.shadowColor = `rgba(${gold},0.9)`;
          ctx.shadowBlur = 16 * lit;
          ctx.fillStyle = `rgb(${gold})`;
        } else {
          ctx.shadowBlur = 0;
          ctx.fillStyle = `rgb(${ink})`;
        }
        ctx.fillText(wd.text, wd.x, wd.y);
      }
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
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
