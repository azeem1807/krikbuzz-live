import { useId } from "react";

const TEAM_CRESTS = {
  // International
  IND: { bg: "#0B4A9E", accent: "#FF8C1A", trim: "#F4F1EA", text: "#FFFFFF", motif: "chakra" },
  AUS: { bg: "#115E38", accent: "#EAB308", trim: "#FDE047", text: "#FFFFFF", motif: "star" },
  ENG: { bg: "#102A56", accent: "#D92D20", trim: "#F4F1EA", text: "#FFFFFF", motif: "stripe" },
  SA: { bg: "#0F5132", accent: "#EAB308", trim: "#D92D20", text: "#FFFFFF", motif: "chevron" },
  NZ: { bg: "#111418", accent: "#E5E7EB", trim: "#9CA3AF", text: "#FFFFFF", motif: "fern" },
  PAK: { bg: "#0D5C34", accent: "#E5E7EB", trim: "#86EFAC", text: "#FFFFFF", motif: "crescent" },
  SL: { bg: "#102568", accent: "#EAB308", trim: "#D92D20", text: "#FFFFFF", motif: "band" },
  WI: { bg: "#6E1423", accent: "#EAB308", trim: "#F4F1EA", text: "#FFFFFF", motif: "crown" },
  BAN: { bg: "#006A4E", accent: "#D92D20", trim: "#F4F1EA", text: "#FFFFFF", motif: "circle" },
  AFG: { bg: "#0E4C92", accent: "#D92D20", trim: "#E5E7EB", text: "#FFFFFF", motif: "chevron" },

  // IPL-style franchise codes
  RCB: { bg: "#991B1B", accent: "#EAB308", trim: "#111418", text: "#FFFFFF", motif: "crown" },
  CSK: { bg: "#CA8A04", accent: "#102A56", trim: "#FEF08A", text: "#111418", motif: "crown" },
  MI: { bg: "#004BA0", accent: "#D4AF37", trim: "#93C5FD", text: "#FFFFFF", motif: "star" },
  SRH: { bg: "#EA580C", accent: "#111418", trim: "#FED7AA", text: "#FFFFFF", motif: "sun" },
  KKR: { bg: "#3B1C63", accent: "#EAB308", trim: "#FDE68A", text: "#FFFFFF", motif: "stripe" },
  DC: { bg: "#1D4ED8", accent: "#D92D20", trim: "#F4F1EA", text: "#FFFFFF", motif: "chevron" },
  RR: { bg: "#BE185D", accent: "#1E3A8A", trim: "#FBCFE8", text: "#FFFFFF", motif: "crown" },
  PBKS: { bg: "#B91C1C", accent: "#E5E7EB", trim: "#FCA5A5", text: "#FFFFFF", motif: "band" },
  GT: { bg: "#1B2E4B", accent: "#D4AF37", trim: "#94A3B8", text: "#FFFFFF", motif: "chevron" },
  LSG: { bg: "#0F4C81", accent: "#EA580C", trim: "#BAE6FD", text: "#FFFFFF", motif: "stripe" },
};

const FALLBACK_PALETTES = [
  { bg: "#1E293B", accent: "#D92D20", trim: "#E2E8F0", text: "#FFFFFF", motif: "stripe" },
  { bg: "#14532D", accent: "#EAB308", trim: "#DCFCE7", text: "#FFFFFF", motif: "chevron" },
  { bg: "#7C2D12", accent: "#F59E0B", trim: "#FFEDD5", text: "#FFFFFF", motif: "band" },
  { bg: "#1E3A8A", accent: "#F4F1EA", trim: "#BFDBFE", text: "#FFFFFF", motif: "star" },
  { bg: "#4C1D3D", accent: "#EAB308", trim: "#F5D0FE", text: "#FFFFFF", motif: "circle" },
];

const SIZE_CLASSES = {
  sm: "h-6 w-6",
  md: "h-8 w-8",
  lg: "h-10 w-10",
};

