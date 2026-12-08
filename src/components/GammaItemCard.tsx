import { Link, useNavigate } from "react-router";
import { GammaIcon } from "@/components/GammaIcons";
import { L } from "@/components/i18n/LangProvider";
import { adminApi } from "@/lib/admin-api";
import { greetOnce } from "@/lib/bismillah";
import { startMindTransition } from "@/lib/mind-transition";
import { startHourglassTransition } from "@/lib/hourglass-transition";
import type { GammaItem } from "@/lib/gamma";

/**
 * Kartu item Gamma (dipakai halaman Gamma dan halaman perantara): ilustrasi (gambar pemilik atau SVG sementara) + nama + keterangan
 * (opsional); seluruh kartu = tautan ke `to` atau /gamma/<slug>, atau — bila `launch` diisi — tombol yang membuka aplikasi desktop
 * lewat API dev (server/launch.ts; mis. The Ledger → Monetea).
 */
export function GammaItemCard({ item, alt }: { item: GammaItem; alt: string }) {
  const to = item.to ?? `/gamma/${item.slug}`;
  const navigate = useNavigate();
  // Animasi transisi dulu, baru pindah halaman: The Mind Palace (hologram otak), The Vanishing Hourglass (jam pasir lenyap jadi partikel)
  const intro = item.slug === "mind-palace" ? startMindTransition : item.to === "/timeline" ? startHourglassTransition : null;
  if (item.launch) {
    const app = item.launch;
    const open = () =>
      adminApi.launchApp(app).then((r) => {
        if (!r.ok) window.alert(r.message);
      });
    return (
      <button type="button" onClick={open} className="group block h-full w-full cursor-pointer text-center">
        <CardBody item={item} alt={alt} />
      </button>
    );
  }
  return (
    <Link
      to={to}
      onClick={intro ? (e) => { e.preventDefault(); intro(() => navigate(to)); } : to === "/quran" ? greetOnce : undefined}
      className="group block h-full text-center"
    >
      <CardBody item={item} alt={alt} />
    </Link>
  );
}

function CardBody({ item, alt }: { item: GammaItem; alt: string }) {
  return (
    <>
      <span className="gamma-illus mx-auto block max-w-full">
        {item.image ? (
          // Tanpa width/height bawaan: rasio diambil dari berkas asli (gambar bisa landscape/potret) → tidak gepeng.
          <img src={item.image} alt={alt} loading="lazy" decoding="async" className="mx-auto block h-44 w-auto max-w-full" />
        ) : (
          <GammaIcon name={item.icon ?? item.slug} className="mx-auto block h-60 w-40 text-brass" />
        )}
      </span>
      <h4 className="type-entry mt-3 font-display group-hover:text-brass"><L v={item.name} /></h4>
      {item.desc && <p className="mt-1 text-sm italic leading-snug text-olive"><L v={item.desc} /></p>}
    </>
  );
}
