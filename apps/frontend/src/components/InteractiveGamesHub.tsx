"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { ExploreFirstModal } from "@/components/ExploreFirstModal";
import {
  FlagBuilderIllustration,
  FlagPuzzleIllustration,
  GuessFlagIllustration,
  MemoryMatchIllustration,
} from "@/components/GameIllustrations";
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
import type { ChildProfile } from "@/types/api";

const CONTINENT_NAMES: Record<string, { id: string; en: string }> = {
  asia: { id: "Asia", en: "Asia" },
  europe: { id: "Eropa", en: "Europe" },
  "north-america": { id: "Amerika Utara", en: "North America" },
  "south-america": { id: "Amerika Selatan", en: "South America" },
  africa: { id: "Afrika", en: "Africa" },
  oceania: { id: "Oseania", en: "Oceania" },
};

interface GameCardItem {
  id: "quiz" | "memory" | "builder" | "puzzle";
  titleId: string;
  titleEn: string;
  descId: string;
  descEn: string;
  starsLabelId: string;
  starsLabelEn: string;
  href: string;
  borderClass: string;
  illusBgClass: string;
  badgeUnlockedClass: string;
  illustration: React.ReactNode;
}

interface InteractiveGamesHubProps {
  /** When set, scopes all 4 games & the minimum-explored rule strictly to this continent. */
  continentSlug?: string | null;
}

