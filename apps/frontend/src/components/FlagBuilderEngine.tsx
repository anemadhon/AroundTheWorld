"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import {
  BUILDER_COLORS,
  BUILDER_SYMBOLS,
  buildPaletteForSlot,
  selectBuilderSessionFlags,
  type BuilderColorId,
  type BuilderSymbolId,
  type FlagBlueprint,
  type FlagBlueprintSlot,
} from "@/lib/flagBlueprints";
import type { FlagDetail } from "@/types/api";

interface FlagBuilderEngineProps {
  continentSlug?: string | null;
  titleId?: string;
  titleEn?: string;
  onBack: () => void;
}

/**
 * Reusable crisp SVG symbol renderer used both inside the interactive 360x240
 * flag canvas and inside the stamp palette buttons.
 */
function SymbolGlyph({
  symbolId,
  cx = 0,
  cy = 0,
  scale = 1,
}: {
  symbolId: BuilderSymbolId;
  cx?: number;
  cy?: number;
  scale?: number;
}) {
  return (
    <g transform={`translate(${cx}, ${cy}) scale(${scale})`}>
      {symbolId === "red_circle" && (
        <circle cx="0" cy="0" r="46" fill="#DC2626" />
      )}
      {symbolId === "yellow_circle" && (
        <circle cx="0" cy="0" r="46" fill="#FACC15" />
      )}
      {symbolId === "white_cross" && (
        <g fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5">
          <rect x="-18" y="-52" width="36" height="104" rx="4" />
          <rect x="-52" y="-18" width="104" height="36" rx="4" />
        </g>
      )}
      {symbolId === "red_cross" && (
        <g fill="#DC2626">
          <rect x="-14" y="-36" width="28" height="72" rx="3" />
          <rect x="-36" y="-14" width="72" height="28" rx="3" />
        </g>
      )}
      {(symbolId === "yellow_star" ||
        symbolId === "white_star" ||
        symbolId === "black_star") && (
        <polygon
          points="0,-48 13,-15 48,-15 20,7 30,42 0,21 -30,42 -20,7 -48,-15 -13,-15"
          fill={
            symbolId === "yellow_star"
              ? "#FACC15"
              : symbolId === "white_star"
                ? "#FFFFFF"
                : "#1E293B"
          }
          stroke={symbolId === "white_star" ? "#94A3B8" : "none"}
          strokeWidth={symbolId === "white_star" ? "2" : "0"}
          strokeLinejoin="round"
        />
      )}
      {symbolId === "crescent_stars" && (
        <g fill="#FFFFFF">
          <path d="M-8,-32 A32,32 0 1,0 -8,32 A24,24 0 1,1 -8,-32 Z" />
          <circle cx="14" cy="-16" r="5" />
          <circle cx="28" cy="-4" r="5" />
          <circle cx="22" cy="14" r="5" />
          <circle cx="4" cy="14" r="5" />
          <circle cx="-1" cy="-4" r="5" />
        </g>
      )}
      {symbolId === "maple_leaf" && (
        <path
          d="M0,-48 L9,-24 L26,-30 L19,-10 L39,-12 L27,5 L34,13 L11,14 L14,27 L4,23 L4,45 L-4,45 L-4,23 L-14,27 L-11,14 L-34,13 L-27,5 L-39,-12 L-19,-10 L-26,-30 L-9,-24 Z"
          fill="#DC2626"
          strokeLinejoin="round"
        />
      )}
      {symbolId === "sun_emblem" && (
        <g>
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <polygon
              key={deg}
              points="0,-42 6,-22 -6,-22"
              fill="#F59E0B"
              transform={`rotate(${deg})`}
            />
          ))}
          <circle cx="0" cy="0" r="21" fill="#FACC15" stroke="#D97706" strokeWidth="3" />
          <circle cx="-6" cy="-3" r="2.2" fill="#92400E" />
          <circle cx="6" cy="-3" r="2.2" fill="#92400E" />
          <path d="M-6,6 Q0,11 6,6" stroke="#92400E" strokeWidth="2.4" fill="none" strokeLinecap="round" />
        </g>
      )}
      {symbolId === "brazil_globe" && (
        <g>
          <circle cx="0" cy="0" r="42" fill="#1D4ED8" />
          <path
            d="M-40,-4 Q0,-18 40,6"
            stroke="#FFFFFF"
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
          />
          <circle cx="-14" cy="14" r="3" fill="#FFFFFF" />
          <circle cx="8" cy="18" r="3" fill="#FFFFFF" />
          <circle cx="18" cy="-16" r="2.6" fill="#FFFFFF" />
        </g>
      )}
      {symbolId === "eagle_emblem" && (
        <g>
          <circle cx="0" cy="0" r="34" fill="#FEF3C7" stroke="#D97706" strokeWidth="3" />
          {/* Stylized golden eagle wings + crest */}
          <path
            d="M-24,-6 C-16,-18 -6,-14 0,-4 C6,-14 16,-18 24,-6 C18,6 10,12 0,20 C-10,12 -18,6 -24,-6 Z"
            fill="#B45309"
          />
          <circle cx="0" cy="-14" r="7" fill="#D97706" />
          <polygon points="0,-9 4,-14 -4,-14" fill="#FACC15" />
          <path d="M-12,18 Q0,26 12,18" stroke="#16A34A" strokeWidth="4" fill="none" strokeLinecap="round" />
        </g>
      )}
    </g>
  );
}

