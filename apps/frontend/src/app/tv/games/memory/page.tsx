"use client";

import React, { useEffect, useState } from "react";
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

interface MemoryCard {
  uid: string;
  flag: FlagDetail;
  flipped: boolean;
  matched: boolean;
}

export default function WorldMemoryGamePage() {
  const router = useRouter();
  const { profile, loading: profileLoading, refreshProfile } = useProfile();
  const mode = profile.audio_mode;
  const minRequired = getMinExploreForChild(profile);

  const [cards, setCards] = useState<MemoryCard[]>([]);
  const [loading, setLoading] = useState(true);
  const [exploredCount, setExploredCount] = useState(0);
  const [openIndices, setOpenIndices] = useState<number[]>([]);
  const [busy, setBusy] = useState(false);
  const [shuffling, setShuffling] = useState(false);
  const [shuffleKey, setShuffleKey] = useState(0);
  const [won, setWon] = useState(false);
  const [earnedStar, setEarnedStar] = useState(0);

  const handleBack = () => {
    audioManager.stopSpeech();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/tv/games");
    }
  };

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  const setupBoard = React.useCallback(
    async (silent = false) => {
      if (profileLoading) return;
      if (!silent) setLoading(true);
      try {
        const explored = await api.getExploredFlags(profile.id);
        setExploredCount(explored.length);

        if (explored.length < minRequired) {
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
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [profile.age_group, profile.id, profileLoading, minRequired]
  );

  const handleShuffle = () => {
    if (shuffling) return;
    audioManager.stopSpeech();
    audioManager.playSfx("pop");
    setShuffling(true);
    setBusy(true);
    setShuffleKey((k) => k + 1);
    setOpenIndices([]);
    setCards((prev) => prev.map((c) => ({ ...c, flipped: false, matched: false })));

    window.setTimeout(() => {
      setupBoard(true).catch(() => {});
    }, 220);

    window.setTimeout(() => {
      setShuffling(false);
      setBusy(false);
    }, 680);
  };

  useEffect(() => {
    if (profileLoading) return;
    setupBoard().catch(() => {});
  }, [setupBoard, profileLoading]);

  useEffect(() => {
    audioManager.prefetchGamePraises(
      profile.audio_mode,
      profile.ui_locale,
      profile.profile_completed ? profile.nickname : undefined
    );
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

    const nextCards = cards.map((c, i) => (i === idx ? { ...c, flipped: true } : c));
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

      if (isMatch) {
        audioManager.playSfx("ding");
        const updated = nextCards.map((c, i) =>
          i === aIdx || i === bIdx ? { ...c, matched: true } : c
        );
        setTimeout(() => {
          setCards(updated);
          setOpenIndices([]);
          setBusy(false);

          if (updated.every((c) => c.matched)) {
            audioManager.playSfx("fanfare");
            audioManager.speakVictoryCheer(
              profile.profile_completed ? profile.nickname : undefined,
              profile.audio_mode,
              profile.ui_locale
            );
            setWon(true);
            api
              .completeMemoryMatch(profile.id)
              .then((res) => {
                setEarnedStar(res.stars_earned || 1);
                refreshProfile();
              })
              .catch(() => setEarnedStar(1));
          } else {
            audioManager.speakCorrectPraise(profile.audio_mode, profile.ui_locale);
          }
        }, 550);
      } else {
        audioManager.playSfx("boing");
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) =>
              i === aIdx || i === bIdx ? { ...c, flipped: false } : c
            )
          );
          setOpenIndices([]);
          setBusy(false);
        }, 900);
      }
    }
  };

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<MemoryCardsStoryIcon className="h-9 w-9 md:h-11 md:w-11" />}
        title={bi(mode, "Kartu Memori Dunia", "World Memory Match")}
        showParentLock={false}
      />

      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-3xl text-slate-600">
          {bi(mode, "Menyiapkan Kartu Memori...", "Preparing Memory Cards...")}
        </div>
      ) : cards.length === 0 ? (
        <ExploreFirstCard
          mode={mode}
          title={bi(
            mode,
            `Yuk Jelajah Minimal ${minRequired} Bendera!`,
            `Explore at Least ${minRequired} Flags First!`
          )}
          description={primaryLang(
            mode,
            `Untuk usia ${profile.age_years} tahun, jelajahi minimal ${minRequired} negara di Peta Dunia dulu agar Kartu Memori terbuka! (Saat ini: ${exploredCount}/${minRequired})`,
            `For age ${profile.age_years}, explore at least ${minRequired} countries on the World Map first to unlock Memory Match! (Now: ${exploredCount}/${minRequired})`
          )}
          onExplore={() => router.push("/tv/world")}
          onBack={handleBack}
        />
      ) : won ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <TrophyStoryIcon className="h-32 w-32" />
          <h2 className="font-display text-5xl font-bold text-slate-800 lg:text-6xl">
            {primaryLang(
              mode,
              `Hebat Sekali, ${profile.nickname}!`,
              `Awesome Job, ${profile.nickname}!`
            )}
          </h2>
          <p className="flex items-center gap-2 text-2xl font-extrabold text-slate-600">
            <span>{primaryLang(mode, "Kamu mendapatkan", "You earned")}</span>
            <span className="inline-flex items-center gap-1.5 text-amber-500">
              +{earnedStar || 1}
              <StarStoryIcon className="h-8 w-8" />
              {primaryLang(mode, "Bintang", "Star")}!
            </span>
          </p>
          <div className="flex flex-wrap items-center justify-center gap-4">
            <TvFocusableButton
              defaultFocus
              onClick={handleShuffle}
              className="font-display flex items-center gap-3 rounded-full bg-emerald-500 px-10 py-4 text-2xl font-bold text-white shadow-lg"
            >
              <ReplayStoryIcon className="h-8 w-8" />
              <span>{bi(mode, "Main Lagi", "Play Again")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={handleBack}
              className="font-display flex items-center gap-3 rounded-full border-[3px] border-[#DBEAFE] bg-white px-10 py-4 text-2xl font-bold text-slate-800 shadow-sm"
            >
              <BackArrowStoryIcon className="h-8 w-8" />
              <span>{bi(mode, "Pilih Game Lain", "Other Games")}</span>
            </TvFocusableButton>
          </div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 md:gap-5">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <p className="font-display text-lg font-bold text-slate-700 md:text-2xl">
              {bi(
                mode,
                "Temukan pasangan bendera yang sama!",
                "Find the matching flag pairs!"
              )}
            </p>
            <TvFocusableButton
              onClick={handleShuffle}
              disabled={shuffling}
              className="flex items-center gap-2 rounded-full border-2 border-[#DBEAFE] bg-white px-4 py-2 text-sm font-extrabold text-blue-700 shadow-sm md:text-base"
            >
              <ReplayStoryIcon
                className={`h-5 w-5 ${shuffling ? "animate-spin" : ""}`}
              />
              <span>{primaryLang(mode, "Acak Kartu", "Shuffle")}</span>
            </TvFocusableButton>
          </div>

          <div
            key={shuffleKey}
            className={`grid w-full max-w-4xl gap-3.5 sm:gap-5 ${
              cards.length <= 4
                ? "grid-cols-2"
                : "grid-cols-2 sm:grid-cols-3"
            }`}
          >
            {cards.map((card, idx) => {
              const showFront = card.flipped || card.matched;
              return (
                <TvFocusableButton
                  key={card.uid}
                  defaultFocus={idx === 0}
                  onClick={() => flipCard(idx)}
                  className={`flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-[26px] border-4 p-4 shadow-lg transition-all sm:min-h-[180px] md:min-h-[210px] md:rounded-[32px] ${
                    card.matched
                      ? "border-emerald-400 bg-emerald-50"
                      : showFront
                        ? "border-blue-400 bg-white"
                        : "border-white bg-gradient-to-br from-blue-500 to-indigo-600 text-white"
                  }`}
                >
                  {showFront ? (
                    <>
                      <FlagDisplay
                        iso2={card.flag.iso2}
                        alt={card.flag.name.id}
                        className="h-20 w-28 sm:h-24 sm:w-36 md:h-28 md:w-44"
                      />
                      <span className="font-display text-base font-bold text-slate-800 md:text-xl">
                        {primaryLang(mode, card.flag.name.id, card.flag.name.en)}
                      </span>
                    </>
                  ) : (
                    <div className="flex flex-col items-center gap-2">
                      <GlobeStoryIcon className="h-14 w-14 md:h-20 md:w-20" />
                      <span className="font-display text-sm font-bold text-blue-100 md:text-lg">
                        ?
                      </span>
                    </div>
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
