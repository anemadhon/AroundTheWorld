"use client";

import React, { useEffect } from "react";
import { CompassStoryIcon } from "@/components/StoryIcons";
import { TvFocusableButton } from "@/lib/tvNav";
import { audioManager } from "@/lib/audio";
import { bi, primaryLang } from "@/lib/i18n";
import type { AudioMode, Locale } from "@/types/api";

interface ExploreFirstModalProps {
  open: boolean;
  gameTitleId: string;
  gameTitleEn: string;
  exploredCount: number;
  minRequired: number;
  ageYears: number;
  scopeNameId?: string;
  scopeNameEn?: string;
  mode: AudioMode;
  locale: Locale;
  onExplore: () => void;
  onClose: () => void;
}

/**
 * Friendly preschool modal displayed when a child tries to launch a game
 * before exploring the age-appropriate minimum number of countries.
 */
export function ExploreFirstModal({
  open,
  gameTitleId,
  gameTitleEn,
  exploredCount,
  minRequired,
  ageYears,
  scopeNameId,
  scopeNameEn,
  mode,
  locale,
  onExplore,
  onClose,
}: ExploreFirstModalProps) {
  const mapLabelId = scopeNameId ? `Peta ${scopeNameId}` : "Peta Dunia";
  const mapLabelEn = scopeNameEn ? `${scopeNameEn} Map` : "World Map";

  useEffect(() => {
    if (!open) return;
    audioManager.playSfx("pop");
    const remaining = Math.max(1, minRequired - exploredCount);
    audioManager.speakBilingual(
      {
        id: `Yuk jelajah ${remaining} bendera lagi di ${mapLabelId} dulu supaya ${gameTitleId} terbuka!`,
        en: `Let's explore ${remaining} more flags on the ${mapLabelEn} first to unlock ${gameTitleEn}!`,
      },
      mode,
      locale
    );
  }, [
    open,
    exploredCount,
    minRequired,
    gameTitleId,
    gameTitleEn,
    mapLabelId,
    mapLabelEn,
    mode,
    locale,
  ]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Backspace") {
        e.preventDefault();
        audioManager.stopSpeech();
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const pct =
    minRequired > 0
      ? Math.min(100, Math.round((exploredCount / minRequired) * 100))
      : 0;
  const remaining = Math.max(1, minRequired - exploredCount);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      onClick={() => {
        audioManager.stopSpeech();
        onClose();
      }}
    >
      <div
        className="flex w-full max-w-xl flex-col items-center gap-4 rounded-[32px] border-4 border-sky-200 bg-white p-6 text-center shadow-2xl md:gap-5 md:rounded-[38px] md:p-9"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-sky-100 ring-8 ring-sky-50 md:h-24 md:w-24">
          <CompassStoryIcon className="h-14 w-14 md:h-16 md:w-16" />
        </div>

        <div className="space-y-1.5">
          <h2 className="font-display text-2xl font-bold leading-tight text-slate-800 sm:text-3xl md:text-4xl">
            {bi(
              mode,
              `Yuk Jelajah Minimal ${minRequired} Bendera!`,
              `Explore at Least ${minRequired} Flags First!`
            )}
          </h2>
          <p className="text-sm font-extrabold leading-relaxed text-slate-600 sm:text-base md:text-xl">
            {primaryLang(
              mode,
              `Untuk usia ${ageYears} tahun, jelajahi ${remaining} negara lagi di ${mapLabelId} agar ${gameTitleId} terbuka!`,
              `For age ${ageYears}, explore ${remaining} more flags on the ${mapLabelEn} to unlock ${gameTitleEn}!`
            )}
          </p>
        </div>

        {/* Visual age-based progress bar */}
        <div className="w-full max-w-md rounded-2xl border-2 border-sky-100 bg-sky-50/80 px-4 py-3">
          <div className="mb-1.5 flex items-center justify-between text-xs font-extrabold text-sky-800 sm:text-sm">
            <span>
              {primaryLang(mode, "Bendera Dijelajahi", "Flags Explored")}
            </span>
            <span>
              {exploredCount} / {minRequired}
            </span>
          </div>
          <div className="h-3.5 w-full overflow-hidden rounded-full bg-white shadow-inner">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-400 to-blue-600 transition-all duration-300"
              style={{ width: `${Math.max(8, pct)}%` }}
            />
          </div>
        </div>

        <div className="mt-1 grid w-full grid-cols-1 gap-3 sm:grid-cols-2">
          <TvFocusableButton
            defaultFocus
            onClick={() => {
              audioManager.stopSpeech();
              audioManager.playSfx("fanfare");
              onExplore();
            }}
            className="font-display flex w-full items-center justify-center gap-2.5 rounded-full bg-blue-600 px-6 py-3.5 text-lg font-bold text-white shadow-lg md:py-4 md:text-xl"
          >
            <CompassStoryIcon className="h-7 w-7 shrink-0" />
            <span>{primaryLang(mode, "Mulai Jelajah", "Start Exploring")}</span>
          </TvFocusableButton>

          <TvFocusableButton
            onClick={() => {
              audioManager.stopSpeech();
              audioManager.playSfx("tick");
              onClose();
            }}
            className="font-display flex w-full items-center justify-center gap-2 rounded-full border-[3px] border-slate-200 bg-white px-6 py-3.5 text-lg font-bold text-slate-700 shadow-sm md:py-4 md:text-xl"
          >
            <span>{primaryLang(mode, "Nanti Dulu", "Maybe Later")}</span>
          </TvFocusableButton>
        </div>
      </div>
    </div>
  );
}
