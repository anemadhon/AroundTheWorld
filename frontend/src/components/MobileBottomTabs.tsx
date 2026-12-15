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
  PassportStoryIcon,
} from "@/components/StoryIcons";

/**
 * Floating 4-tab bottom navigation bar shown exclusively on Mobile Phone (< md).
 * Hidden on Tablet Landscape & Android TV (>= 768px) to preserve 10-foot D-Pad chrome.
 * Uses the exact unified Sky Storybook StoryIcons library.
 */
export function MobileBottomTabs() {
  const pathname = usePathname();
  const router = useRouter();
  const { profile } = useProfile();
  const mode = profile.audio_mode;

  const isHome = pathname === "/tv";
  const isPassport = pathname.startsWith("/tv/passport");
  const isParent = pathname.startsWith("/tv/parent");
  const isWorld =
    !isHome &&
    !isPassport &&
    !isParent &&
    (pathname.startsWith("/tv/world") ||
      pathname.startsWith("/tv/continent") ||
      pathname.startsWith("/tv/map") ||
      pathname.startsWith("/tv/explore") ||
      pathname.startsWith("/tv/country"));

  const tabs = [
    {
      id: "home",
      href: "/tv",
      active: isHome,
      label: primaryLang(mode, "Beranda", "Home"),
      icon: <HomeStoryIcon className="h-6 w-6" />,
    },
    {
      id: "world",
      href: "/tv/world",
      active: isWorld,
      label: primaryLang(mode, "Benua", "World"),
      icon: <GlobeStoryIcon className="h-6 w-6" />,
    },
    {
      id: "passport",
      href: "/tv/passport",
      active: isPassport,
      label: primaryLang(mode, "Paspor", "Passport"),
      icon: <PassportStoryIcon className="h-6 w-6" />,
    },
    {
      id: "parent",
      href: "/tv/parent",
      active: isParent,
      label: primaryLang(mode, "Ortu", "Parent"),
      icon: <LockStoryIcon className="h-6 w-6" />,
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
            onClick={() => {
              audioManager.stopSpeech();
              audioManager.playSfx("tick");
              router.push(tab.href);
            }}
            className={`flex min-h-[52px] touch-manipulation flex-col items-center justify-center gap-0.5 rounded-[18px] px-1 py-1 transition-transform active:scale-95 ${
              tab.active
                ? "border border-blue-200 bg-[#EFF7FF] text-blue-700"
                : "text-slate-500"
            }`}
          >
            <span className={tab.active ? "opacity-100" : "opacity-65"}>
              {tab.icon}
            </span>
            <span className="text-[11px] font-extrabold leading-tight">
              {tab.label}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
