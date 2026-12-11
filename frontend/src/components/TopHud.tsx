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
  const { profile, cycleAudioMode, openProfileModal } = useProfile();
  const [muted, setMuted] = React.useState(false);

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
    <header className="flex w-full shrink-0 items-center justify-between gap-4">
      <div className="flex items-center gap-3">
        {showBack && (
          <TvFocusableButton
            onClick={handleBack}
            className="flex shrink-0 items-center gap-2 rounded-full border-[3px] border-[#DBEAFE] bg-white py-2 pl-2.5 pr-5 text-lg font-extrabold text-slate-800 shadow-sm lg:text-xl"
          >
            <BackArrowStoryIcon className="h-8 w-8" />
            <span>{resolvedBackLabel}</span>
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
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm lg:h-14 lg:w-14"
          >
            <HomeStoryIcon className="h-8 w-8 lg:h-9 lg:w-9" />
          </TvFocusableButton>
        )}

        {showProfile && (
          <TvFocusableButton
            onClick={() => openProfileModal()}
            aria-label="Child Profile"
            className="flex items-center gap-3 rounded-full border-[3px] border-[#DBEAFE] bg-white py-1.5 pl-2 pr-5 shadow-sm"
          >
            <ChildAvatarIcon gender={profile.gender} className="h-11 w-11" />
            <span className="text-lg font-extrabold text-slate-800 lg:text-xl">
              {profile.profile_completed && profile.nickname
                ? `${profile.nickname} • ${profile.age_years} ${ageUnit}`
                : bi(mode, "Anak", "Child")}
            </span>
          </TvFocusableButton>
        )}

        {title && (
          <div className="flex items-center gap-3">
            {titleIcon}
            <h1 className="font-display text-2xl font-bold text-slate-800 lg:text-3xl">
              {title}
            </h1>
          </div>
        )}
      </div>

      {centerSlot && <div className="flex items-center">{centerSlot}</div>}

      <div className="flex items-center gap-3">
        {/* Star Counter Pill */}
        <div className="flex items-center gap-2 rounded-full border-[3px] border-amber-400 bg-white py-1.5 pl-3 pr-5 shadow-sm">
          <StarStoryIcon className="h-8 w-8" />
          <span className="text-lg font-extrabold text-slate-800 lg:text-xl">
            {profile.total_stars}
          </span>
        </div>

        {/* Bilingual Mode Quick Switch */}
        <TvFocusableButton
          onClick={cycleAudioMode}
          aria-label="Switch language"
          className="flex items-center gap-2 rounded-full border-[3px] border-blue-600 bg-white py-1.5 pl-2.5 pr-4 text-lg font-extrabold text-blue-600 shadow-sm lg:text-xl"
        >
          <GlobeStoryIcon className="h-8 w-8" />
          <span>{langLabel}</span>
        </TvFocusableButton>

        {/* Mute Toggle */}
        <TvFocusableButton
          onClick={toggleMute}
          aria-label="Audio mute"
          className="flex h-13 w-13 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm"
        >
          <SoundStoryIcon className="h-9 w-9" muted={muted} />
        </TvFocusableButton>

        {/* Parent Lock (Parental Gate) */}
        {showParentLock && (
          <TvFocusableButton
            onClick={() => router.push("/tv/parent")}
            className="flex items-center gap-2 rounded-full border-2 border-slate-300 bg-white py-1.5 pl-3 pr-4 text-base font-bold text-slate-600 shadow-sm lg:text-lg"
          >
            <LockStoryIcon className="h-7 w-7" />
            <span>{parentLabel}</span>
          </TvFocusableButton>
        )}
      </div>
    </header>
  );
}
