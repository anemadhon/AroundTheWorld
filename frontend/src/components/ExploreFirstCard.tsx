"use client";

import React from "react";
import { BackArrowStoryIcon, CompassStoryIcon } from "@/components/StoryIcons";
import { TvFocusableButton } from "@/lib/tvNav";
import { bi } from "@/lib/i18n";
import type { AudioMode } from "@/types/api";

interface ExploreFirstCardProps {
  mode: AudioMode;
  title: string;
  description: string;
  onExplore: () => void;
  onBack: () => void;
}

/**
 * Unified, responsive empty-state card shared by Tebak Bendera (QuizEngine)
 * and Kartu Memori (Continent Memory Match) whenever the child needs to
 * explore flags on the 3D Map first.
 */
export function ExploreFirstCard({
  mode,
  title,
  description,
  onExplore,
  onBack,
}: ExploreFirstCardProps) {
  return (
    <div className="flex flex-1 items-center justify-center py-2">
      <div className="flex w-full max-w-2xl flex-col items-center gap-4 rounded-[28px] border-4 border-[#DBEAFE] bg-white p-6 text-center shadow-lg md:max-w-3xl md:gap-5 md:rounded-[36px] md:p-10">
        <CompassStoryIcon className="h-18 w-18 md:h-24 md:w-24" />
        <h2 className="font-display text-2xl font-bold leading-tight text-slate-800 sm:text-3xl md:text-4xl lg:text-5xl">
          {title}
        </h2>
        <p className="text-sm font-extrabold leading-relaxed text-slate-600 sm:text-base md:text-xl lg:text-2xl">
          {description}
        </p>
        <div className="mt-1 grid w-full grid-cols-1 gap-3 sm:grid-cols-2 md:mt-2 md:flex md:w-auto md:items-center md:justify-center md:gap-4">
          <TvFocusableButton
            defaultFocus
            onClick={onExplore}
            className="font-display flex w-full items-center justify-center gap-2.5 rounded-full bg-blue-600 px-6 py-3.5 text-lg font-bold text-white shadow-lg md:w-auto md:gap-3 md:px-9 md:py-4 md:text-2xl"
          >
            <CompassStoryIcon className="h-7 w-7 shrink-0 md:h-9 md:w-9" />
            <span>{bi(mode, "Mulai Jelajah", "Start Exploring")}</span>
          </TvFocusableButton>
          <TvFocusableButton
            onClick={onBack}
            className="font-display flex w-full items-center justify-center gap-2.5 rounded-full border-[3px] border-[#DBEAFE] bg-white px-6 py-3.5 text-lg font-bold text-slate-800 shadow-sm md:w-auto md:gap-3 md:px-8 md:py-4 md:text-2xl"
          >
            <BackArrowStoryIcon className="h-7 w-7 shrink-0 md:h-8 md:w-8" />
            <span>{bi(mode, "Kembali", "Back")}</span>
          </TvFocusableButton>
        </div>
      </div>
    </div>
  );
}
