import React from "react";

export function GlobeMascot({ className = "h-44 w-52" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 260 220"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Maskot Globe AroundTheWorld"
    >
      <circle cx="130" cy="118" r="88" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="8" />
      <path
        d="M72 92 C92 72, 128 74, 136 96 C144 118, 114 134, 96 128 C78 122, 62 108, 72 92 Z"
        fill="#4ADE80"
      />
      <path
        d="M148 112 C168 104, 194 114, 198 134 C202 154, 178 176, 158 170 C142 164, 136 124, 148 112 Z"
        fill="#4ADE80"
      />
      <path
        d="M104 156 C118 148, 136 156, 136 174 C136 188, 112 192, 102 180 C94 170, 96 160, 104 156 Z"
        fill="#22C55E"
      />
      <circle cx="106" cy="116" r="7" fill="#1E293B" />
      <circle cx="154" cy="116" r="7" fill="#1E293B" />
      <circle cx="108" cy="114" r="2.2" fill="#FFFFFF" />
      <circle cx="156" cy="114" r="2.2" fill="#FFFFFF" />
      <circle cx="92" cy="128" r="8" fill="#FB7185" fillOpacity="0.6" />
      <circle cx="168" cy="128" r="8" fill="#FB7185" fillOpacity="0.6" />
      <path
        d="M116 134 Q130 148 144 134"
        stroke="#1E293B"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <g transform="translate(174, 18) rotate(-14)">
        <path
          d="M4 28 L58 12 L44 36 L62 46 L48 52 L28 40 L10 46 Z"
          fill="#F97316"
          stroke="#FFFFFF"
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
