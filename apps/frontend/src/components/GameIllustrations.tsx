"use client";

import React from "react";

interface IllustrationProps {
  className?: string;
}

/**
 * Custom Sky Storybook SVG illustrations for each interactive game card
 * inside the Interactive Games Hub (/tv/games).
 * Designed to be immediately recognizable to preschool children (ages 3–7)
 * even before reading the text label.
 */
export function GuessFlagIllustration({
  className = "h-28 w-full",
}: IllustrationProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 148"
      fill="none"
      aria-hidden="true"
    >
      {/* Warm sunburst backdrop */}
      <circle cx="160" cy="76" r="64" fill="#FED7AA" opacity="0.55" />
      <circle cx="160" cy="76" r="46" fill="#FDBA74" opacity="0.45" />

      {/* Left mini flag card: Indonesia */}
      <g transform="translate(24 40) rotate(-7 42 28)">
        <rect
          width="84"
          height="58"
          rx="12"
          fill="#FFFFFF"
          stroke="#FB923C"
          strokeWidth="3.5"
        />
        <clipPath id="gfi-id-clip">
          <rect x="6" y="6" width="72" height="46" rx="7" />
        </clipPath>
        <g clipPath="url(#gfi-id-clip)">
          <rect x="6" y="6" width="72" height="23" fill="#DC2626" />
          <rect x="6" y="29" width="72" height="23" fill="#FFFFFF" />
        </g>
        <rect
          x="6"
          y="6"
          width="72"
          height="46"
          rx="7"
          stroke="#E2E8F0"
          strokeWidth="1.5"
        />
      </g>

      {/* Right mini flag card: Brazil */}
      <g transform="translate(212 40) rotate(7 42 28)">
        <rect
          width="84"
          height="58"
          rx="12"
          fill="#FFFFFF"
          stroke="#FB923C"
          strokeWidth="3.5"
        />
        <clipPath id="gfi-br-clip">
          <rect x="6" y="6" width="72" height="46" rx="7" />
        </clipPath>
        <g clipPath="url(#gfi-br-clip)">
          <rect x="6" y="6" width="72" height="46" fill="#16A34A" />
          <polygon points="42,12 72,29 42,46 12,29" fill="#FACC15" />
          <circle cx="42" cy="29" r="10.5" fill="#1D4ED8" />
        </g>
      </g>

      {/* Center hero flag card: Japan with golden focus ring */}
      <g transform="translate(110 22)">
        <rect
          width="100"
          height="68"
          rx="15"
          fill="#FFFFFF"
          stroke="#F59E0B"
          strokeWidth="4.5"
        />
        <rect
          x="8"
          y="8"
          width="84"
          height="52"
          rx="8"
          fill="#FFFFFF"
          stroke="#E2E8F0"
          strokeWidth="1.5"
        />
        <circle cx="50" cy="34" r="15" fill="#DC2626" />
        {/* Floating check star */}
        <circle
          cx="92"
          cy="10"
          r="13"
          fill="#FACC15"
          stroke="#FFFFFF"
          strokeWidth="3"
        />
        <path
          d="M92 3.5 L93.9 7.8 L98.6 8.3 L95 11.4 L96.1 16 L92 13.5 L87.9 16 L89 11.4 L85.4 8.3 L90.1 7.8 Z"
          fill="#FFFFFF"
        />
      </g>

      {/* Cheerful audio prompt badge at bottom center */}
      <g transform="translate(132 98)">
        <rect
          width="56"
          height="36"
          rx="18"
          fill="#EA580C"
          stroke="#FFFFFF"
          strokeWidth="3.5"
        />
        <path
          d="M17 14 H21 L27 10 V26 L21 22 H17 Z"
          fill="#FFFFFF"
          strokeLinejoin="round"
        />
        <path
          d="M32 13.5 C34.5 16 34.5 20 32 22.5"
          stroke="#FEF08A"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
        <path
          d="M36.5 10.5 C40.5 14.5 40.5 21.5 36.5 25.5"
          stroke="#FEF08A"
          strokeWidth="2.8"
          strokeLinecap="round"
        />
      </g>

      {/* Sparkles */}
      <path
        d="M92 22 L94 27 L99 29 L94 31 L92 36 L90 31 L85 29 L90 27 Z"
        fill="#FACC15"
      />
      <path
        d="M232 108 L234 112 L238 114 L234 116 L232 120 L230 116 L226 114 L230 112 Z"
        fill="#FB923C"
      />
    </svg>
  );
}

