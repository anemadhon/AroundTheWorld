"use client";

import React, { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  CompassStoryIcon,
  ContinentStoryIcon,
  GamepadStoryIcon,
  StarStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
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
  const { profile, profileModalOpen, starsModalOpen, openProfileModal } =
    useProfile();
  const mode = profile.audio_mode;

  const [continent, setContinent] = useState<ContinentSummary | null>(null);

  const handleBack = () => {
    audioManager.stopSpeech();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/tv/world");
    }
  };

  useTvSpatialNavigation({
    enabled: !profileModalOpen && !starsModalOpen,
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

  // Speak the selected continent name right after arriving from /tv/world (?greet=1)
  useEffect(() => {
    if (profileLoading || greetedRef.current) return;
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("greet") !== "1") return;

    greetedRef.current = true;
    window.history.replaceState(null, "", window.location.pathname);

    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    audioManager.speakBilingual(
      cName,
      profile.audio_mode,
      profile.ui_locale
    );
  }, [
    profileLoading,
    cName.id,
    cName.en,
    profile.gender,
    profile.age_years,
    profile.audio_mode,
    profile.ui_locale,
  ]);
  const pageTitle = bi(mode, cName.id, cName.en);
  const previewFlags = continent?.preview_iso2 ?? [];
  const totalFlags = continent?.total_flags ?? 0;
  const exploredCount = continent?.explored_count ?? 0;
  const minRequired = getMinExploreForChild(profile);
  const exploredPercent =
    totalFlags > 0 ? Math.round((exploredCount / totalFlags) * 100) : 0;

  const enterContinentGames = (activeChild = profile) => {
    audioManager.setVoiceProfile(activeChild.gender, activeChild.age_years);
    audioManager.playSfx("pop");
    router.push(`/tv/games/continent/${params.slug}`);
  };

  const handleOpenGames = () => {
    if (!profile.profile_completed) {
      openProfileModal((saved) => enterContinentGames(saved));
      return;
    }
    enterContinentGames(profile);
  };

  return (
    <TvSafeFrame showMobileTabs>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={
          <ContinentStoryIcon
            slug={params.slug}
            className="h-9 w-9 md:h-11 md:w-11"
          />
        }
        title={pageTitle}
        showParentLock={false}
      />

      <div className="flex flex-1 flex-col items-center justify-center gap-5 md:gap-7">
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
            {bi(mode, "Mau main apa hari ini?", "Choose a Mode!")}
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

        {/* 2 Big Kid-Friendly Action Cards: Explore (3D Map) & Interactive Games (Continent-scoped) */}
        <div className="grid w-full max-w-4xl grid-cols-1 gap-4 sm:grid-cols-2 md:gap-6">
          <TvFocusableButton
            defaultFocus
            onClick={() => {
              audioManager.playSfx("pop");
              router.push(`/tv/map/${params.slug}`);
            }}
            className="flex flex-row items-center gap-4 rounded-[28px] border-4 border-blue-300 bg-blue-600 p-6 text-left text-white shadow-xl md:flex-col md:items-center md:gap-3.5 md:rounded-[36px] md:p-9 md:text-center"
          >
            <CompassStoryIcon className="h-18 w-18 shrink-0 md:h-24 md:w-24" />
            <div>
              <div className="font-display text-2xl font-bold md:text-3xl lg:text-4xl">
                {primaryLang(mode, "Jelajah", "Explore")}
              </div>
              <div className="mt-1 text-sm font-bold text-blue-100 md:text-lg lg:text-xl">
                {bi(
                  mode,
                  `Peta 3D & cerita bendera ${cName.id}`,
                  `3D Map & flag stories in ${cName.en}`
                )}
              </div>
            </div>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={handleOpenGames}
            className="flex flex-row items-center gap-4 rounded-[28px] border-4 border-violet-300 bg-violet-600 p-6 text-left text-white shadow-xl md:flex-col md:items-center md:gap-3.5 md:rounded-[36px] md:p-9 md:text-center"
          >
            <GamepadStoryIcon className="h-18 w-18 shrink-0 md:h-24 md:w-24" />
            <div>
              <div className="font-display text-2xl font-bold md:text-3xl lg:text-4xl">
                {primaryLang(mode, "Game Interaktif", "Interactive Games")}
              </div>
              <div className="mt-1 text-sm font-bold text-violet-100 md:text-lg lg:text-xl">
                {exploredCount >= minRequired
                  ? primaryLang(
                      mode,
                      `4 game seru khusus ${cName.id} • Siap Main!`,
                      `4 fun ${cName.en} games • Ready!`
                    )
                  : primaryLang(
                      mode,
                      `Jelajahi min. ${minRequired} negara ${cName.id} (${exploredCount}/${minRequired})`,
                      `Explore ${minRequired}+ ${cName.en} flags (${exploredCount}/${minRequired})`
                    )}
              </div>
            </div>
          </TvFocusableButton>
        </div>
      </div>
    </TvSafeFrame>
  );
}
