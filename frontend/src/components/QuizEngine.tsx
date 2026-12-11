"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  BackArrowStoryIcon,
  CompassStoryIcon,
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
import { bi, primaryLang } from "@/lib/i18n";
import type { LearningSession } from "@/types/api";

interface QuizEngineProps {
  mode: "listen_pick" | "daily_review";
  levelId?: string;
  continentSlug?: string;
  backHref: string;
}

export function QuizEngine({
  mode,
  levelId,
  continentSlug,
  backHref,
}: QuizEngineProps) {
  const router = useRouter();
  const { profile, refreshProfile } = useProfile();
  const langMode = profile.audio_mode;

  const [session, setSession] = useState<LearningSession | null>(null);
  const [qIndex, setQIndex] = useState(0);
  const [wrongPicks, setWrongPicks] = useState<string[]>([]);
  const [locked, setLocked] = useState(false);
  const [celebrationMsg, setCelebrationMsg] = useState<string | null>(null);
  const [stampBanner, setStampBanner] = useState<string | null>(null);
  const [finished, setFinished] = useState(false);
  const [earnedStars, setEarnedStars] = useState(0);
  const questionStartRef = useRef<number>(Date.now());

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
        : continentSlug
          ? ({ type: "continent", continent_slug: continentSlug } as const)
          : ({ type: "level", level_id: levelId || "asia-southeast" } as const);

    const sess = await api.startSession(mode, scope);
    setSession(sess);
  }, [mode, levelId, continentSlug]);

  useEffect(() => {
    loadSession().catch(() => {});
    return () => audioManager.stopSpeech();
  }, [loadSession]);

  // Pre-warm instant joyful praise & victory voices for 0ms reaction on correct answers
  useEffect(() => {
    audioManager.prefetchGamePraises(
      profile.audio_mode,
      profile.ui_locale,
      profile.profile_completed ? profile.nickname : undefined
    );
  }, [
    profile.audio_mode,
    profile.ui_locale,
    profile.profile_completed,
    profile.nickname,
    profile.gender,
  ]);

  useEffect(() => {
    if (!currentQuestion || finished) return;
    questionStartRef.current = Date.now();
    audioManager.speakQuizPrompt(
      currentQuestion.target_name,
      profile.audio_mode,
      profile.ui_locale
    );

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
        const res = await api.submitAttempt(session.session_id, {
          question_index: currentQuestion.question_index,
          target_iso2: currentQuestion.target_iso2,
          selected_iso2: iso2,
          wrong_attempts_before_correct: wrongPicks.length,
          hint_used: hintUsed,
          response_time_ms: elapsed,
        });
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
        api.completeSession(session.session_id).catch(() => {});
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

  const totalQ = session?.questions.length || 5;
  const pct = Math.round(((qIndex + (finished ? 1 : 0)) / totalQ) * 100);
  const showHint = wrongPicks.length >= 2;
  const isGrid2x2 = session?.layout_hint === "grid_2x2";

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        showParentLock={false}
        centerSlot={
          totalQ > 0 ? (
            <div className="flex items-center gap-3 rounded-full border-[3px] border-[#DBEAFE] bg-white py-1.5 pl-3 pr-6 shadow-sm">
              <PlaneStoryIcon className="h-10 w-10" />
              <span className="font-display text-xl font-bold text-blue-600 lg:text-2xl">
                {primaryLang(langMode, "Soal", "Question")} {Math.min(qIndex + 1, totalQ)} /{" "}
                {totalQ}
              </span>
              <div className="h-4 w-44 overflow-hidden rounded-full bg-slate-200 lg:w-60">
                <div
                  className="h-full rounded-full bg-emerald-500 transition-all duration-300"
                  style={{ width: `${Math.max(12, pct)}%` }}
                />
              </div>
            </div>
          ) : null
        }
      />

      {!session ? (
        <div className="flex flex-1 items-center justify-center font-display text-3xl text-slate-600">
          {bi(langMode, "Menyiapkan Kuis Seru...", "Preparing Fun Quiz...")}
        </div>
      ) : session.questions.length === 0 ? (
        /* Empty state: child hasn't explored any flag in this continent yet */
        <div className="flex flex-1 items-center justify-center">
          <div className="flex max-w-3xl flex-col items-center gap-5 rounded-[36px] border-4 border-[#DBEAFE] bg-white p-10 text-center shadow-lg">
            <CompassStoryIcon className="h-24 w-24" />
            <h2 className="font-display text-4xl font-bold text-slate-800 lg:text-5xl">
              {bi(langMode, "Yuk Jelajah Bendera Dulu!", "Explore Flags First!")}
            </h2>
            <p className="text-xl font-extrabold text-slate-600 lg:text-2xl">
              {primaryLang(
                langMode,
                "Soal Tebak Bendera diambil dari negara-negara yang sudah kamu jelajahi. Makin banyak negara yang dijelajahi, makin banyak pilihan kuisnya!",
                "Guess the Flag uses countries you have already explored. The more flags you explore, the more choices unlock!"
              )}
            </p>
            <div className="mt-2 flex items-center gap-4">
              <TvFocusableButton
                defaultFocus
                onClick={() =>
                  router.push(
                    continentSlug
                      ? `/tv/explore/continent/${continentSlug}`
                      : "/tv/world"
                  )
                }
                className="font-display flex items-center gap-3 rounded-full bg-blue-600 px-9 py-4 text-2xl font-bold text-white shadow-lg"
              >
                <CompassStoryIcon className="h-9 w-9" />
                <span>{bi(langMode, "Mulai Jelajah", "Start Exploring")}</span>
              </TvFocusableButton>
              <TvFocusableButton
                onClick={handleBack}
                className="font-display flex items-center gap-3 rounded-full border-[3px] border-[#DBEAFE] bg-white px-8 py-4 text-2xl font-bold text-slate-800 shadow-sm"
              >
                <BackArrowStoryIcon className="h-8 w-8" />
                <span>{bi(langMode, "Kembali", "Back")}</span>
              </TvFocusableButton>
            </div>
          </div>
        </div>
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

          <div className="mt-4 flex items-center gap-5">
            <TvFocusableButton
              defaultFocus
              onClick={() => loadSession()}
              className="font-display flex items-center gap-3 rounded-full bg-orange-500 px-9 py-4 text-2xl font-bold text-white shadow-lg"
            >
              <ReplayStoryIcon className="h-9 w-9" />
              <span>{bi(langMode, "Main Lagi!", "Play Again!")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={() => router.push("/tv/passport")}
              className="font-display flex items-center gap-3 rounded-full bg-blue-600 px-9 py-4 text-2xl font-bold text-white shadow-lg"
            >
              <PassportStoryIcon className="h-9 w-9" />
              <span>{bi(langMode, "Lihat Paspor", "View Passport")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={handleBack}
              className="font-display flex items-center gap-3 rounded-full border-[3px] border-[#DBEAFE] bg-white px-9 py-4 text-2xl font-bold text-slate-800 shadow-sm"
            >
              <BackArrowStoryIcon className="h-8 w-8" />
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
            className="flex w-full shrink-0 items-center justify-between rounded-[28px] border-4 border-blue-600 bg-white px-6 py-3 text-left shadow-sm"
          >
            <div className="flex items-center gap-4">
              <SoundStoryIcon className="h-14 w-14 shrink-0" />
              <div>
                <div className="font-display text-2xl font-bold text-slate-800 lg:text-4xl">
                  {langMode === "en"
                    ? `Which flag is ${currentQuestion.target_name.en}?`
                    : `Yang mana bendera ${currentQuestion.target_name.id}?`}
                </div>
                {langMode === "bilingual" && (
                  <div className="text-base font-extrabold text-slate-500 lg:text-xl">
                    Which flag is {currentQuestion.target_name.en}?
                  </div>
                )}
              </div>
            </div>
            <span className="shrink-0 rounded-full bg-[#EFF7FF] px-4 py-2 text-sm font-extrabold text-blue-600 lg:text-base">
              ▲ {bi(langMode, "Ulangi Suara", "Repeat Sound")}
            </span>
          </TvFocusableButton>

          {/* Positive Feedback Floating Overlay (never shifts cards!) */}
          {(celebrationMsg || stampBanner) && (
            <div className="pointer-events-none fixed left-1/2 top-[22vh] z-40 flex -translate-x-1/2 flex-wrap items-center justify-center gap-3">
              {celebrationMsg && (
                <div className="font-display flex items-center gap-2.5 rounded-full bg-emerald-500 px-7 py-2 text-2xl font-bold text-white shadow-xl">
                  <SparkleStoryIcon className="h-8 w-8" />
                  <span>Yeay! {celebrationMsg}</span>
                </div>
              )}
              {stampBanner && (
                <div className="font-display flex items-center gap-2.5 rounded-full bg-amber-400 px-7 py-2 text-2xl font-bold text-slate-900 shadow-xl">
                  <MedalStampStoryIcon className="h-8 w-8" />
                  <span>{stampBanner}</span>
                </div>
              )}
            </div>
          )}

          {/* Flag Choices — Fit & Centered without Stretching on 720p/1080p/4K */}
          <div className="flex min-h-0 w-full flex-1 items-center justify-center overflow-visible">
            {isGrid2x2 ? (
              <div className="grid w-full max-w-[780px] grid-cols-2 place-items-center gap-4 lg:gap-5">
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
                      className={`flex w-full flex-col items-center justify-center gap-2 rounded-[26px] border-4 border-[#DBEAFE] bg-white p-3.5 shadow-md transition-opacity ${
                        isDimmed ? "opacity-35" : "opacity-100"
                      } ${isHinted ? "animate-hint-glow border-emerald-500" : ""}`}
                    >
                      <FlagDisplay
                        iso2={opt.iso2}
                        alt={primaryLang(langMode, opt.name.id, opt.name.en)}
                        className="h-[20vh] max-h-[195px] aspect-[4/3]"
                      />
                      {profile.show_coplay_numbers && (
                        <span className="font-display rounded-full bg-[#EFF7FF] px-5 py-0.5 text-lg font-bold text-blue-600 lg:text-xl">
                          {primaryLang(langMode, "Nomor", "Number")} {idx + 1}
                        </span>
                      )}
                    </TvFocusableButton>
                  );
                })}
              </div>
            ) : (
              <div className="flex w-full max-w-[1200px] items-center justify-center gap-6 lg:gap-8">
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
                      className={`flex w-full ${maxCardW} flex-col items-center justify-center gap-3 rounded-[30px] border-4 border-[#DBEAFE] bg-white p-4 shadow-md transition-opacity ${
                        isDimmed ? "opacity-35" : "opacity-100"
                      } ${isHinted ? "animate-hint-glow border-emerald-500" : ""}`}
                    >
                      <FlagDisplay
                        iso2={opt.iso2}
                        alt={primaryLang(langMode, opt.name.id, opt.name.en)}
                        className="h-[27vh] max-h-[250px] aspect-[4/3]"
                      />
                      {profile.show_coplay_numbers && (
                        <span className="font-display rounded-full bg-[#EFF7FF] px-6 py-1 text-lg font-bold text-blue-600 lg:text-xl">
                          {primaryLang(langMode, "Nomor", "Number")} {idx + 1}
                        </span>
                      )}
                    </TvFocusableButton>
                  );
                })}
              </div>
            )}
          </div>

          {/* Bottom Remote Control Legend */}
          <footer className="flex shrink-0 items-center justify-center rounded-full bg-white/80 px-6 py-2 text-sm font-extrabold text-slate-600 lg:text-lg">
            ◀ ▶ {primaryLang(langMode, "Geser Pilihan", "Move Focus")} &nbsp;•&nbsp; OK{" "}
            {primaryLang(langMode, "Pilih Jawaban", "Select")} &nbsp;•&nbsp; 1–
            {currentQuestion.options.length}{" "}
            {primaryLang(langMode, "Pilih Cepat", "Quick Pick")}
          </footer>
        </>
      ) : null}
    </TvSafeFrame>
  );
}
