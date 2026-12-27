"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  ChildAvatarIcon,
  ContinentStoryIcon,
  FlameStreakStoryIcon,
  PassportStoryIcon,
  StarStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang, secondaryLang } from "@/lib/i18n";
import type { PassportResponse } from "@/types/api";

const FILTER_TABS = [
  { slug: "all", id: "Semua Benua", en: "All Continents" },
  { slug: "asia", id: "Asia", en: "Asia" },
  { slug: "europe", id: "Eropa", en: "Europe" },
  { slug: "north-america", id: "Amerika Utara", en: "North America" },
  { slug: "south-america", id: "Amerika Selatan", en: "South America" },
  { slug: "africa", id: "Afrika", en: "Africa" },
  { slug: "oceania", id: "Oseania", en: "Oceania" },
];

export default function PassportPage() {
  const router = useRouter();
  const { profile } = useProfile();
  const mode = profile.audio_mode;

  const [data, setData] = useState<PassportResponse | null>(null);
  const [activeTab, setActiveTab] = useState("all");

  const handleBack = () => {
    audioManager.stopSpeech();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/tv");
    }
  };

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  useEffect(() => {
    api
      .getPassport(profile.id)
      .then(setData)
      .catch(() => {});
  }, [profile.id]);

  const filteredStamps = (data?.stamps || [])
    .filter((s) => activeTab === "all" || s.continent_slug === activeTab)
    .sort((a, b) => Number(b.stamp_unlocked) - Number(a.stamp_unlocked))
    .slice(0, 12);

  const unlockedCount = data?.unlocked_stamps_count ?? 0;
  const totalFlags = data?.total_world_flags ?? 195;
  const pct = Math.max(4, Math.round((unlockedCount / totalFlags) * 100));

  return (
    <TvSafeFrame showMobileTabs>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<PassportStoryIcon className="h-9 w-9 md:h-11 md:w-11" />}
        title={bi(mode, "Paspor Keliling Dunia", "World Passport")}
        showParentLock={false}
      />

      {/* Open Blue & Cream Passport Spread (Stacked on Mobile, 2-Page Spread on Tablet/TV) */}
      <div className="flex flex-1 flex-col gap-3 rounded-[28px] bg-blue-600 p-3 shadow-xl md:flex-row md:gap-4 md:overflow-hidden md:rounded-[36px] md:p-4">
        {/* Top (Mobile) / Left (Tablet/TV) Passport Page */}
        <div className="flex w-full shrink-0 flex-col gap-3 rounded-2xl bg-[#FFFBF2] p-4 md:w-[32%] md:gap-4 md:rounded-3xl md:p-6">
          <div className="hidden text-sm font-extrabold tracking-wide text-blue-600 md:block">
            {bi(mode, "PASPOR PENJELAJAH", "EXPLORER ID")}
          </div>

          <div className="flex items-center gap-3 rounded-2xl border-[3px] border-[#DBEAFE] bg-white p-3 md:gap-4 md:p-4">
            <ChildAvatarIcon
              gender={profile.gender}
              className="h-12 w-12 shrink-0 md:h-16 md:w-16"
            />
            <div className="min-w-0 flex-1">
              <div className="font-display truncate text-xl font-bold text-slate-800 md:text-3xl">
                {profile.profile_completed && profile.nickname
                  ? profile.nickname
                  : bi(mode, "Anak", "Child")}
              </div>
              <div className="text-xs font-bold text-slate-500 md:text-base">
                {primaryLang(mode, "Usia", "Age")} {profile.age_years}{" "}
                {primaryLang(mode, "thn", "yrs")}
              </div>
              <div className="flex items-center gap-1 text-xs font-extrabold text-orange-500 md:gap-1.5 md:text-base">
                <FlameStreakStoryIcon className="h-4 w-4 md:h-6 md:w-6" />
                <span>
                  {profile.current_streak_days}{" "}
                  {primaryLang(mode, "Hari Beruntun", "Day Streak")}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#EFF7FF] p-3 md:p-4">
            <div className="text-xs font-extrabold text-slate-500 md:text-sm">
              {bi(mode, "Koleksi Bendera Dunia", "World Flag Collection")}
            </div>
            <div className="font-display text-2xl font-bold text-blue-600 md:text-3xl">
              {unlockedCount} / {totalFlags}{" "}
              {primaryLang(mode, "Stempel", "Stamps")}
            </div>
            <div className="mt-2 h-3 w-full overflow-hidden rounded-full bg-slate-300 md:h-3.5">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          {/* Horizontal Scrollable Tabs on Mobile, Vertical Stack on Tablet/TV */}
          <div className="no-scrollbar flex flex-row gap-2 overflow-x-auto pb-0.5 md:flex-1 md:flex-col md:overflow-y-auto md:overflow-x-visible md:pr-1">
            {FILTER_TABS.map((t, idx) => (
              <TvFocusableButton
                key={t.slug}
                defaultFocus={idx === 0}
                onClick={() => setActiveTab(t.slug)}
                className={`flex shrink-0 items-center gap-2 whitespace-nowrap rounded-full px-3.5 py-1.5 text-left text-xs font-extrabold md:gap-3 md:rounded-2xl md:px-4 md:py-2 md:text-lg ${
                  activeTab === t.slug
                    ? "bg-blue-600 text-white"
                    : "border-2 border-[#DBEAFE] bg-white text-slate-700"
                }`}
              >
                <ContinentStoryIcon
                  slug={t.slug}
                  className="h-5 w-5 shrink-0 md:h-8 md:w-8"
                />
                <span>{primaryLang(mode, t.id, t.en)}</span>
              </TvFocusableButton>
            ))}
          </div>
        </div>

        {/* Bottom (Mobile) / Right (Tablet/TV) Passport Page: Stamp Grid */}
        <div className="flex flex-1 flex-col gap-3 rounded-2xl bg-[#FFFBF2] p-4 md:gap-4 md:overflow-hidden md:rounded-3xl md:p-6">
          <h2 className="font-display text-xl font-bold text-slate-800 md:text-2xl lg:text-3xl">
            {bi(mode, "Stempel Negara Terkumpul", "Collected Stamps")}
          </h2>

          <div className="grid flex-1 content-start grid-cols-2 gap-3 p-0.5 md:grid-cols-3 md:gap-4 md:overflow-y-auto md:p-1">
            {filteredStamps.map((st) => {
              const subName = secondaryLang(mode, st.name.id, st.name.en);
              const earnedCount = Math.max(1, st.stars);
              return (
                <TvFocusableButton
                  key={st.iso2}
                  onClick={() => {
                    if (st.stamp_unlocked) {
                      audioManager.speakBilingual(
                        st.name,
                        profile.audio_mode,
                        profile.ui_locale
                      );
                    }
                  }}
                  className={`flex h-44 flex-col items-center justify-center gap-1.5 rounded-2xl p-3 text-center md:h-[225px] md:gap-2 md:rounded-3xl md:p-4 ${
                    st.stamp_unlocked
                      ? "border-[3px] border-emerald-500 bg-white shadow-sm"
                      : "border-[3px] border-dashed border-slate-300 bg-slate-100"
                  }`}
                >
                  {st.stamp_unlocked ? (
                    <>
                      <FlagDisplay
                        iso2={st.iso2}
                        alt={primaryLang(mode, st.name.id, st.name.en)}
                        className="h-18 w-24 md:h-24 md:w-36"
                      />
                      <div className="font-display text-base font-bold leading-tight text-slate-800 md:text-xl lg:text-2xl">
                        {primaryLang(mode, st.name.id, st.name.en)}
                      </div>
                      <div className="flex items-center gap-1 text-xs font-extrabold text-amber-600 md:gap-1.5 md:text-sm lg:text-base">
                        {subName && <span className="hidden sm:inline">{subName}</span>}
                        <span className="flex items-center gap-0.5">
                          {[1, 2, 3].map((n) => (
                            <StarStoryIcon
                              key={n}
                              className="h-4 w-4 md:h-5 md:w-5"
                              filled={n <= earnedCount}
                            />
                          ))}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex h-16 w-24 items-center justify-center rounded-xl bg-slate-200 font-display text-3xl font-bold text-slate-500 md:h-20 md:w-28 md:rounded-2xl md:text-4xl">
                        ?
                      </div>
                      <div className="font-display text-sm font-bold text-slate-500 md:text-lg">
                        {primaryLang(mode, "Belum Terbuka", "Locked")}
                      </div>
                      <div className="text-[11px] font-bold text-slate-400 md:text-xs">
                        {primaryLang(mode, "Ayo main kuis!", "Play quizzes to unlock!")}
                      </div>
                    </>
                  )}
                </TvFocusableButton>
              );
            })}
          </div>
        </div>
      </div>
    </TvSafeFrame>
  );
}
