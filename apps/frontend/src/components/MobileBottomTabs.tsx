"use client";

import React from "react";
import { usePathname, useRouter } from "next/navigation";
import { useProfile } from "@/context/ProfileContext";
import { audioManager } from "@/lib/audio";
import { primaryLang } from "@/lib/i18n";
import {
  GlobeStoryIcon,
  HomeStoryIcon,
  LockStoryIcon,
  StarStoryIcon,
} from "@/components/StoryIcons";

/**
 * Floating 4-tab bottom navigation bar shown exclusively on Mobile Phone (< md).
 * Hidden on Tablet Landscape & Android TV (>= 768px) to preserve 10-foot D-Pad chrome.
 * Uses the unified Sky Storybook StoryIcons library — with the Stars tab opening
 * the "How to Earn Stars & World Passport" modal directly.
 */
export function MobileBottomTabs() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile, starsModalOpen, openStarsModal, openProfileModal } = useProfile();
  const mode = profile.audio_mode;

  const enterWorld = (activeChild = profile) => {
    audioManager.setVoiceProfile(activeChild.gender, activeChild.age_years);
    audioManager.playSfx("tick");
    const name = activeChild.nickname?.trim();
    if (name && pathname === "/tv") {
      audioManager.speakBilingual(
        {
          id: `Ayo keliling dunia, ${name}!`,
          en: `Let's explore the world, ${name}!`,
        },
        activeChild.audio_mode,
        activeChild.ui_locale
      );
    }
    router.push("/tv/world");
  };

  const isHome = pathname === "/tv" && !starsModalOpen;
  const isStarsOrPassport = starsModalOpen || pathname.startsWith("/tv/passport");
  const isParent = pathname.startsWith("/tv/parent") && !starsModalOpen;
  const isWorld =
    !isHome &&
    !isStarsOrPassport &&
    !isParent &&
    (pathname.startsWith("/tv/world") ||
      pathname.startsWith("/tv/continent") ||
      pathname.startsWith("/tv/map") ||
      pathname.startsWith("/tv/explore") ||
      pathname.startsWith("/tv/games") ||
      pathname.startsWith("/tv/builder") ||
      pathname.startsWith("/tv/puzzle") ||
      pathname.startsWith("/tv/country"));

  const tabs = [
    {
      id: "home",
      active: isHome,
      label: primaryLang(mode, "Beranda", "Home"),
      icon: <HomeStoryIcon className="h-6 w-6" />,
      onClick: () => {
        audioManager.stopSpeech();
        audioManager.playSfx("tick");
        router.push("/tv");
      },
    },
    {
      id: "world",
      active: isWorld,
      label: primaryLang(mode, "Benua", "World"),
      icon: <GlobeStoryIcon className="h-6 w-6" />,
      onClick: () => {
        audioManager.stopSpeech();
        if (!profile.profile_completed) {
          audioManager.playSfx("pop");
          openProfileModal((saved) => enterWorld(saved));
          return;
        }
        enterWorld(profile);
      },
    },
    {
      id: "stars",
      active: isStarsOrPassport,
      label: `${profile.total_stars} ${primaryLang(mode, "Bintang", "Stars")}`,
      icon: <StarStoryIcon className="h-6 w-6" />,
      highlightAmber: true,
      onClick: () => {
        audioManager.stopSpeech();
        openStarsModal();
      },
    },
    {
      id: "parent",
      active: isParent,
      label: primaryLang(mode, "Ortu", "Parent"),
      icon: <LockStoryIcon className="h-6 w-6" />,
      onClick: () => {
        audioManager.stopSpeech();
        audioManager.playSfx("tick");
        router.push("/tv/parent");
      },
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-md md:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
    >
      <div className="grid grid-cols-4 gap-1 rounded-[26px] border-2 border-[#DBEAFE] bg-white/95 p-1.5 shadow-xl">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={tab.onClick}
            className={`flex min-h-[52px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 py-1 transition-transform active:scale-95 ${
              tab.active
                ? tab.highlightAmber
                  ? "border border-amber-300 bg-amber-50 text-amber-700"
                  : "border border-blue-200 bg-[#EFF7FF] text-blue-700"
                : tab.highlightAmber
                  ? "text-amber-700"
                  : "text-slate-500"
            }`}
          >
            <span
              className={
                tab.active || tab.highlightAmber ? "opacity-100" : "opacity-65"
              }
            >
              {tab.icon}
            </span>
            <span className="truncate text-[11px] font-extrabold leading-tight">
              {tab.label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
