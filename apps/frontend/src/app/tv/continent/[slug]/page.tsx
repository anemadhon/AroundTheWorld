"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  CompassStoryIcon,
  ContinentStoryIcon,
  FlagBuilderStoryIcon,
  MemoryCardsStoryIcon,
  PuzzleStoryIcon,
  QuizTargetStoryIcon,
  StarStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { useProfile } from "@/context/ProfileContext";
import { getMinExploreForChild } from "@/lib/gameRules";
import { bi, primaryLang } from "@/lib/i18n";
import type { ContinentSummary } from "@/types/api";

const CONTINENT_NAMES: Record<string, { id: string; en: string }> = {
  asia: { id: "Asia", en: "Asia" },
  europe: { id: "Eropa", en: "Europe" },
  "north-america": { id: "Amerika Utara", en: "North America" },
  "south-america": { id: "Amerika Selatan", en: "South America" },
  africa: { id: "Afrika", en: "Africa" },
  oceania: { id: "Oseania", en: "Oceania" },
};

export default function ContinentModeHubPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { profile } = useProfile();
  const mode = profile.audio_mode;

  const [continent, setContinent] = useState<ContinentSummary | null>(null);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/tv/world");
    }
  };

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  useEffect(() => {
    if (!params.slug) return;
    api
      .getContinents(profile.id)
      .then((list) => {
        const found = list.find((c) => c.slug === params.slug) || null;
        setContinent(found);
      })
      .catch(() => {});
  }, [params.slug, profile.id]);

  const cName = CONTINENT_NAMES[params.slug] || {
    id: params.slug,
    en: params.slug,
  };
  const pageTitle = bi(mode, cName.id, cName.en);
  const previewFlags = continent?.preview_iso2 ?? [];
  const totalFlags = continent?.total_flags ?? 0;
  const exploredCount = continent?.explored_count ?? 0;
  const minRequired = getMinExploreForChild(profile);
  const exploredPercent =
    totalFlags > 0 ? Math.round((exploredCount / totalFlags) * 100) : 0;

  return (
    <TvSafeFrame showMobileTabs>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<ContinentStoryIcon slug={params.slug} className="h-9 w-9 md:h-11 md:w-11" />}
        title={pageTitle}
        showParentLock={false}
      />

      <div className="flex flex-1 flex-col items-center justify-center gap-4 md:gap-6">
        {/* Progress & Subregions Pill Summary */}
        <div className="flex flex-col items-center gap-2.5 text-center md:gap-3">
          <div className="flex flex-wrap items-center justify-center gap-2 md:gap-3">
            <span className="flex items-center gap-1.5 rounded-full border-2 border-blue-400 bg-white px-3.5 py-1 text-xs font-extrabold text-blue-700 shadow-sm md:gap-2 md:border-[3px] md:px-5 md:py-1.5 md:text-lg">
              <CompassStoryIcon className="h-4 w-4 md:h-6 md:w-6" />
              <span>
                {primaryLang(mode, "Dijelajahi", "Explored")}: {exploredCount} /{" "}
                {totalFlags} ({exploredPercent}%)
              </span>
            </span>
            <span className="flex items-center gap-1.5 rounded-full border-2 border-amber-400 bg-white px-3.5 py-1 text-xs font-extrabold text-slate-800 shadow-sm md:gap-2 md:border-[3px] md:px-5 md:py-1.5 md:text-lg">
              <StarStoryIcon className="h-4 w-4 md:h-6 md:w-6" />
              <span>
                {continent?.mastered_count ?? 0} / {totalFlags}{" "}
                {primaryLang(mode, "Dikuasai", "Mastered")}
              </span>
            </span>
          </div>

          <h2 className="font-display text-2xl font-bold text-slate-800 md:text-4xl lg:text-5xl">
            {bi(mode, "Mau main apa hari ini?", "Choose a Game Mode!")}
          </h2>
        </div>

        {/* Preview Flags Strip */}
        {previewFlags.length > 0 && (
          <div className="flex items-center justify-center gap-3 md:gap-5">
            {previewFlags.map((iso) => (
              <FlagDisplay
                key={iso}
                iso2={iso}
                alt={iso}
                className="h-14 w-20 md:h-20 md:w-28 lg:h-24 lg:w-36"
              />
            ))}
          </div>
        )}

        {/* 5 Direct Big Mode Cards: 3 core modes top row + 2 creative flag games bottom row on lg/TV */}
        <div className="grid w-full max-w-6xl grid-cols-1 gap-3.5 sm:grid-cols-2 md:gap-5 lg:grid-cols-6">
          <TvFocusableButton
            defaultFocus
            onClick={() => router.push(`/tv/map/${params.slug}`)}
            className="flex flex-row items-center gap-4 rounded-[26px] bg-blue-600 p-5 text-left text-white shadow-lg md:flex-col md:items-center md:gap-2.5 md:rounded-[32px] md:p-6 md:text-center lg:col-span-2"
          >
            <CompassStoryIcon className="h-16 w-16 shrink-0 md:h-18 md:w-18" />
            <div>
              <div className="font-display text-2xl font-bold md:text-2xl lg:text-3xl">
                {primaryLang(mode, "Jelajah", "Explore")}
              </div>
              <div className="text-sm font-bold text-blue-100 md:text-base lg:text-lg">
                {bi(mode, "Peta 3D per Sub-Wilayah", "3D Map by Subregion")}
              </div>
            </div>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={() => router.push(`/tv/quiz/continent/${params.slug}`)}
            className="flex flex-row items-center gap-4 rounded-[26px] bg-orange-500 p-5 text-left text-white shadow-lg md:flex-col md:items-center md:gap-2.5 md:rounded-[32px] md:p-6 md:text-center lg:col-span-2"
          >
            <QuizTargetStoryIcon className="h-16 w-16 shrink-0 md:h-18 md:w-18" />
            <div>
              <div className="font-display text-2xl font-bold md:text-2xl lg:text-3xl">
                {primaryLang(mode, "Tebak Bendera", "Guess the Flag")}
              </div>
              <div className="text-sm font-bold text-orange-100 md:text-base lg:text-lg">
                {exploredCount >= minRequired
                  ? primaryLang(
                      mode,
                      `Dari ${exploredCount} negara yang dijelajahi`,
                      `From ${exploredCount} explored flags`
                    )
                  : primaryLang(
                      mode,
                      `Jelajahi min. ${minRequired} negara (${exploredCount}/${minRequired})`,
                      `Explore ${minRequired}+ flags (${exploredCount}/${minRequired})`
                    )}
              </div>
            </div>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={() => router.push(`/tv/memory/continent/${params.slug}`)}
            className="flex flex-row items-center gap-4 rounded-[26px] bg-emerald-500 p-5 text-left text-white shadow-lg md:flex-col md:items-center md:gap-2.5 md:rounded-[32px] md:p-6 md:text-center lg:col-span-2"
          >
            <MemoryCardsStoryIcon className="h-16 w-16 shrink-0 md:h-18 md:w-18" />
            <div>
              <div className="font-display text-2xl font-bold md:text-2xl lg:text-3xl">
                {primaryLang(mode, "Kartu Memori", "Memory Match")}
              </div>
              <div className="text-sm font-bold text-emerald-100 md:text-base lg:text-lg">
                {exploredCount >= minRequired
                  ? primaryLang(
                      mode,
                      `Dari ${exploredCount} negara • +1 Bintang`,
                      `From ${exploredCount} flags • +1 Star`
                    )
                  : primaryLang(
                      mode,
                      `Jelajahi min. ${minRequired} negara (${exploredCount}/${minRequired})`,
                      `Explore ${minRequired}+ flags (${exploredCount}/${minRequired})`
                    )}
              </div>
            </div>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={() => router.push(`/tv/builder/continent/${params.slug}`)}
            className="flex flex-row items-center gap-4 rounded-[26px] bg-violet-600 p-5 text-left text-white shadow-lg md:rounded-[32px] md:p-6 lg:col-span-3"
          >
            <FlagBuilderStoryIcon className="h-16 w-16 shrink-0 md:h-20 md:w-20" />
            <div>
              <div className="font-display text-2xl font-bold md:text-2xl lg:text-3xl">
                {primaryLang(mode, "Susun Bendera", "Flag Builder")}
              </div>
              <div className="text-sm font-bold text-violet-100 md:text-base lg:text-lg">
                {primaryLang(
                  mode,
                  "Rakit warna & simbol • +2 Bintang",
                  "Build colors & symbols • +2 Stars"
                )}
              </div>
            </div>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={() => router.push(`/tv/puzzle/continent/${params.slug}`)}
            className="flex flex-row items-center gap-4 rounded-[26px] bg-cyan-600 p-5 text-left text-white shadow-lg sm:col-span-2 md:rounded-[32px] md:p-6 lg:col-span-3"
          >
            <PuzzleStoryIcon className="h-16 w-16 shrink-0 md:h-20 md:w-20" />
            <div>
              <div className="font-display text-2xl font-bold md:text-2xl lg:text-3xl">
                {primaryLang(mode, "Puzzle Bendera", "Flag Puzzle")}
              </div>
              <div className="text-sm font-bold text-cyan-100 md:text-base lg:text-lg">
                {primaryLang(
                  mode,
                  "Susun kepingan gambar asli • +2 Bintang",
                  "Solve jigsaw flag pieces • +2 Stars"
                )}
              </div>
            </div>
          </TvFocusableButton>
        </div>
      </div>
    </TvSafeFrame>
  );
}
