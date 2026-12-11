"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  BackArrowStoryIcon,
  BulbStoryIcon,
  CheckBadgeStoryIcon,
  ContinentStoryIcon,
  NextArrowStoryIcon,
  PinStoryIcon,
  QuizTargetStoryIcon,
  SoundStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang } from "@/lib/i18n";
import type { FlagDetail, LevelSummary } from "@/types/api";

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
  const { profile } = useProfile();
  const mode = profile.audio_mode;

  const [subregions, setSubregions] = useState<LevelSummary[]>([]);
  const [allFlags, setAllFlags] = useState<FlagDetail[]>([]);
  const [exploredSet, setExploredSet] = useState<Set<string>>(() => new Set());
  const [activeSubId, setActiveSubId] = useState<string>("");
  const [index, setIndex] = useState(0);
  const [waving, setWaving] = useState(false);

  const handleBack = () => {
    audioManager.stopSpeech();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(`/tv/continent/${params.slug}`);
    }
  };

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  useEffect(() => {
    if (!params.slug) return;
    Promise.all([
      api.getContinentLevels(params.slug),
      api.getFlagsByContinent(params.slug),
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
  }, [params.slug, profile.id]);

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
    if (!current) return;
    pronounceFlag(current);

    // Mark flag as explored immediately in local progress state + persist to backend
    setExploredSet((prev) => {
      if (prev.has(current.iso2)) return prev;
      const next = new Set(prev);
      next.add(current.iso2);
      return next;
    });
    api.exploreFlag(current.iso2).catch(() => {});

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

      {/* Geographic Subregion Filter Bar with Completion Badges */}
      {subregionStats.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2.5">
          {subregionStats.map(({ sub, total, explored, done }) => {
            const isActive = sub.id === activeSubId;
            return (
              <TvFocusableButton
                key={sub.id}
                onClick={() => selectSubregion(sub.id)}
                className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-extrabold transition-colors lg:text-base ${
                  isActive
                    ? done
                      ? "bg-emerald-600 text-white shadow-md"
                      : "bg-blue-600 text-white shadow-md"
                    : done
                      ? "border-2 border-emerald-400 bg-emerald-50 text-emerald-800"
                      : "border-2 border-[#DBEAFE] bg-white text-slate-700"
                }`}
              >
                {done && <CheckBadgeStoryIcon className="h-5 w-5 shrink-0" />}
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
        <div className="flex flex-1 items-center justify-center font-display text-3xl text-slate-600">
          {bi(mode, "Memuat Bendera...", "Loading Flags...")}
        </div>
      ) : (
        <>
          {/* 2-Column TV Cinema Stage (min-h-0 guarantees bottom buttons never clip on Android TV) */}
          <div className="flex min-h-0 flex-1 items-center justify-center gap-6 lg:gap-10">
            {/* Left: Arrows + Giant Flag Frame */}
            <div className="flex flex-col items-center gap-3">
              <div className="flex items-center gap-4">
                <TvFocusableButton
                  onClick={goPrev}
                  aria-label="Previous flag"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm lg:h-16 lg:w-16"
                >
                  <BackArrowStoryIcon className="h-10 w-10 lg:h-11 lg:w-11" />
                </TvFocusableButton>

                <TvFocusableButton
                  onClick={() => pronounceFlag(current)}
                  className="rounded-[30px] border-4 border-[#DBEAFE] bg-white p-4 shadow-xl lg:rounded-[36px] lg:p-5"
                >
                  <FlagDisplay
                    iso2={current.iso2}
                    alt={bi(mode, current.name.id, current.name.en)}
                    waving={waving}
                    className="h-[34vh] max-h-[290px] aspect-[4/3]"
                  />
                </TvFocusableButton>

                <TvFocusableButton
                  onClick={goNext}
                  aria-label="Next flag"
                  className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm lg:h-16 lg:w-16"
                >
                  <NextArrowStoryIcon className="h-10 w-10 lg:h-11 lg:w-11" />
                </TvFocusableButton>
              </div>

              {/* Progress Dots (blue = current, green = explored, slate = unvisited) */}
              <div className="flex max-w-md flex-wrap items-center justify-center gap-2">
                {activeFlags.map((f, i) => {
                  const isVisited = exploredSet.has(f.iso2);
                  return (
                    <span
                      key={f.iso2}
                      className={`h-3 rounded-full transition-all ${
                        i === index
                          ? "w-8 bg-blue-600"
                          : isVisited
                            ? "w-3 bg-emerald-400"
                            : "w-3 bg-slate-300"
                      }`}
                    />
                  );
                })}
              </div>
            </div>

            {/* Right: Unified Country Title ("Brasil • Brazil") + Mnemonic Story Card */}
            <div className="flex max-w-2xl flex-1 flex-col gap-4">
              <h2 className="font-display text-4xl font-bold leading-tight text-slate-800 lg:text-6xl">
                {bi(mode, current.name.id, current.name.en)}
              </h2>

              {/* Cerita Bendera (Mnemonic Card) */}
              <div className="rounded-3xl border-4 border-amber-400 bg-[#FFFBF2] p-5 shadow-sm lg:p-6">
                <div className="font-display flex items-center gap-2.5 text-xl font-semibold text-amber-600 lg:text-2xl">
                  <BulbStoryIcon className="h-8 w-8 shrink-0" />
                  <span>{bi(mode, "Cerita Bendera", "Flag Story")}</span>
                </div>
                {mode !== "en" && (
                  <p className="mt-2 text-xl font-extrabold leading-snug text-slate-800 lg:text-2xl">
                    {current.mnemonic.id}
                  </p>
                )}
                {mode === "en" && (
                  <p className="mt-2 text-xl font-extrabold leading-snug text-slate-800 lg:text-2xl">
                    {current.mnemonic.en}
                  </p>
                )}
                {mode === "bilingual" && (
                  <p className="mt-2 text-lg font-bold text-slate-600 lg:text-xl">
                    &ldquo;{current.mnemonic.en}&rdquo;
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <span className="flex items-center gap-2 rounded-full border-2 border-[#DBEAFE] bg-white px-5 py-2 text-lg font-extrabold text-slate-700">
                  <PinStoryIcon className="h-7 w-7" />
                  <span>
                    {bi(mode, "Ibu Kota", "Capital")}:{" "}
                    {bi(mode, current.capital.id, current.capital.en)}
                  </span>
                </span>

                {activeSubStat?.done && (
                  <span className="flex items-center gap-2 rounded-full bg-emerald-500 px-4 py-2 text-base font-extrabold text-white shadow-sm">
                    <CheckBadgeStoryIcon className="h-6 w-6" />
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
                    className="flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-base font-extrabold text-white shadow-sm"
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
            </div>
          </div>

          {/* Bottom 3 Action Buttons (Subregion Quiz marked Coming Soon for next phase) */}
          <div className="flex shrink-0 flex-wrap items-center justify-center gap-4 pb-1">
            <TvFocusableButton
              defaultFocus
              onClick={() => pronounceFlag(current)}
              className="font-display flex items-center gap-3 rounded-full bg-orange-500 py-3 pl-5 pr-8 text-xl font-bold text-white shadow-md lg:text-2xl"
            >
              <SoundStoryIcon className="h-9 w-9" />
              <span>{bi(mode, "Dengar Suara", "Hear Sound")}</span>
            </TvFocusableButton>

            <TvFocusableButton
              onClick={readStory}
              className="font-display flex items-center gap-3 rounded-full border-[3px] border-[#DBEAFE] bg-white py-3 pl-5 pr-8 text-xl font-bold text-slate-800 shadow-sm lg:text-2xl"
            >
              <BulbStoryIcon className="h-9 w-9" />
              <span>{bi(mode, "Bacakan Cerita", "Read Story")}</span>
            </TvFocusableButton>

            <div
              aria-disabled="true"
              className="font-display flex items-center gap-3 rounded-full border-[3px] border-dashed border-slate-300 bg-slate-100/90 py-3 pl-5 pr-7 text-xl font-bold text-slate-500 lg:text-2xl"
            >
              <QuizTargetStoryIcon className="h-9 w-9 opacity-60" />
              <span>{bi(mode, "Tebak Sub-Wilayah", "Subregion Quiz")}</span>
              <span className="rounded-full bg-amber-100 px-3 py-0.5 text-sm font-extrabold text-amber-700">
                Coming Soon
              </span>
            </div>
          </div>
        </>
      )}
    </TvSafeFrame>
  );
}