function hashCode(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i += 1) {
    hash = (hash * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(hash);
}

function getLabel(code, name) {
  const raw = String(code || name || "TM").trim().toUpperCase();
  const letters = raw.replace(/[^A-Z0-9]/g, "");
  if (letters.length <= 3) return letters || "TM";
  const words = raw.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  return letters.slice(0, 3);
}

function renderMotif(motif, accent, trim) {
  switch (motif) {
    case "chakra":
      return (
        <>
          <circle cx="24" cy="11.5" r="3.5" fill="none" stroke={accent} strokeWidth="1.4" />
          <path d="M 8 36 L 40 36" stroke={accent} strokeWidth="3.5" />
        </>
      );
    case "star":
      return (
        <polygon
          points="24,7.5 25.4,11 29.1,11.2 26.2,13.4 27.1,17 24,15 20.9,17 21.8,13.4 18.9,11.2 22.6,11"
          fill={accent}
        />
      );
    case "stripe":
      return (
        <>
          <path d="M 6 6 L 42 6 L 42 12 L 6 12 Z" fill={accent} />
          <path d="M 6 38 L 42 38 L 42 44 L 6 44 Z" fill={trim} fillOpacity="0.28" />
        </>
      );
    case "chevron":
      return (
        <polyline
          points="9,33 24,41 39,33"
          fill="none"
          stroke={accent}
          strokeWidth="3.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      );
    case "fern":
      return (
        <path
          d="M 16 12 C 22 8, 28 8, 34 12"
          fill="none"
          stroke={accent}
          strokeWidth="2"
          strokeLinecap="round"
        />
      );
    case "crescent":
      return (
        <>
          <circle cx="23.5" cy="11.5" r="4" fill={accent} />
          <circle cx="25.2" cy="10.8" r="3.5" fill="#0D5C34" />
        </>
      );
    case "crown":
      return (
        <polygon
          points="15,14 17,9 21,12 24,8 27,12 31,9 33,14"
          fill={accent}
        />
      );
    case "sun":
      return (
        <path
          d="M 15 13 A 9 9 0 0 1 33 13 Z"
          fill={accent}
        />
      );
    case "circle":
      return <circle cx="24" cy="11.5" r="3.8" fill={accent} />;
    case "band":
    default:
      return (
        <rect x="6" y="34" width="36" height="5" fill={accent} />
      );
  }
}

export default function TeamLogo({ code, name, size = "md", className = "" }) {
  const clipId = useId();
  const key = String(code || "").trim().toUpperCase();
  const palette =
    TEAM_CRESTS[key] ??
    FALLBACK_PALETTES[hashCode(key || String(name || "TM")) % FALLBACK_PALETTES.length];
  const label = getLabel(code, name);
  const sizeClass = SIZE_CLASSES[size] ?? SIZE_CLASSES.md;
  const fontSize = label.length >= 3 ? "13.5" : "15.5";

  return (
    <svg
      viewBox="0 0 48 48"
      className={`${sizeClass} shrink-0 select-none ${className}`}
      role="img"
      aria-label={`${name || code || "Team"} crest`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d="M 24 3 L 41 9 V 24 C 41 34.5 33.4 41.8 24 45 C 14.6 41.8 7 34.5 7 24 V 9 Z" />
        </clipPath>
      </defs>

      {/* Outer shield fill */}
      <path
        d="M 24 3 L 41 9 V 24 C 41 34.5 33.4 41.8 24 45 C 14.6 41.8 7 34.5 7 24 V 9 Z"
        fill={palette.bg}
        stroke={palette.trim}
        strokeOpacity="0.6"
        strokeWidth="1.8"
      />

      {/* Clipped motif */}
      <g clipPath={`url(#${clipId})`}>
        {renderMotif(palette.motif, palette.accent, palette.trim)}
      </g>

      {/* Monogram */}
      <text
        x="24"
        y="29.5"
        textAnchor="middle"
        fill={palette.text}
        style={{
          fontFamily: '"Barlow Condensed", sans-serif',
          fontWeight: 800,
          fontSize: `${fontSize}px`,
          letterSpacing: "0.03em",
        }}
      >
        {label}
      </text>
    </svg>
  );
}
