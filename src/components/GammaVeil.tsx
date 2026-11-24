import { useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { VEIL_IN, VEIL_SKIP_OUT, skipGammaVeil, useGammaVeil } from "@/lib/gamma-veil";

const WORDS = ["Te", "Ni", "Se", "Fi"];

/** Huruf γ raksasa (opacity 30%) yang TINTA-nya tepat di titik tengah layar: diukur dengan canvas lalu digambar di SVG. */
function VeilSymbol() {
  const ref = useRef<SVGTextElement>(null);
  // Posisi ditulis langsung ke atribut SVG (tanpa state) setelah diukur.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const size = Math.min(w, h) * 0.85; // diperkecil (sebelumnya 2,1 × sisi terpendek)
    let x = w / 2;
    let y = h / 2;
    const ctx = document.createElement("canvas").getContext("2d");
    if (ctx) {
      ctx.font = `900 ${size}px ${getComputedStyle(el).fontFamily}`;
      ctx.textAlign = "left";
      const m = ctx.measureText("γ");
      // tinta membentang dari (x − kiri) sampai (x + kanan) dan dari (y − atas) sampai (y + bawah) → pusatnya digeser ke tengah layar
      x -= (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2;
      y += (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    }
    el.setAttribute("x", String(x));
    el.setAttribute("y", String(y));
    el.setAttribute("font-size", String(size));
    el.setAttribute("opacity", "0.3");
  }, []);
  return (
    <svg aria-hidden className="gamma-veil-symbol" width="100%" height="100%">
      <text ref={ref} className="font-display" fontWeight={900} fill="currentColor" opacity={0}>
        γ
      </text>
    </svg>
  );
}

/** Lapisan transisi Gamma (dipasang di App.tsx di luar rute). Muncul saat `startGammaVeil` dipanggil. */
export function GammaVeilLayer() {
  const phase = useGammaVeil();
  if (!phase) return null;
  return createPortal(
    // Klik di mana saja = lewati (fade cepat). Saat "skip" pudar dipercepat lewat style inline.
    <div
      className={`gamma-veil ${phase === "out" || phase === "skip" ? "gamma-veil-out" : ""}`}
      role="status"
      aria-label="Gamma"
      title="Klik untuk melewati"
      onClick={skipGammaVeil}
      style={phase === "skip" ? { animationDuration: `${VEIL_SKIP_OUT}ms` } : undefined}
    >
      <VeilSymbol />
      <p className="gamma-veil-words font-display">
        {WORDS.map((w, i) => (
          <span key={w} style={{ animationDelay: `${VEIL_IN * 0.6 + i * 220}ms` }}>
            {w}
          </span>
        ))}
      </p>
    </div>,
    document.body,
  );
}
