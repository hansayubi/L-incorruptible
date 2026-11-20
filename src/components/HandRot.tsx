import { useState, type ReactNode } from "react";

/**
 * Memutar sebuah jarum. smooth = mengalir (CSS transition linear 1 dtk, selaras tiap detik server); kalau tidak → atribut transform biasa (melangkah).
 * Lompatan besar (tab sempat tertidur / jam tersinkron ulang) tidak dianimasikan supaya jarum tidak berputar kencang.
 */
export function HandRot({ deg, smooth, className, children }: { deg: number; smooth: boolean; className?: string; children: ReactNode }) {
  // Simpan sudut terakhir + apakah perubahan terakhir berupa lompatan. Nilai `jump` ikut tersimpan di state supaya tetap berlaku
  // setelah render ulang (pola "state turunan saat render"), sampai sudut berubah lagi.
  const [last, setLast] = useState({ deg, jump: false });
  if (last.deg !== deg) setLast({ deg, jump: Math.abs(deg - last.deg) > 30 });
  if (!smooth) {
    return (
      <g transform={`rotate(${deg.toFixed(3)})`} className={className}>
        {children}
      </g>
    );
  }
  return (
    <g
      key="sweep"
      style={{ transform: `rotate(${deg.toFixed(3)}deg)`, transformOrigin: "0px 0px", transition: last.jump ? "none" : "transform 1s linear" }}
      className={className}
    >
      {children}
    </g>
  );
}
