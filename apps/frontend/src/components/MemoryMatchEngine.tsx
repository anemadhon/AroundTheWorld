"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import { ExploreFirstCard } from "@/components/ExploreFirstCard";
import {
  BackArrowStoryIcon,
  GlobeStoryIcon,
  MemoryCardsStoryIcon,
  ReplayStoryIcon,
  StarStoryIcon,
  TrophyStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { getMinExploreForChild } from "@/lib/gameRules";
import { bi, primaryLang } from "@/lib/i18n";
import type { FlagDetail } from "@/types/api";

const CONTINENT_NAMES: Record<string, { id: string; en: string }> = {
  asia: { id: "Asia", en: "Asia" },
  europe: { id: "Eropa", en: "Europe" },
  "north-america": { id: "Amerika Utara", en: "North America" },
  "south-america": { id: "Amerika Selatan", en: "South America" },
  africa: { id: "Afrika", en: "Africa" },
  oceania: { id: "Oseania", en: "Oceania" },
};

export type MemoryMatchScope =
  | { type: "world" }
  | { type: "continent"; slug: string }
  | { type: "level"; levelId: string };

interface MemoryMatchEngineProps {
  scope: MemoryMatchScope;
  backHref: string;
}

interface MemoryCard {
  uid: string;
  flag: FlagDetail;
  flipped: boolean;
  matched: boolean;
}

/**
 * Single unified Memory Match (Kartu Memori) engine shared across:
 * - World Interactive Games (/tv/games/memory)
 * - Continent Interactive Games (/tv/memory/continent/[slug])
 * - Subregion Level Memory (/tv/memory/[levelId])
 * Guarantees 100% consistent layout, 3D shuffle animation, audio praise,
 * icons, copy, and age-based minimum exploration gating across all viewports.
 */
export function MemoryMatchEngine({ scope, backHref }: MemoryMatchEngineProps) {
  const router = useRouter();
  const { profile, loading: profileLoading, refreshProfile } = useProfile();
  const mode = profile.audio_mode;
  const minRequired = getMinExploreForChild(profile);

  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [exploredCount, setExploredCount] = useState(0);
  const [effectiveMin, setEffectiveMin] = useState(minRequired);
  const [openIndices, setOpenIndices] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [won, setWon] = useState(false);
  const [earnedStar, setEarnedStar] = useState(0);
  const activeLoadIdRef = useRef(0);
  const isReplayRef = useRef(false);

  const continentSlug =
    scope.type === "continent"
      ? scope.slug
      : scope.type === "level"
        ? scope.levelId.split("-lv-")[0] || ""
        : "";
  const continentName = continentSlug
    ? CONTINENT_NAMES[continentSlug] || { id: continentSlug, en: continentSlug }
    : null;

  const exploreHref = continentSlug ? `/tv/map/${continentSlug}` : "/tv/world";
  const scopeTitle =
    scope.type === "world"
      ? bi(mode, "Kartu Memori", "Memory Match")
      : continentName
        ? bi(mode, `Kartu Memori ${continentName.id}`, `${continentName.en} Memory Match`)
        : bi(mode, "Kartu Memori", "Memory Match");

  const handleBack = useCallback(() => {
    audioManager.stopSpeech();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(backHref);
    }
  }, [router, backHref]);

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  const scopeKey =
    scope.type === "world"
      ? "world"
      : scope.type === "continent"
        ? `continent:${scope.slug}`
        : `level:${scope.levelId}`;

  const setupBoard = useCallback(
    async (silent = false, isReplay = false) => {
      if (profileLoading) return;
      const loadId = ++activeLoadIdRef.current;
      isReplayRef.current = isReplay;
      if (!silent) setLoading(true);
      try {
        let explored: FlagDetail[] = [];
        let required = minRequired;

        if (scope.type === "world") {
          explored = await api.getExploredFlags(profile.id);
        } else if (scope.type === "continent") {
          const list = await api.getFlagsByContinent(scope.slug, profile.id);
          explored = list.filter((f) => f.mastery_level >= 1);
        } else {
          const list = await api.getFlagsByLevel(scope.levelId, profile.id);
          explored = list.filter((f) => f.mastery_level >= 1);
          required = Math.min(minRequired, Math.max(2, list.length));
        }

        if (loadId !== activeLoadIdRef.current) return;

        setExploredCount(explored.length);
        setEffectiveMin(required);

        if (explored.length < required) {
          setCards([]);
          setOpenIndices([]);
          setBusy(false);
          setWon(false);
          setEarnedStar(0);
          return;
        }

        const pool = [...explored].sort(() => Math.random() - 0.5);
        const pairCount = profile.age_group === "3-4" ? 2 : 3;
        const chosen = pool.slice(0, Math.min(pairCount, pool.length));
        const deck: MemoryCard[] = [...chosen, ...chosen]
          .map((flag, i) => ({
            uid: `${flag.iso2}-${i}-${Math.random()}`,
            flag,
            flipped: false,
            matched: false,
          }))
          .sort(() => Math.random() - 0.5);

        setCards(deck);
        setOpenIndices([]);
        setBusy(false);
        setWon(false);
        setEarnedStar(0);

        if (!silent && !isReplay) {
          audioManager.setVoiceProfile(profile.gender, profile.age_years);
          audioManager.speakBilingual(
            { id: "Yuk main game Kartu Memori!", en: "Let's play Memory Match!" },
            profile.audio_mode,
            profile.ui_locale
          );
        }
      } finally {
        if (!silent && loadId === activeLoadIdRef.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scopeKey, profile.age_group, profile.id, profileLoading, minRequired]
  );

  const handleShuffle = () => {
    if (shuffling) return;
    audioManager.stopSpeech();
    audioManager.playSfx("pop");
    setShuffling(true);
    setBusy(true);
    setShuffleKey((k) => k + 1);
    setOpenIndices([]);
    setCards((prev) =>
      prev.map((c) => ({ ...c, flipped: false, matched: false }))
    );

    window.setTimeout(() => {
      setupBoard(true, true).catch(() => {});
    }, 220);

    window.setTimeout(() => {
      setShuffling(false);
      setBusy(false);
    }, 680);
  };

  useEffect(() => {
    if (profileLoading) return;
    setupBoard(false, false).catch(() => {});
    return () => {
      activeLoadIdRef.current++;
      audioManager.stopSpeech();
    };
  }, [setupBoard, profileLoading]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      audioManager.prefetchGamePraises(
        profile.audio_mode,
        profile.ui_locale,
        profile.profile_completed ? profile.nickname : undefined
      );
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    profile.audio_mode,
    profile.ui_locale,
    profile.profile_completed,
    profile.nickname,
    profile.gender,
  ]);

  const flipCard = (idx: number) => {
    if (busy || won) return;
    const card = cards[idx];
    if (!card || card.flipped || card.matched) return;

    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    const nextCards = cards.map((c, i) =>
      i === idx ? { ...c, flipped: true } : c
    );
    setCards(nextCards);
    audioManager.speakBilingual(
      card.flag.name,
      profile.audio_mode,
      profile.ui_locale
    );

    const nextOpen = [...openIndices, idx];
    setOpenIndices(nextOpen);

    if (nextOpen.length === 2) {
      setBusy(true);
      const [aIdx, bIdx] = nextOpen;
      const isMatch = nextCards[aIdx].flag.iso2 === nextCards[bIdx].flag.iso2;

      window.setTimeout(() => {
        if (isMatch) {
          audioManager.playSfx("ding");
          const matchedDeck = nextCards.map((c, i) =>
            i === aIdx || i === bIdx ? { ...c, matched: true } : c
          );
          setCards(matchedDeck);
          api.exploreFlag(nextCards[aIdx].flag.iso2, profile.id).catch(() => {});

          if (matchedDeck.every((c) => c.matched)) {
            audioManager.playSfx("fanfare");
            audioManager.speakVictoryCheer(
              profile.profile_completed ? profile.nickname : undefined,
              profile.audio_mode,
              profile.ui_locale
            );
            setWon(true);
            setEarnedStar(1);
            api
              .completeMemoryMatch(profile.id)
              .then((res) => {
                setEarnedStar(res.stars_earned || 1);
                refreshProfile();
              })
              .catch(() => setEarnedStar(1));
          } else {
            audioManager.speakMatchPraise(
              profile.audio_mode,
              profile.ui_locale
            );
          }
        } else {
          audioManager.playSfx("boing");
          setCards(
            nextCards.map((c, i) =>
              i === aIdx || i === bIdx ? { ...c, flipped: false } : c
            )
          );
        }
        setOpenIndices([]);
        setBusy(false);
      }, 900);
    }
  };

  const colsClass =
    cards.length <= 4
      ? "grid-cols-2 max-w-3xl"
      : "grid-cols-2 md:grid-cols-3 max-w-5xl";

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<MemoryCardsStoryIcon className="h-9 w-9 md:h-11 md:w-11" />}
        title={scopeTitle}
        showParentLock={false}
      />

      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-2xl text-slate-600 md:text-3xl">
          {bi(mode, "Menyiapkan Kartu Memori...", "Preparing Memory Match...")}
        </div>
      ) : exploredCount < effectiveMin ? (
        <ExploreFirstCard
          mode={mode}
          title={bi(
            mode,
            `Yuk Jelajah Minimal ${effectiveMin} Bendera!`,
            `Explore at Least ${effectiveMin} Flags First!`
          )}
          description={primaryLang(
            mode,
            continentName
              ? `Untuk usia ${profile.age_years} tahun, jelajahi minimal ${effectiveMin} negara di Peta ${continentName.id} dulu ya (saat ini ${exploredCount}/${effectiveMin})!`
              : `Untuk usia ${profile.age_years} tahun, jelajahi minimal ${effectiveMin} negara di Peta Dunia dulu ya (saat ini ${exploredCount}/${effectiveMin})!`,
            continentName
              ? `For age ${profile.age_years}, explore at least ${effectiveMin} countries on the ${continentName.en} Map first (currently ${exploredCount}/${effectiveMin})!`
              : `For age ${profile.age_years}, explore at least ${effectiveMin} countries on the World Map first (currently ${exploredCount}/${effectiveMin})!`
          )}
          onExplore={() => router.push(exploreHref)}
          onBack={handleBack}
        />
      ) : won ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center md:gap-6">
          <TrophyStoryIcon className="h-28 w-28 md:h-32 md:w-32" />
          <h2 className="font-display text-3xl font-bold text-slate-800 md:text-5xl">
            {bi(mode, "Semua Pasangan Cocok!", "All Pairs Matched!")}
          </h2>
          {earnedStar > 0 && (
            <p className="flex items-center gap-2 text-lg font-extrabold text-slate-600 md:text-2xl">
              <span>{primaryLang(mode, "Kamu mendapatkan", "You earned")}</span>
              <span className="inline-flex items-center gap-1.5 text-amber-500">
                +{earnedStar}
                <StarStoryIcon className="h-7 w-7 md:h-8 md:w-8" />
                {primaryLang(mode, "Bintang", "Star")}!
              </span>
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-4">
            <TvFocusableButton
              defaultFocus
              onClick={() => setupBoard(false, true)}
              className="font-display flex items-center gap-3 rounded-full bg-orange-500 px-8 py-3.5 text-xl font-bold text-white shadow-lg md:px-10 md:py-4 md:text-2xl"
            >
              <ReplayStoryIcon className="h-8 w-8 md:h-9 md:w-9" />
              <span>{bi(mode, "Main Lagi", "Play Again")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={handleBack}
              className="font-display flex items-center gap-3 rounded-full border-[3px] border-[#DBEAFE] bg-white px-8 py-3.5 text-xl font-bold text-slate-800 shadow-sm md:px-10 md:py-4 md:text-2xl"
            >
              <BackArrowStoryIcon className="h-7 w-7 md:h-8 md:w-8" />
              <span>{bi(mode, "Kembali", "Back")}</span>
            </TvFocusableButton>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 md:gap-5">
          {/* Top Helper & Shuffle Bar — 100% consistent across Mobile, Tablet, and Android TV */}
          <div className="flex w-full max-w-5xl flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#DBEAFE] bg-white/90 px-4 py-2 shadow-sm">
            <div className="flex items-center gap-2 text-xs font-extrabold text-slate-700 sm:text-sm md:text-lg">
              <StarStoryIcon className="h-5 w-5 shrink-0 md:h-6 md:w-6" />
              <span>
                {primaryLang(
                  mode,
                  "Temukan pasangan bendera yang sama untuk +1 Bintang!",
                  "Find matching flag pairs to win +1 Star!"
                )}
              </span>
            </div>

            <TvFocusableButton
              onClick={handleShuffle}
              disabled={shuffling}
              className="flex shrink-0 items-center gap-1.5 rounded-full bg-orange-500 px-4 py-1.5 text-xs font-extrabold text-white shadow-sm md:gap-2 md:px-5 md:py-2 md:text-base"
            >
              <ReplayStoryIcon
                className={`h-5 w-5 md:h-6 md:w-6 ${
                  shuffling ? "animate-icon-spin-once" : ""
                }`}
              />
              <span>{primaryLang(mode, "Acak Kartu", "Shuffle")}</span>
            </TvFocusableButton>
          </div>

          <div className={`grid w-full gap-3 md:gap-5 ${colsClass}`}>
            {cards.map((card, idx) => {
              const showFront = card.flipped || card.matched;
              return (
                <TvFocusableButton
                  key={`${shuffleKey}-${idx}`}
                  defaultFocus={idx === 0}
                  onClick={() => flipCard(idx)}
                  style={
                    shuffling
                      ? { animationDelay: `${idx * 45}ms` }
                      : undefined
                  }
                  className={`flex h-36 flex-col items-center justify-center rounded-2xl border-[3px] p-3 shadow-md sm:h-44 md:h-52 md:rounded-3xl md:border-4 md:p-4 lg:h-60 ${
                    shuffling ? "animate-card-shuffle" : ""
                  } ${
                    card.matched
                      ? "border-emerald-500 bg-emerald-50"
                      : showFront
                        ? "border-blue-500 bg-white"
                        : "border-[#DBEAFE] bg-gradient-to-br from-blue-500 to-sky-400 text-white"
                  }`}
                >
                  {showFront ? (
                    <>
                      <FlagDisplay
                        iso2={card.flag.iso2}
                        alt={primaryLang(mode, card.flag.name.id, card.flag.name.en)}
                        className="h-20 w-28 sm:h-24 sm:w-32 md:h-32 md:w-44 lg:h-36 lg:w-52"
                      />
                      <span className="font-display mt-1.5 text-center text-sm font-bold leading-tight text-slate-800 md:mt-2 md:text-xl lg:text-2xl">
                        {bi(mode, card.flag.name.id, card.flag.name.en)}
                      </span>
                    </>
                  ) : (
                    <GlobeStoryIcon className="h-16 w-16 md:h-24 md:w-24" />
                  )}
                </TvFocusableButton>
              );
            })}
          </div>
        </div>
      )}
    </TvSafeFrame>
  );
}
