"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/context/ProfileContext";
import { audioManager } from "@/lib/audio";
import { bi, primaryLang } from "@/lib/i18n";
import {
  CloseStoryIcon,
  CompassStoryIcon,
  MemoryCardsStoryIcon,
  QuizTargetStoryIcon,
  SparkleStoryIcon,
  TrophyStoryIcon,
} from "@/components/StoryIcons";
import type { BilingualText, ExploreFlagResult } from "@/types/api";

interface ExploreAchievementModalProps {
  continentSlug: string;
  continentName: BilingualText;
  result: ExploreFlagResult;
  onClose: () => void;
}

export function ExploreAchievementModal({
  continentSlug,
  continentName,
  result,
  onClose,
}: ExploreAchievementModalProps) {
  const router = useRouter();
  const { profile } = useProfile();
  const mode = profile.audio_mode;
  const childName = profile.profile_completed ? profile.nickname?.trim() : "";

  // Celebrate with joyful fanfare + child-friendly teacher voice on open
  useEffect(() => {
    audioManager.playSfx("fanfare");
    const timer = window.setTimeout(() => {
      const praiseId = childName
        ? `Yeay, hebat ${childName}! Kamu sudah menjelajahi ${result.continent_explored_count} negara di ${continentName.id}. Ayo main Tebak Bendera atau Kartu Memori!`
        : `Yeay, hebat! Kamu sudah menjelajahi ${result.continent_explored_count} negara di ${continentName.id}. Ayo main Tebak Bendera atau Kartu Memori!`;
      const praiseEn = childName
        ? `Yay, awesome ${childName}! You explored ${result.continent_explored_count} countries in ${continentName.en}. Let's play Guess the Flag or Memory Match!`
        : `Yay, awesome! You explored ${result.continent_explored_count} countries in ${continentName.en}. Let's play Guess the Flag or Memory Match!`;
      audioManager.speakBilingual(
        { id: praiseId, en: praiseEn },
        profile.audio_mode,
        profile.ui_locale
      );
    }, 350);
    return () => window.clearTimeout(timer);
  }, [
    childName,
    continentName.id,
    continentName.en,
    result.continent_explored_count,
    profile.audio_mode,
    profile.ui_locale,
  ]);

  // Allow Escape / Back key on TV remote to dismiss
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Backspace") {
        e.preventDefault();
        audioManager.playSfx("tick");
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const goQuiz = () => {
    audioManager.stopSpeech();
    audioManager.playSfx("pop");
    onClose();
    router.push(`/tv/quiz/continent/${continentSlug}`);
  };

  const goMemory = () => {
    audioManager.stopSpeech();
    audioManager.playSfx("pop");
    onClose();
    router.push(`/tv/memory/continent/${continentSlug}`);
  };

  const titleText = result.is_first_unlock
    ? primaryLang(
        mode,
        childName
          ? `Yeay ${childName}, Game Terbuka!`
          : "Yeay, Game Sudah Terbuka!",
        childName ? `Yay ${childName}, Games Unlocked!` : "Yay, Games Unlocked!"
      )
    : primaryLang(
        mode,
        childName
          ? `Hebat ${childName}! +${result.min_required} Negara Baru!`
          : `Hebat! +${result.min_required} Negara Baru!`,
        childName
          ? `Awesome ${childName}! +${result.min_required} New Flags!`
          : `Awesome! +${result.min_required} New Flags!`
      );

  const subtitleText = primaryLang(
    mode,
    `Kamu sudah menjelajahi ${result.continent_explored_count} dari ${result.continent_total_flags} negara di ${continentName.id}. Yuk langsung uji hafalanmu di 2 game seru!`,
    `You have explored ${result.continent_explored_count} of ${result.continent_total_flags} countries in ${continentName.en}. Let's play both fun games with your new flags!`
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={bi(mode, "Pencapaian Jelajah", "Explorer Achievement")}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          audioManager.playSfx("tick");
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-6"
    >
      <div className="relative max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-[28px] border-4 border-amber-400 bg-[#FFFBF2] p-5 text-center shadow-2xl sm:rounded-[36px] sm:p-8">
        {/* Close button */}
        <button
          type="button"
          onClick={() => {
            audioManager.playSfx("tick");
            onClose();
          }}
          aria-label={bi(mode, "Tutup", "Close")}
          className="absolute right-4 top-4 flex cursor-pointer items-center gap-1.5 rounded-full border-2 border-rose-200 bg-white p-1.5 text-sm font-extrabold text-slate-700 shadow-sm transition-transform hover:scale-105"
        >
          <CloseStoryIcon className="h-7 w-7 sm:h-8 sm:w-8" />
        </button>

        {/* Trophy + Badge */}
        <div className="flex flex-col items-center gap-2">
          <TrophyStoryIcon className="h-20 w-20 sm:h-24 sm:w-24" />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-100 px-4 py-1 text-xs font-extrabold text-amber-700 sm:text-sm">
            <SparkleStoryIcon className="h-4 w-4 sm:h-5 sm:w-5" />
            <span>
              {bi(mode, "PENCAPAIAN JELAJAH!", "EXPLORER ACHIEVEMENT!")}
            </span>
          </span>
        </div>

        <h2 className="font-display mt-3 text-2xl font-bold leading-tight text-slate-800 sm:text-4xl">
          {titleText}
        </h2>

        <p className="mx-auto mt-2 max-w-xl text-sm font-extrabold leading-relaxed text-slate-600 sm:text-lg">
          {subtitleText}
        </p>

        {/* Progress Pill */}
        <div className="mt-3 inline-flex items-center gap-2 rounded-full border-2 border-emerald-300 bg-emerald-50 px-4 py-1.5 text-sm font-extrabold text-emerald-700 sm:text-base">
          <CompassStoryIcon className="h-5 w-5" />
          <span>
            {primaryLang(mode, continentName.id, continentName.en)}:{" "}
            {result.continent_explored_count} / {result.continent_total_flags}{" "}
            {primaryLang(mode, "Negara", "Countries")}
          </span>
        </div>

        {/* 2 Direct Game Action Buttons */}
        <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
          <button
            type="button"
            autoFocus
            onClick={goQuiz}
            className="font-display flex cursor-pointer items-center justify-center gap-3 rounded-3xl bg-orange-500 px-5 py-4 text-lg font-bold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95 focus:outline-none focus:ring-4 focus:ring-amber-400 sm:text-xl"
          >
            <QuizTargetStoryIcon className="h-11 w-11 shrink-0" />
            <div className="text-left">
              <div>{primaryLang(mode, "Tebak Bendera", "Guess the Flag")}</div>
              <div className="font-sans text-xs font-extrabold text-orange-100">
                {primaryLang(mode, "Dapat Bintang & Stempel!", "Earn Stars & Stamps!")}
              </div>
            </div>
          </button>

          <button
            type="button"
            onClick={goMemory}
            className="font-display flex cursor-pointer items-center justify-center gap-3 rounded-3xl bg-emerald-500 px-5 py-4 text-lg font-bold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95 focus:outline-none focus:ring-4 focus:ring-amber-400 sm:text-xl"
          >
            <MemoryCardsStoryIcon className="h-11 w-11 shrink-0" />
            <div className="text-left">
              <div>{primaryLang(mode, "Kartu Memori", "Memory Match")}</div>
              <div className="font-sans text-xs font-extrabold text-emerald-100">
                {primaryLang(mode, "Bonus +1 Bintang!", "Bonus +1 Star!")}
              </div>
            </div>
          </button>
        </div>

        {/* Continue Exploring Button */}
        <button
          type="button"
          onClick={() => {
            audioManager.playSfx("tick");
            onClose();
          }}
          className="font-display mt-4 inline-flex cursor-pointer items-center justify-center gap-2 rounded-full border-[3px] border-[#DBEAFE] bg-white px-6 py-2.5 text-base font-bold text-slate-700 shadow-sm transition-transform hover:scale-[1.02] active:scale-95 sm:text-lg"
        >
          <CompassStoryIcon className="h-6 w-6" />
          <span>{bi(mode, "Lanjut Jelajah Dulu", "Keep Exploring")}</span>
        </button>
      </div>
    </div>
  );
}
