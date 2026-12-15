"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import {
  CheckBadgeStoryIcon,
  ChildAvatarIcon,
  LockStoryIcon,
  ReplayStoryIcon,
  TrashStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api, DEFAULT_CHILD_ID } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang } from "@/lib/i18n";
import type { DeviceCodeData } from "@/types/api";

interface MathChallenge {
  expression: string;
  answer: number;
  options: number[];
}

function randomInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generateMathChallenge(prevExpression?: string): MathChallenge {
  for (let attempt = 0; attempt < 8; attempt++) {
    const opType = randomInt(0, 2);
    let expression = "";
    let answer = 0;

    if (opType === 0) {
      // Addition (e.g., 7 + 9 = 16)
      const a = randomInt(6, 15);
      const b = randomInt(5, 14);
      expression = `${a} + ${b} = ?`;
      answer = a + b;
    } else if (opType === 1) {
      // Subtraction (e.g., 19 − 7 = 12)
      const a = randomInt(14, 26);
      const b = randomInt(5, 12);
      expression = `${a} − ${b} = ?`;
      answer = a - b;
    } else {
      // Multiplication (e.g., 4 × 6 = 24)
      const a = randomInt(3, 8);
      const b = randomInt(3, 7);
      expression = `${a} × ${b} = ?`;
      answer = a * b;
    }

    if (prevExpression && expression === prevExpression) {
      continue;
    }

    // Build 3 unique plausible distractors near the answer
    const distractorSet = new Set<number>();
    const offsets = [-4, -3, -2, -1, 1, 2, 3, 4, 5, -5];
    while (distractorSet.size < 3) {
      const offset = offsets[randomInt(0, offsets.length - 1)];
      const candidate = answer + offset;
      if (candidate > 0 && candidate !== answer) {
        distractorSet.add(candidate);
      }
    }

    const options = [answer, ...Array.from(distractorSet)];
    // Fisher-Yates shuffle so the right answer is in a random slot
    for (let i = options.length - 1; i > 0; i--) {
      const j = randomInt(0, i);
      [options[i], options[j]] = [options[j], options[i]];
    }

    return { expression, answer, options };
  }

  // Fallback (unreachable in practice)
  return { expression: "9 + 7 = ?", answer: 16, options: [14, 16, 17, 19] };
}