export function MemoryMatchIllustration({
  className = "h-28 w-full",
}: IllustrationProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 148"
      fill="none"
      aria-hidden="true"
    >
      {/* Mint glow backdrop */}
      <circle cx="160" cy="76" r="64" fill="#A7F3D0" opacity="0.55" />
      <circle cx="160" cy="76" r="44" fill="#6EE7B7" opacity="0.4" />

      {/* Card 1: Face-up Matched Indonesia */}
      <g transform="translate(26 30) rotate(-5 30 44)">
        <rect
          width="60"
          height="86"
          rx="14"
          fill="#FFFFFF"
          stroke="#10B981"
          strokeWidth="4"
        />
        <rect x="9" y="21" width="42" height="15" rx="3" fill="#DC2626" />
        <rect
          x="9"
          y="36"
          width="42"
          height="15"
          rx="3"
          fill="#F8FAFC"
          stroke="#E2E8F0"
          strokeWidth="1.2"
        />
        <circle cx="30" cy="68" r="7" fill="#10B981" />
        <path
          d="M26.8 68 L29.1 70.3 L33.4 65.8"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Card 2: Face-down sky blue starry card */}
      <g transform="translate(96 38) rotate(3 30 44)">
        <rect
          width="60"
          height="86"
          rx="14"
          fill="#2563EB"
          stroke="#FFFFFF"
          strokeWidth="4"
        />
        <rect
          x="7"
          y="7"
          width="46"
          height="72"
          rx="9"
          fill="#3B82F6"
          stroke="#93C5FD"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <path
          d="M30 28 L33.4 36.2 L42.2 37 L35.5 42.8 L37.6 51.4 L30 46.8 L22.4 51.4 L24.5 42.8 L17.8 37 L26.6 36.2 Z"
          fill="#FDE047"
        />
      </g>

      {/* Card 3: Face-up Matched Indonesia (pair!) */}
      <g transform="translate(166 26) rotate(-3 30 44)">
        <rect
          width="60"
          height="86"
          rx="14"
          fill="#FFFFFF"
          stroke="#10B981"
          strokeWidth="4"
        />
        <rect x="9" y="21" width="42" height="15" rx="3" fill="#DC2626" />
        <rect
          x="9"
          y="36"
          width="42"
          height="15"
          rx="3"
          fill="#F8FAFC"
          stroke="#E2E8F0"
          strokeWidth="1.2"
        />
        <circle cx="30" cy="68" r="7" fill="#10B981" />
        <path
          d="M26.8 68 L29.1 70.3 L33.4 65.8"
          stroke="#FFFFFF"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>

      {/* Card 4: Face-down indigo starry card */}
      <g transform="translate(236 36) rotate(5 30 44)">
        <rect
          width="60"
          height="86"
          rx="14"
          fill="#0D9488"
          stroke="#FFFFFF"
          strokeWidth="4"
        />
        <rect
          x="7"
          y="7"
          width="46"
          height="72"
          rx="9"
          fill="#14B8A6"
          stroke="#99F6E4"
          strokeWidth="2"
          strokeDasharray="5 4"
        />
        <path
          d="M30 28 L33.4 36.2 L42.2 37 L35.5 42.8 L37.6 51.4 L30 46.8 L22.4 51.4 L24.5 42.8 L17.8 37 L26.6 36.2 Z"
          fill="#FDE047"
        />
      </g>

      {/* Connecting celebration arc between Card 1 and Card 3 */}
      <path
        d="M56 24 Q126 2 196 20"
        stroke="#F59E0B"
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeDasharray="6 6"
      />
      <path
        d="M126 5 L129 12 L136 14 L129 16 L126 23 L123 16 L116 14 L123 12 Z"
        fill="#FACC15"
      />
    </svg>
  );
}

