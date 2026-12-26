"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import { ExploreAchievementModal } from "@/components/ExploreAchievementModal";
import {
  BulbStoryIcon,
  CheckBadgeStoryIcon,
  CompassStoryIcon,
  ContinentStoryIcon,
  GlobeStoryIcon,
  PinStoryIcon,
  SoundStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang } from "@/lib/i18n";
import {
  CONTINENT_MAPS,
  computeSubregionPins,
  type SubregionMapStyle,
} from "@/lib/continentMaps";
import type { ExploreFlagResult, FlagDetail, LevelSummary } from "@/types/api";

const CONTINENT_NAMES: Record<string, { id: string; en: string }> = {
  asia: { id: "Asia", en: "Asia" },
  europe: { id: "Eropa", en: "Europe" },
  "north-america": { id: "Amerika Utara", en: "North America" },
  "south-america": { id: "Amerika Selatan", en: "South America" },
  africa: { id: "Afrika", en: "Africa" },
  oceania: { id: "Oseania", en: "Oceania" },
};

export default function Continent3DMapPage() {
  const params = useParams<{ slug: string }>();
  const router = useRouter();
  const { profile, loading: profileLoading } = useProfile();
  const mode = profile.audio_mode;

  const [subregions, setSubregions] = useState<LevelSummary[]>([]);
  const [allFlags, setAllFlags] = useState<FlagDetail[]>([]);
  const [exploredSet, setExploredSet] = useState<Set<string>>(() => new Set());
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [hoveredSubId, setHoveredSubId] = useState<string | null>(null);
  const [activeFlag, setActiveFlag] = useState<FlagDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [achievement, setAchievement] = useState<ExploreFlagResult | null>(null);

  const mapConfig = CONTINENT_MAPS[params.slug] || CONTINENT_MAPS.asia;
  const cName = CONTINENT_NAMES[params.slug] || {
    id: params.slug,
    en: params.slug,
  };

  useEffect(() => {
    if (!params.slug || profileLoading) return;
    setLoading(true);
    Promise.all([
      api.getContinentLevels(params.slug, profile.id),
      api.getFlagsByContinent(params.slug, profile.id),
    ])
      .then(([subs, flags]) => {
        setSubregions(subs);
        setAllFlags(flags);
        setExploredSet(
          new Set(flags.filter((f) => f.mastery_level >= 1).map((f) => f.iso2))
        );

        const sp =
          typeof window !== "undefined"
            ? new URLSearchParams(window.location.search)
            : null;
        const requestedFlag = sp?.get("flag")?.toUpperCase();
        const requestedSub = sp?.get("sub");

        const matchedFlag = requestedFlag
          ? flags.find((f) => f.iso2.toUpperCase() === requestedFlag)
          : undefined;

        if (matchedFlag) {
          setSelectedSubId(matchedFlag.level_id);
          setActiveFlag(matchedFlag);
        } else if (requestedSub && subs.some((s) => s.id === requestedSub)) {
          setSelectedSubId(requestedSub);
          setActiveFlag(null);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [params.slug, profile.id, profileLoading]);

  useEffect(() => {
    if (profileLoading) return;
    audioManager.setVoiceProfile(profile.gender, profile.age_years);
    const cleanName = profile.profile_completed ? profile.nickname?.trim() : "";
    audioManager.prefetchBilingual(
      cleanName
        ? { id: `Hore! Hebat sekali, ${cleanName}!`, en: `Hooray! Awesome job, ${cleanName}!` }
        : { id: "Hore! Hebat sekali!", en: "Hooray! Awesome job!" },
      profile.audio_mode,
      profile.ui_locale
    );
    audioManager.prefetchBilingual(
      {
        id: `Ayo main Game Interaktif di ${cName.id}!`,
        en: `Let's play Interactive Games in ${cName.en}!`,
      },
      profile.audio_mode,
      profile.ui_locale
    );
  }, [
    profileLoading,
    profile.gender,
    profile.age_years,
    profile.profile_completed,
    profile.nickname,
    profile.audio_mode,
    profile.ui_locale,
    cName.id,
    cName.en,
  ]);

  const handleBack = useCallback(() => {
    audioManager.stopSpeech();
    if (selectedSubId) {
      setSelectedSubId(null);
      setActiveFlag(null);
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(`/tv/continent/${params.slug}`);
    }
  }, [selectedSubId, router, params.slug]);

  useTvSpatialNavigation({
    enabled: !achievement,
    onBack: handleBack,
  });

  const subStyleMap = useMemo(() => {
    const map = new Map<string, SubregionMapStyle>();
    for (const s of mapConfig.subregions) {
      map.set(s.id, s);
    }
    return map;
  }, [mapConfig]);

  const subregionMeta = useMemo(() => {
    return subregions.map((sub) => {
      const style = subStyleMap.get(sub.id) || mapConfig.subregions[0];
      const flags = allFlags.filter((f) => f.level_id === sub.id);
      const explored = flags.filter((f) => exploredSet.has(f.iso2)).length;
      const done = flags.length > 0 && explored >= flags.length;
      return { sub, style, flags, explored, done };
    });
  }, [subregions, subStyleMap, mapConfig, allFlags, exploredSet]);

  const selectedMeta = subregionMeta.find((m) => m.sub.id === selectedSubId) || null;

  const activePins = useMemo(() => {
    if (!selectedSubId) return [];
    const style = subStyleMap.get(selectedSubId) || mapConfig.subregions[0];
    const flags = allFlags.filter((f) => f.level_id === selectedSubId);
    return computeSubregionPins(flags, style, mapConfig);
  }, [selectedSubId, subStyleMap, allFlags, mapConfig]);

  // Automatically pick the emptiest open corner of the 3D map (never covering active pins or compass rose)
  const spotlightCornerClass = useMemo(() => {
    const candidates = [
      { x: 145, y: 110, cls: "left-4 top-4 lg:left-5 lg:top-5" },
      { x: 855, y: 110, cls: "right-4 top-4 lg:right-5 lg:top-5" },
      { x: 855, y: 450, cls: "right-4 bottom-4 lg:right-5 lg:bottom-5" },
    ];
    if (activePins.length === 0) return candidates[0].cls;

    let best = candidates[0];
    let bestClearance = -1;
    for (const c of candidates) {
      let minDist = Infinity;
      for (const p of activePins) {
        const d = Math.hypot(p.x - c.x, p.y - c.y);
        if (d < minDist) minDist = d;
      }
      if (minDist > bestClearance) {
        bestClearance = minDist;
        best = c;
      }
    }
    return best.cls;
  }, [activePins]);

  const selectSubregion = (subId: string) => {
    audioManager.playSfx("pop");
    setSelectedSubId(subId);
    setActiveFlag(null);
    const meta = subregionMeta.find((m) => m.sub.id === subId);
    if (meta) {
      audioManager.speakBilingual(meta.sub.title, profile.audio_mode, profile.ui_locale);
      // Silently pre-warm country names inside this subregion so pin clicks play with 0ms delay
      for (const f of meta.flags) {
        audioManager.prefetchBilingual(f.name, profile.audio_mode, profile.ui_locale);
      }
    }
  };

  const handlePinClick = (flag: FlagDetail) => {
    audioManager.playSfx("pop");
    setActiveFlag(flag);
    audioManager.speakBilingual(flag.name, profile.audio_mode, profile.ui_locale);
    audioManager.prefetchFlagStory(flag, profile.audio_mode);
    audioManager.prefetchBilingual(flag.fun_fact, profile.audio_mode, profile.ui_locale);

    setExploredSet((prev) => {
      if (prev.has(flag.iso2)) return prev;
      const next = new Set(prev);
      next.add(flag.iso2);
      return next;
    });
    api
      .exploreFlag(flag.iso2, profile.id)
      .then((res) => {
        if (res.achievement_unlocked) {
          window.setTimeout(() => setAchievement(res), 950);
        }
      })
      .catch(() => {});
  };

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={<ContinentStoryIcon slug={params.slug} className="h-9 w-9" />}
        title={bi(mode, `Peta 3D ${cName.id}`, `${cName.en} 3D Map`)}
        showParentLock={false}
      />

      {/* Color-Coded Subregion Filter Legend Strip (horizontal swipe on Mobile, wrapped D-Pad pills on Tablet/TV) */}
      {subregionMeta.length > 0 && (
        <div className="no-scrollbar flex shrink-0 flex-nowrap items-center gap-2 overflow-x-auto py-0.5 md:flex-wrap md:justify-center md:gap-2.5 md:overflow-visible">
          <TvFocusableButton
            defaultFocus={!selectedSubId}
            onClick={() => {
              audioManager.playSfx("tick");
              setSelectedSubId(null);
              setActiveFlag(null);
            }}
            className={`flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-[2.5px] px-3 py-1 text-xs font-extrabold shadow-sm transition-transform md:gap-2 md:border-[3px] md:px-4 md:py-1.5 md:text-lg lg:text-xl ${
              !selectedSubId
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-blue-400 bg-white text-slate-800"
            }`}
          >
            <GlobeStoryIcon className="h-4 w-4 shrink-0 md:h-6 md:w-6" />
            <span>{primaryLang(mode, "Semua Wilayah", "All Regions")}</span>
            <span className={!selectedSubId ? "opacity-90" : "text-slate-500"}>
              ({exploredSet.size}/{allFlags.length})
            </span>
          </TvFocusableButton>

          {subregionMeta.map(({ sub, style, flags, explored, done }) => {
            const isSelected = selectedSubId === sub.id;
            return (
              <TvFocusableButton
                key={sub.id}
                onClick={() => selectSubregion(sub.id)}
                onMouseEnter={() => setHoveredSubId(sub.id)}
                onMouseLeave={() => setHoveredSubId(null)}
                onFocus={() => setHoveredSubId(sub.id)}
                onBlur={() => setHoveredSubId(null)}
                style={{
                  borderColor: style.border,
                  backgroundColor: isSelected ? style.border : "#FFFFFF",
                  color: isSelected ? "#FFFFFF" : "#1E293B",
                }}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border-[2.5px] px-3 py-1 text-xs font-extrabold shadow-sm transition-transform md:gap-2 md:border-[3px] md:px-4 md:py-1.5 md:text-lg lg:text-xl"
              >
                <span
                  style={{
                    backgroundColor: isSelected ? "#FFFFFF" : style.border,
                  }}
                  className="h-3 w-3 shrink-0 rounded-full md:h-4 md:w-4"
                />
                <span>{primaryLang(mode, sub.title.id, sub.title.en)}</span>
                <span className={isSelected ? "opacity-90" : "text-slate-500"}>
                  ({explored}/{flags.length})
                </span>
                {done && <CheckBadgeStoryIcon className="h-4 w-4 shrink-0 md:h-6 md:w-6" />}
              </TvFocusableButton>
            );
          })}
        </div>
      )}

      {/* Main 3D Perspective Storybook Map Stage */}
      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-2xl text-slate-600 md:text-3xl">
          {bi(mode, "Menyiapkan Peta 3D...", "Preparing 3D Map...")}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-start gap-3 md:justify-center">
          {/* 3D Ocean Diorama Table */}
          <div className="relative flex w-full max-w-6xl shrink-0 items-center justify-center overflow-visible md:min-h-0 md:flex-1">
            <div
              className="relative aspect-[1000/620] w-full rounded-[24px] border-4 border-sky-300 border-b-[8px] border-b-sky-500/80 bg-gradient-to-b from-[#5EC4FA] via-[#8AD9FF] to-[#C2EBFF] shadow-2xl transition-transform duration-500 md:aspect-[1000/560] md:h-full md:max-h-full md:w-auto md:max-w-full md:rounded-[32px] md:border-b-[10px]"
              style={{
                transform: selectedSubId
                  ? "perspective(1400px) rotateX(4deg)"
                  : "perspective(1200px) rotateX(11deg)",
              }}
            >
              {/* 3D Extruded Continent & Colored Subregion Borders SVG */}
              <svg
                viewBox="0 0 1000 560"
                className="relative z-10 h-full w-full overflow-visible"
                role="img"
                aria-label={bi(mode, `Peta 3D ${cName.id}`, `${cName.en} 3D Map`)}
              >
                <defs>
                  <filter id="land-glow" x="-15%" y="-15%" width="130%" height="130%">
                    <feDropShadow
                      dx="0"
                      dy="8"
                      stdDeviation="7"
                      floodColor="#0369A1"
                      floodOpacity="0.28"
                    />
                  </filter>
                  <linearGradient id="ocean-sheen" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.25" />
                    <stop offset="50%" stopColor="#FFFFFF" stopOpacity="0" />
                    <stop offset="100%" stopColor="#0284C7" stopOpacity="0.14" />
                  </linearGradient>
                </defs>

                {/* Subtle sunlit ocean wave ripples & grid lines */}
                <rect x="0" y="0" width="1000" height="560" rx="28" fill="url(#ocean-sheen)" />
                <g stroke="#FFFFFF" strokeOpacity="0.28" strokeWidth="2.5" strokeLinecap="round" fill="none">
                  <path d="M 60 85 Q 95 75 130 85 T 200 85" />
                  <path d="M 780 65 Q 815 55 850 65 T 920 65" />
                  <path d="M 85 495 Q 120 485 155 495 T 225 495" />
                  <path d="M 790 515 Q 825 505 860 515 T 930 515" />
                </g>

                {/* Decorative Storybook Compass Rose (bottom-left, raised slightly for footnote underneath) */}
                <g transform="translate(64, 466)" opacity="0.78">
                  <circle cx="0" cy="0" r="28" fill="#FFFFFF" fillOpacity="0.85" stroke="#0284C7" strokeWidth="2.5" />
                  <polygon points="0,-22 6,0 -6,0" fill="#EF4444" />
                  <polygon points="0,22 6,0 -6,0" fill="#38BDF8" />
                  <polygon points="22,0 0,5 0,-5" fill="#FBBF24" />
                  <polygon points="-22,0 0,5 0,-5" fill="#FBBF24" />
                  <circle cx="0" cy="0" r="4" fill="#1E293B" />
                  <text x="0" y="-31" textAnchor="middle" fill="#0C4A6E" fontSize="13" fontWeight="900">
                    U
                  </text>
                </g>

                {/* Render every subregion with 3D extruded slab + distinct vivid colored border */}
                {subregionMeta.map(({ sub, style }) => {
                  const isSelected = selectedSubId === sub.id;
                  const isHovered = hoveredSubId === sub.id;
                  const isDimmed = Boolean(selectedSubId && !isSelected);
                  const liftY = isSelected ? -10 : isHovered ? -6 : 0;

                  return (
                    <g
                      key={sub.id}
                      onClick={() => {
                        if (!isSelected) selectSubregion(sub.id);
                      }}
                      onMouseEnter={() => setHoveredSubId(sub.id)}
                      onMouseLeave={() => setHoveredSubId(null)}
                      style={{
                        transform: `translateY(${liftY}px)`,
                        opacity: isDimmed ? 0.34 : 1,
                        transition: "transform 260ms cubic-bezier(0.22, 1, 0.36, 1), opacity 260ms ease",
                        cursor: isSelected ? "default" : "pointer",
                      }}
                    >
                      {/* 1. Deep Ocean Drop Shadow */}
                      <g transform="translate(5, 22)" opacity={isSelected ? 0.42 : 0.25}>
                        {style.paths.map((d, idx) => (
                          <path key={`sh-${idx}`} d={d} fill="#0369A1" />
                        ))}
                      </g>

                      {/* 2. 3D Extruded Landmass Cliff / Side Wall */}
                      <g transform="translate(0, 13)">
                        {style.paths.map((d, idx) => (
                          <path
                            key={`side-${idx}`}
                            d={d}
                            fill={style.side}
                            stroke={style.side}
                            strokeWidth="6"
                            strokeLinejoin="round"
                          />
                        ))}
                      </g>

                      {/* 3. Top Face with Vivid Distinct Subregion Border */}
                      <g filter={isSelected ? "url(#land-glow)" : undefined}>
                        {style.paths.map((d, idx) => (
                          <path
                            key={`top-${idx}`}
                            d={d}
                            fill={style.fill}
                            stroke={style.border}
                            strokeWidth={isSelected ? 9 : isHovered ? 8 : 6.5}
                            strokeLinejoin="round"
                          />
                        ))}
                      </g>

                      {/* 4. Glossy Inner Rim Highlight for 3D Tactile Pop */}
                      <g opacity="0.55" pointerEvents="none">
                        {style.paths.map((d, idx) => (
                          <path
                            key={`hl-${idx}`}
                            d={d}
                            fill="none"
                            stroke="#FFFFFF"
                            strokeWidth="2.5"
                            strokeDasharray="10 8"
                            strokeLinejoin="round"
                          />
                        ))}
                      </g>
                    </g>
                  );
                })}
              </svg>

              {/* Interactive Overlay Layer: Subregion Badges (Overview) OR Country Flag Pins (When Subregion Clicked) */}
              <div className="pointer-events-none absolute inset-0 z-20">
                {!selectedSubId
                  ? subregionMeta.map(({ sub, style, flags, done }) => {
                      const leftPct = (style.labelPos.x / 1000) * 100;
                      const topPct = (style.labelPos.y / 560) * 100;
                      return (
                        <div
                          key={`lbl-${sub.id}`}
                          style={{
                            left: `${leftPct}%`,
                            top: `${topPct}%`,
                          }}
                          className="pointer-events-auto absolute -translate-x-1/2 -translate-y-1/2"
                        >
                          <TvFocusableButton
                            onClick={() => selectSubregion(sub.id)}
                            onMouseEnter={() => setHoveredSubId(sub.id)}
                            onMouseLeave={() => setHoveredSubId(null)}
                            onFocus={() => setHoveredSubId(sub.id)}
                            onBlur={() => setHoveredSubId(null)}
                            style={{ borderColor: style.border }}
                            className="flex items-center gap-1.5 whitespace-nowrap rounded-full border-2 bg-white/95 px-2.5 py-1 text-xs font-extrabold text-slate-800 shadow-lg md:gap-2.5 md:border-[3px] md:px-4 md:py-2 md:text-lg lg:text-xl"
                          >
                            <span
                              style={{ backgroundColor: style.badgeBg }}
                              className="flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-extrabold text-white md:h-7 md:w-7 md:text-base"
                            >
                              {flags.length}
                            </span>
                            <span>
                              {primaryLang(mode, sub.title.id, sub.title.en)}
                            </span>
                            {done && (
                              <CheckBadgeStoryIcon className="h-4 w-4 shrink-0 md:h-6 md:w-6" />
                            )}
                          </TvFocusableButton>
                        </div>
                      );
                    })
                  : activePins.map(({ flag, x, y }, idx) => {
                      const leftPct = (x / 1000) * 100;
                      const topPct = (y / 560) * 100;
                      const isActive = activeFlag?.iso2 === flag.iso2;
                      const isExplored = exploredSet.has(flag.iso2);
                      const borderColor = selectedMeta?.style.border || "#2563EB";

                      return (
                        <div
                          key={flag.iso2}
                          style={{
                            left: `${leftPct}%`,
                            top: `${topPct}%`,
                            animationDelay: `${Math.min(idx * 35, 380)}ms`,
                            zIndex: isActive ? 30 : 10,
                          }}
                          className="animate-pin-pop pointer-events-auto absolute -translate-x-1/2 -translate-y-full"
                        >
                          <TvFocusableButton
                            defaultFocus={
                              activeFlag ? activeFlag.iso2 === flag.iso2 : idx === 0
                            }
                            onClick={(e) => {
                              e.stopPropagation();
                              handlePinClick(flag);
                            }}
                            aria-label={bi(mode, flag.name.id, flag.name.en)}
                            className="group relative flex flex-col items-center"
                          >
                            {/* Floating Name Tag on Active Pin */}
                            {isActive && (
                              <span
                                style={{ backgroundColor: borderColor }}
                                className="mb-1.5 whitespace-nowrap rounded-full px-3.5 py-1 text-base font-extrabold text-white shadow-md lg:text-lg"
                              >
                                {primaryLang(mode, flag.name.id, flag.name.en)}
                              </span>
                            )}

                            {/* 3D Flag Marker Body */}
                            <div
                              style={{
                                borderColor: isActive ? "#FBBF24" : borderColor,
                              }}
                              className={`relative rounded-xl border-[3px] bg-white p-1 shadow-lg transition-transform ${
                                isActive ? "scale-125 shadow-xl" : "hover:scale-110"
                              }`}
                            >
                              <FlagDisplay
                                iso2={flag.iso2}
                                alt={flag.name.id}
                                className="h-7 w-10 rounded-md lg:h-9 lg:w-12"
                              />
                              {isExplored && (
                                <CheckBadgeStoryIcon className="absolute -right-2 -top-2 h-4 w-4 lg:h-5 lg:w-5" />
                              )}
                            </div>

                            {/* Pin Pointer Tail */}
                            <div
                              style={{
                                borderTopColor: isActive ? "#FBBF24" : borderColor,
                              }}
                              className="h-0 w-0 border-l-[6px] border-r-[6px] border-t-[9px] border-l-transparent border-r-transparent"
                            />
                            {/* Pin Ground Shadow Dot */}
                            <div className="mt-0.5 h-1.5 w-4 rounded-full bg-slate-900/25" />
                          </TvFocusableButton>
                        </div>
                      );
                    })}
              </div>
              {/* Floating Large Flag Spotlight in the Emptiest Corner of the 3D Map */}
              {selectedMeta && activeFlag && (
                <button
                  key={`spot-${activeFlag.iso2}`}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    audioManager.playSfx("pop");
                    audioManager.speakBilingual(
                      activeFlag.name,
                      profile.audio_mode,
                      profile.ui_locale
                    );
                  }}
                  style={{ borderColor: selectedMeta.style.border }}
                  className={`animate-pin-pop absolute ${spotlightCornerClass} z-30 flex cursor-pointer flex-col items-center gap-1.5 rounded-2xl border-[3px] bg-white/95 p-2 shadow-2xl transition-transform hover:scale-105 md:gap-2 md:rounded-3xl md:border-4 md:p-3 lg:p-3.5`}
                >
                  <FlagDisplay
                    iso2={activeFlag.iso2}
                    alt={bi(mode, activeFlag.name.id, activeFlag.name.en)}
                    waving
                    className="h-14 aspect-[4/3] rounded-lg shadow-sm md:h-[16vh] md:max-h-[145px] md:rounded-xl"
                  />
                  <span
                    style={{ backgroundColor: selectedMeta.style.badgeBg }}
                    className="font-display max-w-[120px] truncate rounded-full px-2.5 py-0.5 text-xs font-bold text-white shadow-sm md:max-w-[240px] md:px-4 md:py-1 md:text-lg lg:text-xl"
                  >
                    {primaryLang(mode, activeFlag.name.id, activeFlag.name.en)}
                  </span>
                </button>
              )}

              {/* Subtle Footnote Right Below the Compass Rose (overview mode only) */}
              {!selectedSubId && (
                <div className="pointer-events-none absolute bottom-2 left-2.5 z-20 flex items-center gap-1.5 rounded-full bg-white/85 px-2.5 py-1 text-[11px] font-extrabold text-sky-900 shadow-sm md:bottom-2.5 md:left-4 md:gap-2 md:px-4 md:py-1.5 md:text-base lg:text-lg">
                  <PinStoryIcon className="h-4 w-4 shrink-0 md:h-5 md:w-5" />
                  <span>
                    {primaryLang(
                      mode,
                      "Klik wilayah berwarna untuk memunculkan pin negara",
                      "Click a colored region to reveal country pins"
                    )}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Bottom Country Info Dock / Mobile Bottom Touch Sheet */}
          {selectedMeta && activeFlag && (
            <div
              key={activeFlag.iso2}
              style={{ borderColor: selectedMeta.style.border }}
              className="flex w-full max-w-6xl shrink-0 flex-col gap-3 rounded-[26px] border-[3px] bg-white p-4 shadow-lg md:flex-row md:items-center md:justify-between md:gap-4 md:rounded-3xl md:px-5 md:py-2.5"
            >
              <div className="flex min-w-0 items-center gap-3 md:gap-4">
                <FlagDisplay
                  iso2={activeFlag.iso2}
                  alt={bi(mode, activeFlag.name.id, activeFlag.name.en)}
                  className="h-12 aspect-[4/3] shrink-0 md:h-14 lg:h-16"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 md:gap-2.5">
                    <span className="font-display text-xl font-bold text-slate-800 md:text-2xl lg:text-3xl">
                      {bi(mode, activeFlag.name.id, activeFlag.name.en)}
                    </span>
                    <span className="rounded-full bg-[#EFF7FF] px-2.5 py-0.5 text-xs font-extrabold text-blue-700 md:px-3.5 md:py-1 md:text-base lg:text-lg">
                      {bi(mode, "Ibu Kota", "Capital")}:{" "}
                      {bi(mode, activeFlag.capital.id, activeFlag.capital.en)}
                    </span>
                    {exploredSet.has(activeFlag.iso2) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700 md:gap-1.5 md:px-3 md:py-1 md:text-base lg:text-lg">
                        <CheckBadgeStoryIcon className="h-4 w-4 md:h-5 md:w-5" />
                        <span>{primaryLang(mode, "Dijelajahi", "Explored")}</span>
                      </span>
                    )}
                  </div>
                  <p className="mt-1 line-clamp-2 text-sm font-bold text-slate-600 md:mt-0 md:text-base lg:text-lg">
                    {primaryLang(
                      mode,
                      activeFlag.mnemonic.id,
                      activeFlag.mnemonic.en
                    )}
                  </p>
                </div>
              </div>

              <div className="grid w-full grid-cols-3 gap-2 md:flex md:w-auto md:shrink-0 md:items-center md:gap-2.5">
                <TvFocusableButton
                  onClick={() =>
                    audioManager.speakBilingual(
                      activeFlag.name,
                      profile.audio_mode,
                      profile.ui_locale
                    )
                  }
                  className="font-display flex items-center justify-center gap-1.5 rounded-full bg-orange-500 px-3 py-2.5 text-xs font-bold text-white shadow-sm sm:text-sm md:gap-2 md:px-5 md:text-lg lg:text-xl"
                >
                  <SoundStoryIcon className="h-5 w-5 shrink-0 md:h-7 md:w-7" />
                  <span className="truncate">{primaryLang(mode, "Dengarkan Nama", "Hear Name")}</span>
                </TvFocusableButton>

                <TvFocusableButton
                  onClick={() =>
                    audioManager.speakFlagStory(
                      activeFlag,
                      profile.audio_mode,
                      profile.ui_locale
                    )
                  }
                  className="font-display flex items-center justify-center gap-1.5 rounded-full border-2 border-[#DBEAFE] bg-[#EFF7FF] px-3 py-2.5 text-xs font-bold text-slate-800 shadow-sm sm:text-sm md:gap-2 md:px-5 md:text-lg lg:text-xl"
                >
                  <BulbStoryIcon className="h-5 w-5 shrink-0 md:h-7 md:w-7" />
                  <span className="truncate">{primaryLang(mode, "Bacakan Cerita", "Read Story")}</span>
                </TvFocusableButton>

                <TvFocusableButton
                  onClick={() => {
                    audioManager.stopSpeech();
                    router.push(
                      `/tv/explore/continent/${params.slug}?sub=${encodeURIComponent(
                        activeFlag.level_id
                      )}&flag=${encodeURIComponent(activeFlag.iso2)}`
                    );
                  }}
                  className="font-display flex items-center justify-center gap-1.5 rounded-full bg-blue-600 px-3 py-2.5 text-xs font-bold text-white shadow-sm sm:text-sm md:gap-2 md:px-5 md:text-lg lg:text-xl"
                >
                  <CompassStoryIcon className="h-5 w-5 shrink-0 md:h-7 md:w-7" />
                  <span className="truncate">{primaryLang(mode, "Lihat Detail", "View Details")}</span>
                </TvFocusableButton>
              </div>
            </div>
          )}
        </div>
      )}

      {achievement && (
        <ExploreAchievementModal
          continentSlug={params.slug}
          continentName={cName}
          result={achievement}
          onClose={() => setAchievement(null)}
        />
      )}
    </TvSafeFrame>
  );
}
