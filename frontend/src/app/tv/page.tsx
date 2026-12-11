"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { GlobeMascot } from "@/components/GlobeMascot";
import { FlagDisplay } from "@/components/FlagDisplay";
import { PlayStoryIcon } from "@/components/StoryIcons";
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
  const { profile, profileModalOpen, openProfileModal } = useProfile();
  const mode = profile.audio_mode;

  useTvSpatialNavigation({
    enabled: !profileModalOpen,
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

  return (
    <TvSafeFrame>
      <TopHud showProfile showParentLock />

      <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
        <GlobeMascot className="h-36 w-44 lg:h-44 lg:w-52" />

        <div className="space-y-1.5">
          <h1 className="font-display text-5xl font-bold tracking-tight text-slate-800 lg:text-7xl">
            AroundTheWorld
          </h1>
          <p className="text-xl font-extrabold text-slate-600 lg:text-3xl">
            {bi(mode, "Ayo Mengenal Bendera Dunia!", "Let's Learn World Flags!")}
          </p>
        </div>

        {/* 5 Featured Vector Flags Strip */}
        <div className="flex items-center justify-center gap-4 py-2 lg:gap-6">
          {FEATURED_FLAGS.map((f) => (
            <FlagDisplay
              key={f.iso2}
              iso2={f.iso2}
              alt={bi(mode, f.id, f.en)}
              className="h-20 w-28 lg:h-24 lg:w-36"
            />
          ))}
        </div>

        {/* Giant TV Primary CTA */}
        <TvFocusableButton
          defaultFocus
          onClick={handleStart}
          className="font-display mt-2 flex items-center gap-4 rounded-full bg-orange-500 px-10 py-4 text-2xl font-bold text-white shadow-lg lg:px-14 lg:py-5 lg:text-4xl"
        >
          <PlayStoryIcon className="h-10 w-10 lg:h-12 lg:w-12" />
          <span>{bi(mode, "Ayo Main!", "Let's Play!")}</span>
        </TvFocusableButton>

        <p className="text-base font-bold text-slate-500 lg:text-xl">
          {bi(mode, "Tekan tombol OK di Remote TV", "Press OK on TV Remote")}
        </p>
      </div>
    </TvSafeFrame>
  );
}
