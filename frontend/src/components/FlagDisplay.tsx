"use client";

import React from "react";

interface FlagDisplayProps {
  iso2: string;
  alt: string;
  className?: string;
  waving?: boolean;
}

/**
 * Standardized Flag Frame with mandatory subtle border so flags with white edges
 * (Japan, Indonesia, Poland, Singapore, South Korea) never blend into the card.
 */
export function FlagDisplay({
  iso2,
  alt,
  className = "w-full aspect-[4/3]",
  waving = false,
}: FlagDisplayProps) {
  return (
    <div
      className={`overflow-hidden rounded-2xl border-[3px] border-slate-300/90 bg-white shadow-sm ${
        waving ? "animate-flag-wave" : ""
      } ${className}`}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`/flags/${iso2.toLowerCase()}.svg`}
        alt={alt}
        className="h-full w-full object-cover"
        draggable={false}
      />
    </div>
  );
}
