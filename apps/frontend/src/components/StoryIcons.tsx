import React from "react";

interface IconProps {
  className?: string;
}

/**
 * Unified Sky Storybook Illustrated Vector Icon Set
 * Matches GlobeMascot's warm, plump, playful, rounded illustration aesthetic
 * across all Android TV & Companion screens (zero OS emojis, zero thin monochrome strokes).
 */

export function CatAvatarIcon({ className = "h-10 w-10" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#FEF3C7" stroke="#FFFFFF" strokeWidth="3" />
      <polygon points="15,24 20,10 29,21" fill="#F59E0B" stroke="#D97706" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="49,24 44,10 35,21" fill="#F59E0B" stroke="#D97706" strokeWidth="2.5" strokeLinejoin="round" />
      <polygon points="18,22 21,14 26,20" fill="#FDE68A" />
      <polygon points="46,22 43,14 38,20" fill="#FDE68A" />
      <circle cx="32" cy="36" r="18" fill="#F59E0B" stroke="#D97706" strokeWidth="2.5" />
      <circle cx="25" cy="34" r="3" fill="#1E293B" />
      <circle cx="39" cy="34" r="3" fill="#1E293B" />
      <circle cx="26" cy="33" r="1" fill="#FFFFFF" />
      <circle cx="40" cy="33" r="1" fill="#FFFFFF" />
      <circle cx="20" cy="39" r="3.2" fill="#FB7185" fillOpacity="0.6" />
      <circle cx="44" cy="39" r="3.2" fill="#FB7185" fillOpacity="0.6" />
      <path d="M28 41 Q32 45 36 41" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function BoyExplorerIcon({ className = "h-12 w-12" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#DBEAFE" stroke="#FFFFFF" strokeWidth="3" />
      {/* Explorer Cap */}
      <path d="M14 27 C14 15, 22 10, 32 10 C42 10, 50 15, 50 27 Z" fill="#2563EB" stroke="#1D4ED8" strokeWidth="2.5" />
      <rect x="12" y="24" width="40" height="6" rx="3" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
      {/* Face */}
      <circle cx="32" cy="38" r="17" fill="#FED7AA" stroke="#EA580C" strokeWidth="2.2" />
      <circle cx="25.5" cy="36" r="2.8" fill="#1E293B" />
      <circle cx="38.5" cy="36" r="2.8" fill="#1E293B" />
      <circle cx="26.3" cy="35" r="0.9" fill="#FFFFFF" />
      <circle cx="39.3" cy="35" r="0.9" fill="#FFFFFF" />
      <circle cx="20.5" cy="40.5" r="3" fill="#FB7185" fillOpacity="0.55" />
      <circle cx="43.5" cy="40.5" r="3" fill="#FB7185" fillOpacity="0.55" />
      <path d="M27.5 43 Q32 47.5 36.5 43" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function GirlExplorerIcon({ className = "h-12 w-12" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="#FCE7F3" stroke="#FFFFFF" strokeWidth="3" />
      {/* Pigtails */}
      <circle cx="14" cy="32" r="7" fill="#78350F" />
      <circle cx="50" cy="32" r="7" fill="#78350F" />
      {/* Hair Top */}
      <path d="M15 34 C15 17, 22 12, 32 12 C42 12, 49 17, 49 34 Z" fill="#78350F" />
      {/* Cute Pink Bow */}
      <ellipse cx="26" cy="14" rx="6" ry="4" fill="#EC4899" stroke="#BE185D" strokeWidth="2" />
      <ellipse cx="38" cy="14" rx="6" ry="4" fill="#EC4899" stroke="#BE185D" strokeWidth="2" />
      <circle cx="32" cy="14" r="3.2" fill="#FBBF24" stroke="#D97706" strokeWidth="1.8" />
      {/* Face */}
      <circle cx="32" cy="37" r="17" fill="#FED7AA" stroke="#EA580C" strokeWidth="2.2" />
      {/* Bangs */}
      <path d="M17 31 Q24 23 32 27 Q40 23 47 31" fill="#78350F" />
      <circle cx="25.5" cy="36.5" r="2.8" fill="#1E293B" />
      <circle cx="38.5" cy="36.5" r="2.8" fill="#1E293B" />
      <circle cx="26.3" cy="35.5" r="0.9" fill="#FFFFFF" />
      <circle cx="39.3" cy="35.5" r="0.9" fill="#FFFFFF" />
      <circle cx="20.5" cy="41" r="3.2" fill="#FB7185" fillOpacity="0.6" />
      <circle cx="43.5" cy="41" r="3.2" fill="#FB7185" fillOpacity="0.6" />
      <path d="M27.5 43.5 Q32 48 36.5 43.5" stroke="#1E293B" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function ChildAvatarIcon({
  gender,
  className = "h-11 w-11",
}: IconProps & { gender?: "boy" | "girl" | "unspecified" }) {
  if (gender === "boy") return <BoyExplorerIcon className={className} />;
  if (gender === "girl") return <GirlExplorerIcon className={className} />;
  return <CatAvatarIcon className={className} />;
}

export function HomeStoryIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M8 23 L24 9 L40 23" fill="#F97316" stroke="#EA580C" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="12" y="21" width="24" height="19" rx="5" fill="#38BDF8" stroke="#0284C7" strokeWidth="2.5" />
      <path d="M6 23 L24 7 L42 23" stroke="#EA580C" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="20" y="28" width="8" height="12" rx="3" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
      <circle cx="26" cy="34" r="1.2" fill="#92400E" />
    </svg>
  );
}

export function BackArrowStoryIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="#EFF7FF" stroke="#38BDF8" strokeWidth="2.5" />
      <path d="M23 12 L14 20 L23 28" stroke="#2563EB" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function NextArrowStoryIcon({ className = "h-8 w-8" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 40 40" fill="none" aria-hidden="true">
      <circle cx="20" cy="20" r="18" fill="#EFF7FF" stroke="#38BDF8" strokeWidth="2.5" />
      <path d="M17 12 L26 20 L17 28" stroke="#2563EB" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function StarStoryIcon({ className = "h-7 w-7", filled = true }: IconProps & { filled?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path
        d="M24 5 L29.6 16.4 L42.2 18.2 L33.1 27.1 L35.2 39.6 L24 33.7 L12.8 39.6 L14.9 27.1 L5.8 18.2 L18.4 16.4 Z"
        fill={filled ? "#FBBF24" : "#E2E8F0"}
        stroke={filled ? "#D97706" : "#94A3B8"}
        strokeWidth="3"
        strokeLinejoin="round"
      />
      {filled && <circle cx="21" cy="18" r="2.5" fill="#FEF3C7" />}
    </svg>
  );
}

export function GlobeStoryIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="#38BDF8" stroke="#0284C7" strokeWidth="2.8" />
      <path d="M12 18 C16 14, 24 15, 25 20 C26 25, 19 28, 15 26 C11 24, 10 21, 12 18 Z" fill="#4ADE80" />
      <path d="M28 24 C32 22, 38 25, 38 30 C38 35, 32 39, 28 37 C25 35, 25 26, 28 24 Z" fill="#4ADE80" />
      <circle cx="19" cy="23" r="2" fill="#1E293B" />
      <circle cx="29" cy="23" r="2" fill="#1E293B" />
      <path d="M21 28 Q24 31 27 28" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function SoundStoryIcon({ className = "h-7 w-7", muted = false }: IconProps & { muted?: boolean }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="21" fill={muted ? "#FFE4E6" : "#38BDF8"} stroke={muted ? "#F43F5E" : "#0284C7"} strokeWidth="2.8" />
      <path
        d="M14 20 H20 L28 13 V35 L20 28 H14 C12.8 28 12 27.2 12 26 V22 C12 20.8 12.8 20 14 20 Z"
        fill={muted ? "#F43F5E" : "#FFFFFF"}
      />
      {muted ? (
        <path d="M32 19 L39 29 M39 19 L32 29" stroke="#E11D48" strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <>
          <path d="M33 19 C35.5 21.5 35.5 26.5 33 29" stroke="#FBBF24" strokeWidth="3.4" strokeLinecap="round" />
          <path d="M37 15 C41 19 41 29 37 33" stroke="#FEF08A" strokeWidth="3.2" strokeLinecap="round" />
        </>
      )}
    </svg>
  );
}

export function LockStoryIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M16 22 V16 C16 11.5 19.6 8 24 8 C28.4 8 32 11.5 32 16 V22" stroke="#64748B" strokeWidth="4.5" strokeLinecap="round" />
      <rect x="11" y="21" width="26" height="20" rx="6" fill="#FBBF24" stroke="#D97706" strokeWidth="2.8" />
      <circle cx="24" cy="30" r="3" fill="#92400E" />
      <rect x="22.5" y="31" width="3" height="5" rx="1.5" fill="#92400E" />
    </svg>
  );
}

export function PlayStoryIcon({ className = "h-8 w-8" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <circle cx="22" cy="22" r="20" fill="#FFFFFF" fillOpacity="0.26" />
      <path d="M17 13 L33 22 L17 31 Z" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function PlaneStoryIcon({ className = "h-10 w-10" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <circle cx="28" cy="28" r="25" fill="#FFF7ED" stroke="#FFFFFF" strokeWidth="3" />
      <path
        d="M11 30 L44 15 L35 39 L27 32 L19 37 L21 29 Z"
        fill="#F97316"
        stroke="#C2410C"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      <path d="M27 32 L44 15" stroke="#FED7AA" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function PassportStoryIcon({ className = "h-10 w-10" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 56 56" fill="none" aria-hidden="true">
      <circle cx="28" cy="28" r="25" fill="#EFF6FF" stroke="#FFFFFF" strokeWidth="3" />
      <rect x="15" y="11" width="26" height="34" rx="6" fill="#2563EB" stroke="#1E40AF" strokeWidth="2.5" />
      <circle cx="28" cy="26" r="7.5" fill="#38BDF8" stroke="#FBBF24" strokeWidth="2.5" />
      <path d="M22 26 H34 M28 19 V33" stroke="#FEF08A" strokeWidth="1.8" />
      <rect x="20" y="37" width="16" height="3" rx="1.5" fill="#FBBF24" />
    </svg>
  );
}

export function CompassStoryIcon({ className = "h-14 w-14" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="27" fill="#FEF3C7" stroke="#FFFFFF" strokeWidth="4" />
      <circle cx="32" cy="32" r="21" fill="#38BDF8" stroke="#0284C7" strokeWidth="3" />
      <polygon points="32,14 38,32 32,29 26,32" fill="#F97316" stroke="#FFFFFF" strokeWidth="2" strokeLinejoin="round" />
      <polygon points="32,50 26,32 32,35 38,32" fill="#FFFFFF" stroke="#0284C7" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="32" cy="32" r="4" fill="#FBBF24" stroke="#1E293B" strokeWidth="2" />
    </svg>
  );
}

export function QuizTargetStoryIcon({ className = "h-14 w-14" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="27" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="4" />
      <circle cx="32" cy="32" r="23" fill="#F97316" />
      <circle cx="32" cy="32" r="15" fill="#FFFFFF" />
      <circle cx="32" cy="32" r="8" fill="#FBBF24" stroke="#D97706" strokeWidth="2.5" />
      <path d="M44 12 L34 28" stroke="#2563EB" strokeWidth="4.5" strokeLinecap="round" />
      <polygon points="44,12 52,10 48,18" fill="#38BDF8" stroke="#1D4ED8" strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

export function MemoryCardsStoryIcon({ className = "h-14 w-14" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <rect x="8" y="14" width="30" height="38" rx="8" transform="rotate(-10 8 14)" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="3.5" />
      <rect x="26" y="12" width="30" height="38" rx="8" transform="rotate(8 26 12)" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="3.5" />
      <path d="M39 24 L41.5 29.5 L47.5 30.3 L43.2 34.4 L44.2 40.3 L39 37.5 L33.8 40.3 L34.8 34.4 L30.5 30.3 L36.5 29.5 Z" fill="#FFFFFF" />
    </svg>
  );
}

export function FlagBuilderStoryIcon({ className = "h-14 w-14" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="#F5F3FF" stroke="#FFFFFF" strokeWidth="3.5" />
      {/* Mini Flag Canvas */}
      <rect x="12" y="15" width="34" height="24" rx="5" fill="#FFFFFF" stroke="#6D28D9" strokeWidth="2.8" />
      <path d="M13.5 20 C13.5 17.5, 15 16.5, 17 16.5 H44.5 V27 H13.5 Z" fill="#EF4444" />
      <circle cx="29" cy="27" r="4.5" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="1.5" />
      {/* Colorful Paintbrush */}
      <path d="M35 45 L49 31 C51 29, 54 32, 52 34 L38 48 Z" fill="#F97316" stroke="#C2410C" strokeWidth="2.2" strokeLinejoin="round" />
      <path d="M32 48 C29 48, 27 51, 29 53 C32 55, 36 53, 38 48 L35 45 Z" fill="#38BDF8" stroke="#0284C7" strokeWidth="2.2" strokeLinejoin="round" />
      {/* Paint Dots */}
      <circle cx="17" cy="47" r="3.8" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="1.5" />
      <circle cx="25" cy="50" r="3.4" fill="#10B981" stroke="#FFFFFF" strokeWidth="1.5" />
    </svg>
  );
}

export function PuzzleStoryIcon({ className = "h-14 w-14" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <circle cx="32" cy="32" r="28" fill="#ECFEFF" stroke="#FFFFFF" strokeWidth="3.5" />
      {/* Top-Left Piece (Coral) */}
      <path
        d="M15 17 H30 V22 C33.5 22 33.5 28 30 28 V33 H25 C25 29.5 19 29.5 19 33 H15 Z"
        fill="#F97316"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Top-Right Piece (Sky Blue) */}
      <path
        d="M32 17 H49 V33 H43 C43 36.5 37 36.5 37 33 H32 V28 C35.5 28 35.5 22 32 22 Z"
        fill="#0EA5E9"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Bottom-Left Piece (Gold) */}
      <path
        d="M15 35 H19 C19 31.5 25 31.5 25 35 H30 V40 C26.5 40 26.5 46 30 46 V49 H15 Z"
        fill="#FBBF24"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      {/* Bottom-Right Piece (Mint, slightly popped out for playful puzzle feel) */}
      <path
        d="M34 36 H38 C38 39.5 44 39.5 44 36 H50 V50 H34 V47 C30.5 47 30.5 41 34 41 Z"
        fill="#10B981"
        stroke="#FFFFFF"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BulbStoryIcon({ className = "h-8 w-8" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 4 V8 M8 14 L11 17 M40 14 L37 17" stroke="#F59E0B" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M14 22 C14 16 18.5 11.5 24 11.5 C29.5 11.5 34 16 34 22 C34 26.2 31.4 29 29.5 32 H18.5 C16.6 29 14 26.2 14 22 Z" fill="#FDE047" stroke="#D97706" strokeWidth="2.8" strokeLinejoin="round" />
      <rect x="19" y="33" width="10" height="5" rx="2.5" fill="#94A3B8" stroke="#475569" strokeWidth="2" />
      <path d="M20 40 H28" stroke="#475569" strokeWidth="3" strokeLinecap="round" />
      <circle cx="21" cy="20" r="2.2" fill="#FFFFFF" />
    </svg>
  );
}

export function PinStoryIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 42 C24 42 38 29 38 19 C38 11.3 31.7 5 24 5 C16.3 5 10 11.3 10 19 C10 29 24 42 24 42 Z" fill="#F97316" stroke="#C2410C" strokeWidth="2.8" strokeLinejoin="round" />
      <circle cx="24" cy="19" r="6" fill="#FFFFFF" />
    </svg>
  );
}

export function TrophyStoryIcon({ className = "h-20 w-20" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 80 80" fill="none" aria-hidden="true">
      <circle cx="40" cy="40" r="36" fill="#FEF3C7" stroke="#FFFFFF" strokeWidth="4" />
      <path d="M24 22 H15 C15 32 19 37 26 37" stroke="#D97706" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M56 22 H65 C65 32 61 37 54 37" stroke="#D97706" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M24 18 H56 V34 C56 43 49 50 40 50 C31 50 24 43 24 34 Z" fill="#FBBF24" stroke="#D97706" strokeWidth="3.2" strokeLinejoin="round" />
      <rect x="35" y="50" width="10" height="10" fill="#F59E0B" stroke="#D97706" strokeWidth="2.8" />
      <rect x="26" y="59" width="28" height="8" rx="4" fill="#F97316" stroke="#C2410C" strokeWidth="2.8" />
      <path d="M40 25 L42.4 30.2 L48 31 L44 35 L45 40.5 L40 37.8 L35 40.5 L36 35 L32 31 L37.6 30.2 Z" fill="#FFFFFF" />
    </svg>
  );
}

export function ReplayStoryIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <circle cx="22" cy="22" r="20" fill="#FFFFFF" fillOpacity="0.22" />
      <path d="M31 22 A9 9 0 1 1 28 15" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" />
      <polygon points="30,10 31,18 23,17" fill="#FFFFFF" stroke="#FFFFFF" strokeWidth="1.5" strokeLinejoin="round" />
    </svg>
  );
}

export function SparkleStoryIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 5 L28 19 L42 23 L28 27 L24 41 L20 27 L6 23 L20 19 Z" fill="#FDE047" stroke="#D97706" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="38" cy="11" r="3.5" fill="#FFFFFF" />
    </svg>
  );
}

export function MedalStampStoryIcon({ className = "h-8 w-8" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M16 26 L12 43 L24 37 L36 43 L32 26" fill="#3B82F6" stroke="#1D4ED8" strokeWidth="2.5" strokeLinejoin="round" />
      <circle cx="24" cy="20" r="13" fill="#FBBF24" stroke="#D97706" strokeWidth="2.8" />
      <path d="M24 12 L26.5 17.2 L32 18 L28 21.8 L29 27.2 L24 24.5 L19 27.2 L20 21.8 L16 18 L21.5 17.2 Z" fill="#FFFFFF" />
    </svg>
  );
}

export function FlameStreakStoryIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M24 6 C32 14 38 22 38 30 C38 38 31.8 43 24 43 C16.2 43 10 38 10 30 C10 23 15 17 19 13 C18.5 18 21 20 22 20 C21 14 24 6 24 6 Z" fill="#F97316" stroke="#C2410C" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M24 23 C28 27 30 30 30 34 C30 37.5 27.3 40 24 40 C20.7 40 18 37.5 18 34 C18 30 20 27 24 23 Z" fill="#FDE047" />
    </svg>
  );
}

export function CheckBadgeStoryIcon({ className = "h-8 w-8" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="20" fill="#10B981" stroke="#047857" strokeWidth="3" />
      <path d="M15 24 L21 30 L34 17" stroke="#FFFFFF" strokeWidth="4.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseStoryIcon({ className = "h-8 w-8" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <circle cx="22" cy="22" r="19" fill="#FFE4E6" stroke="#F43F5E" strokeWidth="2.8" />
      <path d="M15 15 L29 29 M29 15 L15 29" stroke="#E11D48" strokeWidth="4.2" strokeLinecap="round" />
    </svg>
  );
}

export function TvDeviceStoryIcon({ className = "h-12 w-12" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 64 64" fill="none" aria-hidden="true">
      <path d="M22 10 L32 18 L42 10" stroke="#FBBF24" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="8" y="18" width="48" height="32" rx="9" fill="#38BDF8" stroke="#1D4ED8" strokeWidth="3.5" />
      <rect x="14" y="24" width="36" height="20" rx="5" fill="#EFF7FF" />
      <circle cx="27" cy="33" r="2.5" fill="#1E293B" />
      <circle cx="37" cy="33" r="2.5" fill="#1E293B" />
      <path d="M29 38 Q32 41 35 38" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
      <rect x="24" y="51" width="16" height="5" rx="2.5" fill="#1D4ED8" />
    </svg>
  );
}

export function ContinentStoryIcon({ slug, className = "h-7 w-7" }: IconProps & { slug: string }) {
  switch (slug) {
    case "asia":
      return (
        <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="20" y="6" width="8" height="5" rx="2" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
          <ellipse cx="24" cy="24" rx="14" ry="13" fill="#EF4444" stroke="#B91C1C" strokeWidth="2.6" />
          <path d="M24 11 V37 M16 13 C13 20 13 28 16 35 M32 13 C35 20 35 28 32 35" stroke="#FDE047" strokeWidth="2" />
          <rect x="20" y="37" width="8" height="5" rx="2" fill="#FBBF24" stroke="#D97706" strokeWidth="2" />
        </svg>
      );
    case "europe":
      return (
        <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <rect x="11" y="20" width="26" height="20" rx="4" fill="#A78BFA" stroke="#6D28D9" strokeWidth="2.6" />
          <rect x="10" y="14" width="7" height="10" rx="2" fill="#C4B5FD" stroke="#6D28D9" strokeWidth="2.2" />
          <rect x="31" y="14" width="7" height="10" rx="2" fill="#C4B5FD" stroke="#6D28D9" strokeWidth="2.2" />
          <polygon points="24,6 18,16 30,16" fill="#F472B6" stroke="#BE185D" strokeWidth="2.2" strokeLinejoin="round" />
          <rect x="20" y="29" width="8" height="11" rx="4" fill="#FDE047" stroke="#D97706" strokeWidth="2" />
        </svg>
      );
    case "north-america":
      return (
        <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="19" fill="#22D3EE" stroke="#0891B2" strokeWidth="2.6" />
          <path d="M24 10 L27.5 19 L37 19.8 L29.8 26 L32 35.5 L24 30.5 L16 35.5 L18.2 26 L11 19.8 L20.5 19 Z" fill="#FDE047" stroke="#D97706" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case "south-america":
      return (
        <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="34" cy="14" r="6" fill="#FBBF24" />
          <path d="M23 41 C23 33 24 27 25 22" stroke="#B45309" strokeWidth="5" strokeLinecap="round" />
          <path d="M25 21 C16 14 10 17 8 23 C14 22 19 23 25 21 Z" fill="#10B981" stroke="#047857" strokeWidth="2" strokeLinejoin="round" />
          <path d="M25 21 C34 15 40 18 41 24 C35 23 30 23 25 21 Z" fill="#34D399" stroke="#047857" strokeWidth="2" strokeLinejoin="round" />
          <path d="M25 21 C20 11 25 7 31 11 C28 14 27 17 25 21 Z" fill="#4ADE80" stroke="#047857" strokeWidth="2" strokeLinejoin="round" />
        </svg>
      );
    case "africa":
      return (
        <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="18" fill="#D97706" stroke="#92400E" strokeWidth="2.6" />
          <circle cx="24" cy="25" r="12" fill="#FBBF24" />
          <circle cx="19.5" cy="23.5" r="2" fill="#1E293B" />
          <circle cx="28.5" cy="23.5" r="2" fill="#1E293B" />
          <polygon points="24,26 21.5,29 26.5,29" fill="#92400E" />
          <path d="M21 31 Q24 33.5 27 31" stroke="#1E293B" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case "oceania":
      return (
        <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
          <circle cx="24" cy="24" r="19" fill="#F472B6" stroke="#BE185D" strokeWidth="2.6" />
          <circle cx="29" cy="17" r="5" fill="#FDE047" />
          <path d="M9 28 Q16 22 24 28 T39 28 V36 Q24 44 9 36 Z" fill="#38BDF8" stroke="#0284C7" strokeWidth="2" />
        </svg>
      );
    default:
      return <GlobeStoryIcon className={className} />;
  }
}

export function TrashStoryIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      {/* Lid handle & top */}
      <path
        d="M18 11 C18 8, 20 7, 24 7 C28 7, 30 8, 30 11"
        stroke="#BE123C"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      <rect
        x="9"
        y="11"
        width="30"
        height="6"
        rx="3"
        fill="#FB7185"
        stroke="#BE123C"
        strokeWidth="2.4"
      />
      {/* Plump bin body */}
      <path
        d="M13 17 H35 L33 38 C32.7 40.5, 30.8 42, 28.2 42 H19.8 C17.2 42, 15.3 40.5, 15 38 Z"
        fill="#FDA4AF"
        stroke="#BE123C"
        strokeWidth="2.6"
        strokeLinejoin="round"
      />
      {/* Rib lines */}
      <line x1="20" y1="23" x2="20.6" y2="36" stroke="#BE123C" strokeWidth="2.6" strokeLinecap="round" />
      <line x1="28" y1="23" x2="27.4" y2="36" stroke="#BE123C" strokeWidth="2.6" strokeLinecap="round" />
    </svg>
  );
}

export function GamepadStoryIcon({ className = "h-8 w-8" }: IconProps) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      {/* Cheerful rounded storybook gamepad */}
      <path
        d="M14 14 H34 C39.5 14 43 18.5 42.5 24.5 L41.5 32.5 C41 36.2 38.2 38.5 34.8 38.5 C32.3 38.5 30.4 37.1 29.2 34.8 L27.8 32 H20.2 L18.8 34.8 C17.6 37.1 15.7 38.5 13.2 38.5 C9.8 38.5 7 36.2 6.5 32.5 L5.5 24.5 C5 18.5 8.5 14 14 14 Z"
        fill="#A78BFA"
        stroke="#4C1D95"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      {/* Top shine */}
      <path
        d="M15 18 H33"
        stroke="#EDE9FE"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* D-Pad left */}
      <rect x="13" y="21.5" width="4" height="10" rx="1.6" fill="#FFFFFF" stroke="#4C1D95" strokeWidth="1.4" />
      <rect x="10" y="24.5" width="10" height="4" rx="1.6" fill="#FFFFFF" stroke="#4C1D95" strokeWidth="1.4" />
      {/* Action buttons right */}
      <circle cx="33.5" cy="23" r="2.7" fill="#FDE047" stroke="#4C1D95" strokeWidth="1.4" />
      <circle cx="37.2" cy="27" r="2.7" fill="#FB7185" stroke="#4C1D95" strokeWidth="1.4" />
      <circle cx="29.8" cy="27" r="2.7" fill="#34D399" stroke="#4C1D95" strokeWidth="1.4" />
      <circle cx="33.5" cy="30.8" r="2.7" fill="#38BDF8" stroke="#4C1D95" strokeWidth="1.4" />
      {/* Little sparkle star */}
      <path
        d="M24 5 L25.4 8.2 L28.8 9.2 L25.4 10.2 L24 13.4 L22.6 10.2 L19.2 9.2 L22.6 8.2 Z"
        fill="#FACC15"
        stroke="#B45309"
        strokeWidth="1.2"
        strokeLinejoin="round"
      />
    </svg>
  );
}
