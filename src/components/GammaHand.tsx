import type { ReactNode } from "react";
import { useNavigate } from "react-router";
import { setBare } from "@/lib/bare-store";
import { isAdmin } from "@/lib/admin";
import { startGammaVeil } from "@/lib/gamma-veil";

/**
 * Jarum detik jam dinding = TOMBOL ke halaman /gamma (permintaan pemilik; tombol Gamma di navbar dihapus).
 * Latar jam pointer-events none → hanya grup ini yang menangkap klik (.gamma-hand di globals.css), hover = cahaya emas.
 * Bagian jarum yang tertutup lembar koran tidak bisa diklik; yang tampak di margin (atau mode mata) bisa.
 * `tip` = ujung jarum (y negatif) untuk area klik transparan yang lebih lebar dari garis jarum yang tipis.
 * Klik → layar transisi "Te Ni Se Fi" (GammaVeil.tsx, store gamma-veil.ts), lalu mode mata dimatikan & pindah ke /gamma di balik layar.
 * Online (bukan mode admin): jarum tampil tetapi tidak bisa diklik.
 */
export function GammaHand({ tip, children }: { tip: number; children: ReactNode }) {
  const navigate = useNavigate();
  // Online: jarum tetap tampil sebagai bagian jam, tetapi tidak bisa diklik (halaman Gamma privat, hanya dev).
  if (!isAdmin) return <>{children}</>;

  const go = () =>
    startGammaVeil(() => {
      setBare(false); // tampilan UI kembali — terjadi di balik layar transisi
      navigate("/gamma");
      window.scrollTo(0, 0);
    });

  return (
    <g className="gamma-hand" onClick={go}>
      <title>Gamma</title>
      <line x1="0" y1="60" x2="0" y2={tip} stroke="transparent" strokeWidth="26" className="gamma-hand-hit" />
      {children}
    </g>
  );
}
