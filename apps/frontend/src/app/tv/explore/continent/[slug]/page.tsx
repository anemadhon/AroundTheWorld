"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import { ExploreAchievementModal } from "@/components/ExploreAchievementModal";
import {
  BackArrowStoryIcon,
  BulbStoryIcon,
  CheckBadgeStoryIcon,
  ContinentStoryIcon,
  GlobeStoryIcon,
  NextArrowStoryIcon,
  PinStoryIcon,
  SoundStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang } from "@/lib/i18n";
import type { ExploreFlagResult, FlagDetail, LevelSummary } from "@/types/api";

const CONTINENT_NAMES: Record<string, { id: string; en: string }> = {
  asia: { id: "Asia", en: "Asia" },
  europe: { id: "Eropa", en: "Europe" },
  "north-america": { id: "Amerika Utara", en: "North America" },
  "south-america": { id: "Amerika Selatan", en: "South America" },
  africa: { id: "Afrika", en: "Africa" },
  oceania: { id: "Oseania", en: "Oceania" },
};

export default function ExploreContinentBySubregionPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { profile, loading: profileLoading } = useProfile();
  const mode = profile.audio_mode;

  const [subregions, setSubregions] = useState<LevelSummary[]>([]);
  const [allFlags, setAllFlags] = useState<FlagDetail[]>([]);
  const [exploredSet, setExploredSet] = useState<Set<string>>(() => new Set());
  const [activeSubId, setActiveSubId] = useState<string>("");
  const [index, setIndex] = useState(0);
  const [waving, setWaving] = useState(false);
  const [achievement, setAchievement] = useState<ExploreFlagResult | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const handleBack = () => {
    audioManager.stopSpeech();
    const activeList = activeSubId
      ? allFlags.filter((f) => f.level_id === activeSubId)
      : allFlags;
    const currentFlag = activeList[index];
    const query = new URLSearchParams();
    if (activeSubId) query.set("sub", activeSubId);
    if (currentFlag?.iso2) query.set("flag", currentFlag.iso2);
    const qs = query.toString();
    router.push(`/tv/map/${params.slug}${qs ? `?${qs}` : ""}`);
  };

  useTvSpatialNavigation({
    enabled: !achievement,
    onBack: handleBack,
  });

  useEffect(() => {
    if (!params.slug || profileLoading) return;
    Promise.all([
      api.getContinentLevels(params.slug, profile.id),
      api.getFlagsByContinent(params.slug, profile.id),
    ])
      .then(([subs, flags]) => {
        setSubregions(subs);
        setAllFlags(flags);
        setExploredSet(
          new Set(flags.filter((f) => f.mastery_level >= 1).map((f) => f.iso2))
        );

        const searchParams =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search)
            : null;
        const requestedFlag = searchParams?.get("flag")?.toUpperCase();
        const requestedSub = searchParams?.get("sub");

        const matchedFlag = requestedFlag
          ? flags.find((f) => f.iso2.toUpperCase() === requestedFlag)
          : undefined;

        const initialSubId =
          matchedFlag?.level_id ||
          (requestedSub && subs.some((s) => s.id === requestedSub)
            ? requestedSub
            : subs[0]?.id || "");

        setActiveSubId(initialSubId);

        if (matchedFlag) {
          const subFlags = flags.filter((f) => f.level_id === initialSubId);
          const idx = subFlags.findIndex(
            (f) => f.iso2.toUpperCase() === matchedFlag.iso2.toUpperCase()
          );
          setIndex(idx >= 0 ? idx : 0);
        } else {
          setIndex(0);
        }
      })
      .catch(() => {});
  }, [params.slug, profile.id, profileLoading]);

  const activeFlags = useMemo(() => {
    if (!activeSubId) return allFlags;
    return allFlags.filter((f) => f.level_id === activeSubId);
  }, [allFlags, activeSubId]);

  const subregionStats = useMemo(() => {
    return subregions.map((sub) => {
      const subFlags = allFlags.filter((f) => f.level_id === sub.id);
      const total = subFlags.length || sub.total_flags;
      const explored = subFlags.filter((f) => exploredSet.has(f.iso2)).length;
      const pct = total > 0 ? Math.round((explored / total) * 100) : 0;
      const done = total > 0 && explored >= total;
      return { sub, total, explored, pct, done };
    });
  }, [subregions, allFlags, exploredSet]);

  const continentTotal = allFlags.length;
  const continentExplored = useMemo(
    () => allFlags.filter((f) => exploredSet.has(f.iso2)).length,
    [allFlags, exploredSet]
  );
  const continentPercent =
    continentTotal > 0
      ? Math.round((continentExplored / continentTotal) * 100)
      : 0;

  const activeSubStat = subregionStats.find((s) => s.sub.id === activeSubId);
  const activeSub = activeSubStat?.sub;
  const nextUnfinishedSub = subregionStats.find(
    (s) => s.sub.id !== activeSubId && !s.done
  );
  const current = activeFlags[index];
  const continentName = CONTINENT_NAMES[params.slug] || {
    id: params.slug,
    en: params.slug,
  };

  const pronounceFlag = useCallback(
    (flag: FlagDetail) => {
      setWaving(true);
      window.setTimeout(() => setWaving(false), 700);
      audioManager.speakBilingual(flag.name, profile.audio_mode, profile.ui_locale);
    },
    [profile.audio_mode, profile.ui_locale]
  );

  useEffect(() => {
    return () => {
      audioManager.stopSpeech();
    };
  }, []);

  useEffect(() => {
    if (!current) return;
    pronounceFlag(current);

    // Mark flag as explored immediately in local progress state + persist to backend
    setExploredSet((prev) => {
      if (prev.has(current.iso2)) return prev;
      const next = new Set(prev);
      next.add(current.iso2);
      return next;
    });
    api
      .exploreFlag(current.iso2, profile.id)
      .then((res) => {
        if (res.achievement_unlocked) {
          window.setTimeout(() => setAchievement(res), 750);
        }
      })
      .catch(() => {});

    // Silently prefetch current flag's full story + next flag's name for 0ms instant audio
    audioManager.prefetchFlagStory(current, profile.audio_mode);
    if (activeFlags.length > 1) {
      const nextFlag = activeFlags[(index + 1) % activeFlags.length];
      audioManager.prefetchBilingual(
        nextFlag.name,
        profile.audio_mode,
        profile.ui_locale
      );
    }
  }, [current, pronounceFlag, activeFlags, index, profile.audio_mode, profile.ui_locale]);

  const selectSubregion = (subId: string) => {
    setActiveSubId(subId);
    setIndex(0);
  };

  useEffect(() => {
    if (profileLoading) return;
    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    const cleanName = profile.profile_completed ? profile.nickname?.trim() : "";
    audioManager.prefetchBilingual(
      cleanName
        ? { id: `Hore! Hebat sekali, ${cleanName}!`, en: `Hooray! Awesome job, ${cleanName}!` }
        : { id: "Hore! Hebat sekali!", en: "Hooray! Awesome job!" },
      profile.audio_mode,
      profile.ui_locale
    );
    audioManager.prefetchBilingual(
      {
        id: `Ayo main Game Interaktif di ${continentName.id}!`,
        en: `Let's play Interactive Games in ${continentName.en}!`,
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
    continentName.id,
    continentName.en,
  ]);

  const goPrev = () => {
    if (activeFlags.length === 0) return;
    setIndex((i) => (i - 1 + activeFlags.length) % activeFlags.length);
  };

  const goNext = () => {
    if (activeFlags.length === 0) return;
    setIndex((i) => (i + 1) % activeFlags.length);
  };

  const readStory = () => {
    if (!current) return;
    audioManager.speakFlagStory(current, profile.audio_mode, profile.ui_locale);
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchStartXRef.current) - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(dx) > 48) {
      if (dx < 0) goNext();
      else goPrev();
    }
  };

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<ContinentStoryIcon slug={params.slug} className="h-9 w-9" />}
        centerSlot={
          continentTotal > 0 ? (
            <div
              className={`inline-flex items-center gap-2 rounded-full border-2 px-6 py-1.5 text-base font-extrabold shadow-sm lg:text-xl ${
                continentPercent >= 100
                  ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                  : "border-[#DBEAFE] bg-white/95 text-slate-700"
              }`}
            >
              {continentPercent >= 100 && (
                <CheckBadgeStoryIcon className="h-6 w-6 shrink-0" />
              )}
              <span>
                {primaryLang(
                  mode,
                  `Progres Jelajah ${continentName.id}`,
                  `Explore ${continentName.en} Progress`
                )}
              </span>
              <span className="text-slate-400">•</span>
              <span
                className={
                  continentPercent >= 100 ? "text-emerald-700" : "text-blue-600"
                }
              >
                {continentExplored}/{continentTotal} ({continentPercent}%)
              </span>
            </div>
          ) : null
        }
        showParentLock={false}
      />

      {/* Geographic Subregion Filter Bar (horizontal swipe on Mobile, wrapped on Tablet/TV) */}
      {subregionStats.length > 0 && (
        <div className="no-scrollbar flex shrink-0 flex-nowrap items-center gap-2 overflow-x-auto py-0.5 md:flex-wrap md:justify-center md:gap-2.5 md:overflow-visible">
          {subregionStats.map(({ sub, total, explored, done }) => {
            const isActive = sub.id === activeSubId;
            return (
              <TvFocusableButton
                key={sub.id}
                onClick={() => selectSubregion(sub.id)}
                className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-xs font-extrabold transition-colors md:gap-2 md:px-4 md:text-sm lg:text-base ${
                  isActive
                    ? done
                      ? "bg-emerald-600 text-white shadow-md"
                      : "bg-blue-600 text-white shadow-md"
                    : done
                      ? "border-2 border-emerald-400 bg-emerald-50 text-emerald-800"
                      : "border-2 border-[#DBEAFE] bg-white text-slate-700"
                }`}
              >
                {done && <CheckBadgeStoryIcon className="h-4 w-4 shrink-0 md:h-5 md:w-5" />}
                <span>{primaryLang(mode, sub.title.id, sub.title.en)}</span>
                <span
                  className={
                    isActive
                      ? done
                        ? "text-emerald-100"
                        : "text-blue-100"
                      : done
                        ? "text-emerald-600"
                        : "text-slate-400"
                  }
                >
                  ({explored}/{total})
                </span>
              </TvFocusableButton>
            );
          })}
        </div>
      )}

      {!current ? (
        <div className="flex flex-1 items-center justify-center font-display text-2xl text-slate-600 md:text-3xl">
          {bi(mode, "Memuat Bendera...", "Loading Flags...")}
        </div>
      ) : (
        <>
          {/* Responsive Stage: Vertical Touch Card on Mobile (swipeable!), 2-Column Cinema on Tablet/TV */}
          <div
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            className="flex min-h-0 flex-1 flex-col items-center justify-start gap-4 md:flex-row md:justify-center md:gap-6 lg:gap-10"
          >
            {/* Left / Top: Arrows + Giant Flag Frame */}
            <div className="flex w-full flex-col items-center gap-2.5 md:w-auto md:gap-3">
              <div className="flex items-center gap-2.5 md:gap-4">
                <TvFocusableButton
                  onClick={goPrev}
                  aria-label="Previous flag"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm md:h-14 md:w-14 lg:h-16 lg:w-16"
                >
                  <BackArrowStoryIcon className="h-7 w-7 md:h-10 md:w-10 lg:h-11 lg:w-11" />
                </TvFocusableButton>

                <TvFocusableButton
                  onClick={() => pronounceFlag(current)}
                  className="rounded-[24px] border-4 border-[#DBEAFE] bg-white p-3 shadow-xl md:rounded-[30px] md:p-4 lg:rounded-[36px] lg:p-5"
                >
                  <FlagDisplay
                    iso2={current.iso2}
                    alt={bi(mode, current.name.id, current.name.en)}
                    waving={waving}
                    className="h-44 sm:h-52 md:h-[34vh] md:max-h-[290px] aspect-[4/3]"
                  />
                </TvFocusableButton>

                <TvFocusableButton
                  onClick={goNext}
                  aria-label="Next flag"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm md:h-14 md:w-14 lg:h-16 lg:w-16"
                >
                  <NextArrowStoryIcon className="h-7 w-7 md:h-10 md:w-10 lg:h-11 lg:w-11" />
                </TvFocusableButton>
              </div>

              {/* Progress Dots (blue = current, green = explored, slate = unvisited) */}
              <div className="flex max-w-md flex-wrap items-center justify-center gap-1.5 md:gap-2">
                {activeFlags.map((f, i) => {
                  const isVisited = exploredSet.has(f.iso2);
                  return (
                    <span
                      key={f.iso2}
                      className={`h-2.5 rounded-full transition-all md:h-3 ${
                        i === index
                          ? "w-7 bg-blue-600 md:w-8"
                          : isVisited
                            ? "w-2.5 bg-emerald-400 md:w-3"
                            : "w-2.5 bg-slate-300 md:w-3"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Right / Bottom: Country Title + Mnemonic Story Card */}
            <div className="flex w-full max-w-2xl flex-1 flex-col gap-3 text-center md:gap-4 md:text-left">
              <h2 className="font-display text-3xl font-bold leading-tight text-slate-800 md:text-4xl lg:text-6xl">
                {bi(mode, current.name.id, current.name.en)}
              </h2>

              <div className="flex flex-wrap items-center justify-center gap-2 md:order-last md:justify-start md:gap-3">
                <span className="flex items-center gap-1.5 rounded-full border-2 border-[#DBEAFE] bg-white px-3.5 py-1.5 text-sm font-extrabold text-slate-700 md:gap-2 md:px-5 md:py-2 md:text-lg">
                  <PinStoryIcon className="h-5 w-5 md:h-7 md:w-7" />
                  <span>
                    {bi(mode, "Ibu Kota", "Capital")}:{" "}
                    {bi(mode, current.capital.id, current.capital.en)}
                  </span>
                </span>

                {activeSubStat?.done && (
                  <span className="flex items-center gap-1.5 rounded-full bg-emerald-500 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm md:gap-2 md:px-4 md:py-2 md:text-base">
                    <CheckBadgeStoryIcon className="h-5 w-5 md:h-6 md:w-6" />
                    <span>
                      {primaryLang(
                        mode,
                        `${activeSub?.title.id} Selesai!`,
                        `${activeSub?.title.en} Complete!`
                      )}
                    </span>
                  </span>
                )}

                {activeSubStat?.done && nextUnfinishedSub && (
                  <TvFocusableButton
                    onClick={() => selectSubregion(nextUnfinishedSub.sub.id)}
                    className="flex items-center gap-1.5 rounded-full bg-blue-600 px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm md:gap-2 md:px-4 md:py-2 md:text-base"
                  >
                    <span>
                      {primaryLang(
                        mode,
                        `Lanjut: ${nextUnfinishedSub.sub.title.id} →`,
                        `Next: ${nextUnfinishedSub.sub.title.en} →`
                      )}
                    </span>
                  </TvFocusableButton>
                )}
              </div>

              {/* Cerita Bendera (Mnemonic Card) */}
              <div className="rounded-3xl border-4 border-amber-400 bg-[#FFFBF2] p-4 text-left shadow-sm md:p-5 lg:p-6">
                <div className="font-display flex items-center gap-2 text-base font-semibold text-amber-600 md:gap-2.5 md:text-xl lg:text-2xl">
                  <BulbStoryIcon className="h-6 w-6 shrink-0 md:h-8 md:w-8" />
                  <span>{bi(mode, "Cerita Bendera", "Flag Story")}</span>
                </div>
                {mode !== "en" && (
                  <p className="mt-1.5 text-base font-extrabold leading-snug text-slate-800 md:mt-2 md:text-xl lg:text-2xl">
                    {current.mnemonic.id}
                  </p>
                )}
                {mode === "en" && (
                  <p className="mt-1.5 text-base font-extrabold leading-snug text-slate-800 md:mt-2 md:text-xl lg:text-2xl">
                    {current.mnemonic.en}
                  </p>
                )}
                {mode === "bilingual" && (
                  <p className="mt-1.5 text-sm font-bold text-slate-600 md:mt-2 md:text-lg lg:text-xl">
                    &ldquo;{current.mnemonic.en}&rdquo;
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Bottom 3 Action Buttons: 2+1 Grid on Mobile, Inline Row on Tablet/TV */}
          <div className="grid w-full shrink-0 grid-cols-2 gap-2.5 pb-1 md:flex md:w-auto md:flex-wrap md:items-center md:justify-center md:gap-4">
            <TvFocusableButton
              defaultFocus
              onClick={() => pronounceFlag(current)}
              className="font-display flex items-center justify-center gap-2 rounded-full bg-orange-500 px-4 py-3 text-base font-bold text-white shadow-md md:gap-3 md:pl-5 md:pr-8 md:text-xl lg:text-2xl"
            >
              <SoundStoryIcon className="h-7 w-7 shrink-0 md:h-9 md:w-9" />
              <span>{primaryLang(mode, "Dengarkan Nama", "Hear Name")}</span>
            </TvFocusableButton>

            <TvFocusableButton
              onClick={readStory}
              className="font-display flex items-center justify-center gap-2 rounded-full border-[3px] border-[#DBEAFE] bg-white px-4 py-3 text-base font-bold text-slate-800 shadow-sm md:gap-3 md:pl-5 md:pr-8 md:text-xl lg:text-2xl"
            >
              <BulbStoryIcon className="h-7 w-7 shrink-0 md:h-9 md:w-9" />
              <span>{primaryLang(mode, "Bacakan Cerita", "Read Story")}</span>
            </TvFocusableButton>

            <TvFocusableButton
              onClick={() => {
                audioManager.stopSpeech();
                router.push(`/tv/country/${encodeURIComponent(current.iso2)}`);
              }}
              className="font-display col-span-2 flex items-center justify-center gap-2 rounded-full bg-blue-600 px-5 py-3 text-base font-bold text-white shadow-md md:col-span-1 md:gap-3 md:pl-5 md:pr-8 md:text-xl lg:text-2xl"
            >
              <GlobeStoryIcon className="h-7 w-7 shrink-0 md:h-9 md:w-9" />
              <span>{bi(mode, "Peta 3D Negara", "3D Country Map")}</span>
            </TvFocusableButton>
          </div>
        </>
      )}

      {achievement && (
        <ExploreAchievementModal
          continentSlug={params.slug}
          continentName={continentName}
          result={achievement}
          onClose={() => setAchievement(null)}
        />
      )}
    </TvSafeFrame>
  );
}
