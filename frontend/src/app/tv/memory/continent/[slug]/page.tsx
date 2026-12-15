"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  BackArrowStoryIcon,
  CompassStoryIcon,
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
import { bi, primaryLang } from "@/lib/i18n";
import type { FlagDetail } from "@/types/api";

interface MemoryCard {
  uid: string;
  flag: FlagDetail;
  flipped: boolean;
  matched: boolean;
}

export default function ContinentMemoryMatchPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { profile, refreshProfile } = useProfile();
  const mode = profile.audio_mode;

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
      router.push(`/tv/continent/${params.slug}`);
    }
  };

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  const setupBoard = React.useCallback(async (silent = false) => {
    if (!params.slug) return;
    if (!silent) setLoading(true);
    try {
      const list = await api.getFlagsByContinent(params.slug);
      // Only use flags that the child has already explored (mastery_level >= 1)
      const explored = list.filter((f) => f.mastery_level >= 1);
      setExploredCount(explored.length);

      if (explored.length < 2) {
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
  }, [params.slug, profile.age_group, profile.id]);

  const handleShuffle = () => {
    if (shuffling) return;
    audioManager.stopSpeech();
    audioManager.playSfx("pop");
    setShuffling(true);
    setBusy(true);
    setShuffleKey((k) => k + 1);
    setOpenIndices([]);
    // Immediately turn face-down while cards begin their 3D flip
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
    setupBoard().catch(() => {});
  }, [setupBoard]);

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

      window.setTimeout(() => {
        if (isMatch) {
          audioManager.playSfx("ding");
          const matchedDeck = nextCards.map((c, i) =>
            i === aIdx || i === bIdx ? { ...c, matched: true } : c
          );
          setCards(matchedDeck);
          api.exploreFlag(nextCards[aIdx].flag.iso2).catch(() => {});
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
              .completeMemoryMatch()
              .then(() => refreshProfile())
              .catch(() => {});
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
      }, 950);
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
        titleIcon={<MemoryCardsStoryIcon className="h-10 w-10" />}
        title={bi(mode, "Kartu Memori", "Memory Match")}
        showParentLock={false}
      />

      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-3xl text-slate-600">
          {bi(mode, "Menyiapkan Kartu Memori...", "Preparing Memory Match...")}
        </div>
      ) : exploredCount < 2 ? (
        <div className="flex flex-1 items-center justify-center">
          <div className="flex max-w-3xl flex-col items-center gap-5 rounded-[36px] border-4 border-[#DBEAFE] bg-white p-10 text-center shadow-lg">
            <CompassStoryIcon className="h-24 w-24" />
            <h2 className="font-display text-4xl font-bold text-slate-800 lg:text-5xl">
              {bi(
                mode,
                "Yuk Jelajah Minimal 2 Bendera!",
                "Explore at Least 2 Flags First!"
              )}
            </h2>
            <p className="text-xl font-extrabold text-slate-600 lg:text-2xl">
              {primaryLang(
                mode,
                `Kartu Memori mengambil bendera yang sudah kamu jelajahi (saat ini ${exploredCount}/2). Jelajahi dulu ya!`,
                `Memory Match uses flags you have explored (currently ${exploredCount}/2). Let's explore first!`
              )}
            </p>
            <div className="mt-2 flex items-center gap-4">
              <TvFocusableButton
                defaultFocus
                onClick={() => router.push(`/tv/map/${params.slug}`)}
                className="font-display flex items-center gap-3 rounded-full bg-blue-600 px-9 py-4 text-2xl font-bold text-white shadow-lg"
              >
                <CompassStoryIcon className="h-9 w-9" />
                <span>{bi(mode, "Mulai Jelajah", "Start Exploring")}</span>
              </TvFocusableButton>
              <TvFocusableButton
                onClick={handleBack}
                className="font-display flex items-center gap-3 rounded-full border-[3px] border-[#DBEAFE] bg-white px-8 py-4 text-2xl font-bold text-slate-800 shadow-sm"
              >
                <BackArrowStoryIcon className="h-8 w-8" />
                <span>{bi(mode, "Kembali", "Back")}</span>
              </TvFocusableButton>
            </div>
          </div>
        </div>
      ) : won ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <TrophyStoryIcon className="h-32 w-32" />
          <h2 className="font-display text-5xl font-bold text-slate-800">
            {bi(mode, "Semua Pasangan Cocok!", "All Pairs Matched!")}
          </h2>
          {earnedStar > 0 && (
            <p className="flex items-center gap-2 text-2xl font-extrabold text-slate-600">
              <span>{primaryLang(mode, "Kamu mendapatkan", "You earned")}</span>
              <span className="inline-flex items-center gap-1.5 text-amber-500">
                +{earnedStar}
                <StarStoryIcon className="h-8 w-8" />
                {primaryLang(mode, "Bintang", "Star")}!
              </span>
            </p>
          )}
          <div className="flex gap-5">
            <TvFocusableButton
              defaultFocus
              onClick={() => setupBoard()}
              className="font-display flex items-center gap-3 rounded-full bg-orange-500 px-10 py-4 text-2xl font-bold text-white shadow-lg"
            >
              <ReplayStoryIcon className="h-9 w-9" />
              <span>{bi(mode, "Main Lagi", "Play Again")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={handleBack}
              className="font-display flex items-center gap-3 rounded-full bg-blue-600 px-10 py-4 text-2xl font-bold text-white shadow-lg"
            >
              <BackArrowStoryIcon className="h-8 w-8" />
              <span>{bi(mode, "Kembali", "Back")}</span>
            </TvFocusableButton>
          </div>
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <div className="flex w-full max-w-6xl flex-col items-end justify-center gap-3 md:flex-row md:items-end md:gap-6">
            <div className={`grid w-full flex-1 gap-3 md:gap-5 ${colsClass}`}>
              {cards.map((card, idx) => (
                <TvFocusableButton
                  key={`${shuffleKey}-${idx}`}
                  defaultFocus={idx === 0}
                  onClick={() => flipCard(idx)}
                  style={
                    shuffling
                      ? { animationDelay: `${idx * 45}ms` }
                      : undefined
                  }
                  className={`flex h-36 flex-col items-center justify-center rounded-2xl border-[3px] p-3 shadow-md sm:h-44 md:h-52 md:rounded-3xl md:border-4 md:p-4 lg:h-64 ${
                    shuffling ? "animate-card-shuffle" : ""
                  } ${
                    card.matched
                      ? "border-emerald-500 bg-emerald-50"
                      : card.flipped
                        ? "border-blue-500 bg-white"
                        : "border-[#DBEAFE] bg-gradient-to-br from-blue-500 to-sky-400 text-white"
                  }`}
                >
                  {card.flipped || card.matched ? (
                    <>
                      <FlagDisplay
                        iso2={card.flag.iso2}
                        alt={primaryLang(mode, card.flag.name.id, card.flag.name.en)}
                        className="h-20 w-28 sm:h-24 sm:w-32 md:h-32 md:w-48 lg:h-40 lg:w-60"
                      />
                      <span className="font-display mt-1.5 text-center text-sm font-bold leading-tight text-slate-800 md:mt-2 md:text-2xl">
                        {bi(mode, card.flag.name.id, card.flag.name.en)}
                      </span>
                    </>
                  ) : (
                    <GlobeStoryIcon className="h-16 w-16 md:h-24 md:w-24" />
                  )}
                </TvFocusableButton>
              ))}
            </div>

            <div className="flex w-full items-center justify-between gap-3 md:w-auto">
              <span className="text-xs font-extrabold text-slate-600 md:hidden">
                {primaryLang(
                  mode,
                  "Cocokkan semua pasangan untuk +1 ★ Bintang!",
                  "Match all pairs for +1 ★ Star!"
                )}
              </span>
              <TvFocusableButton
                onClick={handleShuffle}
                aria-label={bi(mode, "Acak Kartu", "Shuffle")}
                title={bi(mode, "Acak Kartu", "Shuffle")}
                className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-orange-500 text-white shadow-lg md:h-16 md:w-16 lg:h-20 lg:w-20"
              >
                <ReplayStoryIcon
                  className={`h-8 w-8 md:h-10 md:w-10 lg:h-12 lg:w-12 ${
                    shuffling ? "animate-icon-spin-once" : ""
                  }`}
                />
              </TvFocusableButton>
            </div>
          </div>
        </div>
      )}
    </TvSafeFrame>
  );
}
