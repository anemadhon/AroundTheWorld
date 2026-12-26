"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/context/ProfileContext";
import { TvFocusableButton } from "@/lib/tvNav";
import { audioManager } from "@/lib/audio";
import { bi } from "@/lib/i18n";
import {
  BackArrowStoryIcon,
  ChildAvatarIcon,
  GlobeStoryIcon,
  HomeStoryIcon,
  LockStoryIcon,
  SoundStoryIcon,
  StarStoryIcon,
} from "@/components/StoryIcons";

interface TopHudProps {
  title?: string;
  titleIcon?: React.ReactNode;
  showBack?: boolean;
  onBack?: () => void;
  backLabel?: string;
  showHomeIcon?: boolean;
  showProfile?: boolean;
  showParentLock?: boolean;
  centerSlot?: React.ReactNode;
}

export function TopHud({
  title,
  titleIcon,
  showBack = false,
  onBack,
  backLabel,
  showHomeIcon,
  showProfile = false,
  showParentLock = true,
  centerSlot,
}: TopHudProps) {
  const router = useRouter();
  const { profile, cycleAudioMode, openProfileModal, openStarsModal } = useProfile();
  const [muted, setMuted] = React.useState(() => audioManager.isMuted());

  React.useEffect(() => {
    setMuted(audioManager.isMuted());
    return audioManager.subscribeMute(setMuted);
  }, []);

  const displayHomeIcon = showHomeIcon ?? showBack;

  const mode = profile.audio_mode;
  const langLabel =
    mode === "bilingual" ? "ID + EN" : mode === "id" ? "ID" : "EN";

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    audioManager.setMuted(next);
  };

  const handleBack = () => {
    audioManager.stopSpeech();
    if (onBack) {
      onBack();
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/tv/world");
    }
  };

  const resolvedBackLabel = backLabel ?? bi(mode, "Kembali", "Back");
  const ageUnit = mode === "en" ? "yrs" : "thn";
  const parentLabel = bi(mode, "Orang Tua", "Parents");

  return (
    <header className="flex w-full shrink-0 flex-wrap items-center justify-between gap-2 md:flex-nowrap md:gap-4">
      <div className="flex min-w-0 items-center gap-2 md:gap-3">
        {showBack && (
          <TvFocusableButton
            onClick={handleBack}
            aria-label={resolvedBackLabel}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm md:h-auto md:w-auto md:gap-2 md:py-2 md:pl-2.5 md:pr-5 md:text-lg md:font-extrabold md:text-slate-800 lg:text-xl"
          >
            <BackArrowStoryIcon className="h-7 w-7 md:h-8 md:w-8" />
            <span className="hidden md:inline">{resolvedBackLabel}</span>
          </TvFocusableButton>
        )}

        {displayHomeIcon && (
          <TvFocusableButton
            onClick={() => {
              audioManager.stopSpeech();
              router.push("/tv");
            }}
            aria-label="Home"
            title="Home"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm md:h-12 md:w-12 lg:h-14 lg:w-14"
          >
            <HomeStoryIcon className="h-6 w-6 md:h-8 md:w-8 lg:h-9 lg:w-9" />
          </TvFocusableButton>
        )}

        {showProfile && (
          <TvFocusableButton
            onClick={() => openProfileModal()}
            aria-label="Child Profile"
            className="flex min-w-0 items-center gap-2 rounded-full border-[3px] border-[#DBEAFE] bg-white py-1 pl-1.5 pr-3 shadow-sm md:gap-3 md:py-1.5 md:pl-2 md:pr-5"
          >
            <ChildAvatarIcon
              gender={profile.gender}
              className="h-8 w-8 shrink-0 md:h-11 md:w-11"
            />
            <span className="truncate text-sm font-extrabold text-slate-800 md:text-lg lg:text-xl">
              {profile.profile_completed && profile.nickname
                ? `${profile.nickname} • ${profile.age_years} ${ageUnit}`
                : bi(mode, "Anak", "Child")}
            </span>
          </TvFocusableButton>
        )}

        {title && (
          <div className="flex min-w-0 items-center gap-1.5 md:gap-3">
            {titleIcon && (
              <span className="inline-flex shrink-0">{titleIcon}</span>
            )}
            <h1 className="font-display truncate text-base font-bold text-slate-800 sm:text-lg md:text-2xl lg:text-3xl">
              {title}
            </h1>
          </div>
        )}
      </div>

      {centerSlot && (
        <div className="order-last flex w-full items-center justify-center md:order-none md:w-auto">
          {centerSlot}
        </div>
      )}

      <div className="flex shrink-0 items-center gap-1.5 md:gap-3">
        {/* Interactive Star Counter Button (Tablet & Android TV; on Mobile stars live in bottom tab bar) */}
        <TvFocusableButton
          onClick={openStarsModal}
          aria-label={bi(mode, "Bintang & Paspor Dunia", "Stars & World Passport")}
          title={bi(mode, "Bintang & Paspor Dunia", "Stars & World Passport")}
          className="hidden items-center gap-2 rounded-full border-[3px] border-amber-400 bg-white py-1.5 pl-3 pr-5 shadow-sm md:flex"
        >
          <StarStoryIcon className="h-8 w-8" />
          <span className="text-lg font-extrabold text-slate-800 lg:text-xl">
            {profile.total_stars}
          </span>
        </TvFocusableButton>

        {/* Bilingual Mode Quick Switch */}
        <TvFocusableButton
          onClick={cycleAudioMode}
          aria-label="Switch language"
          className="flex items-center gap-1.5 rounded-full border-[2.5px] border-blue-600 bg-white px-2.5 py-1 text-xs font-extrabold text-blue-600 shadow-sm md:gap-2 md:border-[3px] md:py-1.5 md:pl-2.5 md:pr-4 md:text-lg lg:text-xl"
        >
          <GlobeStoryIcon className="h-5 w-5 shrink-0 md:h-8 md:w-8" />
          <span>{langLabel}</span>
        </TvFocusableButton>

        {/* Mute Toggle */}
        <TvFocusableButton
          onClick={toggleMute}
          aria-label="Audio mute"
          className="flex h-9 w-9 items-center justify-center rounded-full border-[2.5px] border-[#DBEAFE] bg-white shadow-sm md:h-13 md:w-13 md:border-[3px]"
        >
          <SoundStoryIcon className="h-6 w-6 md:h-9 md:w-9" muted={muted} />
        </TvFocusableButton>

        {/* Parent Lock (shown in TopHud on Tablet/TV; on Mobile it lives in MobileBottomTabs!) */}
        {showParentLock && (
          <TvFocusableButton
            onClick={() => router.push("/tv/parent")}
            className="hidden items-center gap-2 rounded-full border-2 border-slate-300 bg-white py-1.5 pl-3 pr-4 text-base font-bold text-slate-600 shadow-sm md:flex lg:text-lg"
          >
            <LockStoryIcon className="h-7 w-7" />
            <span>{parentLabel}</span>
          </TvFocusableButton>
        )}
      </div>
    </header>
  );
}
