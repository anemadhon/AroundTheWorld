"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useProfile } from "@/context/ProfileContext";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { bi, primaryLang } from "@/lib/i18n";
import {
  CloseStoryIcon,
  CompassStoryIcon,
  GamepadStoryIcon,
  MedalStampStoryIcon,
  PassportStoryIcon,
  QuizTargetStoryIcon,
  StarStoryIcon,
} from "@/components/StoryIcons";

interface StarsPassportModalProps {
  onClose: () => void;
}

export function StarsPassportModal({ onClose }: StarsPassportModalProps) {
  const router = useRouter();
  const { profile, openProfileModal } = useProfile();
  const mode = profile.audio_mode;

  const [stampsCount, setStampsCount] = useState<number | null>(null);
  const [totalFlags, setTotalFlags] = useState<number>(195);

  useEffect(() => {
    let active = true;
    api
      .getPassport(profile.id)
      .then((res) => {
        if (!active) return;
        setStampsCount(res.unlocked_stamps_count);
        setTotalFlags(res.total_world_flags || 195);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [profile.id]);

  // Allow Escape / Back key on TV remote to close modal
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" || e.key === "Backspace") {
        e.preventDefault();
        audioManager.playSfx("tick");
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const handleOpenPassport = () => {
    audioManager.stopSpeech();
    audioManager.playSfx("pop");
    onClose();
    if (!profile.profile_completed) {
      openProfileModal(() => {
        router.push("/tv/passport");
      });
      return;
    }
    router.push("/tv/passport");
  };

  const steps = [
    {
      icon: <CompassStoryIcon className="h-12 w-12 shrink-0 md:h-14 md:w-14" />,
      badgeBg: "bg-blue-50 border-blue-200",
      title: bi(mode, "1. Jelajah Peta 3D", "1. Explore 3D Map"),
      desc: primaryLang(
        mode,
        "Klik wilayah & pin negara di peta untuk membuka bendera baru.",
        "Tap regions & country pins on the map to unlock new flags."
      ),
    },
    {
      icon: <QuizTargetStoryIcon className="h-12 w-12 shrink-0 md:h-14 md:w-14" />,
      badgeBg: "bg-orange-50 border-orange-200",
      title: bi(mode, "2. Main Tebak Bendera", "2. Play Guess the Flag"),
      desc: primaryLang(
        mode,
        "Jawab benar untuk dapat Bintang & membuka Stempel Paspor negara itu!",
        "Answer right to earn Stars & unlock that country's Passport Stamp!"
      ),
    },
    {
      icon: <GamepadStoryIcon className="h-12 w-12 shrink-0 md:h-14 md:w-14" />,
      badgeBg: "bg-violet-50 border-violet-200",
      title: bi(mode, "3. Main Game Interaktif Lainnya", "3. Play More Interactive Games"),
      desc: primaryLang(
        mode,
        "Main Kartu Memori (+1 Bintang), Susun Bendera & Puzzle Bendera (+2 Bintang)!",
        "Play Memory Match (+1 Star), Flag Builder & Flag Puzzle (+2 Stars)!"
      ),
    },
  ];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={bi(mode, "Bintang & Paspor Dunia", "Stars & World Passport")}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          audioManager.playSfx("tick");
          onClose();
        }
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-6"
    >
      <div className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-[28px] border-4 border-amber-400 bg-[#FFFBF2] p-5 shadow-2xl sm:rounded-[36px] sm:p-7">
        {/* Header */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300 bg-amber-100 md:h-16 md:w-16">
              <StarStoryIcon className="h-10 w-10 md:h-12 md:w-12" />
            </div>
            <div>
              <span className="inline-block rounded-full bg-amber-100 px-3 py-0.5 text-xs font-extrabold text-amber-700 sm:text-sm">
                {bi(mode, "KOLEKSI BINTANG & STEMPEL", "STARS & STAMPS GUIDE")}
              </span>
              <h2 className="font-display mt-1 text-2xl font-bold text-slate-800 sm:text-3xl">
                {bi(mode, "Cara Dapat Bintang", "How to Earn Stars")}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              audioManager.playSfx("tick");
              onClose();
            }}
            aria-label={bi(mode, "Tutup", "Close")}
            className="flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-2 border-rose-200 bg-white p-1.5 text-sm font-extrabold text-slate-700 shadow-sm transition-transform hover:scale-105 sm:gap-2 sm:py-1.5 sm:pl-2 sm:pr-4 sm:text-base"
          >
            <CloseStoryIcon className="h-7 w-7 sm:h-8 sm:w-8" />
            <span className="hidden sm:inline">{bi(mode, "Tutup", "Close")}</span>
          </button>
        </div>

        {/* Live Counter Summary Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="flex items-center gap-3 rounded-2xl border-2 border-amber-300 bg-white px-4 py-3 shadow-sm">
            <StarStoryIcon className="h-9 w-9 shrink-0 md:h-11 md:w-11" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-500">
                {primaryLang(mode, "Bintang Kamu", "Your Stars")}
              </div>
              <div className="font-display text-2xl font-bold text-amber-600 md:text-3xl">
                {profile.total_stars}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border-2 border-blue-200 bg-white px-4 py-3 shadow-sm">
            <MedalStampStoryIcon className="h-9 w-9 shrink-0 md:h-11 md:w-11" />
            <div className="min-w-0">
              <div className="text-xs font-extrabold text-slate-500">
                {primaryLang(mode, "Stempel Paspor", "Passport Stamps")}
              </div>
              <div className="font-display text-2xl font-bold text-blue-600 md:text-3xl">
                {stampsCount ?? "—"} / {totalFlags}
              </div>
            </div>
          </div>
        </div>

        {/* 3 Kid-Friendly Steps */}
        <div className="mt-4 space-y-2.5">
          {steps.map((step) => (
            <div
              key={step.title}
              className={`flex items-center gap-3.5 rounded-2xl border-2 p-3.5 ${step.badgeBg}`}
            >
              {step.icon}
              <div className="min-w-0">
                <div className="font-display text-base font-bold text-slate-800 md:text-xl">
                  {step.title}
                </div>
                <p className="text-xs font-bold leading-snug text-slate-600 md:text-base">
                  {step.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* Primary CTA -> Open World Passport */}
        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-end">
          <button
            type="button"
            autoFocus
            onClick={handleOpenPassport}
            className="font-display flex w-full cursor-pointer items-center justify-center gap-3 rounded-full bg-blue-600 px-7 py-3.5 text-lg font-bold text-white shadow-lg transition-transform hover:scale-[1.02] active:scale-95 focus:outline-none focus:ring-4 focus:ring-amber-400 sm:text-xl"
          >
            <PassportStoryIcon className="h-9 w-9 shrink-0" />
            <span>{bi(mode, "Buka Paspor Dunia", "Open World Passport")}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