export function FlagBuilderIllustration({
  className = "h-28 w-full",
}: IllustrationProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 148"
      fill="none"
      aria-hidden="true"
    >
      {/* Lavender glow backdrop */}
      <circle cx="160" cy="76" r="64" fill="#DDD6FE" opacity="0.6" />
      <circle cx="160" cy="76" r="44" fill="#C4B5FD" opacity="0.45" />

      {/* Flag Canvas being colored */}
      <g transform="translate(40 24)">
        <rect
          width="156"
          height="100"
          rx="16"
          fill="#FFFFFF"
          stroke="#7C3AED"
          strokeWidth="4.5"
        />
        <clipPath id="fbi-canvas-clip">
          <rect x="9" y="9" width="138" height="82" rx="9" />
        </clipPath>
        <g clipPath="url(#fbi-canvas-clip)">
          <rect x="9" y="9" width="138" height="27.5" fill="#2563EB" />
          <rect x="9" y="36.5" width="138" height="27.5" fill="#FACC15" />
          {/* Bottom stripe waiting to be filled */}
          <rect x="9" y="64" width="138" height="27" fill="#F1F5F9" />
          <line
            x1="9"
            y1="64"
            x2="147"
            y2="64"
            stroke="#7C3AED"
            strokeWidth="2.5"
            strokeDasharray="6 4"
          />
        </g>
        {/* Center emblem sticker */}
        <path
          d="M78 38 L81.4 45.6 L89.6 46.5 L83.4 52 L85.2 60 L78 55.8 L70.8 60 L72.6 52 L66.4 46.5 L74.6 45.6 Z"
          fill="#DC2626"
          stroke="#FFFFFF"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </g>

      {/* Painter's palette on the right */}
      <g transform="translate(208 26)">
        <path
          d="M44 4 C72 4 92 24 92 50 C92 75 74 92 52 92 C41 92 37 83 41 75 C44 69 40 62 31 63 C14 64 2 52 2 37 C2 18 20 4 44 4 Z"
          fill="#FEF3C7"
          stroke="#D97706"
          strokeWidth="3.5"
        />
        <circle cx="28" cy="30" r="10.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="52" cy="22" r="10.5" fill="#2563EB" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="72" cy="40" r="10.5" fill="#16A34A" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="64" cy="68" r="10.5" fill="#FACC15" stroke="#FFFFFF" strokeWidth="2" />
        {/* Thumb hole */}
        <circle cx="24" cy="48" r="6" fill="#EDE9FE" stroke="#D97706" strokeWidth="2" />
      </g>

      {/* Paint brush sweeping onto canvas */}
      <g transform="translate(174 84) rotate(-28)">
        <rect x="0" y="7" width="42" height="11" rx="5.5" fill="#F59E0B" stroke="#92400E" strokeWidth="2.4" />
        <rect x="38" y="6" width="11" height="13" rx="2.5" fill="#CBD5E1" stroke="#475569" strokeWidth="2" />
        <path d="M49 6 C58 5 64 9 66 13 C62 19 55 20 49 19 Z" fill="#DC2626" stroke="#991B1B" strokeWidth="2" />
      </g>

      {/* Sparkle */}
      <path
        d="M32 22 L34.5 28 L40.5 30.5 L34.5 33 L32 39 L29.5 33 L23.5 30.5 L29.5 28 Z"
        fill="#A855F7"
      />
    </svg>
  );
}

export function FlagPuzzleIllustration({
  className = "h-28 w-full",
}: IllustrationProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 320 148"
      fill="none"
      aria-hidden="true"
    >
      {/* Cyan glow backdrop */}
      <circle cx="160" cy="76" r="64" fill="#A5F3FC" opacity="0.6" />
      <circle cx="160" cy="76" r="44" fill="#67E8F9" opacity="0.45" />

      {/* Board outline shadow */}
      <rect
        x="68"
        y="22"
        width="160"
        height="104"
        rx="16"
        fill="#ECFEFF"
        stroke="#0891B2"
        strokeWidth="3.5"
        strokeDasharray="7 5"
      />

      {/* Top-Left Jigsaw Piece (Red) */}
      <path
        d="M72 34 C72 28 76 24 82 24 H148 V44 C156 44 160 48 160 54 C160 60 156 64 148 64 V74 H118 C118 82 114 86 108 86 C102 86 98 82 98 74 H72 Z"
        fill="#DC2626"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinejoin="round"
      />

      {/* Top-Right Jigsaw Piece (Blue + Star) */}
      <path
        d="M148 24 H214 C220 24 224 28 224 34 V74 H196 C196 66 192 62 186 62 C180 62 176 66 176 74 H148 V64 C156 64 160 60 160 54 C160 48 156 44 148 44 Z"
        fill="#2563EB"
        stroke="#FFFFFF"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <path
        d="M188 36 L190.4 41.8 L196.6 42.3 L191.9 46.4 L193.3 52.4 L188 49.2 L182.7 52.4 L184.1 46.4 L179.4 42.3 L185.6 41.8 Z"
        fill="#FDE047"
      />

      {/* Bottom-Left Jigsaw Piece (White/Amber stripe) */}
      <path
        d="M72 74 H98 C98 82 102 86 108 86 C114 86 118 82 118 74 H148 V92 C140 92 136 96 136 102 C136 108 140 112 148 112 V122 H82 C76 122 72 118 72 112 Z"
        fill="#FFFFFF"
        stroke="#0891B2"
        strokeWidth="2.8"
        strokeLinejoin="round"
      />
      <circle cx="106" cy="103" r="9" fill="#16A34A" />

      {/* Bottom-Right Floating Jigsaw Piece snapping into place */}
      <g transform="translate(18 10) rotate(8 190 98)">
        <path
          d="M148 74 H176 C176 66 180 62 186 62 C192 62 196 66 196 74 H224 V112 C224 118 220 122 214 122 H148 V112 C140 112 136 108 136 102 C136 96 140 92 148 92 Z"
          fill="#FACC15"
          stroke="#0E7490"
          strokeWidth="3.5"
          strokeLinejoin="round"
        />
        <circle cx="186" cy="96" r="10" fill="#EA580C" />
      </g>

      {/* Snap motion sparkles */}
      <path
        d="M254 50 L256.5 56 L262.5 58.5 L256.5 61 L254 67 L251.5 61 L245.5 58.5 L251.5 56 Z"
        fill="#06B6D4"
      />
      <path
        d="M52 94 L54 99 L59 101 L54 103 L52 108 L50 103 L45 101 L50 99 Z"
        fill="#FACC15"
      />
    </svg>
  );
}
