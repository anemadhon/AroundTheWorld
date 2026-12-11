"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  CompassStoryIcon,
  ContinentStoryIcon,
  MemoryCardsStoryIcon,
  PinStoryIcon,
  QuizTargetStoryIcon,
  StarStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang } from "@/lib/i18n";
import type { ContinentSummary, LevelSummary } from "@/types/api";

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
  const [subregions, setSubregions] = useState<LevelSummary[]>([]);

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
      .getContinents()
      .then((list) => {
        const found = list.find((c) => c.slug === params.slug) || null;
        setContinent(found);
      })
      .catch(() => {});
    api
      .getContinentLevels(params.slug)
      .then(setSubregions)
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
  const exploredPercent =
    totalFlags > 0 ? Math.round((exploredCount / totalFlags) * 100) : 0;

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<ContinentStoryIcon slug={params.slug} className="h-11 w-11" />}
        title={pageTitle}
        showParentLock={false}
      />

      <div className="flex flex-1 flex-col items-center justify-center gap-6">
        {/* Progress & Subregions Pill Summary */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <span className="flex items-center gap-2 rounded-full border-[3px] border-blue-400 bg-white px-5 py-1.5 text-lg font-extrabold text-blue-700 shadow-sm">
              <CompassStoryIcon className="h-6 w-6" />
              <span>
                {primaryLang(mode, "Dijelajahi", "Explored")}: {exploredCount} /{" "}
                {totalFlags} ({exploredPercent}%)
              </span>
            </span>
            <span className="flex items-center gap-2 rounded-full border-[3px] border-amber-400 bg-white px-5 py-1.5 text-lg font-extrabold text-slate-800 shadow-sm">
              <StarStoryIcon className="h-6 w-6" />
              <span>
                {continent?.mastered_count ?? 0} / {totalFlags}{" "}
                {primaryLang(mode, "Bendera Dikuasai", "Flags Mastered")}
              </span>
            </span>
            {subregions.length > 0 && (
              <TvFocusableButton
                onClick={() => router.push(`/tv/map/${params.slug}`)}
                className="flex items-center gap-2 rounded-full border-[3px] border-blue-500 bg-[#EFF7FF] px-5 py-1.5 text-lg font-extrabold text-blue-700 shadow-sm"
              >
                <PinStoryIcon className="h-6 w-6 shrink-0" />
                <span>
                  {subregions.length}{" "}
                  {primaryLang(mode, "Sub-Wilayah", "Subregions")} •{" "}
                  {primaryLang(mode, "Peta 3D →", "3D Map →")}
                </span>
              </TvFocusableButton>
            )}
          </div>

          <h2 className="font-display text-4xl font-bold text-slate-800 lg:text-5xl">
            {bi(mode, "Mau main apa hari ini?", "Choose a Game Mode!")}
          </h2>
        </div>

        {/* Preview Flags Strip */}
        {previewFlags.length > 0 && (
          <div className="flex items-center justify-center gap-5">
            {previewFlags.map((iso) => (
              <FlagDisplay
                key={iso}
                iso2={iso}
                alt={iso}
                className="h-20 w-28 lg:h-24 lg:w-36"
              />
            ))}
          </div>
        )}

        {/* 3 Direct Big Mode Cards (1 Click to Play!) */}
        <div className="grid w-full max-w-6xl grid-cols-3 gap-7">
          <TvFocusableButton
            defaultFocus
            onClick={() => router.push(`/tv/explore/continent/${params.slug}`)}
            className="flex flex-col items-center gap-3 rounded-[36px] bg-blue-600 p-8 text-center text-white shadow-lg"
          >
            <CompassStoryIcon className="h-20 w-20" />
            <div className="font-display text-3xl font-bold lg:text-4xl">
              {primaryLang(mode, "Jelajah", "Explore")}
            </div>
            <div className="text-lg font-bold text-blue-100 lg:text-xl">
              {bi(mode, "Belajar per Sub-Wilayah", "Learn by Subregion")}
            </div>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={() => router.push(`/tv/quiz/continent/${params.slug}`)}
            className="flex flex-col items-center gap-3 rounded-[36px] bg-orange-500 p-8 text-center text-white shadow-lg"
          >
            <QuizTargetStoryIcon className="h-20 w-20" />
            <div className="font-display text-3xl font-bold lg:text-4xl">
              {primaryLang(mode, "Tebak Bendera", "Guess the Flag")}
            </div>
            <div className="text-lg font-bold text-orange-100 lg:text-xl">
              {exploredCount > 0
                ? primaryLang(
                    mode,
                    `Dari ${exploredCount} negara yang dijelajahi`,
                    `From ${exploredCount} explored flags`
                  )
                : bi(mode, "Jelajahi bendera dulu ya!", "Explore flags first!")}
            </div>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={() => router.push(`/tv/memory/continent/${params.slug}`)}
            className="flex flex-col items-center gap-3 rounded-[36px] bg-emerald-500 p-8 text-center text-white shadow-lg"
          >
            <MemoryCardsStoryIcon className="h-20 w-20" />
            <div className="font-display text-3xl font-bold lg:text-4xl">
              {primaryLang(mode, "Kartu Memori", "Memory Match")}
            </div>
            <div className="text-lg font-bold text-emerald-100 lg:text-xl">
              {exploredCount >= 2
                ? primaryLang(
                    mode,
                    `Dari ${exploredCount} negara • +1 Bintang`,
                    `From ${exploredCount} flags • +1 Star`
                  )
                : bi(mode, "Jelajahi min. 2 bendera", "Explore 2+ flags first")}
            </div>
          </TvFocusableButton>
        </div>
      </div>
    </TvSafeFrame>
  );
}
