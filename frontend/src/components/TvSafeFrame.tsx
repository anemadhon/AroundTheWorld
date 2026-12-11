"use client";

import React from "react";

interface TvSafeFrameProps {
  children: React.ReactNode;
  className?: string;
}

/**
 * 16:9 Android TV 30-inch Safe Frame with 5% overscan margin (px-[5vw] py-[4.5vh])
 * and Sky Storybook decorative clouds & warm sun backdrop.
 */
export function TvSafeFrame({ children, className = "" }: TvSafeFrameProps) {
  return (
    <div className="relative h-[100dvh] w-screen overflow-hidden bg-gradient-to-b from-[#CBE7FF] via-[#E8F7FF] to-[#FFFBF2]">
      {/* Subtle Sky Storybook Sun & Clouds */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1920 1080"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
      >
        <circle cx="1760" cy="140" r="110" fill="#FDE68A" fillOpacity="0.48" />
        <circle cx="1760" cy="140" r="72" fill="#FBBF24" fillOpacity="0.35" />
        <ellipse cx="220" cy="190" rx="180" ry="62" fill="#FFFFFF" fillOpacity="0.65" />
        <ellipse cx="320" cy="170" rx="110" ry="52" fill="#FFFFFF" fillOpacity="0.65" />
        <ellipse cx="1520" cy="960" rx="260" ry="80" fill="#FFFFFF" fillOpacity="0.55" />
        <ellipse cx="380" cy="1010" rx="300" ry="85" fill="#FFFFFF" fillOpacity="0.55" />
      </svg>

      {/* Overscan-safe TV container with graceful scroll fallback if a TV browser toolbar steals height */}
      <main
        className={`relative z-10 flex h-full w-full flex-col gap-[2vh] overflow-y-auto px-[4vw] py-[3vh] ${className}`}
      >
        {children}
      </main>
    </div>
  );
}
