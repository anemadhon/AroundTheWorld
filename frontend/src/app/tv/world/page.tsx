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
    <TvSafeFrame>
      <TopHud
        showHomeIcon
        showProfile
        title={bi(mode, "Pilih Benua", "Choose a Continent")}
        showParentLock
      />

      {/* Quick Action Strip: Pesawat Petualang & Paspor */}
      <div className="grid shrink-0 grid-cols-2 gap-5">
        <TvFocusableButton
          onClick={() => router.push("/tv/daily-review")}
          className="flex items-center justify-between rounded-3xl bg-orange-500 px-7 py-4 text-left text-white shadow-md"
        >
          <div className="flex items-center gap-4">
            <PlaneStoryIcon className="h-14 w-14 shrink-0" />
            <div>
              <div className="font-display text-2xl font-bold lg:text-3xl">
                {primaryLang(mode, "Pesawat Petualang", "Adventure Plane")}
              </div>
              <div className="text-base font-bold text-orange-100 lg:text-lg">
                {bi(mode, "Latihan Harian", "Daily Review")}
              </div>
            </div>
          </div>
          <span className="rounded-full bg-white/25 px-4 py-1.5 text-base font-extrabold lg:text-lg">
            {bi(mode, "5 Soal Seru!", "5 Fun Quizzes!")}
          </span>
        </TvFocusableButton>

        <TvFocusableButton
          onClick={() => router.push("/tv/passport")}
          className="flex items-center justify-between rounded-3xl bg-blue-600 px-7 py-4 text-left text-white shadow-md"
        >
          <div className="flex items-center gap-4">
            <PassportStoryIcon className="h-14 w-14 shrink-0" />
            <div>
              <div className="font-display text-2xl font-bold lg:text-3xl">
                {primaryLang(mode, "Paspor Keliling Dunia", "World Passport")}
              </div>
              <div className="text-base font-bold text-blue-100 lg:text-lg">
                {bi(mode, "Koleksi Stempel Bendera", "Flag Stamp Collection")}
              </div>
            </div>
          </div>
          <span className="rounded-full bg-white/25 px-4 py-1.5 text-base font-extrabold lg:text-lg">
            {totalMastered} / 195 {primaryLang(mode, "Stempel", "Stamps")}
          </span>
        </TvFocusableButton>
      </div>

      {/* 3x2 Grid of 6 Continents */}
      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-3xl text-slate-600">
          {bi(mode, "Memuat Peta Dunia...", "Loading World Map...")}
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-3 grid-rows-2 gap-5">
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
                className="flex flex-col justify-between rounded-3xl border-[3px] border-[#DBEAFE] bg-white p-6 text-left shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-display text-2xl font-bold text-slate-800 lg:text-3xl">
                      {primaryLang(mode, c.name.id, c.name.en)}
                    </div>
                    {subName && (
                      <div className="text-base font-bold text-slate-500 lg:text-lg">
                        {subName}
                      </div>
                    )}
                  </div>
                  <ContinentStoryIcon slug={c.slug} className="h-11 w-11 shrink-0" />
                </div>

                <div className="flex items-center gap-3 py-1">
                  {c.preview_iso2.slice(0, 3).map((iso) => (
                    <FlagDisplay
                      key={iso}
                      iso2={iso}
                      alt={iso}
                      className="h-12 w-18 lg:h-14 lg:w-20"
                    />
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="text-base font-extrabold text-slate-700 lg:text-lg">
                    {c.mastered_count} / {c.total_flags}{" "}
                    {primaryLang(mode, "Bendera", "Flags")}
                  </div>
                  <div className="h-3.5 w-full overflow-hidden rounded-full bg-slate-200">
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
