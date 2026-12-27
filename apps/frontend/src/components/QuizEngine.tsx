"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import { ExploreFirstCard } from "@/components/ExploreFirstCard";
import {
  BackArrowStoryIcon,
  MedalStampStoryIcon,
  PassportStoryIcon,
  PlaneStoryIcon,
  ReplayStoryIcon,
  SoundStoryIcon,
  SparkleStoryIcon,
  StarStoryIcon,
  TrophyStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { getMinExploreForChild } from "@/lib/gameRules";
import { bi, primaryLang } from "@/lib/i18n";
import type { LearningSession } from "@/types/api";

interface QuizEngineProps {
  mode: "listen_pick" | "daily_review";
  levelId?: string;
  continentSlug?: string;
  worldScope?: boolean;
  backHref: string;
}

export function QuizEngine({
  mode,
  levelId,
  continentSlug,
  worldScope = false,
  backHref,
}: QuizEngineProps) {
  const router = useRouter();
  const { profile, loading: profileLoading, refreshProfile } = useProfile();
  const langMode = profile.audio_mode;
  const minRequired = getMinExploreForChild(profile);

  const [session, setSession] = useState<LearningSession | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [qIndex, setQIndex] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);
  const [stampBanner, setStampBanner] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [earnedStars, setEarnedStars] = useState(0);
  const questionStartRef = useRef<number>(Date.now());
  const isReplayRef = useRef(false);
  const activeLoadIdRef = useRef(0);

  const currentQuestion = session?.questions[qIndex];

  const handleBack = useCallback(() => {
    audioManager.stopSpeech();
    if (mode === "daily_review") {
      router.push("/tv/world");
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(backHref);
    }
  }, [router, backHref, mode]);

  const loadSession = useCallback(async () => {
    if (profileLoading) return;
    setLoadError(false);
    setFinished(false);
    setQIndex(0);
    setWrongPicks([]);
    setEarnedStars(0);
    setCelebrationMsg(null);
    setStampBanner(null);
    setLocked(false);

    const scope =
      mode === "daily_review"
        ? ({ type: "daily_review" } as const)
        : worldScope
          ? ({ type: "world" } as const)
          : continentSlug
            ? ({ type: "continent", continent_slug: continentSlug } as const)
            : ({ type: "level", level_id: levelId || "asia-southeast" } as const);

    try {
      const sess = await api.startSession(mode, scope, profile.id);
      if (loadId !== activeLoadIdRef.current) return;
      setSession(sess);
    } catch {
      if (loadId !== activeLoadIdRef.current) return;
      setLoadError(true);
    }
  }, [mode, levelId, continentSlug, worldScope, profile.id, profile.age_years, profile.age_group, profileLoading]);

  useEffect(() => {
    if (profileLoading) return;
    loadSession(false).catch(() => {});
    return () => {
      activeLoadIdRef.current++;
      audioManager.stopSpeech();
    };
  }, [loadSession, profileLoading]);

  // Defer praise pre-warming slightly so Question #1's TTS always gets instant top priority
  useEffect(() => {
    const timer = window.setTimeout(() => {
      audioManager.prefetchGamePraises(
        profile.audio_mode,
        profile.ui_locale,
        profile.profile_completed ? profile.nickname : undefined
      );
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [
    profile.audio_mode,
    profile.ui_locale,
    profile.profile_completed,
    profile.nickname,
    profile.gender,
  ]);

  useEffect(() => {
    if (!session || !currentQuestion || finished) return;
    questionStartRef.current = Date.now();
    audioManager.setVoiceProfile(profile.gender, profile.age_years);

    const shouldSpeakIntro =
      mode === "listen_pick" && qIndex === 0 && !isReplayRef.current;

    if (shouldSpeakIntro) {
      audioManager.speakBilingualSequence(
        [
          { id: "Yuk main game Tebak Bendera!", en: "Let's play Guess the Flag!" },
          {
            id: `Yang mana bendera ${currentQuestion.target_name.id}?`,
            en: `Which flag is ${currentQuestion.target_name.en}?`,
          },
        ],
        profile.audio_mode,
        profile.ui_locale
      );
    } else {
      audioManager.speakQuizPrompt(
        currentQuestion.target_name,
        profile.audio_mode,
        profile.ui_locale
      );
    }

    // Preload next quiz question prompt in background for instant transition
    const nextQ = session?.questions[qIndex + 1];
    if (nextQ) {
      audioManager.prefetchBilingual(
        {
          id: `Yang mana bendera ${nextQ.target_name.id}?`,
          en: `Which flag is ${nextQ.target_name.en}?`,
        },
        profile.audio_mode,
        profile.ui_locale
      );
    }
  }, [currentQuestion, finished, profile.audio_mode, profile.ui_locale, session, qIndex]);

  const handleSelectOption = useCallback(
    async (iso2: string) => {
      if (!session || !currentQuestion || locked || finished) return;

      if (iso2 !== currentQuestion.target_iso2) {
        audioManager.playSfx("boing");
        setWrongPicks((prev) => (prev.includes(iso2) ? prev : [...prev, iso2]));
        return;
      }

      setLocked(true);
      audioManager.playSfx("ding");
      const elapsed = Date.now() - questionStartRef.current;
      const hintUsed = wrongPicks.length >= 2;

      setCelebrationMsg(
        bi(langMode, currentQuestion.target_name.id, currentQuestion.target_name.en) + "!"
      );

      // Speak cheerful praise right away (pre-cached 0ms) & wait for it to finish cleanly
      const praiseDone = Promise.race([
        audioManager.speakCorrectPraise(profile.audio_mode, profile.ui_locale),
        new Promise<void>((r) => window.setTimeout(r, 2800)),
      ]);
      const minBannerDisplay = new Promise<void>((r) => window.setTimeout(r, 1100));

      try {
        const res = await api.submitAttempt(
          session.session_id,
          {
            question_index: currentQuestion.question_index,
            target_iso2: currentQuestion.target_iso2,
            selected_iso2: iso2,
            wrong_attempts_before_correct: wrongPicks.length,
            hint_used: hintUsed,
            response_time_ms: elapsed,
          },
          profile.id
        );
        setEarnedStars((s) => s + (res.stars_earned || 0));
        if (res.flag_progress?.stamp_unlocked) {
          setStampBanner(
            `${primaryLang(langMode, "Stempel Baru", "New Stamp")}: ${primaryLang(
              langMode,
              currentQuestion.target_name.id,
              currentQuestion.target_name.en
            )}!`
          );
        }
        await refreshProfile();
      } catch {
        // Keep playing smoothly
      }

      await Promise.all([praiseDone, minBannerDisplay]);
      // Brief joyful pause so the next question never clips the praise voice
      await new Promise<void>((r) => window.setTimeout(r, 250));

      setCelebrationMsg(null);
      setStampBanner(null);
      setWrongPicks([]);
      setLocked(false);

      if (qIndex + 1 < session.questions.length) {
        setQIndex((i) => i + 1);
      } else {
        audioManager.playSfx("fanfare");
        audioManager.speakVictoryCheer(
          profile.profile_completed ? profile.nickname : undefined,
          profile.audio_mode,
          profile.ui_locale
        );
        api.completeSession(session.session_id, profile.id).catch(() => {});
        setFinished(true);
      }
    },
    [
      session,
      currentQuestion,
      locked,
      finished,
      wrongPicks.length,
      langMode,
      profile.id,
      profile.audio_mode,
      profile.ui_locale,
      profile.profile_completed,
      profile.nickname,
      qIndex,
      refreshProfile,
    ]
  );

  useTvSpatialNavigation({
    onBack: handleBack,
    onNumberKey: (num) => {
      if (!currentQuestion || finished) return;
      const opt = currentQuestion.options[num - 1];
      if (opt) handleSelectOption(opt.iso2);
    },
  });

  const hasQuestions = (session?.questions.length ?? 0) > 0;
  const totalQ = session?.questions.length ?? 0;
  const pct = totalQ > 0 ? Math.round(((qIndex + (finished ? 1 : 0)) / totalQ) * 100) : 0;
  const showHint = wrongPicks.length >= 2;
  const isGrid2x2 = session?.layout_hint === "grid_2x2";

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        showParentLock={false}
        centerSlot={
          hasQuestions ? (
            <div className="flex w-full items-center gap-2.5 rounded-full border-2 border-[#DBEAFE] bg-white py-1 pl-2 pr-4 shadow-sm md:w-auto md:gap-3 md:border-[3px] md:py-1.5 md:pl-3 md:pr-6">
              <PlaneStoryIcon className="h-7 w-7 shrink-0 md:h-10 md:w-10" />
              <span className="font-display shrink-0 text-sm font-bold text-blue-600 md:text-xl lg:text-2xl">
                {primaryLang(langMode, "Soal", "Question")} {Math.min(qIndex + 1, totalQ)} /{" "}
                {totalQ}
              </span>
              <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-200 md:h-4 md:w-44 md:flex-none lg:w-60">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.max(12, pct)}%` }}
                />
              </div>
            </div>
          ) : null
        }
      />

      {loadError ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 text-center">
          <p className="font-display text-2xl font-bold text-slate-700 md:text-3xl">
            {bi(langMode, "Kuis gagal dimuat, yuk coba lagi!", "Failed to load quiz, let's try again!")}
          </p>
          <div className="flex items-center gap-3">
            <TvFocusableButton
              defaultFocus
              onClick={() => loadSession()}
              className="font-display flex items-center gap-2 rounded-full bg-orange-500 px-7 py-3 text-lg font-bold text-white shadow-lg"
            >
              <ReplayStoryIcon className="h-7 w-7" />
              <span>{bi(langMode, "Coba Lagi", "Try Again")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={handleBack}
              className="font-display flex items-center gap-2 rounded-full border-[3px] border-[#DBEAFE] bg-white px-7 py-3 text-lg font-bold text-slate-800 shadow-sm"
            >
              <BackArrowStoryIcon className="h-7 w-7" />
              <span>{bi(langMode, "Kembali", "Back")}</span>
            </TvFocusableButton>
          </div>
        </div>
      ) : !session ? (
        <div className="flex flex-1 items-center justify-center font-display text-3xl text-slate-600">
          {bi(langMode, "Menyiapkan Kuis Seru...", "Preparing Fun Quiz...")}
        </div>
      ) : session.questions.length === 0 ? (
        /* Empty state: child hasn't explored enough flags for their age bracket yet */
        <ExploreFirstCard
          mode={langMode}
          title={bi(
            langMode,
            `Yuk Jelajah Minimal ${minRequired} Bendera!`,
            `Explore at Least ${minRequired} Flags First!`
          )}
          description={primaryLang(
            langMode,
            `Untuk usia ${profile.age_years} tahun, kamu perlu menjelajahi minimal ${minRequired} negara di Peta 3D dulu agar Tebak Bendera terbuka!`,
            `For age ${profile.age_years}, explore at least ${minRequired} countries on the 3D Map first to unlock Guess the Flag!`
          )}
          onExplore={() =>
            router.push(
              continentSlug ? `/tv/map/${continentSlug}` : "/tv/world"
            )
          }
          onBack={handleBack}
        />
      ) : finished ? (
        /* Celebration Summary Screen */
        <div className="flex flex-1 flex-col items-center justify-center gap-6 text-center">
          <TrophyStoryIcon className="h-32 w-32" />
          <h2 className="font-display text-5xl font-bold text-slate-800 lg:text-6xl">
            {primaryLang(
              langMode,
              `Hebat Sekali, ${profile.nickname}!`,
              `Awesome Job, ${profile.nickname}!`
            )}
          </h2>
          <p className="flex items-center gap-2 text-2xl font-extrabold text-slate-600">
            <span>{primaryLang(langMode, "Kamu mendapatkan", "You earned")}</span>
            <span className="inline-flex items-center gap-1.5 text-amber-500">
              +{earnedStars}
              <StarStoryIcon className="h-8 w-8" />
              {primaryLang(langMode, "Bintang", "Stars")}!
            </span>
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-3 md:gap-5">
            <TvFocusableButton
              defaultFocus
              onClick={() => loadSession(true)}
              className="font-display flex items-center gap-2.5 rounded-full bg-orange-500 px-6 py-3 text-lg font-bold text-white shadow-lg md:gap-3 md:px-9 md:py-4 md:text-2xl"
            >
              <ReplayStoryIcon className="h-7 w-7 md:h-9 md:w-9" />
              <span>{bi(langMode, "Main Lagi", "Play Again")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={() => router.push("/tv/passport")}
              className="font-display flex items-center gap-2.5 rounded-full bg-blue-600 px-6 py-3 text-lg font-bold text-white shadow-lg md:gap-3 md:px-9 md:py-4 md:text-2xl"
            >
              <PassportStoryIcon className="h-7 w-7 md:h-9 md:w-9" />
              <span>{bi(langMode, "Lihat Paspor", "View Passport")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={handleBack}
              className="font-display flex items-center gap-2.5 rounded-full border-[3px] border-[#DBEAFE] bg-white px-6 py-3 text-lg font-bold text-slate-800 shadow-sm md:gap-3 md:px-9 md:py-4 md:text-2xl"
            >
              <BackArrowStoryIcon className="h-7 w-7 md:h-8 md:w-8" />
              <span>{bi(langMode, "Kembali", "Back")}</span>
            </TvFocusableButton>
          </div>
        </div>
      ) : currentQuestion ? (
        <>
          {/* Audio Prompt Bar */}
          <TvFocusableButton
            onClick={() =>
              audioManager.speakQuizPrompt(
                currentQuestion.target_name,
                profile.audio_mode,
                profile.ui_locale
              )
            }
            className="flex w-full shrink-0 items-center justify-between gap-3 rounded-[22px] border-[3px] border-blue-600 bg-white px-4 py-3 text-left shadow-sm md:rounded-[28px] md:border-4 md:px-6"
          >
            <div className="flex min-w-0 items-center gap-3 md:gap-4">
              <SoundStoryIcon className="h-11 w-11 shrink-0 md:h-14 md:w-14" />
              <div className="min-w-0">
                <div className="font-display text-lg font-bold leading-snug text-slate-800 md:text-2xl lg:text-4xl">
                  {langMode === "en"
                    ? `Which flag is ${currentQuestion.target_name.en}?`
                    : `Yang mana bendera ${currentQuestion.target_name.id}?`}
                </div>
                {langMode === "bilingual" && (
                  <div className="text-xs font-extrabold text-slate-500 md:text-base lg:text-xl">
                    Which flag is {currentQuestion.target_name.en}?
                  </div>
                )}
              </div>
            </div>
            <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-[#EFF7FF] px-4 py-2 text-sm font-extrabold text-blue-600 sm:inline-flex lg:text-base">
              <SoundStoryIcon className="h-5 w-5" />
              <span>{bi(langMode, "Ulangi Suara", "Repeat Voice")}</span>
            </span>
          </TvFocusableButton>

          {/* Positive Feedback Floating Overlay (never shifts cards!) */}
          {(celebrationMsg || stampBanner) && (
            <div className="pointer-events-none fixed left-1/2 top-[22vh] z-40 flex w-[92vw] max-w-2xl -translate-x-1/2 flex-wrap items-center justify-center gap-2 md:gap-3">
              {celebrationMsg && (
                <div className="font-display flex items-center gap-2 rounded-full bg-emerald-500 px-5 py-1.5 text-lg font-bold text-white shadow-xl md:gap-2.5 md:px-7 md:py-2 md:text-2xl">
                  <SparkleStoryIcon className="h-6 w-6 md:h-8 md:w-8" />
                  <span>Hore! {celebrationMsg}</span>
                </div>
              )}
              {stampBanner && (
                <div className="font-display flex items-center gap-2 rounded-full bg-amber-400 px-5 py-1.5 text-lg font-bold text-slate-900 shadow-xl md:gap-2.5 md:px-7 md:py-2 md:text-2xl">
                  <MedalStampStoryIcon className="h-6 w-6 md:h-8 md:w-8" />
                  <span>{stampBanner}</span>
                </div>
              )}
            </div>
          )}

          {/* Flag Choices — Crisp 4:3 Fit on Phone, Tablet, and Android TV */}
          <div className="flex min-h-0 w-full flex-1 items-center justify-center overflow-visible">
            {isGrid2x2 ? (
              <div className="grid w-full max-w-[780px] grid-cols-2 place-items-center gap-3 md:gap-4 lg:gap-5">
                {currentQuestion.options.map((opt, idx) => {
                  const isDimmed = wrongPicks.includes(opt.iso2);
                  const isHinted =
                    showHint && opt.iso2 === currentQuestion.target_iso2;
                  return (
                    <TvFocusableButton
                      key={`${qIndex}-${opt.iso2}`}
                      defaultFocus={idx === 0}
                      disabled={locked || isDimmed}
                      onClick={() => handleSelectOption(opt.iso2)}
                      className={`flex w-full flex-col items-center justify-center gap-2 rounded-[22px] border-[3px] border-[#DBEAFE] bg-white p-3 shadow-md transition-opacity md:rounded-[26px] md:border-4 md:p-3.5 ${
                        isDimmed ? "opacity-35" : "opacity-100"
                      } ${isHinted ? "animate-hint-glow border-emerald-500" : ""}`}
                    >
                      <FlagDisplay
                        iso2={opt.iso2}
                        alt={primaryLang(langMode, opt.name.id, opt.name.en)}
                        className="w-full max-w-[144px] aspect-[4/3] md:h-[20vh] md:max-h-[195px] md:w-auto md:max-w-none"
                      />
                      {profile.show_coplay_numbers && (
                        <span className="font-display rounded-full bg-[#EFF7FF] px-3.5 py-0.5 text-sm font-bold text-blue-600 md:px-5 md:text-lg lg:text-xl">
                          {primaryLang(langMode, "Nomor", "Number")} {idx + 1}
                        </span>
                      )}
                    </TvFocusableButton>
                  );
                })}
              </div>
            ) : (
              <div className="flex w-full max-w-[1200px] flex-wrap items-center justify-center gap-3 md:flex-nowrap md:gap-6 lg:gap-8">
                {currentQuestion.options.map((opt, idx) => {
                  const isDimmed = wrongPicks.includes(opt.iso2);
                  const isHinted =
                    showHint && opt.iso2 === currentQuestion.target_iso2;
                  const maxCardW =
                    currentQuestion.options.length <= 2
                      ? "max-w-[440px]"
                      : "max-w-[355px]";
                  return (
                    <TvFocusableButton
                      key={`${qIndex}-${opt.iso2}`}
                      defaultFocus={idx === 0}
                      disabled={locked || isDimmed}
                      onClick={() => handleSelectOption(opt.iso2)}
                      className={`flex w-[46%] md:w-full ${maxCardW} flex-col items-center justify-center gap-2 rounded-[22px] border-[3px] border-[#DBEAFE] bg-white p-3 shadow-md transition-opacity md:gap-3 md:rounded-[30px] md:border-4 md:p-4 ${
                        isDimmed ? "opacity-35" : "opacity-100"
                      } ${isHinted ? "animate-hint-glow border-emerald-500" : ""}`}
                    >
                      <FlagDisplay
                        iso2={opt.iso2}
                        alt={primaryLang(langMode, opt.name.id, opt.name.en)}
                        className="w-full max-w-[156px] aspect-[4/3] md:h-[27vh] md:max-h-[250px] md:w-auto md:max-w-none"
                      />
                      {profile.show_coplay_numbers && (
                        <span className="font-display rounded-full bg-[#EFF7FF] px-4 py-0.5 text-sm font-bold text-blue-600 md:px-6 md:py-1 md:text-lg lg:text-xl">
                          {primaryLang(langMode, "Nomor", "Number")} {idx + 1}
                        </span>
                      )}
                    </TvFocusableButton>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Touch Hint (Mobile) / Remote Legend (Tablet & TV) */}
          <footer className="flex shrink-0 items-center justify-center rounded-full bg-white/80 px-4 py-1.5 text-center text-xs font-extrabold text-slate-600 md:px-6 md:py-2 md:text-sm lg:text-lg">
            <span className="md:hidden">
              {primaryLang(
                langMode,
                "Ketuk bendera yang sesuai dengan suara!",
                "Tap the flag that matches the voice!"
              )}
            </span>
            <span className="hidden md:inline">
              ◀ ▶ {primaryLang(langMode, "Geser Pilihan", "Move Focus")} &nbsp;•&nbsp; OK{" "}
              {primaryLang(langMode, "Pilih Jawaban", "Select")} &nbsp;•&nbsp; 1–
              {currentQuestion.options.length}{" "}
              {primaryLang(langMode, "Pilih Cepat", "Quick Pick")}
            </span>
          </footer>
        </>
      ) : null}
    </TvSafeFrame>
  );
}
