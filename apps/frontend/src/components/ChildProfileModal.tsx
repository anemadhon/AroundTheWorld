"use client";

import React, { useState } from "react";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang } from "@/lib/i18n";
import {
  BoyExplorerIcon,
  CheckBadgeStoryIcon,
  ChildAvatarIcon,
  CloseStoryIcon,
  GirlExplorerIcon,
  PlayStoryIcon,
  StarStoryIcon,
} from "@/components/StoryIcons";
import { audioManager } from "@/lib/audio";
import { api } from "@/lib/api";
import type { ChildProfile, Gender } from "@/types/api";

interface ChildProfileModalProps {
  onClose: () => void;
  onComplete: (saved: ChildProfile) => void;
}

export function ChildProfileModal({
  onClose,
  onComplete,
}: ChildProfileModalProps) {
  const {
    profile,
    allProfiles,
    createAndSelectProfile,
    updateProfile,
    switchProfile,
  } = useProfile();

  const mode = profile.audio_mode;
  const completedProfiles = allProfiles.filter((c) => c.profile_completed);
  // Profiles discovered from other EdTech apps (e.g. IslandOfWord) not yet linked to AroundTheWorld
  const unlinkedFromOtherApps = completedProfiles.filter(
    (c) =>
      c.linked_to_current_app === false &&
      ((c.linked_apps && c.linked_apps.length > 0) ||
        (c.created_by_app &&
          c.created_by_app !== "aroundtheworld" &&
          c.created_by_app !== "system" &&
          c.created_by_app !== "unknown"))
  );
  const discoveredSourceApp =
    unlinkedFromOtherApps[0]?.linked_apps?.[0]?.app_display_name ||
    (unlinkedFromOtherApps[0]?.created_by_app === "islandofword"
      ? "IslandOfWord"
      : unlinkedFromOtherApps[0]?.created_by_app) ||
    "EdTech Studio";

  const [isAddingNew, setIsAddingNew] = useState(
    !profile.profile_completed && unlinkedFromOtherApps.length === 0
  );
  const [nickname, setNickname] = useState(
    profile.profile_completed ? profile.nickname : ""
  );
  const [ageYears, setAgeYears] = useState<number>(profile.age_years || 4);
  const [gender, setGender] = useState<Gender>(
    profile.gender === "boy" || profile.gender === "girl"
      ? profile.gender
      : "boy"
  );
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSelectExisting = async (childId: string) => {
    audioManager.playSfx("pop");
    await api.linkChildApp(childId).catch(() => {});
    const chosen = await switchProfile(childId);
    onComplete(chosen);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = nickname.trim();
    if (!trimmed) {
      setError(
        primaryLang(
          mode,
          "Yuk isi nama panggilan anak dulu!",
          "Please enter the child's name first!"
        )
      );
      audioManager.playSfx("boing");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const saved =
        isAddingNew || !profile.profile_completed
          ? await createAndSelectProfile({
              nickname: trimmed,
              age_years: ageYears,
              gender,
            })
          : await updateProfile({
              nickname: trimmed,
              age_years: ageYears,
              gender,
              profile_completed: true,
            });
      audioManager.playSfx("ding");
      onComplete(saved);
    } catch {
      setError(
        primaryLang(mode, "Gagal menyimpan profil, coba lagi ya.", "Failed to save profile, please retry.")
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/65 p-3 sm:p-6"
    >
      <div className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-[28px] border-4 border-[#DBEAFE] bg-[#FFFBF2] p-5 shadow-2xl sm:rounded-[36px] sm:p-7 lg:p-9">
        {/* Header */}
        <div className="flex items-start justify-between gap-3 sm:gap-4">
          <div>
            <span className="inline-block rounded-full bg-[#EFF7FF] px-3 py-0.5 text-xs font-extrabold text-blue-600 sm:px-4 sm:py-1 sm:text-sm">
              {bi(mode, "PROFIL PENJELAJAH CILIK", "LITTLE EXPLORER PROFILE")}
            </span>
            <h2 className="font-display mt-1.5 text-2xl font-bold text-slate-800 sm:text-3xl lg:text-4xl">
              {bi(mode, "Siapa yang Bermain?", "Who Is Playing?")}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              audioManager.playSfx("tick");
              onClose();
            }}
            aria-label={bi(mode, "Tutup", "Close")}
            className="flex shrink-0 items-center gap-1.5 rounded-full border-2 border-rose-200 bg-white p-1.5 text-sm font-extrabold text-slate-700 shadow-sm transition-transform hover:scale-105 cursor-pointer sm:gap-2 sm:py-1.5 sm:pl-2 sm:pr-4 sm:text-base"
          >
            <CloseStoryIcon className="h-7 w-7 sm:h-8 sm:w-8" />
            <span className="hidden sm:inline">{bi(mode, "Tutup", "Close")}</span>
          </button>
        </div>

        {/* Cross-App Profile Discovery Notification */}
        {unlinkedFromOtherApps.length > 0 && (
          <div className="mt-4 rounded-3xl border-[3px] border-amber-300 bg-amber-50 p-4 shadow-sm sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="font-display text-lg font-bold text-amber-900 sm:text-xl">
                  {primaryLang(
                    mode,
                    `Data anak ditemukan dari ${discoveredSourceApp}!`,
                    `Child profile found from ${discoveredSourceApp}!`
                  )}
                </div>
                <p className="text-sm font-bold text-amber-800 sm:text-base">
                  {primaryLang(
                    mode,
                    `Kamu pernah bermain ${discoveredSourceApp} sebelumnya. Mau pakai data ${unlinkedFromOtherApps.map((c) => c.nickname).join(", ")} di AroundTheWorld?`,
                    `You played ${discoveredSourceApp} before. Would you like to use ${unlinkedFromOtherApps.map((c) => c.nickname).join(", ")}'s profile in AroundTheWorld?`
                  )}
                </p>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectExisting(unlinkedFromOtherApps[0].id)}
                  className="font-display rounded-full bg-emerald-500 px-5 py-2.5 text-sm font-bold text-white shadow cursor-pointer sm:text-base"
                >
                  {primaryLang(mode, "Ya, Pakai Data Ini", "Yes, Use This")}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    audioManager.playSfx("tick");
                    setIsAddingNew(true);
                    setNickname("");
                  }}
                  className="font-display rounded-full border-2 border-amber-400 bg-white px-4 py-2.5 text-sm font-bold text-amber-900 cursor-pointer sm:text-base"
                >
                  {primaryLang(mode, "+ Tambah Data Baru", "+ Add New")}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Existing Saved Profiles Switcher (if siblings exist) */}
        {completedProfiles.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="text-sm font-extrabold text-slate-500">
              {bi(mode, "Pilih Profil Tersimpan", "Switch Saved Profile")}
            </div>
            <div className="flex flex-wrap items-center gap-3">
              {completedProfiles.map((c) => {
                const isActive = c.id === profile.id && !isAddingNew;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectExisting(c.id)}
                    className={`flex items-center gap-2.5 rounded-full py-1.5 pl-2 pr-4 text-base font-extrabold transition-transform hover:scale-105 cursor-pointer ${
                      isActive
                        ? "border-[3px] border-amber-400 bg-blue-600 text-white shadow-md"
                        : "border-2 border-[#DBEAFE] bg-white text-slate-800"
                    }`}
                  >
                    <ChildAvatarIcon gender={c.gender} className="h-9 w-9" />
                    <span>
                      {c.nickname} ({c.age_years} {primaryLang(mode, "thn", "yrs")})
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs ${
                        isActive
                          ? "bg-white/25 text-white"
                          : "bg-amber-100 text-amber-700"
                      }`}
                    >
                      <span>{c.total_stars}</span>
                      <StarStoryIcon className="h-4 w-4" />
                    </span>
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  audioManager.playSfx("tick");
                  setIsAddingNew(true);
                  setNickname("");
                  setAgeYears(4);
                  setGender("boy");
                }}
                className={`rounded-full px-4 py-2 text-base font-extrabold cursor-pointer ${
                  isAddingNew
                    ? "bg-orange-500 text-white shadow-sm"
                    : "border-2 border-dashed border-blue-400 bg-white text-blue-600"
                }`}
              >
                + {bi(mode, "Anak Baru", "New Child")}
              </button>
            </div>
          </div>
        )}

        {/* Form: Name + Age (3-7) + Gender */}
        <form onSubmit={handleSubmit} className="mt-5 space-y-5">
          {/* Name Input */}
          <div>
            <label className="mb-1.5 block text-lg font-extrabold text-slate-700">
              {bi(mode, "Nama Panggilan Anak", "Child's Nickname")}
            </label>
            <input
              type="text"
              autoFocus
              maxLength={24}
              value={nickname}
              onChange={(e) => {
                setNickname(e.target.value);
                if (error) setError("");
              }}
              placeholder={primaryLang(mode, "Contoh: Alya, Rafa, Kenzo...", "e.g. Alya, Rafa, Leo...")}
              className="font-display w-full rounded-2xl border-[3px] border-[#DBEAFE] bg-white px-5 py-3.5 text-2xl font-bold text-slate-800 placeholder:text-slate-400 focus:border-amber-400 focus:outline-none"
            />
          </div>

          {/* Age Selector (3-7 years) */}
          <div>
            <label className="mb-2 block text-lg font-extrabold text-slate-700">
              {bi(mode, "Umur Anak (Tahun)", "Child's Age (Years)")}
            </label>
            <div className="grid grid-cols-5 gap-2 sm:gap-3">
              {[3, 4, 5, 6, 7].map((yr) => {
                const selected = ageYears === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      audioManager.playSfx("tick");
                      setAgeYears(yr);
                    }}
                    className={`font-display rounded-2xl py-2.5 text-base font-bold transition-transform cursor-pointer sm:py-3 sm:text-2xl ${
                      selected
                        ? "scale-105 border-4 border-amber-400 bg-blue-600 text-white shadow-md"
                        : "border-[3px] border-[#DBEAFE] bg-white text-slate-800"
                    }`}
                  >
                    {yr} <span className="hidden sm:inline">{primaryLang(mode, "thn", "yrs")}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Gender Selector (icon-only on Mobile < md to avoid overflow; avatar + label on Tablet/Desktop/TV) */}
          <div>
            <label className="mb-2 block text-lg font-extrabold text-slate-700">
              {bi(mode, "Jenis Kelamin", "Gender")}
            </label>
            <div className="grid grid-cols-2 gap-3 md:gap-4">
              {(
                [
                  {
                    value: "boy" as const,
                    id: "Laki-laki",
                    en: "Boy",
                    icon: <BoyExplorerIcon className="h-16 w-16 md:h-14 md:w-14" />,
                    activeBg: "bg-blue-600 text-white border-amber-400",
                  },
                  {
                    value: "girl" as const,
                    id: "Perempuan",
                    en: "Girl",
                    icon: <GirlExplorerIcon className="h-16 w-16 md:h-14 md:w-14" />,
                    activeBg: "bg-pink-500 text-white border-amber-400",
                  },
                ] as const
              ).map((g) => {
                const selected = gender === g.value;
                const label = bi(mode, g.id, g.en);
                return (
                  <button
                    key={g.value}
                    type="button"
                    aria-label={label}
                    title={label}
                    onClick={() => {
                      audioManager.playSfx("pop");
                      setGender(g.value);
                    }}
                    className={`relative flex items-center justify-center rounded-3xl border-4 px-4 py-3.5 transition-transform cursor-pointer md:justify-between md:px-5 md:py-3 md:text-left ${
                      selected
                        ? `${g.activeBg} scale-[1.02] shadow-md`
                        : "border-[#DBEAFE] bg-white text-slate-800"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      {g.icon}
                      <span className="font-display hidden text-2xl font-bold md:inline">
                        {label}
                      </span>
                    </div>
                    {selected && (
                      <CheckBadgeStoryIcon className="absolute right-3 top-3 h-7 w-7 md:static md:h-8 md:w-8" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {error && (
            <p className="text-center text-lg font-extrabold text-rose-500">
              {error}
            </p>
          )}

          {/* Save & Play CTA */}
          <div className="flex items-center justify-end gap-4 pt-2">
            <button
              type="submit"
              disabled={saving}
              className="font-display flex w-full items-center justify-center gap-3 rounded-full bg-orange-500 py-4 text-2xl font-bold text-white shadow-lg transition-transform hover:scale-[1.02] disabled:opacity-60 cursor-pointer"
            >
              <PlayStoryIcon className="h-9 w-9" />
              <span>
                {saving
                  ? primaryLang(mode, "Menyimpan...", "Saving...")
                  : bi(mode, "Simpan & Mulai!", "Save & Play!")}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
