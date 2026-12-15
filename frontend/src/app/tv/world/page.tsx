"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  ContinentStoryIcon,
  PassportStoryIcon,
  PlaneStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang, secondaryLang } from "@/lib/i18n";
import type { ContinentSummary } from "@/types/api";

export default function TvWorldMapPage() {
  const router = useRouter();
  const { profile, profileModalOpen } = useProfile();
  const mode = profile.audio_mode;

  const [continents, setContinents] = useState<ContinentSummary[]>([]);
  const [loading, setLoading] = useState(true);

  useTvSpatialNavigation({
    enabled: !profileModalOpen,
    onBack: () => router.push("/tv"),
  });

  useEffect(() => {
    api
      .getContinents(profile.id)
      .then(setContinents)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [profile.id]);

  const totalMastered = continents.reduce((sum, c) => sum + c.mastered_count, 0);

  return (
    <TvSafeFrame showMobileTabs>
      <TopHud
        showHomeIcon
        showProfile
        title={bi(mode, "Pilih Benua", "Choose a Continent")}
        showParentLock
      />

      {/* Quick Action Strip: Pesawat Petualang & Paspor */}
      <div className="grid shrink-0 grid-cols-2 gap-3 md:gap-5">
        <TvFocusableButton
          onClick={() => router.push("/tv/daily-review")}
          className="flex flex-col items-start justify-between gap-2 rounded-2xl bg-orange-500 p-3.5 text-left text-white shadow-md md:flex-row md:items-center md:rounded-3xl md:px-7 md:py-4"
        >
          <div className="flex items-center gap-2.5 md:gap-4">
            <PlaneStoryIcon className="h-10 w-10 shrink-0 md:h-14 md:w-14" />
            <div>
              <div className="font-display text-base font-bold leading-tight md:text-2xl lg:text-3xl">
                {primaryLang(mode, "Pesawat Petualang", "Adventure Plane")}
              </div>
              <div className="text-xs font-bold text-orange-100 md:text-base lg:text-lg">
                <span className="md:hidden">
                  {primaryLang(mode, "5 Soal Harian", "5 Daily Quizzes")}
                </span>
                <span className="hidden md:inline">
                  {bi(mode, "Latihan Harian", "Daily Review")}
                </span>
              </div>
            </div>
          </div>
          <span className="hidden rounded-full bg-white/25 px-4 py-1.5 text-base font-extrabold md:inline-block lg:text-lg">
            {bi(mode, "5 Soal Seru!", "5 Fun Quizzes!")}
          </span>
        </TvFocusableButton>

        <TvFocusableButton
          onClick={() => router.push("/tv/passport")}
          className="flex flex-col items-start justify-between gap-2 rounded-2xl bg-blue-600 p-3.5 text-left text-white shadow-md md:flex-row md:items-center md:rounded-3xl md:px-7 md:py-4"
        >
          <div className="flex items-center gap-2.5 md:gap-4">
            <PassportStoryIcon className="h-10 w-10 shrink-0 md:h-14 md:w-14" />
            <div>
              <div className="font-display text-base font-bold leading-tight md:text-2xl lg:text-3xl">
                {primaryLang(mode, "Paspor Dunia", "World Passport")}
              </div>
              <div className="text-xs font-bold text-blue-100 md:text-base lg:text-lg">
                <span className="md:hidden">
                  {totalMastered} / 195 {primaryLang(mode, "Stempel", "Stamps")}
                </span>
                <span className="hidden md:inline">
                  {bi(mode, "Koleksi Stempel Bendera", "Flag Stamp Collection")}
                </span>
              </div>
            </div>
          </div>
          <span className="hidden rounded-full bg-white/25 px-4 py-1.5 text-base font-extrabold md:inline-block lg:text-lg">
            {totalMastered} / 195 {primaryLang(mode, "Stempel", "Stamps")}
          </span>
        </TvFocusableButton>
      </div>

      {/* 2x3 Mobile Grid / 3x2 Tablet & Android TV Grid of 6 Continents */}
      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-2xl text-slate-600 md:text-3xl">
          {bi(mode, "Memuat Peta Dunia...", "Loading World Map...")}
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-3 md:grid-rows-2 md:gap-5">
          {continents.map((c, idx) => {
            const pct =
              c.total_flags > 0
                ? Math.max(6, Math.round((c.mastered_count / c.total_flags) * 100))
                : 6;
            const subName = secondaryLang(mode, c.name.id, c.name.en);
            return (
              <TvFocusableButton
                key={c.slug}
                defaultFocus={idx === 0}
                onClick={() => router.push(`/tv/continent/${c.slug}`)}
                className="flex flex-col justify-between gap-2.5 rounded-2xl border-[3px] border-[#DBEAFE] bg-white p-3.5 text-left shadow-sm md:gap-0 md:rounded-3xl md:p-6"
              >
                <div className="flex items-start justify-between gap-1.5 md:gap-2">
                  <div className="min-w-0">
                    <div className="font-display truncate text-base font-bold text-slate-800 md:text-2xl lg:text-3xl">
                      {primaryLang(mode, c.name.id, c.name.en)}
                    </div>
                    {subName && (
                      <div className="hidden text-base font-bold text-slate-500 md:block lg:text-lg">
                        {subName}
                      </div>
                    )}
                  </div>
                  <ContinentStoryIcon
                    slug={c.slug}
                    className="h-8 w-8 shrink-0 md:h-11 md:w-11"
                  />
                </div>

                <div className="flex items-center gap-2 py-0.5 md:gap-3 md:py-1">
                  {c.preview_iso2.slice(0, 3).map((iso, fIdx) => (
                    <FlagDisplay
                      key={iso}
                      iso2={iso}
                      alt={iso}
                      className={`h-11 w-[62px] sm:h-12 sm:w-16 md:h-12 md:w-18 lg:h-14 lg:w-20 ${
                        fIdx === 2 ? "hidden sm:block" : ""
                      }`}
                    />
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="text-xs font-extrabold text-slate-700 md:text-base lg:text-lg">
                    {c.mastered_count} / {c.total_flags}{" "}
                    {primaryLang(mode, "Bendera", "Flags")}
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 md:h-3.5">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: c.theme_color_hex,
                      }}
                    />
                  </div>
                </div>
              </TvFocusableButton>
            );
          })}
        </div>
      )}
    </TvSafeFrame>
  );
}