export function InteractiveGamesHub({
  continentSlug = null,
}: InteractiveGamesHubProps) {
  const router = useRouter();
  const {
    profile,
    loading: profileLoading,
    profileModalOpen,
    starsModalOpen,
    openProfileModal,
  } = useProfile();
  const mode = profile.audio_mode;
  const minRequired = getMinExploreForChild(profile);

  const continentInfo = continentSlug
    ? CONTINENT_NAMES[continentSlug] || { id: continentSlug, en: continentSlug }
    : null;

  const gameCards: GameCardItem[] = useMemo(() => {
    const scopeId = continentInfo ? `benua ${continentInfo.id}` : "seluruh dunia";
    const scopeEn = continentInfo ? `${continentInfo.en}` : "around the world";
    return [
      {
        id: "quiz",
        titleId: "Tebak Bendera",
        titleEn: "Guess the Flag",
        descId: `Dengarkan nama negara lalu pilih bendera ${scopeId}!`,
        descEn: `Listen to the country name and pick the flag from ${scopeEn}!`,
        starsLabelId: "+1 Bintang / soal",
        starsLabelEn: "+1 Star / question",
        href: continentSlug
          ? `/tv/quiz/continent/${continentSlug}`
          : "/tv/games/quiz",
        borderClass: "border-orange-300 hover:border-orange-400",
        illusBgClass:
          "bg-gradient-to-br from-orange-50 via-amber-50 to-orange-100/80",
        badgeUnlockedClass: "bg-orange-500 text-white",
        illustration: (
          <GuessFlagIllustration className="h-28 w-full md:h-32 lg:h-36" />
        ),
      },
      {
        id: "memory",
        titleId: "Kartu Memori",
        titleEn: "Memory Match",
        descId: `Buka kartu dan temukan pasangan bendera ${scopeId}!`,
        descEn: `Flip cards and match flag pairs from ${scopeEn}!`,
        starsLabelId: "+1 Bintang",
        starsLabelEn: "+1 Star",
        href: continentSlug
          ? `/tv/memory/continent/${continentSlug}`
          : "/tv/games/memory",
        borderClass: "border-emerald-300 hover:border-emerald-400",
        illusBgClass:
          "bg-gradient-to-br from-emerald-50 via-teal-50 to-emerald-100/80",
        badgeUnlockedClass: "bg-emerald-500 text-white",
        illustration: (
          <MemoryMatchIllustration className="h-28 w-full md:h-32 lg:h-36" />
        ),
      },
      {
        id: "builder",
        titleId: "Susun Bendera",
        titleEn: "Flag Builder",
        descId: `Rakit warna dan simbol bendera dari ${scopeId}!`,
        descEn: `Build flag colors and symbols from ${scopeEn}!`,
        starsLabelId: "+2 Bintang",
        starsLabelEn: "+2 Stars",
        href: continentSlug
          ? `/tv/builder/continent/${continentSlug}`
          : "/tv/builder",
        borderClass: "border-violet-300 hover:border-violet-400",
        illusBgClass:
          "bg-gradient-to-br from-violet-50 via-purple-50 to-violet-100/80",
        badgeUnlockedClass: "bg-violet-600 text-white",
        illustration: (
          <FlagBuilderIllustration className="h-28 w-full md:h-32 lg:h-36" />
        ),
      },
      {
        id: "puzzle",
        titleId: "Puzzle Bendera",
        titleEn: "Flag Puzzle",
        descId: `Susun kepingan jigsaw gambar asli bendera ${scopeId}!`,
        descEn: `Solve jigsaw pieces of real flags from ${scopeEn}!`,
        starsLabelId: "+2 Bintang",
        starsLabelEn: "+2 Stars",
        href: continentSlug
          ? `/tv/puzzle/continent/${continentSlug}`
          : "/tv/puzzle",
        borderClass: "border-cyan-300 hover:border-cyan-400",
        illusBgClass:
          "bg-gradient-to-br from-cyan-50 via-sky-50 to-cyan-100/80",
        badgeUnlockedClass: "bg-cyan-600 text-white",
        illustration: (
          <FlagPuzzleIllustration className="h-28 w-full md:h-32 lg:h-36" />
        ),
      },
    ];
  }, [continentSlug, continentInfo]);

  const [exploredCount, setExploredCount] = useState<number>(0);
  const [countsLoaded, setCountsLoaded] = useState(false);
  const [lockedGame, setLockedGame] = useState<GameCardItem | null>(null);

  const exploreHref = continentSlug ? `/tv/map/${continentSlug}` : "/tv/world";
  const fallbackBack = continentSlug ? `/tv/continent/${continentSlug}` : "/tv";

  const handleBack = useCallback(() => {
    audioManager.stopSpeech();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(fallbackBack);
    }
  }, [router, fallbackBack]);

  useTvSpatialNavigation({
    enabled: !profileModalOpen && !starsModalOpen && !lockedGame,
    onBack: handleBack,
  });

  const fetchExploredCount = useCallback(
    async (childId: string) => {
      const continents = await api.getContinents(childId);
      const count = continentSlug
        ? continents.find((c) => c.slug === continentSlug)?.explored_count ?? 0
        : continents.reduce((acc, c) => acc + (c.explored_count || 0), 0);
      setExploredCount(count);
      setCountsLoaded(true);
      return count;
    },
    [continentSlug]
  );

  useEffect(() => {
    if (profileLoading) return;
    fetchExploredCount(profile.id).catch(() => {
      setExploredCount(0);
      setCountsLoaded(true);
    });
  }, [profile.id, profileLoading, fetchExploredCount]);

  // Speak hub greeting right after arriving from Home (?greet=1)
  useEffect(() => {
    if (profileLoading || greetedRef.current) return;
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("greet") !== "1") return;

    greetedRef.current = true;
    window.history.replaceState(null, "", window.location.pathname);

    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    audioManager.speakBilingual(
      {
        id: "Yuk pilih game interaktif yang seru!",
        en: "Let's pick a fun interactive game!",
      },
      profile.audio_mode,
      profile.ui_locale
    );
  }, [
    profileLoading,
    profile.gender,
    profile.age_years,
    profile.audio_mode,
    profile.ui_locale,
  ]);

  // Pre-warm short intro voices for all 4 interactive games so they play 0ms on entry
  useEffect(() => {
    if (profileLoading) return;
    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    for (const g of gameCards) {
      audioManager.prefetchBilingual(
        { id: `Yuk main game ${g.titleId}!`, en: `Let's play ${g.titleEn}!` },
        profile.audio_mode,
        profile.ui_locale
      );
    }
  }, [
    profileLoading,
    profile.gender,
    profile.age_years,
    profile.audio_mode,
    profile.ui_locale,
    gameCards,
  ]);

  const launchOrGateGame = useCallback(
    async (game: GameCardItem, activeChild: ChildProfile) => {
      audioManager.setVoiceProfile(activeChild.gender, activeChild.age_years);
      const required = getMinExploreForChild(activeChild);
      let explored = exploredCount;
      if (!countsLoaded || activeChild.id !== profile.id) {
        try {
          explored = await fetchExploredCount(activeChild.id);
        } catch {
          explored = 0;
        }
      }

      if (explored < required) {
        setLockedGame(game);
        return;
      }

      audioManager.stopSpeech();
      audioManager.playSfx("pop");
      // Navigate immediately (0ms), then each game engine plays its intro voice smoothly
      router.push(game.href);
    },
    [countsLoaded, exploredCount, fetchExploredCount, profile.id, router]
  );

  const handleSelectGame = (game: GameCardItem) => {
    if (!profile.profile_completed) {
      audioManager.playSfx("pop");
      openProfileModal((saved) => {
        launchOrGateGame(game, saved).catch(() => {});
      });
      return;
    }
    launchOrGateGame(game, profile).catch(() => {});
  };

  const isUnlocked = countsLoaded && exploredCount >= minRequired;
  const hudTitle = continentInfo
    ? bi(
        mode,
        `Game ${continentInfo.id}`,
        `${continentInfo.en} Games`
      )
    : bi(mode, "Game Interaktif", "Interactive Games");

  return (
    <TvSafeFrame showMobileTabs>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={
          continentSlug ? (
            <ContinentStoryIcon
              slug={continentSlug}
              className="h-9 w-9 md:h-11 md:w-11"
            />
          ) : (
            <GamepadStoryIcon className="h-9 w-9 md:h-11 md:w-11" />
          )
        }
        title={hudTitle}
        showProfile
        showParentLock={false}
      />

      <div className="flex flex-1 flex-col items-center justify-center gap-4 pb-2 md:gap-5">
        {/* Progress & Age Rule Banner */}
        <div className="flex flex-col items-center gap-2 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2 md:gap-3">
            <span
              className={`flex items-center gap-1.5 rounded-full border-2 bg-white px-3.5 py-1 text-xs font-extrabold shadow-sm md:gap-2 md:border-[3px] md:px-5 md:py-1.5 md:text-base lg:text-lg ${
                isUnlocked
                  ? "border-emerald-400 text-emerald-700"
                  : "border-blue-400 text-blue-700"
              }`}
            >
              <CompassStoryIcon className="h-4 w-4 md:h-6 md:w-6" />
              <span>
                {continentInfo
                  ? primaryLang(
                      mode,
                      `Dijelajahi di ${continentInfo.id}`,
                      `Explored in ${continentInfo.en}`
                    )
                  : primaryLang(
                      mode,
                      "Dijelajahi (Semua Benua)",
                      "Explored (All Continents)"
                    )}
                : {countsLoaded ? exploredCount : "…"} / {minRequired}{" "}
                {primaryLang(
                  mode,
                  `(Usia ${profile.age_years} thn)`,
                  `(Age ${profile.age_years})`
                )}
              </span>
            </span>

            {countsLoaded && !isUnlocked && (
              <TvFocusableButton
                onClick={() => {
                  audioManager.playSfx("pop");
                  router.push(exploreHref);
                }}
                className="flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-1 text-xs font-extrabold text-white shadow-sm md:px-5 md:py-1.5 md:text-base"
              >
                <CompassStoryIcon className="h-4 w-4 md:h-5 md:w-5" />
                <span>
                  {continentInfo
                    ? primaryLang(
                        mode,
                        `Jelajah Peta ${continentInfo.id}`,
                        `Explore ${continentInfo.en} Map`
                      )
                    : primaryLang(mode, "Jelajah Peta Dulu", "Explore Map First")}
                </span>
              </TvFocusableButton>
            )}
          </div>

          <h2 className="font-display text-xl font-bold text-slate-800 sm:text-2xl md:text-3xl lg:text-4xl">
            {continentInfo
              ? bi(
                  mode,
                  `Pilih Game Seru di ${continentInfo.id}!`,
                  `Pick a Fun ${continentInfo.en} Game!`
                )
              : bi(mode, "Pilih Permainan Seru!", "Pick a Fun Game!")}
          </h2>
        </div>

        {/* 4 Illustrated Interactive Game Cards */}
        <div className="grid w-full max-w-6xl grid-cols-1 gap-3.5 sm:grid-cols-2 md:gap-5">
          {gameCards.map((game, idx) => (
            <TvFocusableButton
              key={game.id}
              defaultFocus={idx === 0}
              onClick={() => handleSelectGame(game)}
              className={`group flex flex-col overflow-hidden rounded-[26px] border-[3px] bg-white p-3.5 text-left shadow-lg transition-transform md:rounded-[32px] md:p-4 ${game.borderClass}`}
            >
              {/* Custom Storybook Illustration Stage */}
              <div
                className={`relative flex w-full items-center justify-center overflow-hidden rounded-[20px] px-3 py-2 md:rounded-[24px] ${game.illusBgClass}`}
              >
                {game.illustration}
                {countsLoaded && !isUnlocked && (
                  <span className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-extrabold text-slate-700 shadow-sm md:text-xs">
                    <CompassStoryIcon className="h-3.5 w-3.5" />
                    <span>
                      {exploredCount}/{minRequired}
                    </span>
                  </span>
                )}
              </div>

              {/* Card Copy & Status Pill */}
              <div className="mt-3 flex flex-1 flex-col justify-between gap-2 px-1">
                <div>
                  <h3 className="font-display text-xl font-bold leading-tight text-slate-800 md:text-2xl lg:text-3xl">
                    {bi(mode, game.titleId, game.titleEn)}
                  </h3>
                  <p className="mt-0.5 text-xs font-bold leading-snug text-slate-600 sm:text-sm md:text-base">
                    {primaryLang(mode, game.descId, game.descEn)}
                  </p>
                </div>

                <div className="mt-1 flex items-center justify-between gap-2">
                  {isUnlocked ? (
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-extrabold shadow-sm md:px-4 md:text-sm ${game.badgeUnlockedClass}`}
                    >
                      <StarStoryIcon className="h-4 w-4 shrink-0" />
                      <span>
                        {primaryLang(
                          mode,
                          `Siap Main • ${game.starsLabelId}`,
                          `Ready • ${game.starsLabelEn}`
                        )}
                      </span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 rounded-full border-2 border-amber-300 bg-amber-50 px-3.5 py-1.5 text-xs font-extrabold text-amber-800 md:px-4 md:text-sm">
                      <CompassStoryIcon className="h-4 w-4 shrink-0" />
                      <span>
                        {primaryLang(
                          mode,
                          `Jelajahi min. ${minRequired} negara (${exploredCount}/${minRequired})`,
                          `Explore ${minRequired}+ flags (${exploredCount}/${minRequired})`
                        )}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </TvFocusableButton>
          ))}
        </div>
      </div>

      <ExploreFirstModal
        open={lockedGame !== null}
        gameTitleId={lockedGame?.titleId ?? "Game Interaktif"}
        gameTitleEn={lockedGame?.titleEn ?? "Interactive Game"}
        exploredCount={exploredCount}
        minRequired={minRequired}
        ageYears={profile.age_years}
        scopeNameId={continentInfo?.id}
        scopeNameEn={continentInfo?.en}
        mode={mode}
        locale={profile.ui_locale}
        onExplore={() => {
          setLockedGame(null);
          router.push(exploreHref);
        }}
        onClose={() => setLockedGame(null)}
      />
    </TvSafeFrame>
  );
}
