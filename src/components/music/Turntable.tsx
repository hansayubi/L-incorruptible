// Gramofon / turntable klasik dalam satu SVG (viewBox 440×360).
// Piringan hitam berputar 33⅓ rpm saat lagu diputar; klik piringan = putar/jeda.
// Tonearm berporos di kanan atas: diam di sandaran saat berhenti, turun ke alur luar saat
// mulai, lalu bergeser ke dalam mengikuti progres lagu — seperti jarum sungguhan.

const CX = 180; // pusat piringan
const CY = 180;
const PIVOT_X = 385; // poros tonearm
const PIVOT_Y = 70;

// Sudut tonearm (derajat, searah jarum jam). Dihitung agar ujung jarum jatuh di
// alur terluar (r≈145) saat mulai dan di dekat label (r≈62) saat lagu habis.
const ARM_REST = 0;
const ARM_START = 22;
const ARM_END = 43;

const GROOVES = Array.from({ length: 30 }, (_, i) => 58 + i * 3.1);

type Props = {
  title: string;
  masthead: string;
  playing: boolean;
  /** 0–1 */
  progress: number;
  disabled: boolean;
  label: string;
  onToggle: () => void;
};

export function Turntable({ title, masthead, playing, progress, disabled, label, onToggle }: Props) {
  const p = Math.min(1, Math.max(0, progress || 0));
  const armAngle = playing ? ARM_START + (ARM_END - ARM_START) * p : ARM_REST;
  const labelTitle = title.length > 26 ? `${title.slice(0, 25)}…` : title;

  return (
    <svg viewBox="0 0 440 360" className="turntable w-full h-auto select-none">
      <defs>
        <linearGradient id="tt-wood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#6e4c2c" />
          <stop offset="0.45" stopColor="#4f351e" />
          <stop offset="1" stopColor="#3b2715" />
        </linearGradient>
        <linearGradient id="tt-brass" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ecd398" />
          <stop offset="0.5" stopColor="#b08a48" />
          <stop offset="1" stopColor="#775735" />
        </linearGradient>
        <radialGradient id="tt-vinyl" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#262420" />
          <stop offset="0.7" stopColor="#141310" />
          <stop offset="1" stopColor="#0a0a08" />
        </radialGradient>
        <radialGradient id="tt-label" cx="0.4" cy="0.35" r="0.7">
          <stop offset="0" stopColor="#9b7444" />
          <stop offset="1" stopColor="#5e4127" />
        </radialGradient>
        <radialGradient id="tt-shadow" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0.85" stopColor="#000" stopOpacity="0.45" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
        {/* busur atas label tempat judul lagu melengkung */}
        <path id="tt-label-arc" d={`M ${CX - 37} ${CY} a 37 37 0 1 1 74 0`} />
      </defs>

      {/* ── Kotak kayu (plinth) ── */}
      <rect x="4" y="4" width="432" height="352" rx="12" fill="url(#tt-wood)" stroke="#2d2c22" strokeWidth="3" />
      <g stroke="#2a1a0c" strokeOpacity="0.25" fill="none" strokeWidth="1">
        <path d="M14 60 C 120 52, 260 70, 426 58" />
        <path d="M14 140 C 150 150, 300 128, 426 142" />
        <path d="M14 250 C 130 240, 280 262, 426 248" />
        <path d="M14 318 C 160 326, 290 310, 426 322" />
      </g>
      <rect x="14" y="14" width="412" height="332" rx="8" fill="none" stroke="url(#tt-brass)" strokeWidth="1.5" />
      {[
        [24, 24],
        [416, 24],
        [24, 336],
        [416, 336],
      ].map(([x, y]) => (
        <g key={`${x}-${y}`}>
          <circle cx={x} cy={y} r="4" fill="url(#tt-brass)" stroke="#3b2715" strokeWidth="0.8" />
          <path d={`M${x - 2.5} ${y} H${x + 2.5}`} stroke="#3b2715" strokeWidth="0.8" />
        </g>
      ))}

      {/* ── Platter (piringan logam di bawah vinyl) ── */}
      <circle cx={CX} cy={CY + 4} r="166" fill="url(#tt-shadow)" />
      <circle cx={CX} cy={CY} r="162" fill="#2b2a26" stroke="url(#tt-brass)" strokeWidth="3" />

      {/* ── Piringan hitam (yang berputar & bisa diklik) ── */}
      <g
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={label}
        aria-pressed={playing}
        aria-disabled={disabled}
        onClick={() => !disabled && onToggle()}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onToggle();
          }
        }}
        className={`tt-disc ${disabled ? "is-disabled" : ""}`}
      >
        <g className={`tt-spin ${playing ? "is-playing" : ""}`}>
          <circle cx={CX} cy={CY} r="154" fill="url(#tt-vinyl)" />
          {GROOVES.map((r, i) => (
            <circle
              key={r}
              cx={CX}
              cy={CY}
              r={r}
              fill="none"
              stroke="#fff"
              strokeOpacity={i % 3 === 0 ? 0.07 : 0.035}
              strokeWidth="0.6"
            />
          ))}
          {/* jeda antar-lagu di alur */}
          <circle cx={CX} cy={CY} r="104" fill="none" stroke="#000" strokeOpacity="0.6" strokeWidth="1.6" />
          <circle cx={CX} cy={CY} r="128" fill="none" stroke="#000" strokeOpacity="0.6" strokeWidth="1.6" />
          <circle cx={CX} cy={CY} r="152" fill="none" stroke="#fff" strokeOpacity="0.12" strokeWidth="1" />

          {/* label tengah */}
          <circle cx={CX} cy={CY} r="52" fill="url(#tt-label)" stroke="#d4a72c" strokeWidth="1.2" />
          <circle cx={CX} cy={CY} r="47" fill="none" stroke="#ecd398" strokeOpacity="0.55" strokeWidth="0.6" />
          <text
            fill="#fcfcfc"
            fontSize="8.5"
            letterSpacing="0.6"
            className="font-display"
            style={{ fontStyle: "italic" }}
          >
            <textPath href="#tt-label-arc" startOffset="50%" textAnchor="middle">
              {labelTitle}
            </textPath>
          </text>
          <text x={CX} y={CY + 18} textAnchor="middle" fill="#ecd398" fontSize="10" className="font-masthead">
            {masthead}
          </text>
          <text x={CX} y={CY + 30} textAnchor="middle" fill="#fcfcfc" fillOpacity="0.75" fontSize="5.5" letterSpacing="1.5">
            33⅓ R.P.M.
          </text>
          {/* titik kecil supaya putaran label terlihat */}
          <circle cx={CX} cy={CY - 44} r="1.6" fill="#ecd398" />
        </g>
        {/* cincin sorot saat hover / fokus */}
        <circle className="tt-ring" cx={CX} cy={CY} r="157" fill="none" stroke="#d4a72c" strokeWidth="2" />
      </g>

      {/* kilau statis di permukaan vinyl (tidak ikut berputar) */}
      <g pointerEvents="none" fill="#fff">
        <path d={`M${CX} ${CY} L${CX - 60} ${CY - 142} A154 154 0 0 1 ${CX + 10} ${CY - 154} Z`} fillOpacity="0.05" />
        <path d={`M${CX} ${CY} L${CX + 60} ${CY + 142} A154 154 0 0 1 ${CX - 10} ${CY + 154} Z`} fillOpacity="0.035" />
      </g>

      {/* spindle */}
      <circle cx={CX} cy={CY} r="5" fill="url(#tt-brass)" stroke="#2d2c22" strokeWidth="0.8" pointerEvents="none" />

      {/* sandaran tonearm */}
      <rect x="378" y="244" width="14" height="10" rx="2" fill="#2d2c22" stroke="url(#tt-brass)" strokeWidth="1" />

      {/* ── Tonearm ── */}
      <g
        pointerEvents="none"
        style={{
          transform: `rotate(${armAngle}deg)`,
          transformOrigin: `${PIVOT_X}px ${PIVOT_Y}px`,
          transition: playing && p > 0.002 ? "transform 1s linear" : "transform 1.1s cubic-bezier(.45,.05,.3,1)",
        }}
      >
        {/* bayangan lengan */}
        <path
          d={`M${PIVOT_X + 4} ${PIVOT_Y + 6} L${PIVOT_X + 4} 274 Q${PIVOT_X + 4} 292 ${PIVOT_X - 7} 304`}
          stroke="#000"
          strokeOpacity="0.3"
          strokeWidth="6"
          fill="none"
          strokeLinecap="round"
        />
        {/* pemberat */}
        <rect x={PIVOT_X - 10} y={PIVOT_Y - 50} width="20" height="28" rx="3" fill="#33312a" stroke="url(#tt-brass)" strokeWidth="1.2" />
        <path d={`M${PIVOT_X - 10} ${PIVOT_Y - 40} H${PIVOT_X + 10} M${PIVOT_X - 10} ${PIVOT_Y - 32} H${PIVOT_X + 10}`} stroke="#ecd398" strokeOpacity="0.5" strokeWidth="0.8" />
        {/* lengan */}
        <path
          d={`M${PIVOT_X} ${PIVOT_Y - 22} L${PIVOT_X} 270 Q${PIVOT_X} 288 ${PIVOT_X - 11} 300`}
          stroke="#2d2c22"
          strokeWidth="6.5"
          fill="none"
          strokeLinecap="round"
        />
        <path
          d={`M${PIVOT_X} ${PIVOT_Y - 22} L${PIVOT_X} 270 Q${PIVOT_X} 288 ${PIVOT_X - 11} 300`}
          stroke="url(#tt-brass)"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        {/* headshell + cartridge + jarum */}
        <g transform={`rotate(28 ${PIVOT_X - 13} 306)`}>
          <rect x={PIVOT_X - 22} y="296" width="18" height="24" rx="2.5" fill="#2d2c22" stroke="url(#tt-brass)" strokeWidth="1.2" />
          <rect x={PIVOT_X - 18} y="302" width="10" height="11" rx="1" fill="#775735" />
          <path d={`M${PIVOT_X - 4} 300 l9 -3`} stroke="url(#tt-brass)" strokeWidth="1.6" strokeLinecap="round" />
          <path d={`M${PIVOT_X - 13} 313 v6`} stroke="#ecd398" strokeWidth="1" />
        </g>
        {/* poros */}
        <circle cx={PIVOT_X} cy={PIVOT_Y} r="24" fill="url(#tt-brass)" stroke="#2d2c22" strokeWidth="1.5" />
        <circle cx={PIVOT_X} cy={PIVOT_Y} r="14" fill="#2d2c22" />
        <circle cx={PIVOT_X} cy={PIVOT_Y} r="6" fill="url(#tt-brass)" />
      </g>

      {/* plakat kuningan */}
      <rect x="262" y="328" width="104" height="15" rx="2" fill="url(#tt-brass)" stroke="#3b2715" strokeWidth="0.8" />
      <text x="314" y="338.5" textAnchor="middle" fontSize="6.5" letterSpacing="1.4" fill="#2d2c22" className="font-serif">
        PHONOGRAPH · Nº 411
      </text>
    </svg>
  );
}
