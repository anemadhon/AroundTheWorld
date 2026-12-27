"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import { ContinentStoryIcon } from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang, secondaryLang } from "@/lib/i18n";
import type { ContinentSummary } from "@/types/api";

export default function TvWorldMapPage() {
  const router = useRouter();
  const { profile, loading: profileLoading, profileModalOpen, starsModalOpen } = useProfile();
  const mode = profile.audio_mode;

  const [continents, setContinents] = useState<ContinentSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const greetedRef = useRef(false);

  useTvSpatialNavigation({
    enabled: !profileModalOpen && !starsModalOpen,
    onBack: () => {
      audioManager.stopSpeech();
      router.push("/tv");
    },
  });

  // Speak welcome greeting right after arriving from Home (?greet=1)
  useEffect(() => {
    if (profileLoading || greetedRef.current) return;
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("greet") !== "1") return;

    greetedRef.current = true;
    window.history.replaceState(null, "", window.location.pathname);

    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    const name = profile.profile_completed ? profile.nickname?.trim() : "";
    audioManager.speakBilingual(
      {
        id: name ? `Ayo keliling dunia, ${name}!` : "Ayo keliling dunia!",
        en: name ? `Let's explore the world, ${name}!` : "Let's explore the world!",
      },
      profile.audio_mode,
      profile.ui_locale
    );
  }, [
    profileLoading,
    profile.gender,
    profile.age_years,
    profile.profile_completed,
    profile.nickname,
    profile.audio_mode,
    profile.ui_locale,
  ]);

  useEffect(() => {
    api
      .getContinents(profile.id)
      .then((list) => {
        setContinents(list);
        audioManager.setVoiceProfile(profile.gender, profile.age_years);
        for (const c of list) {
          audioManager.prefetchBilingual(c.name, profile.audio_mode, profile.ui_locale);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [profile.id, profile.gender, profile.age_years, profile.audio_mode, profile.ui_locale]);

  const handleSelectContinent = (c: ContinentSummary) => {
    audioManager.stopSpeech();
    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    audioManager.playSfx("pop");
    router.push(`/tv/continent/${c.slug}?greet=1`);
  };

  return (
    <TvSafeFrame showMobileTabs>
      <TopHud
        showHomeIcon
        showProfile
        title={bi(mode, "Pilih Benua", "Choose a Continent")}
        showParentLock
      />

      {/* Spacious Full-Focus 6 Continents Grid (2x3 on Mobile, 3x2 on Tablet & Android TV) */}
      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-2xl text-slate-600 md:text-3xl">
          {bi(mode, "Memuat Peta Dunia...", "Loading World Map...")}
        </div>
      ) : (
        <div className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-3 md:grid-rows-2 md:gap-6">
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
                onClick={() => handleSelectContinent(c)}
                className="flex flex-col justify-between gap-2.5 rounded-2xl border-[3px] border-[#DBEAFE] bg-white p-4 text-left shadow-sm md:gap-0 md:rounded-[32px] md:p-7"
              >
                <div className="flex items-start justify-between gap-1.5 md:gap-2">
                  <div className="min-w-0">
                    <div className="font-display truncate text-base font-bold text-slate-800 md:text-3xl lg:text-4xl">
                      {primaryLang(mode, c.name.id, c.name.en)}
                    </div>
                    {subName && (
                      <div className="hidden text-lg font-bold text-slate-500 md:block lg:text-xl">
                        {subName}
                      </div>
                    )}
                  </div>
                  <ContinentStoryIcon
                    slug={c.slug}
                    className="h-9 w-9 shrink-0 md:h-14 md:w-14"
                  />
                </div>

                <div className="flex items-center gap-2 py-1 md:gap-3.5 md:py-2">
                  {c.preview_iso2.slice(0, 3).map((iso, fIdx) => (
                    <FlagDisplay
                      key={iso}
                      iso2={iso}
                      alt={iso}
                      className={`h-11 w-[62px] sm:h-13 sm:w-18 md:h-16 md:w-22 lg:h-20 lg:w-28 ${
                        fIdx === 2 ? "hidden sm:block" : ""
                      }`}
                    />
                  ))}
                </div>

                <div className="space-y-1.5 md:space-y-2">
                  <div className="text-xs font-extrabold text-slate-700 md:text-lg lg:text-xl">
                    {c.mastered_count} / {c.total_flags}{" "}
                    {primaryLang(mode, "Bendera", "Flags")}
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-200 md:h-4">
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
