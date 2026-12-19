"use client";

import React from "react";
import { MobileBottomTabs } from "@/components/MobileBottomTabs";

interface TvSafeFrameProps {
  children: React.ReactNode;
  className?: string;
  /** Show floating 4-tab bottom navigation bar on Mobile Phone (< md). Defaults to false on focused gameplay/map pages. */
  showMobileTabs?: boolean;
}

/**
 * Multi-Device Sky Storybook Frame:
 * - Mobile Phone (< 768px): Touch-first scrollable vertical container with optional bottom 4-tab bar.
 * - Tablet Landscape & Android TV (>= 768px): 16:9 / 4:3 overscan-safe container (px-[4vw] py-[3vh]).
 */
export function TvSafeFrame({
  children,
  className = "",
  showMobileTabs = false,
}: TvSafeFrameProps) {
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

      {/* Responsive main container: comfortable mobile padding + bottom tab clearance on < md, exact TV safe area on md+ */}
      <main
        className={`relative z-10 flex h-full w-full flex-col gap-3 overflow-y-auto px-4 pt-3 md:gap-[2vh] md:px-[4vw] md:py-[3vh] ${
          showMobileTabs ? "pb-24 md:pb-[3vh]" : "pb-4 md:pb-[3vh]"
        } ${className}`}
      >
        {children}
      </main>

      {showMobileTabs && <MobileBottomTabs />}
    </div>
  );
}
