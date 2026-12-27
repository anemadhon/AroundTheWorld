"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  BackArrowStoryIcon,
  BulbStoryIcon,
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
import type { FlagDetail } from "@/types/api";

export default function ExploreLevelPage() {
  const params = useParams<{ levelId: string }>();
  const router = useRouter();
  const { profile } = useProfile();
  const mode = profile.audio_mode;

  const [flags, setFlags] = useState<FlagDetail[]>([]);
  const [index, setIndex] = useState(0);
  const [waving, setWaving] = useState(false);

  const current = flags[index];

  const handleBack = () => {
    audioManager.stopSpeech();
    if (current) {
      router.push(
        `/tv/map/${current.continent_slug}?sub=${encodeURIComponent(
          params.levelId
        )}&flag=${encodeURIComponent(current.iso2)}`
      );
    } else {
      router.push("/tv/world");
    }
  };

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  useEffect(() => {
    if (!params.levelId) return;
    api
      .getFlagsByLevel(params.levelId)
      .then((list) => {
        setFlags(list);
        setIndex(0);
      })
      .catch(() => {});
  }, [params.levelId]);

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
    api.exploreFlag(current.iso2, profile.id).catch(() => {});
    audioManager.prefetchFlagStory(current, profile.audio_mode);
  }, [current, pronounceFlag, profile.id, profile.audio_mode]);

  const goPrev = () => {
    if (flags.length === 0) return;
    setIndex((i) => (i - 1 + flags.length) % flags.length);
  };

  const goNext = () => {
    if (flags.length === 0) return;
    setIndex((i) => (i + 1) % flags.length);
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
        centerSlot={
          flags.length > 0 ? (
            <span className="font-display rounded-full bg-orange-500 px-6 py-2 text-xl font-bold text-white shadow-sm lg:text-2xl">
              {params.levelId.toUpperCase()} • {index + 1} / {flags.length}
            </span>
          ) : null
        }
        showParentLock={false}
      />

      {!current ? (
        <div className="flex flex-1 items-center justify-center font-display text-3xl text-slate-600">
          {bi(mode, "Memuat Bendera...", "Loading Flags...")}
        </div>
      ) : (
        <>
          {/* 2-Column TV Cinema Stage */}
          <div className="flex flex-1 items-center justify-center gap-8 lg:gap-12">
            {/* Left: Arrows + Giant Flag Frame */}
            <div className="flex flex-col items-center gap-5">
              <div className="flex items-center gap-4">
                <TvFocusableButton
                  onClick={goPrev}
                  aria-label="Previous flag"
                  className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm"
                >
                  <BackArrowStoryIcon className="h-11 w-11" />
                </TvFocusableButton>

                <TvFocusableButton
                  onClick={() => pronounceFlag(current)}
                  className="rounded-[36px] border-4 border-[#DBEAFE] bg-white p-5 shadow-xl"
                >
                  <FlagDisplay
                    iso2={current.iso2}
                    alt={primaryLang(mode, current.name.id, current.name.en)}
                    waving={waving}
                    className="h-[34vh] max-h-[300px] aspect-[4/3]"
                  />
                </TvFocusableButton>

                <TvFocusableButton
                  onClick={goNext}
                  aria-label="Next flag"
                  className="flex h-16 w-16 items-center justify-center rounded-full border-[3px] border-[#DBEAFE] bg-white shadow-sm"
                >
                  <NextArrowStoryIcon className="h-11 w-11" />
                </TvFocusableButton>
              </div>

              {/* Dots Indicator */}
              <div className="flex items-center gap-3">
                {flags.map((f, i) => (
                  <span
                    key={f.iso2}
                    className={`h-3.5 rounded-full transition-all ${
                      i === index ? "w-10 bg-blue-600" : "w-3.5 bg-slate-300"
                    }`}
                  />
                ))}
              </div>
            </div>

            {/* Right: Unified Country Name + Mnemonic Story Card */}
            <div className="flex max-w-2xl flex-1 flex-col gap-4">
              <h2 className="font-display text-4xl font-bold leading-tight text-slate-800 lg:text-6xl">
                {bi(mode, current.name.id, current.name.en)}
              </h2>

              {/* Cerita Bendera (Mnemonic Card) */}
              <div className="rounded-3xl border-4 border-amber-400 bg-[#FFFBF2] p-6 shadow-sm">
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

              <div className="flex flex-wrap gap-3">
                <span className="flex items-center gap-2 rounded-full border-2 border-[#DBEAFE] bg-white px-5 py-2 text-lg font-extrabold text-slate-700">
                  <PinStoryIcon className="h-7 w-7" />
                  <span>
                    {bi(mode, "Ibu Kota", "Capital")}:{" "}
                    {primaryLang(mode, current.capital.id, current.capital.en)}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* Bottom 3 Chunky D-Pad Action Buttons */}
          <div className="flex shrink-0 items-center justify-center gap-5">
            <TvFocusableButton
              defaultFocus
              onClick={() => pronounceFlag(current)}
              className="font-display flex items-center gap-3 rounded-full bg-orange-500 py-3.5 pl-5 pr-8 text-xl font-bold text-white shadow-md lg:text-2xl"
            >
              <SoundStoryIcon className="h-7 w-7 shrink-0 md:h-9 md:w-9" />
              <span>{primaryLang(mode, "Dengarkan Nama", "Hear Name")}</span>
            </TvFocusableButton>

            <TvFocusableButton
              onClick={readStory}
              className="font-display flex items-center gap-2 rounded-full border-[3px] border-[#DBEAFE] bg-white px-4 py-3 text-base font-bold text-slate-800 shadow-sm md:gap-3 md:pl-5 md:pr-8 md:text-xl lg:text-2xl"
            >
              <BulbStoryIcon className="h-7 w-7 shrink-0 md:h-9 md:w-9" />
              <span>{primaryLang(mode, "Bacakan Cerita", "Read Story")}</span>
            </TvFocusableButton>

            <div
              aria-disabled="true"
              className="font-display flex items-center gap-3 rounded-full border-[3px] border-dashed border-slate-300 bg-slate-100/90 py-3.5 pl-5 pr-7 text-xl font-bold text-slate-500 lg:text-2xl"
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
