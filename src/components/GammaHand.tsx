import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router";
import { setBare } from "@/lib/bare-store";
import { isAdmin } from "@/lib/admin";

// Lama tiap fase transisi (ms). Teks muncul bertahap selama IN + HOLD, lalu halaman berganti di balik layar dan layar memudar (OUT).
const IN = 450;
const HOLD = 1300;
const OUT = 600;
const WORDS = ["Te", "Ni", "Se", "Fi"];

/** Huruf γ raksasa (opacity 30%) yang TINTA-nya (bukan kotak fontnya) tepat di titik tengah layar: diukur dengan canvas lalu digambar di SVG. */
function VeilSymbol() {
  const ref = useRef<SVGTextElement>(null);
  // Posisi ditulis langsung ke atribut SVG (tanpa state) setelah diukur.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const size = Math.min(w, h) * 2.1; // 3× ukuran semula (0,7 × sisi terpendek)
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

/**
 * Jarum detik jam dinding = TOMBOL ke halaman /gamma (permintaan pemilik; tombol Gamma di navbar dihapus).
 * Latar jam pointer-events none → hanya grup ini yang menangkap klik (.gamma-hand di globals.css), hover = cahaya emas.
 * Bagian jarum yang tertutup lembar koran tidak bisa diklik; yang tampak di margin (atau mode mata) bisa.
 * `tip` = ujung jarum (y negatif) untuk area klik transparan yang lebih lebar dari garis jarum yang tipis.
 * Klik → layar transisi "Te Ni Se Fi" + γ samar (30%), lalu mode mata dimatikan & pindah ke /gamma di balik layar itu.
 */
export function GammaHand({ tip, children }: { tip: number; children: ReactNode }) {
  const navigate = useNavigate();
  const [phase, setPhase] = useState<"in" | "out" | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const go = () => {
    if (phase) return;
    setPhase("in");
    timers.current = [
      window.setTimeout(() => {
        setBare(false); // tampilan UI kembali (mode "lihat latar saja" mati) — terjadi di balik layar transisi
        navigate("/gamma");
        window.scrollTo(0, 0);
        setPhase("out");
      }, IN + HOLD),
      window.setTimeout(() => setPhase(null), IN + HOLD + OUT),
    ];
  };

  // Online: jarum tetap tampil sebagai bagian jam, tetapi tidak bisa diklik (halaman Gamma privat, hanya dev).
  if (!isAdmin) return <>{children}</>;

  return (
    <>
      <g className="gamma-hand" onClick={go}>
        <title>Gamma</title>
        <line x1="0" y1="60" x2="0" y2={tip} stroke="transparent" strokeWidth="26" className="gamma-hand-hit" />
        {children}
      </g>
      {phase &&
        createPortal(
          <div className={`gamma-veil ${phase === "out" ? "gamma-veil-out" : ""}`} role="status" aria-label="Gamma">
            <VeilSymbol />
            <p className="gamma-veil-words font-display">
              {WORDS.map((w, i) => (
                <span key={w} style={{ animationDelay: `${IN * 0.6 + i * 220}ms` }}>
                  {w}
                </span>
              ))}
            </p>
          </div>,
          document.body,
        )}
    </>
  );
}
