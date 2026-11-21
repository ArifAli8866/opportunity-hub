import { useId } from "react";
import type { AvatarPresetId } from "@/lib/avatars";

/**
 * Hand-drawn preset avatars. One family: 64×64 canvas, diagonal two-stop
 * background, a soft top-left light, and a single centred motif that stays
 * inside the circle crop (r ≈ 22 from centre) so nothing gets clipped.
 * Colours are self-contained, so they read the same in light and dark mode.
 */

type Art = {
  from: string;
  to: string;
  motif: (id: (name: string) => string) => React.ReactNode;
  defs?: (id: (name: string) => string) => React.ReactNode;
};

const ART: Record<AvatarPresetId, Art> = {
  summit: {
    from: "#818CF8",
    to: "#3730A3",
    motif: () => (
      <>
        <circle cx="43" cy="21" r="5.5" fill="#FDE68A" />
        <path d="M30 64 L44 39 L47 64 Z" fill="#C7D2FE" opacity="0.85" />
        <path d="M44 39 L68 64 L47 64 Z" fill="#818CF8" />
        <path d="M-4 64 L24 30 L28 64 Z" fill="#EEF2FF" />
        <path d="M24 30 L52 64 L28 64 Z" fill="#A5B4FC" />
        <path d="M24 30 L28.6 35.6 L25.8 34.4 L23.6 36.6 L20.8 34.4 Z" fill="#FFFFFF" />
      </>
    ),
  },
  "north-star": {
    from: "#334155",
    to: "#0B1120",
    defs: (id) => (
      <radialGradient id={id("glow")} cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stopColor="#A78BFA" stopOpacity="0.55" />
        <stop offset="1" stopColor="#A78BFA" stopOpacity="0" />
      </radialGradient>
    ),
    motif: (id) => (
      <>
        <circle cx="32" cy="32" r="20" fill={`url(#${id("glow")})`} />
        <path
          d="M32 13 C33.3 26 38 30.7 51 32 C38 33.3 33.3 38 32 51 C30.7 38 26 33.3 13 32 C26 30.7 30.7 26 32 13 Z"
          fill="#F5F3FF"
        />
        <circle cx="19" cy="19" r="1.3" fill="#E0E7FF" opacity="0.8" />
        <circle cx="46" cy="18" r="0.9" fill="#E0E7FF" opacity="0.7" />
        <circle cx="47" cy="45" r="1.2" fill="#E0E7FF" opacity="0.75" />
        <circle cx="18" cy="46" r="0.8" fill="#E0E7FF" opacity="0.6" />
      </>
    ),
  },
  compass: {
    from: "#2DD4BF",
    to: "#0F766E",
    motif: () => (
      <>
        <circle cx="32" cy="32" r="18" fill="none" stroke="#F0FDFA" strokeOpacity="0.4" strokeWidth="1.5" />
        <g stroke="#F0FDFA" strokeOpacity="0.7" strokeWidth="1.5" strokeLinecap="round">
          <path d="M32 11.5 V15" />
          <path d="M32 49 V52.5" />
          <path d="M11.5 32 H15" />
          <path d="M49 32 H52.5" />
        </g>
        <g transform="rotate(38 32 32)">
          <path d="M32 16 L36.2 32 L27.8 32 Z" fill="#FB7185" />
          <path d="M32 48 L36.2 32 L27.8 32 Z" fill="#F0FDFA" />
        </g>
        <circle cx="32" cy="32" r="2.4" fill="#0F766E" stroke="#F0FDFA" strokeWidth="1.5" />
      </>
    ),
  },
  orbit: {
    from: "#FBBF24",
    to: "#EA580C",
    defs: (id) => (
      <linearGradient id={id("planet")} x1="0.2" y1="0.1" x2="0.8" y2="0.9">
        <stop offset="0" stopColor="#FFF7ED" />
        <stop offset="1" stopColor="#FDBA74" />
      </linearGradient>
    ),
    motif: (id) => (
      <>
        <g transform="translate(32 32) rotate(-22)">
          <ellipse rx="21" ry="6.5" fill="none" stroke="#FFF7ED" strokeOpacity="0.55" strokeWidth="2" />
        </g>
        <circle cx="32" cy="32" r="11" fill={`url(#${id("planet")})`} />
        <g transform="translate(32 32) rotate(-22)">
          <path d="M-21 0 A21 6.5 0 0 0 21 0" fill="none" stroke="#FFF7ED" strokeWidth="2" strokeLinecap="round" />
        </g>
        <circle cx="48" cy="17" r="2.6" fill="#FFF7ED" />
      </>
    ),
  },
  bloom: {
    from: "#C084FC",
    to: "#7E22CE",
    motif: () => (
      <>
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse
            key={deg}
            cx="32"
            cy="22"
            rx="6.5"
            ry="11"
            fill="#FAF5FF"
            fillOpacity="0.5"
            transform={`rotate(${deg} 32 32)`}
          />
        ))}
        <circle cx="32" cy="32" r="4.5" fill="#FDF4FF" />
      </>
    ),
  },
  tide: {
    from: "#38BDF8",
    to: "#1D4ED8",
    motif: () => (
      <>
        <circle cx="41" cy="20" r="5" fill="#F0F9FF" opacity="0.95" />
        <g fill="none" stroke="#F0F9FF" strokeWidth="3" strokeLinecap="round">
          <path d="M14 32 q4.5 -4.5 9 0 t9 0 t9 0 t9 0" strokeOpacity="0.45" />
          <path d="M14 39.5 q4.5 -4.5 9 0 t9 0 t9 0 t9 0" strokeOpacity="0.7" />
          <path d="M14 47 q4.5 -4.5 9 0 t9 0 t9 0 t9 0" />
        </g>
      </>
    ),
  },
  prism: {
    from: "#34D399",
    to: "#065F46",
    motif: () => (
      <>
        <path d="M14 26 L22 19 L27 26 Z" fill="#D1FAE5" />
        <path d="M22 19 L42 19 L37 26 L27 26 Z" fill="#ECFDF5" />
        <path d="M42 19 L50 26 L37 26 Z" fill="#A7F3D0" />
        <path d="M14 26 L27 26 L32 45 Z" fill="#6EE7B7" />
        <path d="M27 26 L37 26 L32 45 Z" fill="#A7F3D0" />
        <path d="M37 26 L50 26 L32 45 Z" fill="#34D399" />
      </>
    ),
  },
  horizon: {
    from: "#FB923C",
    to: "#E11D48",
    motif: () => (
      <>
        <path d="M21 37 A11 11 0 0 1 43 37 Z" fill="#FEF3C7" />
        <g stroke="#FEF3C7" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.85">
          <path d="M32 19 V22.5" />
          <path d="M19.3 24.3 L21.8 26.8" />
          <path d="M44.7 24.3 L42.2 26.8" />
        </g>
        <g stroke="#FFF1F2" strokeLinecap="round" strokeWidth="2">
          <path d="M14 37 H50" strokeOpacity="0.9" />
          <path d="M20 42.5 H44" strokeOpacity="0.6" />
          <path d="M25 48 H39" strokeOpacity="0.4" />
        </g>
      </>
    ),
  },
};

export function AvatarArt({
  preset,
  size,
  title,
  className,
}: {
  preset: AvatarPresetId;
  size?: number;
  title?: string;
  className?: string;
}) {
  // useId output contains characters that are awkward inside url(#…).
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const id = (name: string) => `av-${uid}-${name}`;
  const art = ART[preset];

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      className={className}
      role={title ? "img" : undefined}
      aria-label={title}
      aria-hidden={title ? undefined : true}
    >
      <defs>
        <linearGradient id={id("bg")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={art.from} />
          <stop offset="1" stopColor={art.to} />
        </linearGradient>
        <radialGradient id={id("light")} cx="0.22" cy="0.14" r="0.75">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity="0.28" />
          <stop offset="1" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        {art.defs?.(id)}
      </defs>
      <rect width="64" height="64" fill={`url(#${id("bg")})`} />
      {art.motif(id)}
      <rect width="64" height="64" fill={`url(#${id("light")})`} />
    </svg>
  );
}