export default function ParentTvPage() {
  const router = useRouter();
  const {
    profile,
    allProfiles,
    updateProfile,
    refreshProfile,
    deleteProfile,
    deleteAllProfiles,
  } = useProfile();
  const mode = profile.audio_mode;

  const [gateUnlocked, setGateUnlocked] = useState(false);
  const [gateError, setGateError] = useState(false);
  const [challenge, setChallenge] = useState<MathChallenge | null>(null);

  useEffect(() => {
    setChallenge(generateMathChallenge());
  }, []);

  const [deviceData, setDeviceData] = useState<DeviceCodeData | null>(null);
  const [pairedEmail, setPairedEmail] = useState<string | null>(null);

  // Reset Progress & Delete Profile states (2-step safe confirmation)
  const [resetTargetId, setResetTargetId] = useState<string>(profile.id);
  const [confirmMode, setConfirmMode] = useState<
    "none" | "single" | "all" | "delete" | "delete_all"
  >("none");
  const [resetFeedback, setResetFeedback] = useState<string | null>(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    setResetTargetId(profile.id);
  }, [profile.id]);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/tv/world");
    }
  };

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  useEffect(() => {
    if (!gateUnlocked || deviceData) return;
    api
      .requestDeviceCode("Android TV 30-inch")
      .then(setDeviceData)
      .catch(() => {});
  }, [gateUnlocked, deviceData]);

  useEffect(() => {
    if (!deviceData || pairedEmail) return;
    const interval = window.setInterval(async () => {
      try {
        const res = await api.pollDeviceToken(deviceData.device_code);
        setPairedEmail(res.parent.email);
      } catch {
        // Still AUTHORIZATION_PENDING
      }
    }, (deviceData.interval_seconds || 5) * 1000);
    return () => window.clearInterval(interval);
  }, [deviceData, pairedEmail]);

  const handleGateAnswer = (val: number) => {
    if (!challenge) return;
    if (val === challenge.answer) {
      setGateUnlocked(true);
      setGateError(false);
    } else {
      setGateError(true);
      // Immediately generate a new question so kids can't brute-force the remaining 3 buttons
      setChallenge((prev) => generateMathChallenge(prev?.expression));
    }
  };

  const completedChildren = allProfiles.filter((c) => c.profile_completed);
  const targetChild =
    allProfiles.find((c) => c.id === resetTargetId) ||
    completedChildren[0] ||
    profile;
  const targetName =
    targetChild.profile_completed && targetChild.nickname
      ? targetChild.nickname
      : bi(mode, "Anak", "Child");
  const canDeleteTarget =
    targetChild.id !== DEFAULT_CHILD_ID && targetChild.profile_completed;

  const handleResetSingle = async () => {
    if (confirmMode !== "single") {
      setConfirmMode("single");
      setResetFeedback(null);
      return;
    }
    setResetting(true);
    try {
      await api.resetChildProgress(targetChild.id);
      await refreshProfile();
      audioManager.playSfx("ding");
      setResetFeedback(
        primaryLang(
          mode,
          `Bintang & stempel ${targetName} sudah di-reset ke 0!`,
          `${targetName}'s stars & stamps have been reset to 0!`
        )
      );
    } finally {
      setConfirmMode("none");
      setResetting(false);
    }
  };

  const handleDeleteProfile = async () => {
    if (!canDeleteTarget) return;
    if (confirmMode !== "delete") {
      setConfirmMode("delete");
      setResetFeedback(null);
      return;
    }
    const deletedName = targetName;
    const deletedId = targetChild.id;
    setResetting(true);
    try {
      await deleteProfile(deletedId);
      audioManager.playSfx("ding");
      setResetFeedback(
        primaryLang(
          mode,
          `Profil ${deletedName} berhasil dihapus.`,
          `Profile ${deletedName} has been deleted.`
        )
      );
    } finally {
      setConfirmMode("none");
      setResetting(false);
    }
  };

  const handleDeleteAllProfiles = async () => {
    if (completedChildren.length === 0) return;
    if (confirmMode !== "delete_all") {
      setConfirmMode("delete_all");
      setResetFeedback(null);
      return;
    }
    setResetting(true);
    try {
      await deleteAllProfiles();
      audioManager.playSfx("ding");
      setResetFeedback(
        primaryLang(
          mode,
          "Semua profil anak berhasil dihapus. Kembali ke profil default.",
          "All child profiles have been deleted. Reset to default profile."
        )
      );
    } finally {
      setConfirmMode("none");
      setResetting(false);
    }
  };

  const handleResetAll = async () => {
    if (confirmMode !== "all") {
      setConfirmMode("all");
      setResetFeedback(null);
      return;
    }
    setResetting(true);
    try {
      await api.resetAllProgress();
      await refreshProfile();
      audioManager.playSfx("ding");
      setResetFeedback(
        primaryLang(
          mode,
          "Semua progres & bintang seluruh profil anak sudah di-reset ke 0!",
          "All children's stars & stamps have been reset to 0!"
        )
      );
    } finally {
      setConfirmMode("none");
      setResetting(false);
    }
  };

  return (
    <TvSafeFrame showMobileTabs>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<LockStoryIcon className="h-8 w-8 md:h-9 md:w-9" />}
        title={bi(mode, "Area Orang Tua", "Parents Area")}
        showParentLock={false}
      />

      {!gateUnlocked ? (
        /* Step 1: Parental Gate (Touch + TV Remote) */
        <div className="flex flex-1 items-center justify-center">
          <div className="flex w-full max-w-3xl flex-col items-center gap-4 rounded-[28px] border-4 border-[#DBEAFE] bg-white p-6 text-center shadow-lg md:gap-6 md:rounded-[36px] md:p-10">
            <span className="rounded-full bg-[#EFF7FF] px-4 py-1 text-xs font-extrabold text-blue-600 md:px-5 md:py-1.5 md:text-base">
              {bi(mode, "GERBANG ORANG TUA", "PARENTS ONLY")}
            </span>
            <h2 className="font-display text-3xl font-bold text-slate-800 md:text-4xl lg:text-5xl">
              {primaryLang(mode, "Khusus Orang Tua", "Parents Only")}
            </h2>
            <p className="text-sm font-bold text-slate-600 md:text-xl">
              {primaryLang(
                mode,
                "Jawab soal berikut untuk membuka pengaturan & pairing QR (tanpa suara).",
                "Answer this quick math question to open settings & QR pairing (silent check)."
              )}
            </p>

            <div className="font-display min-w-[200px] rounded-3xl border-[3px] border-amber-400 bg-[#FFFBF2] px-8 py-4 text-4xl font-bold text-slate-800 md:min-w-[260px] md:px-12 md:py-5 md:text-5xl lg:text-6xl">
              {challenge ? challenge.expression : "..."}
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 md:gap-5">
              {(challenge?.options ?? []).map((num, idx) => (
                <TvFocusableButton
                  key={`${challenge?.expression}-${num}`}
                  defaultFocus={idx === 0}
                  onClick={() => handleGateAnswer(num)}
                  className="font-display rounded-2xl border-[3px] border-[#DBEAFE] bg-[#EFF7FF] px-7 py-3 text-3xl font-bold text-slate-800 md:px-9 md:py-4 md:text-4xl"
                >
                  {num}
                </TvFocusableButton>
              ))}
            </div>

            {gateError && (
              <p className="text-sm font-extrabold text-rose-500 md:text-lg">
                {primaryLang(
                  mode,
                  "Jawaban belum tepat — soal baru dibuat, coba lagi ya!",
                  "Not quite right — new question generated, try again!"
                )}
              </p>
            )}
          </div>
        </div>
      ) : (
        /* Step 2: Unlocked Parent Settings + Reset Controls + Live TV QR Pairing */
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 md:grid-cols-2 md:gap-6">
          {/* Left / Top: Child Settings + Reset Progress */}
          <div className="flex flex-col justify-between gap-4 rounded-[26px] border-4 border-[#DBEAFE] bg-white p-4 shadow-md md:overflow-y-auto md:rounded-[32px] md:p-6 lg:p-7">
            <div className="space-y-4">
              {/* Age Group */}
              <div className="space-y-1.5">
                <div className="text-base font-extrabold text-slate-600">
                  {primaryLang(
                    mode,
                    "Tingkat Kesulitan Usia",
                    "Adaptive Age Difficulty"
                  )}
                </div>
                <div className="flex gap-3">
                  {(["3-4", "5-7"] as const).map((ag, idx) => (
                    <TvFocusableButton
                      key={ag}
                      defaultFocus={idx === 0}
                      onClick={() => updateProfile({ age_group: ag })}
                      className={`flex-1 rounded-2xl px-4 py-2.5 text-base font-extrabold lg:text-lg ${
                        profile.age_group === ag
                          ? "bg-blue-600 text-white"
                          : "border-2 border-[#DBEAFE] bg-[#EFF7FF] text-slate-700"
                      }`}
                    >
                      {ag === "3-4"
                        ? primaryLang(mode, "3–4 Thn (1 Baris)", "3–4 Yrs (1 Row)")
                        : primaryLang(mode, "5–7 Thn (Grid 2×2)", "5–7 Yrs (2×2 Grid)")}
                    </TvFocusableButton>
                  ))}
                </div>
              </div>

              {/* Language Mode */}
              <div className="space-y-1.5">
                <div className="text-base font-extrabold text-slate-600">
                  {primaryLang(mode, "Mode Bahasa & Label", "Language & Labels")}
                </div>
                <div className="flex gap-3">
                  {(
                    [
                      ["bilingual", "ID + EN"],
                      ["id", "Indonesia"],
                      ["en", "English"],
                    ] as const
                  ).map(([m, label]) => (
                    <TvFocusableButton
                      key={m}
                      onClick={() =>
                        updateProfile({
                          audio_mode: m,
                          ui_locale: m === "en" ? "en" : "id",
                        })
                      }
                      className={`flex-1 rounded-2xl px-3 py-2.5 text-base font-extrabold ${
                        profile.audio_mode === m
                          ? "bg-orange-500 text-white"
                          : "border-2 border-[#DBEAFE] bg-[#EFF7FF] text-slate-700"
                      }`}
                    >
                      {label}
                    </TvFocusableButton>
                  ))}
                </div>
              </div>

              {/* Co-Play Badges Toggle */}
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#EFF7FF] px-4 py-2.5">
                <span className="text-base font-extrabold text-slate-700">
                  {primaryLang(mode, "Badge Nomor 1–4 (Co-Play)", "Co-Play Numbers 1–4")}
                </span>
                <TvFocusableButton
                  onClick={() =>
                    updateProfile({
                      show_coplay_numbers: !profile.show_coplay_numbers,
                    })
                  }
                  className={`flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-extrabold ${
                    profile.show_coplay_numbers
                      ? "bg-emerald-500 text-white"
                      : "border-2 border-slate-300 bg-white text-slate-600"
                  }`}
                >
                  {profile.show_coplay_numbers && (
                    <CheckBadgeStoryIcon className="h-5 w-5" />
                  )}
                  <span>
                    {profile.show_coplay_numbers
                      ? primaryLang(mode, "Aktif", "On")
                      : primaryLang(mode, "Nonaktif", "Off")}
                  </span>
                </TvFocusableButton>
              </div>
            </div>

            {/* Manage Child Profiles: Reset Points & Delete Profile */}
            <div className="space-y-3 rounded-3xl border-2 border-rose-200 bg-rose-50/70 p-4">
              <div className="text-base font-extrabold text-rose-700">
                {bi(mode, "Kelola Profil & Poin Anak", "Manage Child Profiles & Points")}
              </div>

              {/* Child selector pills whenever at least 1 child profile exists */}
              {completedChildren.length >= 1 && (
                <div className="flex flex-wrap gap-2">
                  {completedChildren.map((c) => (
                    <TvFocusableButton
                      key={c.id}
                      onClick={() => {
                        setResetTargetId(c.id);
                        setConfirmMode("none");
                        setResetFeedback(null);
                      }}
                      className={`flex items-center gap-2 rounded-full py-1 pl-1.5 pr-3 text-sm font-extrabold ${
                        targetChild.id === c.id
                          ? "bg-rose-600 text-white"
                          : "border border-rose-200 bg-white text-slate-700"
                      }`}
                    >
                      <ChildAvatarIcon gender={c.gender} className="h-6 w-6" />
                      <span>
                        {c.nickname} ({c.total_stars})
                      </span>
                    </TvFocusableButton>
                  ))}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5">
                <TvFocusableButton
                  disabled={resetting}
                  onClick={handleResetSingle}
                  className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-extrabold shadow-sm lg:text-base ${
                    confirmMode === "single"
                      ? "bg-amber-500 text-white"
                      : "border-2 border-amber-300 bg-white text-amber-800"
                  }`}
                >
                  <ReplayStoryIcon className="h-5 w-5 shrink-0" />
                  <span>
                    {confirmMode === "single"
                      ? primaryLang(
                          mode,
                          `Yakin Reset ${targetName}?`,
                          `Confirm Reset ${targetName}?`
                        )
                      : primaryLang(
                          mode,
                          `Reset Poin ${targetName}`,
                          `Reset ${targetName}'s Points`
                        )}
                  </span>
                </TvFocusableButton>

                <TvFocusableButton
                  disabled={resetting}
                  onClick={handleResetAll}
                  className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-extrabold shadow-sm lg:text-base ${
                    confirmMode === "all"
                      ? "bg-amber-600 text-white"
                      : "bg-amber-500 text-white"
                  }`}
                >
                  <ReplayStoryIcon className="h-5 w-5 shrink-0" />
                  <span>
                    {confirmMode === "all"
                      ? primaryLang(mode, "Yakin Reset Semua?", "Confirm Reset All?")
                      : primaryLang(mode, "Reset Semua Poin", "Reset All Points")}
                  </span>
                </TvFocusableButton>

                {canDeleteTarget && (
                  <TvFocusableButton
                    disabled={resetting}
                    onClick={handleDeleteProfile}
                    className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-extrabold shadow-sm lg:text-base ${
                      confirmMode === "delete"
                        ? "bg-rose-700 text-white"
                        : "border-2 border-rose-300 bg-white text-rose-700"
                    }`}
                  >
                    <TrashStoryIcon className="h-5 w-5 shrink-0" />
                    <span>
                      {confirmMode === "delete"
                        ? primaryLang(
                            mode,
                            `Yakin Hapus ${targetName}?`,
                            `Confirm Delete ${targetName}?`
                          )
                        : primaryLang(
                            mode,
                            `Hapus Profil ${targetName}`,
                            `Delete ${targetName}`
                          )}
                    </span>
                  </TvFocusableButton>
                )}

                {completedChildren.length >= 1 && (
                  <TvFocusableButton
                    disabled={resetting}
                    onClick={handleDeleteAllProfiles}
                    className={`flex items-center justify-center gap-2 rounded-2xl px-3 py-2 text-sm font-extrabold shadow-sm lg:text-base ${
                      confirmMode === "delete_all"
                        ? "bg-rose-800 text-white"
                        : "bg-rose-600 text-white"
                    }`}
                  >
                    <TrashStoryIcon className="h-5 w-5 shrink-0" />
                    <span>
                      {confirmMode === "delete_all"
                        ? primaryLang(
                            mode,
                            "Yakin Hapus Semua Profil?",
                            "Confirm Delete All?"
                          )
                        : primaryLang(
                            mode,
                            "Hapus Semua Profil",
                            "Delete All Profiles"
                          )}
                    </span>
                  </TvFocusableButton>
                )}
              </div>

              {resetFeedback && (
                <div className="flex items-center gap-2 rounded-xl bg-emerald-100 px-3 py-2 text-sm font-extrabold text-emerald-800">
                  <CheckBadgeStoryIcon className="h-5 w-5 shrink-0" />
                  <span>{resetFeedback}</span>
                </div>
              )}
            </div>
          </div>

          {/* Right / Bottom: Live QR Device Pairing */}
          <div className="flex flex-col items-center justify-center gap-4 rounded-[26px] border-4 border-blue-600 bg-white p-5 text-center shadow-md md:gap-5 md:rounded-[32px] md:p-7">
            <span className="rounded-full bg-emerald-500 px-4 py-1 text-xs font-extrabold text-white md:px-5 md:py-1.5 md:text-sm">
              {bi(mode, "HUBUNGKAN HP ORANG TUA", "PAIR PARENT PHONE")}
            </span>
            <h2 className="font-display text-2xl font-bold text-slate-800 md:text-3xl lg:text-4xl">
              {primaryLang(mode, "Scan QR dari HP Orang Tua", "Scan QR with Your Phone")}
            </h2>

            {pairedEmail ? (
              <div className="flex flex-col items-center gap-3 rounded-3xl bg-emerald-50 p-6 text-emerald-700 md:p-8">
                <CheckBadgeStoryIcon className="h-14 w-14 md:h-16 md:w-16" />
                <div className="font-display text-2xl font-bold md:text-3xl">
                  {primaryLang(mode, "TV Berhasil Terhubung!", "TV Paired Successfully!")}
                </div>
                <div className="text-base font-bold md:text-xl">{pairedEmail}</div>
              </div>
            ) : deviceData ? (
              <>
                <div className="flex flex-col items-center gap-4 sm:flex-row md:gap-7">
                  <div className="rounded-3xl border-4 border-slate-800 bg-white p-3.5 md:p-4">
                    <QRCodeSVG
                      value={deviceData.verification_uri_complete}
                      size={150}
                      level="M"
                    />
                  </div>
                  <div className="space-y-2 text-center sm:text-left">
                    <div className="text-sm font-extrabold text-slate-500 md:text-lg">
                      {primaryLang(mode, "Kode Pairing TV:", "TV Pairing Code:")}
                    </div>
                    <div className="font-display rounded-2xl border-[3px] border-blue-600 bg-[#EFF7FF] px-5 py-2.5 text-3xl font-bold tracking-wider text-blue-600 md:px-6 md:py-3 md:text-4xl">
                      {deviceData.user_code}
                    </div>
                    <div className="break-all text-xs font-extrabold text-slate-700 md:text-base">
                      {deviceData.verification_uri}
                    </div>
                    <div className="text-xs font-bold text-slate-500 md:text-sm">
                      {primaryLang(
                        mode,
                        "Berlaku 10 menit • Menunggu scan...",
                        "Valid 10 min • Waiting for scan..."
                      )}
                    </div>
                  </div>
                </div>

                <div className="w-full space-y-1 rounded-2xl bg-[#EFF7FF] p-4 text-left text-base font-extrabold text-slate-700">
                  <div>
                    1.{" "}
                    {primaryLang(
                      mode,
                      "Arahkan kamera HP ke QR Code di atas",
                      "Scan the QR Code with your phone camera"
                    )}
                  </div>
                  <div>
                    2.{" "}
                    {primaryLang(
                      mode,
                      "Klik Setujui di halaman /pair pada HP",
                      "Tap Approve on the /pair page on your phone"
                    )}
                  </div>
                  <div>
                    3.{" "}
                    {primaryLang(
                      mode,
                      "Layar TV otomatis tersinkron tanpa mengetik!",
                      "TV syncs automatically — no remote typing!"
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div className="text-xl font-bold text-slate-500">
                {primaryLang(
                  mode,
                  "Membuat kode pairing TV...",
                  "Generating TV pairing code..."
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </TvSafeFrame>
  );
}
