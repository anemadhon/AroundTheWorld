"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { GlobeMascot } from "@/components/GlobeMascot";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  FlagBuilderStoryIcon,
  PlayStoryIcon,
  PuzzleStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { bi } from "@/lib/i18n";

const FEATURED_FLAGS = [
  { iso2: "ID", id: "Indonesia", en: "Indonesia" },
  { iso2: "JP", id: "Jepang", en: "Japan" },
  { iso2: "BR", id: "Brasil", en: "Brazil" },
  { iso2: "CA", id: "Kanada", en: "Canada" },
  { iso2: "CH", id: "Swiss", en: "Switzerland" },
];

export default function TvHomePage() {
  const router = useRouter();
  const { profile, profileModalOpen, starsModalOpen, openProfileModal } = useProfile();
  const mode = profile.audio_mode;

  useTvSpatialNavigation({
    enabled: !profileModalOpen && !starsModalOpen,
  });

  // Pre-warm the personalized "Ayo keliling dunia, [Nama]!" greeting so clicking Play is 0ms instant
  React.useEffect(() => {
    if (!profile.profile_completed || !profile.nickname?.trim()) return;
    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    const name = profile.nickname.trim();
    audioManager.prefetchBilingual(
      {
        id: `Ayo keliling dunia, ${name}!`,
        en: `Let's explore the world, ${name}!`,
      },
      profile.audio_mode,
      profile.ui_locale
    );
  }, [
    profile.profile_completed,
    profile.nickname,
    profile.gender,
    profile.age_years,
    profile.audio_mode,
    profile.ui_locale,
  ]);

  const enterWorld = (activeChild = profile) => {
    audioManager.setVoiceProfile(activeChild.gender, activeChild.age_years);
    audioManager.playSfx("fanfare");
    const name = activeChild.nickname?.trim();
    const greetId = name ? `Ayo keliling dunia, ${name}!` : "Ayo keliling dunia!";
    const greetEn = name
      ? `Let's explore the world, ${name}!`
      : "Let's explore the world!";
    audioManager.speakBilingual(
      { id: greetId, en: greetEn },
      activeChild.audio_mode,
      activeChild.ui_locale
    );
    router.push("/tv/world");
  };

  const handleStart = () => {
    if (!profile.profile_completed) {
      openProfileModal((saved) => enterWorld(saved));
      return;
    }
    enterWorld(profile);
  };

  const enterBuilder = (activeChild = profile) => {
    audioManager.setVoiceProfile(activeChild.gender, activeChild.age_years);
    audioManager.playSfx("pop");
    router.push("/tv/builder");
  };

  const handleOpenBuilder = () => {
    if (!profile.profile_completed) {
      openProfileModal((saved) => enterBuilder(saved));
      return;
    }
    enterBuilder(profile);
  };

  const enterPuzzle = (activeChild = profile) => {
    audioManager.setVoiceProfile(activeChild.gender, activeChild.age_years);
    audioManager.playSfx("pop");
    router.push("/tv/puzzle");
  };

  const handleOpenPuzzle = () => {
    if (!profile.profile_completed) {
      openProfileModal((saved) => enterPuzzle(saved));
      return;
    }
    enterPuzzle(profile);
  };

  return (
    <TvSafeFrame showMobileTabs>
      <TopHud showProfile showParentLock />

      <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center md:gap-5">
        <GlobeMascot className="h-32 w-40 md:h-36 md:w-44 lg:h-44 lg:w-52" />

        <div className="space-y-1.5">
          <h1 className="font-display text-4xl font-bold tracking-tight text-slate-800 sm:text-5xl lg:text-7xl">
            AroundTheWorld
          </h1>
          <p className="text-base font-extrabold text-slate-600 sm:text-xl lg:text-3xl">
            {bi(mode, "Ayo Mengenal Bendera Dunia!", "Let's Learn World Flags!")}
          </p>
        </div>

        {/* Featured Vector Flags Strip (4 flags on narrow mobile, 5 on sm+/Tablet/TV) */}
        <div className="flex items-center justify-center gap-2.5 py-1.5 sm:gap-4 md:py-2 lg:gap-6">
          {FEATURED_FLAGS.map((f, idx) => (
            <FlagDisplay
              key={f.iso2}
              iso2={f.iso2}
              alt={bi(mode, f.id, f.en)}
              className={`h-14 w-[76px] sm:h-16 sm:w-22 md:h-20 md:w-28 lg:h-24 lg:w-36 ${
                idx === 4 ? "hidden sm:block" : ""
              }`}
            />
          ))}
        </div>

        {/* Giant Primary CTA + Quick Flag Builder & Flag Puzzle CTAs */}
        <div className="mt-1 flex w-full flex-col items-center justify-center gap-3 sm:flex-row sm:flex-wrap md:mt-2 md:gap-4">
          <TvFocusableButton
            defaultFocus
            onClick={handleStart}
            className="font-display flex w-full max-w-sm items-center justify-center gap-3 rounded-full border-4 border-amber-400 bg-orange-500 px-6 py-4 text-xl font-bold text-white shadow-lg sm:w-auto sm:max-w-none md:gap-4 md:border-0 md:px-10 md:text-2xl lg:px-12 lg:py-5 lg:text-4xl"
          >
            <PlayStoryIcon className="h-9 w-9 md:h-10 md:w-10 lg:h-12 lg:w-12" />
            <span>{bi(mode, "Ayo Main!", "Let's Play!")}</span>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={handleOpenBuilder}
            className="font-display flex w-full max-w-sm items-center justify-center gap-2.5 rounded-full border-[3px] border-violet-300 bg-violet-600 px-5 py-3.5 text-lg font-bold text-white shadow-lg sm:w-auto sm:max-w-none md:gap-3 md:px-7 md:py-4 md:text-xl lg:px-8 lg:py-5 lg:text-3xl"
          >
            <FlagBuilderStoryIcon className="h-8 w-8 md:h-10 md:w-10 lg:h-11 lg:w-11" />
            <span>{bi(mode, "Susun Bendera", "Flag Builder")}</span>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={handleOpenPuzzle}
            className="font-display flex w-full max-w-sm items-center justify-center gap-2.5 rounded-full border-[3px] border-cyan-300 bg-cyan-600 px-5 py-3.5 text-lg font-bold text-white shadow-lg sm:w-auto sm:max-w-none md:gap-3 md:px-7 md:py-4 md:text-xl lg:px-8 lg:py-5 lg:text-3xl"
          >
            <PuzzleStoryIcon className="h-8 w-8 md:h-10 md:w-10 lg:h-11 lg:w-11" />
            <span>{bi(mode, "Puzzle Bendera", "Flag Puzzle")}</span>
          </TvFocusableButton>
        </div>

        {/* TV Remote Hint (hidden on touch mobile) */}
        <p className="hidden text-base font-bold text-slate-500 md:block lg:text-xl">
          {bi(mode, "Tekan tombol OK di Remote TV", "Press OK on TV Remote")}
        </p>
      </div>
    </TvSafeFrame>
  );
}
