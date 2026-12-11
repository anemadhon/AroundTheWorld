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
    router.push("/tv/world");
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
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<PassportStoryIcon className="h-11 w-11" />}
        title={bi(mode, "Paspor Keliling Dunia", "World Passport")}
        showParentLock={false}
      />

      {/* Open Blue & Cream Passport Spread */}
      <div className="flex flex-1 gap-4 overflow-hidden rounded-[36px] bg-blue-600 p-4 shadow-xl">
        {/* Left Passport Page */}
        <div className="flex w-[32%] shrink-0 flex-col gap-4 rounded-3xl bg-[#FFFBF2] p-6">
          <div className="text-sm font-extrabold tracking-wide text-blue-600">
            {bi(mode, "PASPOR PENJELAJAH", "EXPLORER ID")}
          </div>

          <div className="flex items-center gap-4 rounded-2xl border-[3px] border-[#DBEAFE] bg-white p-4">
            <ChildAvatarIcon gender={profile.gender} className="h-16 w-16 shrink-0" />
            <div>
              <div className="font-display text-3xl font-bold text-slate-800">
                {profile.profile_completed && profile.nickname
                  ? profile.nickname
                  : bi(mode, "Anak", "Child")}
              </div>
              <div className="text-base font-bold text-slate-500">
                {primaryLang(mode, "Usia", "Age")} {profile.age_years}{" "}
                {primaryLang(mode, "thn", "yrs")}
              </div>
              <div className="flex items-center gap-1.5 text-base font-extrabold text-orange-500">
                <FlameStreakStoryIcon className="h-6 w-6" />
                <span>
                  {profile.current_streak_days}{" "}
                  {primaryLang(mode, "Hari Beruntun", "Day Streak")}
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl bg-[#EFF7FF] p-4">
            <div className="text-sm font-extrabold text-slate-500">
              {bi(mode, "Koleksi Bendera Dunia", "World Flag Collection")}
            </div>
            <div className="font-display text-3xl font-bold text-blue-600">
              {unlockedCount} / {totalFlags}{" "}
              {primaryLang(mode, "Stempel", "Stamps")}
            </div>
            <div className="mt-2 h-3.5 w-full overflow-hidden rounded-full bg-slate-300">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>

          <div className="flex flex-1 flex-col gap-2 overflow-y-auto pr-1">
            {FILTER_TABS.map((t, idx) => (
              <TvFocusableButton
                key={t.slug}
                defaultFocus={idx === 0}
                onClick={() => setActiveTab(t.slug)}
                className={`flex items-center gap-3 rounded-2xl px-4 py-2 text-left text-lg font-extrabold ${
                  activeTab === t.slug
                    ? "bg-blue-600 text-white"
                    : "border-2 border-[#DBEAFE] bg-white text-slate-700"
                }`}
              >
                <ContinentStoryIcon slug={t.slug} className="h-8 w-8 shrink-0" />
                <span>{primaryLang(mode, t.id, t.en)}</span>
              </TvFocusableButton>
            ))}
          </div>
        </div>

        {/* Right Passport Page: Stamp Grid */}
        <div className="flex flex-1 flex-col gap-4 overflow-hidden rounded-3xl bg-[#FFFBF2] p-6">
          <h2 className="font-display text-2xl font-bold text-slate-800 lg:text-3xl">
            {bi(mode, "Stempel Negara Terkumpul", "Collected Stamps")}
          </h2>

          <div className="grid flex-1 content-start grid-cols-3 gap-4 overflow-y-auto p-1">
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
                  className={`flex h-[225px] flex-col items-center justify-center gap-2 rounded-3xl p-4 text-center ${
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
                        className="h-24 w-36"
                      />
                      <div className="font-display text-xl font-bold text-slate-800 lg:text-2xl">
                        {primaryLang(mode, st.name.id, st.name.en)}
                      </div>
                      <div className="flex items-center gap-1.5 text-sm font-extrabold text-amber-600 lg:text-base">
                        {subName && <span>{subName}</span>}
                        <span className="flex items-center gap-0.5">
                          {[1, 2, 3].map((n) => (
                            <StarStoryIcon
                              key={n}
                              className="h-5 w-5"
                              filled={n <= earnedCount}
                            />
                          ))}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex h-20 w-28 items-center justify-center rounded-2xl bg-slate-200 font-display text-4xl font-bold text-slate-500">
                        ?
                      </div>
                      <div className="font-display text-lg font-bold text-slate-500">
                        {primaryLang(mode, "Belum Terbuka", "Locked")}
                      </div>
                      <div className="text-xs font-bold text-slate-400">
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
