import type { ReactNode } from "react";

// Ikon kecil (garis, 24×24, warna mengikuti teks) untuk toolbar & pohon folder Mind Palace. Gambar sendiri.
function Svg({ children, className = "h-[1.15rem] w-[1.15rem]" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.7}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={className}
    >
      {children}
    </svg>
  );
}

export const IconSearch = () => (
  <Svg>
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15 15l5.5 5.5" />
  </Svg>
);

/** Catatan baru: lembar dengan tanda plus. */
export const IconNotePlus = () => (
  <Svg>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M12 11.5v6M9 14.5h6" />
  </Svg>
);

export const IconFolderPlus = () => (
  <Svg>
    <path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    <path d="M12 11v6M9 14h6" />
  </Svg>
);

/** Urutan: tiga garis + panah; panah ke bawah = A→Z, ke atas = Z→A. */
export const IconSort = ({ desc }: { desc: boolean }) => (
  <Svg>
    <path d="M4 7h7M4 12h5M4 17h3" />
    {desc ? <path d="M17 19V6M13.5 9.5L17 6l3.5 3.5" /> : <path d="M17 5v13M13.5 14.5L17 18l3.5-3.5" />}
  </Svg>
);

/** Satu tombol: bila ada folder tertutup → buka semua (chevron saling menjauh); bila semua terbuka → tutup semua. */
export const IconExpandAll = () => (
  <Svg>
    <path d="M7 8l5-4 5 4M7 16l5 4 5-4" />
  </Svg>
);
export const IconCollapseAll = () => (
  <Svg>
    <path d="M7 4l5 4 5-4M7 20l5-4 5 4" />
  </Svg>
);

export const IconGraph = () => (
  <Svg>
    <circle cx="6" cy="7" r="2.3" />
    <circle cx="18" cy="6" r="2.3" />
    <circle cx="12" cy="18" r="2.3" />
    <path d="M8 8l8-1.5M7.2 9l3.6 7M16.8 8l-3.6 8" />
  </Svg>
);

export const IconFolder = ({ open }: { open: boolean }) => (
  <Svg className="h-4 w-4 shrink-0">
    {open ? (
      <path d="M3 18V7a2 2 0 0 1 2-2h4l2 2.5h6a2 2 0 0 1 2 2V10M3 18l2.5-7h16.2L19 18z" />
    ) : (
      <path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
    )}
  </Svg>
);

export const IconCaret = ({ open }: { open: boolean }) => (
  <Svg className={`h-3.5 w-3.5 shrink-0 transition-transform ${open ? "rotate-90" : ""}`}>
    <path d="M9 6l6 6-6 6" />
  </Svg>
);

/** Panel kiri/kanan: persegi dengan garis pemisah di sisi yang bersangkutan (diisi bila panel terbuka). */
export const IconPanelLeft = ({ open }: { open: boolean }) => (
  <Svg>
    <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
    <path d="M9.5 4.5v15" />
    {open && <path d="M4.5 5.5h4v13h-4z" fill="currentColor" stroke="none" opacity="0.35" />}
  </Svg>
);
export const IconPanelRight = ({ open }: { open: boolean }) => (
  <Svg>
    <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
    <path d="M14.5 4.5v15" />
    {open && <path d="M15.5 5.5h4v13h-4z" fill="currentColor" stroke="none" opacity="0.35" />}
  </Svg>
);

/** Pisah: dua kolom. */
export const IconSplit = ({ on }: { on: boolean }) => (
  <Svg>
    <rect x="3.5" y="4.5" width="17" height="15" rx="1.5" />
    <path d="M12 4.5v15" />
    {on && <path d="M4.5 5.5h7v13h-7z" fill="currentColor" stroke="none" opacity="0.25" />}
  </Svg>
);

/** Peta otak 3D: siluet otak (dua belahan) dengan titik di dalamnya. */
export const IconBrain = () => (
  <Svg>
    <path d="M12 5.2c-1-1.6-3.3-1.9-4.7-.8-1.5-.3-3 .9-3 2.5-1.3.8-1.7 2.6-.8 3.8-.8 1.4-.2 3.2 1.2 3.9.1 1.8 1.9 3 3.6 2.4 1 1.1 2.7 1.2 3.7.2z" />
    <path d="M12 5.2c1-1.6 3.3-1.9 4.7-.8 1.5-.3 3 .9 3 2.5 1.3.8 1.7 2.6.8 3.8.8 1.4.2 3.2-1.2 3.9-.1 1.8-1.9 3-3.6 2.4-1 1.1-2.7 1.2-3.7.2z" />
    <path d="M12 5.2v13.6" />
    <circle cx="8.5" cy="9.5" r="0.7" fill="currentColor" stroke="none" />
    <circle cx="15.5" cy="9.5" r="0.7" fill="currentColor" stroke="none" />
    <circle cx="9" cy="14" r="0.7" fill="currentColor" stroke="none" />
    <circle cx="15" cy="14" r="0.7" fill="currentColor" stroke="none" />
  </Svg>
);

/** Sembunyikan UI (lihat otak penuh): mata, dicoret saat UI disembunyikan. */
export const IconEye = ({ off }: { off: boolean }) => (
  <Svg>
    <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" />
    <circle cx="12" cy="12" r="2.8" />
    {off && <path d="M4 4l16 16" />}
  </Svg>
);

export const IconGear = () => (
  <Svg>
    <circle cx="12" cy="12" r="3" />
    <path d="M12 2.8v2.6M12 18.6v2.6M2.8 12h2.6M18.6 12h2.6M5.5 5.5l1.9 1.9M16.6 16.6l1.9 1.9M5.5 18.5l1.9-1.9M16.6 7.4l1.9-1.9" />
    <circle cx="12" cy="12" r="6.6" />
  </Svg>
);

export const IconClose = () => (
  <Svg>
    <path d="M6 6l12 12M18 6L6 18" />
  </Svg>
);
