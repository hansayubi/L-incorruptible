import { createPortal } from "react-dom";
import { GammaOrbit } from "@/components/GammaOrbit";
import { VEIL_SKIP_OUT, skipGammaVeil, useGammaVeil } from "@/lib/gamma-veil";

/**
 * Lapisan transisi Gamma (dipasang di App.tsx di luar rute). Muncul saat `startGammaVeil` dipanggil.
 * Isi: γ 3D dari titik & garis dengan Te · Ni · Se · Fi mengorbit (GammaOrbit.tsx). Klik di mana saja = lewati (fade cepat).
 */
export function GammaVeilLayer() {
  const phase = useGammaVeil();
  if (!phase) return null;
  return createPortal(
    <div
      className={`gamma-veil ${phase === "out" || phase === "skip" ? "gamma-veil-out" : ""}`}
      role="status"
      aria-label="Gamma"
      title="Klik untuk melewati"
      onClick={skipGammaVeil}
      // saat "skip" pudar dipercepat lewat style inline
      style={phase === "skip" ? { animationDuration: `${VEIL_SKIP_OUT}ms` } : undefined}
    >
      <GammaOrbit />
    </div>,
    document.body,
  );
}
