// Ilustrasi SEMENTARA (SVG garis buatan sendiri, gaya ukiran) untuk item halaman Gamma yang belum punya gambar.
// Warna mengikuti currentColor (brass di kartu). Ganti dengan ilustrasi asli nanti lewat `image` di content/gamma.json.

const common = { fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round" } as const;

function MindPalace() {
  // kuil klasik bertiang, di pediment-nya sebuah mata/lingkaran pengetahuan
  return (
    <g {...common}>
      <path d="M20 54 L80 24 L140 54 Z" />
      <circle cx="80" cy="44" r="6" />
      <path d="M26 58 H134 M30 64 H130" />
      {[38, 62, 98, 122].map((x) => (
        <path key={x} d={`M${x} 64 V140 M${x - 6} 64 H${x + 6} M${x - 6} 140 H${x + 6}`} />
      ))}
      <path d="M68 140 V100 a12 12 0 0 1 24 0 V140" />
      <path d="M20 146 H140 M14 152 H146" />
    </g>
  );
}

function Forge() {
  // landasan tempa, palu, dan percik api
  return (
    <g {...common}>
      <path d="M30 96 H118 C118 108 104 112 92 112 V128 H108 V138 H52 V128 H68 V112 C52 112 34 108 30 96 Z" />
      <path d="M118 96 C128 96 136 92 140 86 C130 88 122 90 118 90" />
      <path d="M58 36 L96 74" strokeWidth={5} />
      <rect x="40" y="22" width="34" height="18" rx="3" transform="rotate(45 57 31)" />
      <path d="M104 78 l8 -8 M110 84 l12 -4 M100 70 l2 -12 M116 92 l10 2" />
    </g>
  );
}

function MomentaryRecord() {
  // bingkai foto bersudut + lensa kamera + tanda waktu
  return (
    <g {...common}>
      <rect x="26" y="42" width="108" height="78" rx="6" />
      <path d="M58 42 l8 -12 h28 l8 12" />
      <circle cx="80" cy="81" r="24" />
      <circle cx="80" cy="81" r="12" />
      <circle cx="118" cy="56" r="3" />
      <path d="M40 132 v12 h12 M120 132 v12 h-12" />
    </g>
  );
}

function Sanctuary() {
  // lengkung relung dengan lilin menyala
  return (
    <g {...common}>
      <path d="M36 146 V70 C36 40 56 24 80 18 C104 24 124 40 124 70 V146" />
      <path d="M48 146 V74 C48 54 62 40 80 34 C98 40 112 54 112 74 V146" />
      <path d="M70 146 V104 H90 V146" />
      <path d="M80 104 V96" />
      <path d="M80 94 C74 86 78 78 80 72 C82 78 86 86 80 94 Z" />
      <path d="M28 146 H132" />
    </g>
  );
}

function IntertwinedFates() {
  // dua benang yang saling menjalin menjadi simpul, ujungnya lepas ke dua arah
  return (
    <g {...common}>
      <path d="M20 40 C60 40 60 120 100 120 S140 80 140 80" />
      <path d="M20 120 C60 120 60 40 100 40 S140 80 140 80" />
      <path d="M20 80 C44 80 52 62 80 62 C108 62 116 98 140 98" strokeOpacity={0.55} />
      <circle cx="20" cy="40" r="4" />
      <circle cx="20" cy="120" r="4" />
      <circle cx="140" cy="80" r="5" />
    </g>
  );
}

function Incubator() {
  // kubah kaca di atas alas, di dalamnya telur yang retak, gelombang hangat di bawahnya
  return (
    <g {...common}>
      <path d="M44 132 V70 C44 40 62 28 80 28 C98 28 116 40 116 70 V132" />
      <path d="M72 28 V20 H88 V28" />
      <path d="M36 132 H124 M30 140 H130" />
      <ellipse cx="80" cy="98" rx="20" ry="26" />
      <path d="M62 92 l8 -8 l8 10 l8 -10 l8 8" />
      <path d="M58 150 q6 -6 12 0 t12 0 t12 0" strokeOpacity={0.6} />
    </g>
  );
}

function LedgerBook() {
  // buku besar terbuka: halaman bergaris di kiri, kolom angka dan sekeping koin di kanan
  return (
    <g {...common}>
      <path d="M80 44 C64 34 40 34 24 40 V124 C40 118 64 118 80 128 C96 118 120 118 136 124 V40 C120 34 96 34 80 44 Z" />
      <path d="M80 44 V128" />
      <path d="M36 62 H68 M36 76 H68 M36 90 H68 M36 104 H58" />
      <path d="M92 62 H124 M92 76 H124 M92 90 H112" />
      <circle cx="114" cy="106" r="9" />
      <path d="M114 101 V111" />
    </g>
  );
}

function RevenueFlow() {
  // tiga aliran bergelombang menuju satu arah, dengan koin terbawa arus
  return (
    <g {...common}>
      <path d="M16 56 C40 40 56 72 80 56 S120 40 144 56" />
      <path d="M16 86 C40 70 56 102 80 86 S120 70 144 86" />
      <path d="M16 116 C40 100 56 132 80 116 S120 100 144 116" />
      <path d="M134 46 l10 10 l-10 10 M134 76 l10 10 l-10 10 M134 106 l10 10 l-10 10" />
      <circle cx="48" cy="60" r="5" />
      <circle cx="102" cy="90" r="5" />
      <circle cx="64" cy="120" r="5" />
      <circle cx="120" cy="52" r="5" />
    </g>
  );
}

function BookOpen() {
  // kitab terbuka di atas penyangga bersilang, hiasan rosetta di halaman kiri
  return (
    <g {...common}>
      <path d="M80 50 C64 40 40 40 24 46 V100 C40 94 64 94 80 104 C96 94 120 94 136 100 V46 C120 40 96 40 80 50 Z" />
      <path d="M80 50 V104" />
      <circle cx="52" cy="72" r="11" />
      <circle cx="52" cy="72" r="5" />
      <path d="M96 62 H124 M96 74 H124 M96 86 H116" />
      <path d="M50 150 L110 112 M110 150 L50 112" />
      <path d="M42 152 H118" />
    </g>
  );
}

function CalendarCheck() {
  // kalender berjilid dengan kotak hari dan tanda centang besar
  return (
    <g {...common}>
      <rect x="28" y="38" width="104" height="96" rx="8" />
      <path d="M28 64 H132" />
      <path d="M56 28 V48 M104 28 V48" />
      <path d="M46 82 h10 M72 82 h10 M98 82 h10 M46 100 h10 M72 100 h10" strokeOpacity={0.55} />
      <path d="M62 112 l14 14 l32 -34" strokeWidth={4} />
    </g>
  );
}

const ICONS: Record<string, () => React.JSX.Element> = {
  "mind-palace": MindPalace,
  forge: Forge,
  "momentary-record": MomentaryRecord,
  sanctuary: Sanctuary,
  "intertwined-fates": IntertwinedFates,
  incubator: Incubator,
  "ledger-book": LedgerBook,
  "revenue-flow": RevenueFlow,
  "book-open": BookOpen,
  "calendar-check": CalendarCheck,
};

export function GammaIcon({ name, className = "" }: { name: string; className?: string }) {
  const Icon = ICONS[name];
  return (
    <svg viewBox="0 0 160 160" aria-hidden className={className}>
      {Icon ? <Icon /> : <circle cx="80" cy="80" r="40" fill="none" stroke="currentColor" strokeWidth={2} />}
    </svg>
  );
}
