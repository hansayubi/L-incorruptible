import { createPortal } from "react-dom";
import { HourglassDissolve } from "@/components/HourglassDissolve";
import {
  HOURGLASS_OUT_MS,
  HOURGLASS_SKIP_MS,
  skipHourglassTransition,
  useHourglassTransition,
} from "@/lib/hourglass-transition";

// Lapisan transisi The Vanishing Hourglass (dipasang di App.tsx di luar rute, supaya bertahan saat halaman berganti; hanya dev).
// Latar gelap memenuhi layar, jam pasir hologram terbentuk lalu perlahan lenyap menjadi partikel, judul muncul; klik = lewati; lalu memudar.
export default function HourglassTransitionLayer() {
  const phase = useHourglassTransition();
  if (!phase) return null;
  const anim =
    phase === "in"
      ? "mind-veil-in 0.4s ease both"
      : `mind-veil-out ${phase === "skip" ? HOURGLASS_SKIP_MS : HOURGLASS_OUT_MS}ms ease both`;
  return createPortal(
    <div
      role="status"
      aria-label="The Vanishing Hourglass"
      title="Klik untuk melewati"
      onClick={skipHourglassTransition}
      className="fixed inset-0 z-[200] bg-[#0f0d08]"
      style={{ animation: anim }}
    >
      <HourglassDissolve />
      <p
        className="pointer-events-none absolute inset-x-0 bottom-[10%] text-center font-display text-2xl tracking-[0.35em] text-[#f2c75c]"
        style={{ textShadow: "0 0 18px rgba(242,199,92,0.55)", animation: "mind-title-in 1s ease 0.5s both" }}
      >
        THE VANISHING HOURGLASS
      </p>
    </div>,
    document.body,
  );
}
