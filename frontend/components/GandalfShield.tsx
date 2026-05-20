type Props = {
  size?: number;
  active?: boolean;
  locked?: boolean;
  passed?: boolean;
};

// Stylised amulet ("tumar" — қазақша "оберег") — a hexagon with concentric
// rings and a central pulse. Replaces Lakera's wizard with brand-aligned
// geometry: same dark/green palette as the rest of the app.
export default function GandalfShield({ size = 120, active = false, locked = false, passed = false }: Props) {
  const accent = locked ? "var(--text-4)" : passed ? "var(--tumar)" : active ? "var(--tumar)" : "var(--text-3)";
  const glow = active ? "url(#shieldGlow)" : "none";
  const opacity = locked ? 0.35 : 1;

  return (
    <svg width={size} height={size} viewBox="0 0 120 120" style={{ opacity, filter: glow }}>
      <defs>
        <filter id="shieldGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="3" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
        <linearGradient id="shieldFill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.08" />
          <stop offset="100%" stopColor={accent} stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* Outer hexagon */}
      <polygon
        points="60,8 104,32 104,88 60,112 16,88 16,32"
        fill="url(#shieldFill)"
        stroke={accent}
        strokeWidth="1.5"
      />

      {/* Inner hexagon */}
      <polygon
        points="60,24 90,40 90,80 60,96 30,80 30,40"
        fill="none"
        stroke={accent}
        strokeWidth="1"
        opacity="0.5"
      />

      {/* Concentric rings */}
      <circle cx="60" cy="60" r="22" fill="none" stroke={accent} strokeWidth="1" opacity="0.6" />
      <circle cx="60" cy="60" r="14" fill="none" stroke={accent} strokeWidth="1" opacity="0.8" />

      {/* Central dot — pulses when active */}
      <circle cx="60" cy="60" r="4" fill={accent}>
        {active && (
          <animate attributeName="r" values="4;6;4" dur="2s" repeatCount="indefinite" />
        )}
      </circle>

      {/* Vertical axis lines */}
      <line x1="60" y1="8" x2="60" y2="24" stroke={accent} strokeWidth="1" opacity="0.4" />
      <line x1="60" y1="96" x2="60" y2="112" stroke={accent} strokeWidth="1" opacity="0.4" />

      {/* Lock icon overlay if locked */}
      {locked && (
        <g transform="translate(50,52)">
          <rect x="2" y="6" width="16" height="12" rx="2" fill="var(--text-4)" />
          <path d="M5 6 V3 a5 5 0 0 1 10 0 V6" fill="none" stroke="var(--text-4)" strokeWidth="1.5" />
        </g>
      )}

      {/* Checkmark if passed */}
      {passed && !locked && (
        <path d="M52 60 l6 6 l12 -14" fill="none" stroke={accent} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      )}
    </svg>
  );
}