/**
 * Interactive SVG Flag Canvas (360 x 240, 3:2 aspect ratio) where each slot
 * can be tapped/clicked to focus and fills with live color or symbol stamps.
 */
function InteractiveFlagCanvas({
  blueprint,
  filledSlots,
  activeSlotId,
  justFilledSlotId,
  onSelectSlot,
}: {
  blueprint: FlagBlueprint;
  filledSlots: Record<string, string>;
  activeSlotId: string | null;
  justFilledSlotId: string | null;
  onSelectSlot: (slotId: string) => void;
}) {
  const colorOf = (slotId: string): string => {
    const val = filledSlots[slotId] as BuilderColorId | undefined;
    if (val && BUILDER_COLORS[val]) return BUILDER_COLORS[val].hex;
    return "url(#slot-empty-pattern)";
  };

  const isFilled = (slotId: string) => Boolean(filledSlots[slotId]);

  const slotProps = (slotId: string) => {
    const active = activeSlotId === slotId;
    const filled = isFilled(slotId);
    return {
      onClick: () => onSelectSlot(slotId),
      className: `cursor-pointer transition-all duration-200 ${
        justFilledSlotId === slotId ? "animate-builder-pop" : ""
      }`,
      stroke: active ? "#F59E0B" : filled ? "#CBD5E1" : "#94A3B8",
      strokeWidth: active ? 6 : filled ? 1.5 : 2.5,
      strokeDasharray: active ? "10 6" : filled ? undefined : "8 6",
    };
  };

  const renderSymbolSlot = (
    slotId: string,
    cx: number,
    cy: number,
    radius: number,
    scale: number
  ) => {
    const val = filledSlots[slotId] as BuilderSymbolId | undefined;
    const active = activeSlotId === slotId;
    if (val && BUILDER_SYMBOLS[val]) {
      return (
        <g
          key={slotId}
          onClick={() => onSelectSlot(slotId)}
          className={`cursor-pointer ${
            justFilledSlotId === slotId ? "animate-builder-pop" : ""
          }`}
        >
          <SymbolGlyph symbolId={val} cx={cx} cy={cy} scale={scale} />
        </g>
      );
    }
    return (
      <g
        key={slotId}
        onClick={() => onSelectSlot(slotId)}
        className="cursor-pointer"
      >
        <circle
          cx={cx}
          cy={cy}
          r={radius}
          fill="rgba(255,255,255,0.88)"
          stroke={active ? "#F59E0B" : "#64748B"}
          strokeWidth={active ? 5 : 3}
          strokeDasharray="8 6"
        />
      </g>
    );
  };

  return (
    <svg
      viewBox="0 0 360 240"
      className="h-auto w-full max-w-[440px] overflow-hidden rounded-2xl border-4 border-white bg-white shadow-xl md:rounded-3xl"
      role="img"
      aria-label={blueprint.fallbackName.id}
    >
      <defs>
        <pattern
          id="slot-empty-pattern"
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(45)"
        >
          <rect width="16" height="16" fill="#F8FAFC" />
          <line x1="0" y1="0" x2="0" y2="16" stroke="#E2E8F0" strokeWidth="6" />
        </pattern>
      </defs>

      {/* === LAYOUT GEOMETRIES === */}
      {blueprint.layout === "h2" && (
        <>
          <rect x="0" y="0" width="360" height="120" fill={colorOf("top")} {...slotProps("top")} />
          <rect x="0" y="120" width="360" height="120" fill={colorOf("bottom")} {...slotProps("bottom")} />
        </>
      )}

      {blueprint.layout === "h2_canton_symbol" && (
        <>
          <rect x="0" y="0" width="360" height="120" fill={colorOf("top")} {...slotProps("top")} />
          <rect x="0" y="120" width="360" height="120" fill={colorOf("bottom")} {...slotProps("bottom")} />
          {renderSymbolSlot("symbol", 90, 60, 38, 0.9)}
        </>
      )}

      {blueprint.layout === "h3" && (
        <>
          <rect x="0" y="0" width="360" height="80" fill={colorOf("top")} {...slotProps("top")} />
          <rect x="0" y="80" width="360" height="80" fill={colorOf("middle")} {...slotProps("middle")} />
          <rect x="0" y="160" width="360" height="80" fill={colorOf("bottom")} {...slotProps("bottom")} />
        </>
      )}

      {blueprint.layout === "h3_wide_top" && (
        <>
          <rect x="0" y="0" width="360" height="120" fill={colorOf("top")} {...slotProps("top")} />
          <rect x="0" y="120" width="360" height="60" fill={colorOf("middle")} {...slotProps("middle")} />
          <rect x="0" y="180" width="360" height="60" fill={colorOf("bottom")} {...slotProps("bottom")} />
        </>
      )}

      {blueprint.layout === "h3_center_symbol" && (
        <>
          <rect x="0" y="0" width="360" height="80" fill={colorOf("top")} {...slotProps("top")} />
          <rect x="0" y="80" width="360" height="80" fill={colorOf("middle")} {...slotProps("middle")} />
          <rect x="0" y="160" width="360" height="80" fill={colorOf("bottom")} {...slotProps("bottom")} />
          {renderSymbolSlot("symbol", 180, 120, 34, 0.72)}
        </>
      )}

      {blueprint.layout === "h5_thai" && (
        <>
          <g onClick={() => onSelectSlot("outer")} className="cursor-pointer">
            <rect x="0" y="0" width="360" height="40" fill={colorOf("outer")} {...slotProps("outer")} />
            <rect x="0" y="200" width="360" height="40" fill={colorOf("outer")} {...slotProps("outer")} />
          </g>
          <g onClick={() => onSelectSlot("inner")} className="cursor-pointer">
            <rect x="0" y="40" width="360" height="40" fill={colorOf("inner")} {...slotProps("inner")} />
            <rect x="0" y="160" width="360" height="40" fill={colorOf("inner")} {...slotProps("inner")} />
          </g>
          <rect x="0" y="80" width="360" height="80" fill={colorOf("center")} {...slotProps("center")} />
        </>
      )}

      {blueprint.layout === "v3" && (
        <>
          <rect x="0" y="0" width="120" height="240" fill={colorOf("left")} {...slotProps("left")} />
          <rect x="120" y="0" width="120" height="240" fill={colorOf("center")} {...slotProps("center")} />
          <rect x="240" y="0" width="120" height="240" fill={colorOf("right")} {...slotProps("right")} />
        </>
      )}

      {blueprint.layout === "v3_center_symbol" && (
        <>
          <rect x="0" y="0" width="100" height="240" fill={colorOf("left")} {...slotProps("left")} />
          <rect x="100" y="0" width="160" height="240" fill={colorOf("center")} {...slotProps("center")} />
          <rect x="260" y="0" width="100" height="240" fill={colorOf("right")} {...slotProps("right")} />
          {renderSymbolSlot("symbol", 180, 128, 46, 1.02)}
        </>
      )}

      {blueprint.layout === "field_symbol" && (
        <>
          <rect x="0" y="0" width="360" height="240" fill={colorOf("bg")} {...slotProps("bg")} />
          {renderSymbolSlot(
            "symbol",
            blueprint.iso2 === "PW" ? 162 : 180,
            120,
            52,
            1.15
          )}
        </>
      )}

      {blueprint.layout === "nordic_cross" && (
        <>
          <rect x="0" y="0" width="360" height="240" fill={colorOf("bg")} {...slotProps("bg")} />
          <path
            d="M106,0 H148 V98 H360 V142 H148 V240 H106 V142 H0 V98 H106 Z"
            fill={colorOf("cross")}
            {...slotProps("cross")}
          />
        </>
      )}

      {blueprint.layout === "brazil" && (
        <>
          <rect x="0" y="0" width="360" height="240" fill={colorOf("bg")} {...slotProps("bg")} />
          <polygon
            points="180,22 336,120 180,218 24,120"
            fill={colorOf("diamond")}
            {...slotProps("diamond")}
          />
          {renderSymbolSlot("symbol", 180, 120, 44, 0.95)}
        </>
      )}

      {blueprint.layout === "triangle_h3" && (
        <>
          <g onClick={() => onSelectSlot("outer")} className="cursor-pointer">
            <rect x="0" y="0" width="360" height="80" fill={colorOf("outer")} {...slotProps("outer")} />
            <rect x="0" y="160" width="360" height="80" fill={colorOf("outer")} {...slotProps("outer")} />
          </g>
          <rect x="0" y="80" width="360" height="80" fill={colorOf("middle")} {...slotProps("middle")} />
          <polygon
            points="0,0 165,120 0,240"
            fill={colorOf("triangle")}
            {...slotProps("triangle")}
          />
        </>
      )}

      {blueprint.layout === "triangle_stripes_symbol" && (
        <>
          <rect x="0" y="0" width="360" height="240" fill="#FFFFFF" />
          <g onClick={() => onSelectSlot("stripes")} className="cursor-pointer">
            <rect x="0" y="0" width="360" height="48" fill={colorOf("stripes")} {...slotProps("stripes")} />
            <rect x="0" y="96" width="360" height="48" fill={colorOf("stripes")} {...slotProps("stripes")} />
            <rect x="0" y="192" width="360" height="48" fill={colorOf("stripes")} {...slotProps("stripes")} />
          </g>
          <polygon
            points="0,0 175,120 0,240"
            fill={colorOf("triangle")}
            {...slotProps("triangle")}
          />
          {renderSymbolSlot("symbol", 54, 120, 28, 0.56)}
        </>
      )}

      {blueprint.layout === "canton_cross" && (
        <>
          <rect x="0" y="0" width="360" height="240" fill={colorOf("bg")} {...slotProps("bg")} />
          <rect x="0" y="0" width="168" height="120" fill={colorOf("canton")} {...slotProps("canton")} />
          {renderSymbolSlot("symbol", 84, 60, 38, 0.9)}
        </>
      )}

      {blueprint.layout === "band_star" && (
        <>
          <rect x="0" y="0" width="360" height="240" fill={colorOf("bg")} {...slotProps("bg")} />
          <rect x="0" y="106" width="360" height="28" fill={colorOf("band")} {...slotProps("band")} />
          {renderSymbolSlot("symbol", 88, 180, 32, 0.65)}
        </>
      )}

      {/* === STEP NUMBER BADGES ON UNFILLED SLOTS === */}
      {blueprint.slots.map((slot, idx) => {
        const filled = isFilled(slot.id);
        const active = activeSlotId === slot.id;
        if (filled) return null;
        return (
          <g
            key={`badge-${slot.id}`}
            onClick={() => onSelectSlot(slot.id)}
            className="cursor-pointer"
          >
            <circle
              cx={slot.badgeX}
              cy={slot.badgeY}
              r={active ? 22 : 17}
              fill={active ? "#F97316" : "#FFFFFF"}
              stroke={active ? "#FDE047" : "#64748B"}
              strokeWidth={active ? 4 : 2.5}
            />
            <text
              x={slot.badgeX}
              y={slot.badgeY + 1}
              textAnchor="middle"
              dominantBaseline="central"
              fill={active ? "#FFFFFF" : "#334155"}
              fontSize={active ? "20" : "16"}
              fontWeight="800"
              style={{ fontFamily: "var(--font-fredoka), system-ui, sans-serif" }}
            >
              {idx + 1}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function FlagBuilderEngine({
  continentSlug = null,
  titleId = "Susun Bendera",
  titleEn = "Flag Builder",
  onBack,
}: FlagBuilderEngineProps) {
  const router = useRouter();
  const { profile, loading: profileLoading, refreshProfile } = useProfile();
  const mode = profile.audio_mode;

  const [flagCatalog, setFlagCatalog] = useState<Record<string, FlagDetail>>({});
  const [sessionFlags, setSessionFlags] = useState<FlagBlueprint[]>([]);
  const [loading, setLoading] = useState(true);
  const [roundIdx, setRoundIdx] = useState(0);
  const [filledSlots, setFilledSlots] = useState<Record<string, string>>({});
  const [activeSlotId, setActiveSlotId] = useState<string | null>(null);
  const [justFilledSlotId, setJustFilledSlotId] = useState<string | null>(null);
  const [wrongOptionKey, setWrongOptionKey] = useState<string | null>(null);
  const [slotWrongCount, setSlotWrongCount] = useState(0);
  const [showGuide, setShowGuide] = useState(profile.age_group === "3-4");
  const [roundCompleted, setRoundCompleted] = useState(false);
  const [sessionWon, setSessionWon] = useState(false);
  const [earnedStars, setEarnedStars] = useState(0);
  const [feedbackText, setFeedbackText] = useState<string | null>(null);

  const rewardSentRef = useRef(false);
  const activeLoadIdRef = useRef(0);
  const isReplayRef = useRef(false);

  const handleBack = useCallback(() => {
    audioManager.stopSpeech();
    onBack();
  }, [onBack]);

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  const startNewSession = useCallback(async (isReplay = false) => {
    if (profileLoading) return;
    const loadId = ++activeLoadIdRef.current;
    isReplayRef.current = isReplay;
    setLoading(true);
    rewardSentRef.current = false;
    try {
      let flags: FlagDetail[] = [];
      if (continentSlug) {
        flags = await api.getFlagsByContinent(continentSlug, profile.id);
        if (loadId !== activeLoadIdRef.current) return;
      } else {
        // Fetch Asia + Europe + Americas + Africa + Oceania passport status to prioritize explored
        const passport = await api.getPassport(profile.id).catch(() => null);
        if (loadId !== activeLoadIdRef.current) return;
        const exploredSet = new Set(
          (passport?.stamps ?? [])
            .filter((s) => s.mastery_level >= 1)
            .map((s) => s.iso2)
        );
        const chosen = selectBuilderSessionFlags(null, exploredSet, profile.age_group);
        // Load details for chosen flags in parallel
        const details = await Promise.all(
          chosen.map((b) => api.getFlag(b.iso2, profile.id).catch(() => null))
        );
        if (loadId !== activeLoadIdRef.current) return;
        const map: Record<string, FlagDetail> = {};
        for (const d of details) {
          if (d) map[d.iso2] = d;
        }
        setFlagCatalog(map);
        setSessionFlags(chosen);
        setRoundIdx(0);
        setFilledSlots({});
        setActiveSlotId(chosen[0]?.slots[0]?.id ?? null);
        setJustFilledSlotId(null);
        setSlotWrongCount(0);
        setShowGuide(profile.age_group === "3-4");
        setRoundCompleted(false);
        setSessionWon(false);
        setEarnedStars(0);
        setFeedbackText(null);
        return;
      }

      const map: Record<string, FlagDetail> = {};
      const exploredSet = new Set<string>();
      for (const f of flags) {
        map[f.iso2] = f;
        if (f.mastery_level >= 1) exploredSet.add(f.iso2);
      }
      const chosen = selectBuilderSessionFlags(
        continentSlug,
        exploredSet,
        profile.age_group
      );
      setFlagCatalog(map);
      setSessionFlags(chosen);
      setRoundIdx(0);
      setFilledSlots({});
      setActiveSlotId(chosen[0]?.slots[0]?.id ?? null);
      setJustFilledSlotId(null);
      setSlotWrongCount(0);
      setShowGuide(profile.age_group === "3-4");
      setRoundCompleted(false);
      setSessionWon(false);
      setEarnedStars(0);
      setFeedbackText(null);
    } finally {
      if (loadId === activeLoadIdRef.current) setLoading(false);
    }
  }, [continentSlug, profile.age_group, profile.id, profileLoading]);

  useEffect(() => {
    if (profileLoading) return;
    startNewSession(false).catch(() => {});
    return () => {
      activeLoadIdRef.current++;
      audioManager.stopSpeech();
    };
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

  const currentBlueprint: FlagBlueprint | null = sessionFlags[roundIdx] ?? null;
  const currentFlagDetail: FlagDetail | null = currentBlueprint
    ? flagCatalog[currentBlueprint.iso2] ?? null
    : null;
  const currentName = currentFlagDetail?.name ?? currentBlueprint?.fallbackName ?? { id: "", en: "" };

  const activeSlot: FlagBlueprintSlot | null = useMemo(() => {
    if (!currentBlueprint || !activeSlotId) return null;
    return currentBlueprint.slots.find((s) => s.id === activeSlotId) ?? null;
  }, [currentBlueprint, activeSlotId]);

  const paletteOptions = useMemo(() => {
    if (!activeSlot) return [];
    return buildPaletteForSlot(activeSlot, profile.age_group);
  }, [activeSlot, profile.age_group]);

  const speakCurrentPrompt = useCallback(() => {
    if (!currentBlueprint) return;
    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    audioManager.speakBilingual(
      {
        id: `Ayo susun bendera ${currentName.id}!`,
        en: `Let's build the flag of ${currentName.en}!`,
      },
      profile.audio_mode,
      profile.ui_locale
    );
  }, [
    currentBlueprint,
    currentName.id,
    currentName.en,
    profile.gender,
    profile.age_years,
    profile.audio_mode,
    profile.ui_locale,
  ]);

  // Speak intro + prompt seamlessly on round 1, or prompt directly on subsequent rounds
  useEffect(() => {
    if (loading || sessionWon || !currentBlueprint) return;
    const timer = window.setTimeout(() => {
      audioManager.setVoiceProfile(profile.gender, profile.age_years);
      if (roundIdx === 0 && !isReplayRef.current) {
        audioManager.speakBilingualSequence(
          [
            { id: "Yuk main game Susun Bendera!", en: "Let's play Flag Builder!" },
            {
              id: `Ayo susun bendera ${currentName.id}!`,
              en: `Let's build the flag of ${currentName.en}!`,
            },
          ],
          profile.audio_mode,
          profile.ui_locale
        );
      } else {
        speakCurrentPrompt();
      }
    }, 180);
    return () => window.clearTimeout(timer);
  }, [loading, sessionWon, roundIdx, currentBlueprint?.iso2]); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePickOption = (choiceId: BuilderColorId | BuilderSymbolId) => {
    if (!currentBlueprint || !activeSlot || roundCompleted || sessionWon) return;

    if (choiceId === activeSlot.answer) {
      const nextFilled = { ...filledSlots, [activeSlot.id]: choiceId };
      setFilledSlots(nextFilled);
      setJustFilledSlotId(activeSlot.id);
      setWrongOptionKey(null);
      setSlotWrongCount(0);
      setFeedbackText(null);

      window.setTimeout(() => setJustFilledSlotId(null), 360);

      // Find next unfilled slot
      const nextSlot = currentBlueprint.slots.find((s) => !nextFilled[s.id]);
      if (nextSlot) {
        audioManager.playSfx("pop");
        setActiveSlotId(nextSlot.id);
      } else {
        // Flag completely built!
        setActiveSlotId(null);
        setRoundCompleted(true);
        audioManager.playSfx("ding");
        api.exploreFlag(currentBlueprint.iso2, profile.id).catch(() => {});

        const praiseId = `Hore! Hebat! Ini bendera ${currentName.id}!`;
        const praiseEn = `Hooray! Awesome! This is the flag of ${currentName.en}!`;
        audioManager.speakBilingual(
          { id: praiseId, en: praiseEn },
          profile.audio_mode,
          profile.ui_locale
        );
      }
    } else {
      // Positive-only gentle nudge
      audioManager.playSfx("boing");
      setWrongOptionKey(choiceId);
      const nextWrong = slotWrongCount + 1;
      setSlotWrongCount(nextWrong);
      setFeedbackText(
        activeSlot.kind === "color"
          ? primaryLang(mode, "Coba warna lain ya!", "Try another color!")
          : primaryLang(mode, "Coba simbol lain ya!", "Try another symbol!")
      );
      if (nextWrong >= 2) {
        setShowGuide(true);
      }
      window.setTimeout(() => setWrongOptionKey(null), 360);
    }
  };

  const handleNextRound = () => {
    audioManager.stopSpeech();
    if (roundIdx + 1 < sessionFlags.length) {
      const nextIdx = roundIdx + 1;
      const nextBp = sessionFlags[nextIdx];
      setRoundIdx(nextIdx);
      setFilledSlots({});
      setActiveSlotId(nextBp.slots[0]?.id ?? null);
      setJustFilledSlotId(null);
      setSlotWrongCount(0);
      setShowGuide(profile.age_group === "3-4");
      setRoundCompleted(false);
      setFeedbackText(null);
      audioManager.playSfx("tick");
    } else {
      // Session finished!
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

  const handleToggleGuide = () => {
    audioManager.playSfx("tick");
    setShowGuide((v) => !v);
  };

  const completedSlotsCount = currentBlueprint
    ? currentBlueprint.slots.filter((s) => Boolean(filledSlots[s.id])).length
    : 0;
  const totalSlotsCount = currentBlueprint?.slots.length ?? 0;

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<FlagBuilderStoryIcon className="h-9 w-9 md:h-11 md:w-11" />}
        title={bi(mode, titleId, titleEn)}
        showParentLock={false}
      />

      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-2xl text-slate-600 md:text-3xl">
          {bi(mode, "Menyiapkan Kanvas Bendera...", "Preparing Flag Canvas...")}
        </div>
      ) : sessionWon ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-5 text-center">
          <TrophyStoryIcon className="h-28 w-28 md:h-32 md:w-32" />
          <div className="space-y-1.5">
            <h2 className="font-display text-3xl font-bold text-slate-800 md:text-5xl">
              {bi(mode, "Semua Bendera Selesai Disusun!", "All Flags Built!")}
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

          {/* Mini Gallery of Built Flags */}
          <div className="flex flex-wrap items-center justify-center gap-3 py-1 md:gap-4">
            {sessionFlags.map((bp) => {
              const nm = flagCatalog[bp.iso2]?.name ?? bp.fallbackName;
              return (
                <div
                  key={bp.iso2}
                  className="flex flex-col items-center gap-1.5 rounded-2xl border-2 border-emerald-200 bg-white px-3 py-2.5 shadow-sm"
                >
                  <FlagDisplay
                    iso2={bp.iso2}
                    alt={primaryLang(mode, nm.id, nm.en)}
                    className="h-14 w-20 md:h-16 md:w-24"
                  />
                  <span className="font-display text-xs font-bold text-slate-700 md:text-base">
                    {primaryLang(mode, nm.id, nm.en)}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <TvFocusableButton
              defaultFocus
              onClick={() => startNewSession(true)}
              className="font-display flex items-center gap-3 rounded-full bg-orange-500 px-8 py-3.5 text-xl font-bold text-white shadow-lg md:px-10 md:py-4 md:text-2xl"
            >
              <ReplayStoryIcon className="h-8 w-8 md:h-9 md:w-9" />
              <span>{bi(mode, "Main Lagi", "Play Again")}</span>
            </TvFocusableButton>
            <TvFocusableButton
              onClick={handleBack}
              className="font-display flex items-center gap-3 rounded-full border-[3px] border-[#DBEAFE] bg-white px-8 py-3.5 text-xl font-bold text-slate-800 shadow-sm md:px-10 md:py-4 md:text-2xl"
            >
              <BackArrowStoryIcon className="h-7 w-7 md:h-8 md:w-8" />
              <span>{bi(mode, "Kembali", "Back")}</span>
            </TvFocusableButton>
          </div>
        </div>
      ) : currentBlueprint ? (
        <div className="flex min-h-0 flex-1 flex-col gap-3 md:gap-4">
          {/* Round Progress Strip (consistent with FlagPuzzleEngine) */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border-2 border-[#DBEAFE] bg-white/90 px-3.5 py-2 shadow-sm">
            <div className="flex items-center gap-2">
              {sessionFlags.map((bp, idx) => {
                const done = idx < roundIdx || (idx === roundIdx && roundCompleted);
                const current = idx === roundIdx;
                return (
                  <div
                    key={bp.iso2}
                    className={`flex h-8 w-8 items-center justify-center rounded-full font-display text-sm font-bold transition-all md:h-9 md:w-9 ${
                      done
                        ? "bg-emerald-500 text-white shadow-sm"
                        : current
                          ? "border-2 border-amber-400 bg-violet-600 text-white shadow"
                          : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {done ? "✓" : idx + 1}
                  </div>
                );
              })}

              <TvFocusableButton
                onClick={() => {
                  audioManager.stopSpeech();
                  audioManager.playSfx("tick");
                  router.push(
                    continentSlug
                      ? `/tv/puzzle/continent/${continentSlug}`
                      : "/tv/puzzle"
                  );
                }}
                className="ml-1 flex items-center gap-1.5 rounded-full border-2 border-cyan-200 bg-cyan-50 px-3 py-1 text-xs font-extrabold text-cyan-800 md:text-sm"
              >
                <PuzzleStoryIcon className="h-5 w-5" />
                <span>{primaryLang(mode, "Mode Puzzle", "Puzzle Mode")}</span>
              </TvFocusableButton>
            </div>

            <div className="flex items-center gap-2">
              <TvFocusableButton
                onClick={speakCurrentPrompt}
                aria-label={bi(mode, "Ulangi Suara", "Repeat Voice")}
                className="flex items-center gap-1.5 rounded-full border-2 border-sky-200 bg-sky-50 px-3 py-1.5 text-xs font-extrabold text-sky-700 md:px-4 md:text-sm"
              >
                <SoundStoryIcon className="h-5 w-5 md:h-6 md:w-6" />
                <span>{primaryLang(mode, "Ulangi Suara", "Repeat Voice")}</span>
              </TvFocusableButton>

              {!roundCompleted && (
                <TvFocusableButton
                  onClick={handleToggleGuide}
                  className={`flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-extrabold md:px-4 md:text-sm ${
                    showGuide
                      ? "border-amber-400 bg-amber-50 text-amber-800"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  <BulbStoryIcon className="h-5 w-5 md:h-6 md:w-6" />
                  <span>
                    {showGuide
                      ? primaryLang(mode, "Tutup Contoh", "Hide Guide")
                      : primaryLang(mode, "Intip Contoh", "Show Guide")}
                  </span>
                </TvFocusableButton>
              )}
            </div>
          </div>

          {/* Main Interactive Split Workspace */}
          <div className="grid min-h-0 flex-1 grid-cols-1 items-center gap-4 lg:grid-cols-12 lg:gap-6">
            {/* LEFT: Target Country + Interactive Flag Canvas */}
            <div className="flex flex-col items-center gap-3 rounded-[28px] border-[3px] border-[#DBEAFE] bg-white/95 p-4 shadow-md md:p-6 lg:col-span-7">
              <div className="flex w-full items-center justify-between gap-3">
                <div className="min-w-0 text-left">
                  <div className="text-xs font-extrabold uppercase tracking-wide text-violet-600 md:text-sm">
                    {primaryLang(mode, "Susun Bendera", "Flag Builder")}
                  </div>
                  <h2 className="font-display truncate text-2xl font-bold text-slate-800 md:text-4xl">
                    {primaryLang(mode, currentName.id, currentName.en)}
                  </h2>
                  {secondaryLang(mode, currentName.id, currentName.en) && (
                    <div className="text-sm font-bold text-slate-500 md:text-lg">
                      {secondaryLang(mode, currentName.id, currentName.en)}
                    </div>
                  )}
                </div>

                {/* Mini Reference Guide Flag (auto-on for 3–4, toggleable for 5–7) */}
                {showGuide && !roundCompleted && (
                  <div className="flex shrink-0 flex-col items-center gap-1 rounded-2xl border-2 border-amber-300 bg-amber-50/90 p-2 shadow-sm">
                    <FlagDisplay
                      iso2={currentBlueprint.iso2}
                      alt={primaryLang(mode, currentName.id, currentName.en)}
                      className="h-12 w-[72px] md:h-16 md:w-24"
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
                      {primaryLang(mode, "Selesai!", "Complete!")}
                    </span>
                  </div>
                )}
              </div>

              {/* Flag Canvas OR Celebratory Official Waving Flag */}
              <div className="relative flex w-full items-center justify-center py-1">
                {roundCompleted ? (
                  <div className="flex flex-col items-center gap-3">
                    <div className="relative">
                      <FlagDisplay
                        iso2={currentBlueprint.iso2}
                        alt={primaryLang(mode, currentName.id, currentName.en)}
                        className="animate-flag-wave h-44 w-[264px] border-4 border-emerald-400 shadow-2xl sm:h-52 sm:w-[312px] md:h-60 md:w-[360px]"
                      />
                      <SparkleStoryIcon className="absolute -right-5 -top-5 h-12 w-12 animate-bounce" />
                      <SparkleStoryIcon className="absolute -bottom-4 -left-5 h-10 w-10 animate-bounce" />
                    </div>
                    {currentFlagDetail?.mnemonic && (
                      <p className="max-w-md rounded-2xl bg-sky-50 px-4 py-2 text-center text-xs font-bold text-slate-700 md:text-base">
                        {primaryLang(
                          mode,
                          currentFlagDetail.mnemonic.id,
                          currentFlagDetail.mnemonic.en
                        )}
                      </p>
                    )}
                  </div>
                ) : (
                  <InteractiveFlagCanvas
                    blueprint={currentBlueprint}
                    filledSlots={filledSlots}
                    activeSlotId={activeSlotId}
                    justFilledSlotId={justFilledSlotId}
                    onSelectSlot={(slotId) => {
                      if (!filledSlots[slotId]) {
                        audioManager.playSfx("tick");
                        setActiveSlotId(slotId);
                        setSlotWrongCount(0);
                        setFeedbackText(null);
                      }
                    }}
                  />
                )}
              </div>

              {/* Slot Step Pills (also D-Pad focusable so Android TV users can switch slots!) */}
              {!roundCompleted && (
                <div className="flex w-full flex-wrap items-center justify-center gap-2">
                  {currentBlueprint.slots.map((slot, idx) => {
                    const filled = Boolean(filledSlots[slot.id]);
                    const active = activeSlotId === slot.id;
                    return (
                      <TvFocusableButton
                        key={slot.id}
                        onClick={() => {
                          if (!filled) {
                            audioManager.playSfx("tick");
                            setActiveSlotId(slot.id);
                            setSlotWrongCount(0);
                            setFeedbackText(null);
                          }
                        }}
                        className={`flex items-center gap-1.5 rounded-full border-2 px-3 py-1.5 text-xs font-extrabold md:px-4 md:text-sm ${
                          filled
                            ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                            : active
                              ? "border-amber-400 bg-orange-500 text-white shadow"
                              : "border-slate-200 bg-slate-50 text-slate-600"
                        }`}
                      >
                        <span className="font-display">
                          {filled ? "✓" : `${idx + 1}.`}
                        </span>
                        <span>{primaryLang(mode, slot.label.id, slot.label.en)}</span>
                      </TvFocusableButton>
                    );
                  })}
                </div>
              )}
            </div>

            {/* RIGHT: Paint & Stamp Palette OR Next Flag CTA */}
            <div className="flex flex-col justify-between gap-4 rounded-[28px] border-[3px] border-[#DBEAFE] bg-white/95 p-4 shadow-md md:p-6 lg:col-span-5">
              {roundCompleted ? (
                <div className="flex flex-1 flex-col items-center justify-center gap-5 py-4 text-center">
                  <div className="flex items-center gap-2 text-emerald-600">
                    <SparkleStoryIcon className="h-10 w-10" />
                    <span className="font-display text-2xl font-bold md:text-3xl">
                      {bi(mode, "Keren Sekali!", "Awesome Job!")}
                    </span>
                  </div>
                  <p className="text-sm font-bold text-slate-600 md:text-lg">
                    {primaryLang(
                      mode,
                      `Kamu berhasil menyusun bendera ${currentName.id}!`,
                      `You built the flag of ${currentName.en}!`
                    )}
                  </p>
                  <TvFocusableButton
                    defaultFocus
                    onClick={handleNextRound}
                    className="font-display flex w-full max-w-xs items-center justify-center gap-3 rounded-full bg-orange-500 px-8 py-4 text-xl font-bold text-white shadow-lg md:text-2xl"
                  >
                    <span>
                      {roundIdx + 1 < sessionFlags.length
                        ? bi(mode, "Bendera Berikutnya", "Next Flag")
                        : bi(mode, "Ambil Bintang!", "Claim Stars!")}
                    </span>
                    <NextArrowStoryIcon className="h-8 w-8 shrink-0" />
                  </TvFocusableButton>
                </div>
              ) : activeSlot ? (
                <>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="rounded-full bg-violet-100 px-3 py-1 text-xs font-extrabold text-violet-700 md:text-sm">
                        {activeSlot.kind === "color"
                          ? primaryLang(mode, "Pilih Warna", "Pick a Color")
                          : primaryLang(mode, "Pilih Simbol", "Pick a Symbol")}
                      </span>
                      <span className="text-xs font-extrabold text-slate-500 md:text-sm">
                        {completedSlotsCount} / {totalSlotsCount}
                      </span>
                    </div>
                    <h3 className="font-display text-xl font-bold text-slate-800 md:text-2xl">
                      {bi(mode, activeSlot.label.id, activeSlot.label.en)}
                    </h3>
                    {feedbackText && (
                      <p className="text-sm font-extrabold text-orange-600">
                        {feedbackText}
                      </p>
                    )}
                  </div>

                  {/* Palette Buttons Grid */}
                  <div className="grid grid-cols-2 gap-3 md:gap-4">
                    {paletteOptions.map((optId, idx) => {
                      const isColor = activeSlot.kind === "color";
                      const isWiggling = wrongOptionKey === optId;
                      const showHint =
                        slotWrongCount >= 2 && optId === activeSlot.answer;

                      if (isColor) {
                        const cDef = BUILDER_COLORS[optId as BuilderColorId];
                        return (
                          <TvFocusableButton
                            key={`${activeSlot.id}-${optId}`}
                            defaultFocus={idx === 0}
                            onClick={() => handlePickOption(optId)}
                            className={`relative flex flex-col items-center justify-center gap-2 rounded-2xl border-[3px] border-slate-200 bg-slate-50/70 p-3.5 text-center shadow-sm md:rounded-3xl md:p-4 ${
                              isWiggling ? "animate-gentle-wiggle border-orange-300" : ""
                            } ${showHint ? "animate-hint-glow border-emerald-400 bg-emerald-50" : ""}`}
                          >
                            {profile.show_coplay_numbers && (
                              <span className="absolute left-2.5 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-800/80 font-display text-xs font-bold text-white">
                                {idx + 1}
                              </span>
                            )}
                            <span
                              className="h-14 w-14 rounded-full border-4 shadow-md md:h-16 md:w-16"
                              style={{
                                backgroundColor: cDef.hex,
                                borderColor: cDef.strokeHex,
                              }}
                            />
                            <span className="font-display text-sm font-bold text-slate-800 md:text-lg">
                              {bi(mode, cDef.label.id, cDef.label.en)}
                            </span>
                          </TvFocusableButton>
                        );
                      }

                      const sDef = BUILDER_SYMBOLS[optId as BuilderSymbolId];
                      const needsDarkBacking =
                        optId === "white_cross" ||
                        optId === "white_star" ||
                        optId === "crescent_stars";
                      return (
                        <TvFocusableButton
                          key={`${activeSlot.id}-${optId}`}
                          defaultFocus={idx === 0}
                          onClick={() => handlePickOption(optId)}
                          className={`relative flex flex-col items-center justify-center gap-1.5 rounded-2xl border-[3px] border-slate-200 bg-sky-50/70 p-3 text-center shadow-sm md:rounded-3xl md:p-4 ${
                            isWiggling ? "animate-gentle-wiggle border-orange-300" : ""
                          } ${showHint ? "animate-hint-glow border-emerald-400 bg-emerald-50" : ""}`}
                        >
                          {profile.show_coplay_numbers && (
                            <span className="absolute left-2.5 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-slate-800/80 font-display text-xs font-bold text-white">
                              {idx + 1}
                            </span>
                          )}
                          <span
                            className={`flex h-16 w-16 items-center justify-center rounded-2xl md:h-[72px] md:w-[72px] ${
                              needsDarkBacking
                                ? "bg-slate-800 shadow-inner"
                                : "bg-white/90"
                            }`}
                          >
                            <svg
                              viewBox="-56 -56 112 112"
                              className="h-13 w-13 md:h-15 md:w-15"
                              aria-hidden="true"
                            >
                              <SymbolGlyph symbolId={optId as BuilderSymbolId} scale={0.9} />
                            </svg>
                          </span>
                          <span className="font-display text-xs font-bold leading-tight text-slate-800 md:text-base">
                            {primaryLang(mode, sDef.label.id, sDef.label.en)}
                          </span>
                        </TvFocusableButton>
                      );
                    })}
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}
    </TvSafeFrame>
  );
}
