import { createPortal } from "react-dom";
import { MindBrain } from "@/components/MindBrain";
import { MIND_OUT_MS, useMindTransition } from "@/lib/mind-transition";

// Lapisan transisi masuk Mind Palace (dipasang di App.tsx di luar rute, supaya bertahan saat halaman berganti; hanya dev).
// Latar gelap memenuhi layar, hologram otak terbentuk dari titik & garis lalu berputar, judul muncul; lalu memudar.
export default function MindTransitionLayer() {
  const phase = useMindTransition();
  if (!phase) return null;
  return createPortal(
    <div
      role="status"
      aria-label="The Mind Palace"
      className="fixed inset-0 z-[200] bg-[#0f0d08]"
      style={{
        animation: phase === "in" ? "mind-veil-in 0.55s ease both" : `mind-veil-out ${MIND_OUT_MS}ms ease both`,
      }}
    >
      <div className="absolute inset-0">
        <MindBrain notes={[]} intro />
      </div>
      <p
        className="pointer-events-none absolute inset-x-0 bottom-[14%] text-center font-display text-3xl tracking-[0.35em] text-[#f2c75c]"
        style={{ textShadow: "0 0 18px rgba(242,199,92,0.55)", animation: "mind-title-in 1.2s ease 1s both" }}
      >
        THE MIND PALACE
      </p>
    </div>,
    document.body,
  );
}
