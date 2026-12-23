"use client";

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  BackArrowStoryIcon,
  BulbStoryIcon,
  CheckBadgeStoryIcon,
  FlagBuilderStoryIcon,
  NextArrowStoryIcon,
  PuzzleStoryIcon,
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
import { bi, primaryLang, secondaryLang } from "@/lib/i18n";
import type { FlagDetail } from "@/types/api";

interface FlagPuzzleEngineProps {
  continentSlug?: string | null;
  titleId?: string;
  titleEn?: string;
  onBack: () => void;
}

type PuzzleGridSize = "2x2" | "3x2";

interface JigsawPiece {
  id: number;
  row: number;
  col: number;
  x: number;
  y: number;
  w: number;
  h: number;
  path: string;
  cx: number;
  cy: number;
}

const BOARD_W = 360;
const BOARD_H = 240;
const TAB_DEPTH = 17;

/**
 * Generates interlocking SVG jigsaw paths covering the 360x240 flag canvas
 * cleanly with smooth rounded tabs & blanks.
 */
function generateJigsawPieces(cols: number, rows: number): JigsawPiece[] {
  const cellW = BOARD_W / cols;
  const cellH = BOARD_H / rows;
  const pieces: JigsawPiece[] = [];

  // Shared edge tab directions so adjacent pieces interlock seamlessly
  const hEdgeDir = (col: number, row: number) => ((col + row) % 2 === 0 ? 1 : -1);
  const vEdgeDir = (col: number, row: number) => ((col + row) % 2 === 0 ? 1 : -1);

  const drawHorizontalEdge = (
    x1: number,
    y: number,
    x2: number,
    tabDir: number // 0 = flat, +1 = bulge downward (+y), -1 = bulge upward (-y)
  ) => {
    if (tabDir === 0) return `L ${x2} ${y}`;
    const dx = x2 - x1;
    const sign = dx >= 0 ? 1 : -1;
    const len = Math.abs(dx);
    const p1 = x1 + sign * (len * 0.36);
    const p2 = x1 + sign * (len * 0.42);
    const mid = x1 + sign * (len * 0.5);
    const p3 = x1 + sign * (len * 0.58);
    const p4 = x1 + sign * (len * 0.64);
    const d = tabDir * TAB_DEPTH;
    return [
      `L ${p1} ${y}`,
      `C ${p2} ${y} ${p1} ${y + d} ${mid} ${y + d}`,
      `C ${p4} ${y + d} ${p3} ${y} ${p4} ${y}`,
      `L ${x2} ${y}`,
    ].join(" ");
  };

  const drawVerticalEdge = (
    x: number,
    y1: number,
    y2: number,
    tabDir: number // 0 = flat, +1 = bulge rightward (+x), -1 = bulge leftward (-x)
  ) => {
    if (tabDir === 0) return `L ${x} ${y2}`;
    const dy = y2 - y1;
    const sign = dy >= 0 ? 1 : -1;
    const len = Math.abs(dy);
    const p1 = y1 + sign * (len * 0.35);
    const p2 = y1 + sign * (len * 0.41);
    const mid = y1 + sign * (len * 0.5);
    const p3 = y1 + sign * (len * 0.59);
    const p4 = y1 + sign * (len * 0.65);
    const d = tabDir * TAB_DEPTH;
    return [
      `L ${x} ${p1}`,
      `C ${x} ${p2} ${x + d} ${p1} ${x + d} ${mid}`,
      `C ${x + d} ${p4} ${x} ${p3} ${x} ${p4}`,
      `L ${x} ${y2}`,
    ].join(" ");
  };

  let id = 0;
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cellW;
      const y = row * cellH;
      const topDir = row === 0 ? 0 : hEdgeDir(col, row - 1);
      const rightDir = col === cols - 1 ? 0 : vEdgeDir(col, row);
      const bottomDir = row === rows - 1 ? 0 : hEdgeDir(col, row);
      const leftDir = col === 0 ? 0 : vEdgeDir(col - 1, row);

      const path = [
        `M ${x} ${y}`,
        drawHorizontalEdge(x, y, x + cellW, topDir),
        drawVerticalEdge(x + cellW, y, y + cellH, rightDir),
        drawHorizontalEdge(x + cellW, y + cellH, x, bottomDir),
        drawVerticalEdge(x, y + cellH, y, leftDir),
        "Z",
      ].join(" ");

      pieces.push({
        id,
        row,
        col,
        x,
        y,
        w: cellW,
        h: cellH,
        path,
        cx: x + cellW / 2,
        cy: y + cellH / 2,
      });
      id++;
    }
  }

  return pieces;
}

function shuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const FEATURED_WORLD_ISO2 = [
  "ID",
  "JP",
  "BR",
  "CA",
  "CH",
  "KR",
  "GB",
  "US",
  "FR",
  "AU",
  "MY",
  "SG",
  "ZA",
  "AR",
  "MX",
  "TR",
  "SE",
  "IN",
];

export function FlagPuzzleEngine({
  continentSlug = null,
  titleId = "Puzzle Bendera",
  titleEn = "Flag Puzzle",
  onBack,
}: FlagPuzzleEngineProps) {
  const router = useRouter();
  const uidPrefix = useId().replace(/:/g, "");
  const { profile, loading: profileLoading, refreshProfile } = useProfile();
  const mode = profile.audio_mode;

  const [gridSize, setGridSize] = useState<PuzzleGridSize>(
    profile.age_group === "3-4" ? "2x2" : "3x2"
  );
  const [sessionFlags, setSessionFlags] = useState<FlagDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [roundIdx, setRoundIdx] = useState(0);
  const [placedIds, setPlacedIds] = useState<number[]>([]);
  const [trayOrder, setTrayOrder] = useState<number[]>([]);
  const [activeSlotId, setActiveSlotId] = useState<number | null>(0);
  const [justPlacedId, setJustPlacedId] = useState<number | null>(null);
  const [wrongPieceId, setWrongPieceId] = useState<number | null>(null);
  const [slotWrongCount, setSlotWrongCount] = useState(0);
  const [dragOverSlotId, setDragOverSlotId] = useState<number | null>(null);
  const [showGuide, setShowGuide] = useState(profile.age_group === "3-4");
  const [roundCompleted, setRoundCompleted] = useState(false);
  const [sessionWon, setSessionWon] = useState(false);
  const [earnedStars, setEarnedStars] = useState(0);
  const [feedbackText, setFeedbackText] = useState<string | null>(null);

  const rewardSentRef = useRef(false);
  const gridInitializedRef = useRef(false);

  const cols = gridSize === "3x2" ? 3 : 2;
  const rows = 2;
  const pieces = useMemo(() => generateJigsawPieces(cols, rows), [cols, rows]);

  useEffect(() => {
    if (!profileLoading && !gridInitializedRef.current) {
      gridInitializedRef.current = true;
      setGridSize(profile.age_group === "3-4" ? "2x2" : "3x2");
      setShowGuide(profile.age_group === "3-4");
    }
  }, [profileLoading, profile.age_group]);

  const handleBack = useCallback(() => {
    audioManager.stopSpeech();
    onBack();
  }, [onBack]);

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  const resetRoundState = useCallback(
    (pieceCount: number, defaultGuide: boolean) => {
      const ids = Array.from({ length: pieceCount }, (_, i) => i);
      setPlacedIds([]);
      setTrayOrder(shuffle(ids));
      setActiveSlotId(0);
      setJustPlacedId(null);
      setWrongPieceId(null);
      setSlotWrongCount(0);
      setDragOverSlotId(null);
      setShowGuide(defaultGuide);
      setRoundCompleted(false);
      setFeedbackText(null);
    },
    []
  );

  const startNewSession = useCallback(
    async (overrideGrid?: PuzzleGridSize) => {
      if (profileLoading) return;
      const effectiveGrid =
        overrideGrid ?? (profile.age_group === "3-4" ? "2x2" : "3x2");
      const pieceCount = effectiveGrid === "3x2" ? 6 : 4;
      setLoading(true);
      rewardSentRef.current = false;

      try {
        let chosen: FlagDetail[] = [];
        if (continentSlug) {
          const list = await api.getFlagsByContinent(continentSlug, profile.id);
          const explored = shuffle(list.filter((f) => f.mastery_level >= 1));
          const unexplored = shuffle(list.filter((f) => f.mastery_level < 1));
          chosen = [...explored, ...unexplored].slice(0, 3);
        } else {
          const passport = await api.getPassport(profile.id).catch(() => null);
          const exploredIsos = shuffle(
            (passport?.stamps ?? [])
              .filter((s) => s.mastery_level >= 1)
              .map((s) => s.iso2)
          );
          const fallbackIsos = shuffle(FEATURED_WORLD_ISO2);
          const uniqueIsos: string[] = [];
          for (const iso of [...exploredIsos, ...fallbackIsos]) {
            if (!uniqueIsos.includes(iso)) uniqueIsos.push(iso);
            if (uniqueIsos.length >= 3) break;
          }
          const loaded = await Promise.all(
            uniqueIsos.map((iso) => api.getFlag(iso, profile.id).catch(() => null))
          );
          chosen = loaded.filter((f): f is FlagDetail => f !== null);
        }

        setSessionFlags(chosen);
        setRoundIdx(0);
        setSessionWon(false);
        setEarnedStars(0);
        resetRoundState(pieceCount, profile.age_group === "3-4");
      } finally {
        setLoading(false);
      }
    },
    [continentSlug, profile.age_group, profile.id, profileLoading, resetRoundState]
  );

  useEffect(() => {
    if (profileLoading) return;
    startNewSession().catch(() => {});
  }, [startNewSession, profileLoading]);

  useEffect(() => {
    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    audioManager.prefetchGamePraises(
      profile.audio_mode,
      profile.ui_locale,
      profile.profile_completed ? profile.nickname : undefined
    );
  }, [
    profile.gender,
    profile.age_years,
    profile.audio_mode,
    profile.ui_locale,
    profile.profile_completed,
    profile.nickname,
  ]);

  const currentFlag: FlagDetail | null = sessionFlags[roundIdx] ?? null;
  const flagSvgUrl = currentFlag
    ? `/flags/${currentFlag.iso2.toLowerCase()}.svg`
    : "";

  const speakCurrentPrompt = useCallback(() => {
    if (!currentFlag) return;
    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    audioManager.speakBilingual(
      {
        id: `Ayo susun puzzle bendera ${currentFlag.name.id}!`,
        en: `Let's solve the flag puzzle of ${currentFlag.name.en}!`,
      },
      profile.audio_mode,
      profile.ui_locale
    );
  }, [
    currentFlag,
    profile.gender,
    profile.age_years,
    profile.audio_mode,
    profile.ui_locale,
  ]);

  useEffect(() => {
    if (loading || sessionWon || !currentFlag) return;
    const timer = window.setTimeout(() => {
      speakCurrentPrompt();
    }, 260);
    return () => window.clearTimeout(timer);
  }, [loading, sessionWon, roundIdx, currentFlag?.iso2]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleChangeGridSize = (nextSize: PuzzleGridSize) => {
    if (nextSize === gridSize) return;
    audioManager.playSfx("tick");
    setGridSize(nextSize);
    const nextCount = nextSize === "3x2" ? 6 : 4;
    resetRoundState(nextCount, nextSize === "2x2" || profile.age_group === "3-4");
  };

  const attemptPlacePiece = (pieceId: number, targetSlotId: number | null) => {
    if (!currentFlag || roundCompleted || sessionWon || targetSlotId === null) return;
    if (placedIds.includes(targetSlotId) || placedIds.includes(pieceId)) return;

    if (pieceId === targetSlotId) {
      const nextPlaced = [...placedIds, pieceId];
      setPlacedIds(nextPlaced);
      setJustPlacedId(pieceId);
      setWrongPieceId(null);
      setSlotWrongCount(0);
      setDragOverSlotId(null);
      setFeedbackText(null);
      window.setTimeout(() => setJustPlacedId(null), 360);

      const nextEmpty = pieces.find((p) => !nextPlaced.includes(p.id));
      if (nextEmpty) {
        audioManager.playSfx("pop");
        setActiveSlotId(nextEmpty.id);
      } else {
        setActiveSlotId(null);
        setRoundCompleted(true);
        audioManager.playSfx("ding");
        api.exploreFlag(currentFlag.iso2, profile.id).catch(() => {});
        audioManager.speakBilingual(
          {
            id: `Yeay! Hebat! Puzzle bendera ${currentFlag.name.id} selesai!`,
            en: `Yay! Awesome! You solved the ${currentFlag.name.en} flag puzzle!`,
          },
          profile.audio_mode,
          profile.ui_locale
        );
      }
    } else {
      audioManager.playSfx("boing");
      setWrongPieceId(pieceId);
      const nextWrong = slotWrongCount + 1;
      setSlotWrongCount(nextWrong);
      setDragOverSlotId(null);
      setFeedbackText(
        primaryLang(mode, "Coba potongan lain ya!", "Try another piece!")
      );
      if (nextWrong >= 2) {
        setShowGuide(true);
      }
      window.setTimeout(() => setWrongPieceId(null), 360);
    }
  };

  const handleNextRound = () => {
    audioManager.stopSpeech();
    const pieceCount = gridSize === "3x2" ? 6 : 4;
    if (roundIdx + 1 < sessionFlags.length) {
      setRoundIdx((i) => i + 1);
      resetRoundState(pieceCount, profile.age_group === "3-4");
      audioManager.playSfx("tick");
    } else {
      setSessionWon(true);
      setEarnedStars(2);
      audioManager.playSfx("fanfare");
      audioManager.speakVictoryCheer(
        profile.profile_completed ? profile.nickname : undefined,
        profile.audio_mode,
        profile.ui_locale
      );
      if (!rewardSentRef.current) {
        rewardSentRef.current = true;
        api
          .completeFlagBuilder(
            sessionFlags.map((f) => f.iso2),
            profile.id
          )
          .then(() => refreshProfile())
          .catch(() => {});
      }
    }
  };

  const remainingPieces = useMemo(
    () =>
      trayOrder
        .filter((id) => !placedIds.includes(id))
        .map((id) => pieces[id])
        .filter((p): p is JigsawPiece => Boolean(p)),
    [trayOrder, placedIds, pieces]
  );

  const builderHref = continentSlug
    ? `/tv/builder/continent/${continentSlug}`
    : "/tv/builder";

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<PuzzleStoryIcon className="h-9 w-9 md:h-11 md:w-11" />}
        title={bi(mode, titleId, titleEn)}
        showParentLock={false}
      />

      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-2xl text-slate-600 md:text-3xl">
          {bi(mode, "Menyiapkan Kepingan Puzzle...", "Preparing Puzzle Pieces...")}
        </div>
      ) : sessionWon ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <TrophyStoryIcon className="h-28 w-28 md:h-32 md:w-32" />
          <div className="space-y-1.5">
            <h2 className="font-display text-3xl font-bold text-slate-800 md:text-5xl">
              {bi(mode, "Semua Puzzle Bendera Selesai!", "All Flag Puzzles Solved!")}
            </h2>
            {earnedStars > 0 && (
              <p className="flex items-center justify-center gap-2 text-lg font-extrabold text-slate-600 md:text-2xl">
                <span>{primaryLang(mode, "Kamu mendapatkan", "You earned")}</span>
                <span className="inline-flex items-center gap-1.5 text-amber-500">
                  +{earnedStars}
                  <StarStoryIcon className="h-7 w-7 md:h-8 md:w-8" />
                  {primaryLang(mode, "Bintang", "Stars")}!
                </span>
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 py-1 md:gap-4">
            {sessionFlags.map((f) => (
              <div
                key={f.iso2}
                className="flex flex-col items-center gap-1.5 rounded-2xl border-2 border-emerald-200 bg-white px-3 py-2.5 shadow-sm"
              >
                <FlagDisplay
                  iso2={f.iso2}
                  alt={primaryLang(mode, f.name.id, f.name.en)}
                  className="h-14 w-20 md:h-16 md:w-24"
                />
                <span className="font-display text-xs font-bold text-slate-700 md:text-base">
                  {primaryLang(mode, f.name.id, f.name.en)}
                </span>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <TvFocusableButton
              defaultFocus
              onClick={() => startNewSession(gridSize)}
              className="font-display flex items-center gap-3 rounded-full bg-orange-500 px-8 py-3.5 text-xl font-bold text-white shadow-lg md:px-10 md:py-4 md:text-2xl"
            >
              <ReplayStoryIcon className="h-8 w-8 md:h-9 md:w-9" />
              <span>{bi(mode, "Main Puzzle Lagi", "Play Puzzle Again")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={handleBack}
              className="font-display flex items-center gap-3 rounded-full bg-blue-600 px-8 py-3.5 text-xl font-bold text-white shadow-lg md:px-10 md:py-4 md:text-2xl"
            >
              <BackArrowStoryIcon className="h-7 w-7 md:h-8 md:w-8" />
              <span>{bi(mode, "Kembali", "Back")}</span>
            </TvFocusableButton>
          </div>
        </div>
      ) : currentFlag ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 md:gap-4">
          {/* Top Bar: Round Progress + Mode Switcher + Grid Size + Guide */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#DBEAFE] bg-white/90 px-3.5 py-2 shadow-sm">
            <div className="flex items-center gap-2">
              {sessionFlags.map((f, idx) => {
                const done = idx < roundIdx || (idx === roundIdx && roundCompleted);
                const current = idx === roundIdx;
                return (
                  <div
                    key={f.iso2}
                    className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-sm font-bold md:h-9 md:w-9 ${
                      done
                        ? "bg-emerald-500 text-white shadow-sm"
                        : current
                          ? "border-2 border-amber-400 bg-cyan-600 text-white shadow"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {done ? "✓" : idx + 1}
                  </div>
                );
              })}

              {/* Quick Switcher to Color & Stamp Builder */}
              <TvFocusableButton
                onClick={() => {
                  audioManager.stopSpeech();
                  audioManager.playSfx("tick");
                  router.push(builderHref);
                }}
                className="ml-1 flex items-center gap-1.5 rounded-full border-2 border-violet-200 bg-violet-50 px-3 py-1 text-xs font-extrabold text-violet-700 md:text-sm"
              >
                <FlagBuilderStoryIcon className="h-5 w-5" />
                <span>{primaryLang(mode, "Mode Rakit Warna", "Color Builder")}</span>
              </TvFocusableButton>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 md:gap-2">
              {/* Grid Size Toggle: 4 Pieces (2x2) vs 6 Pieces (3x2) */}
              {!roundCompleted && (
                <div className="flex items-center rounded-full border-2 border-slate-200 bg-slate-100 p-0.5">
                  {(["2x2", "3x2"] as PuzzleGridSize[]).map((sz) => (
                    <TvFocusableButton
                      key={sz}
                      onClick={() => handleChangeGridSize(sz)}
                      className={`rounded-full px-2.5 py-1 text-xs font-extrabold transition-colors md:px-3 ${
                        gridSize === sz
                          ? "bg-cyan-600 text-white shadow-sm"
                          : "text-slate-600"
                      }`}
                    >
                      {sz === "2x2"
                        ? primaryLang(mode, "4 Keping", "4 Pcs")
                        : primaryLang(mode, "6 Keping", "6 Pcs")}
                    </TvFocusableButton>
                  ))}
                </div>
              )}

              <TvFocusableButton
                onClick={speakCurrentPrompt}
                aria-label={bi(mode, "Ulangi Suara", "Repeat Voice")}
                className="flex items-center gap-1.5 rounded-full border-2 border-sky-200 bg-sky-50 px-3 py-1 text-xs font-extrabold text-sky-700 md:text-sm"
              >
                <SoundStoryIcon className="h-5 w-5" />
                <span>{primaryLang(mode, "Dengar", "Listen")}</span>
              </TvFocusableButton>

              {!roundCompleted && (
                <TvFocusableButton
                  onClick={() => {
                    audioManager.playSfx("tick");
                    setShowGuide((v) => !v);
                  }}
                  className={`flex items-center gap-1.5 rounded-full border-2 px-3 py-1 text-xs font-extrabold md:text-sm ${
                    showGuide
                      ? "border-amber-400 bg-amber-50 text-amber-800"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  <BulbStoryIcon className="h-5 w-5" />
                  <span>
                    {showGuide
                      ? primaryLang(mode, "Tutup Bayangan", "Hide Guide")
                      : primaryLang(mode, "Intip Contoh", "Show Guide")}
                  </span>
                </TvFocusableButton>
              )}
            </div>
          </div>

          {/* Main Interactive Split Workspace */}
          <div className="grid min-h-0 flex-1 grid-cols-1 items-center gap-4 lg:grid-cols-12 lg:gap-6">
            {/* LEFT: Jigsaw Puzzle Board */}
            <div className="flex flex-col items-center gap-3 rounded-[28px] border-[3px] border-[#DBEAFE] bg-white/95 p-4 shadow-md md:p-6 lg:col-span-7">
              <div className="flex w-full items-center justify-between gap-3">
                <div className="min-w-0 text-left">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-cyan-700 md:text-sm">
                    {primaryLang(mode, "Susun Puzzle Bendera", "Solve the Flag Puzzle")}
                  </div>
                  <h2 className="font-display truncate text-2xl font-bold text-slate-800 md:text-4xl">
                    {primaryLang(mode, currentFlag.name.id, currentFlag.name.en)}
                  </h2>
                  {secondaryLang(mode, currentFlag.name.id, currentFlag.name.en) && (
                    <div className="text-sm font-bold text-slate-500 md:text-lg">
                      {secondaryLang(mode, currentFlag.name.id, currentFlag.name.en)}
                    </div>
                  )}
                </div>

                {showGuide && !roundCompleted && (
                  <div className="flex shrink-0 flex-col items-center gap-1 rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-2 shadow-sm">
                    <FlagDisplay
                      iso2={currentFlag.iso2}
                      alt={primaryLang(mode, currentFlag.name.id, currentFlag.name.en)}
                      className="h-12 w-[72px] md:h-14 md:w-22"
                    />
                    <span className="text-[10px] font-extrabold text-amber-800 md:text-xs">
                      {primaryLang(mode, "Contoh", "Guide")}
                    </span>
                  </div>
                )}

                {roundCompleted && (
                  <div className="flex shrink-0 items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1.5 text-emerald-700">
                    <CheckBadgeStoryIcon className="h-7 w-7" />
                    <span className="font-display text-sm font-bold md:text-lg">
                      {primaryLang(mode, "Utuh!", "Solved!")}
                    </span>
                  </div>
                )}
              </div>

              {/* Interactive SVG Jigsaw Board */}
              <div className="relative flex w-full items-center justify-center py-1">
                {roundCompleted ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="relative">
                      <FlagDisplay
                        iso2={currentFlag.iso2}
                        alt={primaryLang(mode, currentFlag.name.id, currentFlag.name.en)}
                        className="animate-flag-wave h-44 w-[264px] border-4 border-emerald-400 shadow-2xl sm:h-52 sm:w-[312px] md:h-60 md:w-[360px]"
                      />
                      <SparkleStoryIcon className="absolute -right-5 -top-5 h-12 w-12 animate-bounce" />
                      <SparkleStoryIcon className="absolute -bottom-4 -left-5 h-10 w-10 animate-bounce" />
                    </div>
                    {currentFlag.mnemonic && (
                      <p className="max-w-md rounded-2xl bg-sky-50 px-4 py-2 text-center text-xs font-bold text-slate-700 md:text-base">
                        {primaryLang(
                          mode,
                          currentFlag.mnemonic.id,
                          currentFlag.mnemonic.en
                        )}
                      </p>
                    )}
                  </div>
                ) : (
                  <svg
                    viewBox={`0 0 ${BOARD_W} ${BOARD_H}`}
                    className="h-auto w-full max-w-[460px] overflow-hidden rounded-2xl border-4 border-white bg-slate-100 shadow-xl md:rounded-3xl"
                    role="img"
                    aria-label={primaryLang(
                      mode,
                      `Papan puzzle bendera ${currentFlag.name.id}`,
                      `${currentFlag.name.en} flag puzzle board`
                    )}
                  >
                    <defs>
                      {pieces.map((p) => (
                        <clipPath key={p.id} id={`${uidPrefix}-board-clip-${p.id}`}>
                          <path d={p.path} />
                        </clipPath>
                      ))}
                    </defs>

                    {/* Soft Ghost Guide Image behind empty board slots */}
                    {showGuide && (
                      <image
                        href={flagSvgUrl}
                        x="0"
                        y="0"
                        width={BOARD_W}
                        height={BOARD_H}
                        preserveAspectRatio="xMidYMid slice"
                        opacity="0.24"
                      />
                    )}

                    {/* Placed pieces rendered crisp inside their jigsaw clips */}
                    {pieces.map((p) => {
                      const isPlaced = placedIds.includes(p.id);
                      if (!isPlaced) return null;
                      return (
                        <g
                          key={`placed-${p.id}`}
                          className={justPlacedId === p.id ? "animate-builder-pop" : ""}
                        >
                          <image
                            href={flagSvgUrl}
                            x="0"
                            y="0"
                            width={BOARD_W}
                            height={BOARD_H}
                            preserveAspectRatio="xMidYMid slice"
                            clipPath={`url(#${uidPrefix}-board-clip-${p.id})`}
                          />
                          <path
                            d={p.path}
                            fill="none"
                            stroke="rgba(255,255,255,0.65)"
                            strokeWidth="2"
                          />
                        </g>
                      );
                    })}

                    {/* Unplaced interactive slots (clickable + drag-drop targets) */}
                    {pieces.map((p) => {
                      const isPlaced = placedIds.includes(p.id);
                      if (isPlaced) return null;
                      const isActive = activeSlotId === p.id;
                      const isDragOver = dragOverSlotId === p.id;
                      return (
                        <g
                          key={`slot-${p.id}`}
                          onClick={() => {
                            audioManager.playSfx("tick");
                            setActiveSlotId(p.id);
                            setSlotWrongCount(0);
                            setFeedbackText(null);
                          }}
                          onDragOver={(e) => {
                            e.preventDefault();
                            if (dragOverSlotId !== p.id) setDragOverSlotId(p.id);
                          }}
                          onDragLeave={() => {
                            if (dragOverSlotId === p.id) setDragOverSlotId(null);
                          }}
                          onDrop={(e) => {
                            e.preventDefault();
                            const raw = e.dataTransfer.getData("text/plain");
                            const draggedId = Number.parseInt(raw, 10);
                            if (!Number.isNaN(draggedId)) {
                              setActiveSlotId(p.id);
                              attemptPlacePiece(draggedId, p.id);
                            }
                          }}
                          className="cursor-pointer"
                        >
                          <path
                            d={p.path}
                            fill={
                              isDragOver
                                ? "rgba(56, 189, 248, 0.35)"
                                : isActive
                                  ? "rgba(251, 191, 36, 0.22)"
                                  : showGuide
                                    ? "rgba(255, 255, 255, 0.45)"
                                    : "rgba(241, 245, 249, 0.92)"
                            }
                            stroke={
                              isDragOver
                                ? "#0284C7"
                                : isActive
                                  ? "#F59E0B"
                                  : "#94A3B8"
                            }
                            strokeWidth={isActive || isDragOver ? 4.5 : 2.2}
                            strokeDasharray={isActive ? "9 5" : "7 5"}
                          />
                          <circle
                            cx={p.cx}
                            cy={p.cy}
                            r={isActive ? 21 : 16}
                            fill={isActive ? "#F97316" : "#FFFFFF"}
                            stroke={isActive ? "#FDE047" : "#64748B"}
                            strokeWidth={isActive ? 3.5 : 2}
                          />
                          <text
                            x={p.cx}
                            y={p.cy + 1}
                            textAnchor="middle"
                            dominantBaseline="central"
                            fill={isActive ? "#FFFFFF" : "#334155"}
                            fontSize={isActive ? "19" : "15"}
                            fontWeight="800"
                            style={{ fontFamily: "var(--font-fredoka), system-ui, sans-serif" }}
                          >
                            {p.id + 1}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>

              {/* Slot selector pills (D-Pad friendly so TV users can jump to any slot!) */}
              {!roundCompleted && (
                <div className="flex w-full flex-wrap items-center justify-center gap-2">
                  {pieces.map((p) => {
                    const placed = placedIds.includes(p.id);
                    const active = activeSlotId === p.id;
                    return (
                      <TvFocusableButton
                        key={`pill-${p.id}`}
                        onClick={() => {
                          if (!placed) {
                            audioManager.playSfx("tick");
                            setActiveSlotId(p.id);
                            setSlotWrongCount(0);
                            setFeedbackText(null);
                          }
                        }}
                        className={`flex items-center gap-1 rounded-full border-2 px-3 py-1 text-xs font-extrabold md:text-sm ${
                          placed
                            ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                            : active
                              ? "border-amber-400 bg-orange-500 text-white shadow"
                              : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}
                      >
                        <span>
                          {placed
                            ? `✓ ${p.id + 1}`
                            : `${primaryLang(mode, "Kotak", "Slot")} ${p.id + 1}`}
                        </span>
                      </TvFocusableButton>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT: Shuffled Jigsaw Pieces Tray OR Next Flag CTA */}
            <div className="flex flex-col justify-between gap-4 rounded-[28px] border-[3px] border-[#DBEAFE] bg-white/95 p-4 shadow-md md:p-6 lg:col-span-5">
              {roundCompleted ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-5 py-4 text-center">
                  <div className="flex items-center gap-2 text-emerald-600">
                    <SparkleStoryIcon className="h-10 w-10" />
                    <span className="font-display text-2xl font-bold md:text-3xl">
                      {bi(mode, "Puzzle Selesai!", "Puzzle Complete!")}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-600 md:text-lg">
                    {primaryLang(
                      mode,
                      `Hebat! Bendera ${currentFlag.name.id} sudah utuh!`,
                      `Awesome! The flag of ${currentFlag.name.en} is complete!`
                    )}
                  </p>
                  <TvFocusableButton
                    defaultFocus
                    onClick={handleNextRound}
                    className="font-display flex w-full max-w-xs items-center justify-center gap-3 rounded-full bg-orange-500 px-8 py-4 text-xl font-bold text-white shadow-lg md:text-2xl"
                  >
                    <span>
                      {roundIdx + 1 < sessionFlags.length
                        ? bi(mode, "Puzzle Berikutnya", "Next Puzzle")
                        : bi(mode, "Ambil Bintang!", "Claim Stars!")}
                    </span>
                    <NextArrowStoryIcon className="h-8 w-8 shrink-0" />
                  </TvFocusableButton>
                </div>
              ) : (
                <>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-cyan-100 px-3 py-1 text-xs font-extrabold text-cyan-800 md:text-sm">
                        {activeSlotId !== null
                          ? primaryLang(
                              mode,
                              `Pasang ke Kotak ${activeSlotId + 1}`,
                              `Place into Slot ${activeSlotId + 1}`
                            )
                          : primaryLang(mode, "Pilih Potongan", "Pick a Piece")}
                      </span>
                      <span className="text-xs font-extrabold text-slate-500 md:text-sm">
                        {placedIds.length} / {pieces.length}
                      </span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-slate-800 md:text-xl">
                      {bi(
                        mode,
                        "Klik atau geser kepingan yang cocok!",
                        "Tap or drag the matching piece!"
                      )}
                    </h3>
                    {feedbackText && (
                      <p className="text-sm font-extrabold text-orange-600">
                        {feedbackText}
                      </p>
                    )}
                  </div>

                  {/* Jigsaw Pieces Tray */}
                  <div className="grid grid-cols-2 gap-3 md:gap-3.5">
                    {remainingPieces.map((piece, idx) => {
                      const pad = TAB_DEPTH + 6;
                      const vbX = piece.x - pad;
                      const vbY = piece.y - pad;
                      const vbW = piece.w + pad * 2;
                      const vbH = piece.h + pad * 2;
                      const isWiggling = wrongPieceId === piece.id;
                      const showHint =
                        slotWrongCount >= 2 && piece.id === activeSlotId;

                      return (
                        <TvFocusableButton
                          key={`${roundIdx}-${gridSize}-piece-${piece.id}`}
                          defaultFocus={idx === 0}
                          draggable
                          onDragStart={(e) => {
                            e.dataTransfer.setData("text/plain", String(piece.id));
                            e.dataTransfer.effectAllowed = "move";
                          }}
                          onClick={() => attemptPlacePiece(piece.id, activeSlotId)}
                          aria-label={`Piece ${idx + 1}`}
                          className={`relative flex min-h-[108px] cursor-grab items-center justify-center rounded-2xl border-[3px] border-slate-200 bg-sky-50/75 p-2 shadow-sm active:cursor-grabbing md:min-h-[122px] md:rounded-3xl ${
                            isWiggling ? "animate-gentle-wiggle border-orange-300" : ""
                          } ${showHint ? "animate-hint-glow border-emerald-400 bg-emerald-50" : ""}`}
                        >
                          {profile.show_coplay_numbers && (
                            <span className="absolute left-2 top-2 z-10 flex h-6 w-6 items-center justify-center rounded-full bg-slate-800/80 font-display text-xs font-bold text-white">
                              {idx + 1}
                            </span>
                          )}
                          <svg
                            viewBox={`${vbX} ${vbY} ${vbW} ${vbH}`}
                            className="h-24 w-full max-w-[165px] drop-shadow-md md:h-28"
                            aria-hidden="true"
                          >
                            <defs>
                              <clipPath id={`${uidPrefix}-tray-clip-${piece.id}`}>
                                <path d={piece.path} />
                              </clipPath>
                            </defs>
                            <image
                              href={flagSvgUrl}
                              x="0"
                              y="0"
                              width={BOARD_W}
                              height={BOARD_H}
                              preserveAspectRatio="xMidYMid slice"
                              clipPath={`url(#${uidPrefix}-tray-clip-${piece.id})`}
                            />
                            <path
                              d={piece.path}
                              fill="none"
                              stroke="#334155"
                              strokeOpacity="0.45"
                              strokeWidth="2.4"
                            />
                          </svg>
                        </TvFocusableButton>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      ) : null}
    </TvSafeFrame>
  );
}
