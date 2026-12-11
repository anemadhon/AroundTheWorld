"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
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
import type { FlagDetail, LevelSummary } from "@/types/api";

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
  const { profile } = useProfile();
  const mode = profile.audio_mode;

  const [subregions, setSubregions] = useState<LevelSummary[]>([]);
  const [allFlags, setAllFlags] = useState<FlagDetail[]>([]);
  const [exploredSet, setExploredSet] = useState<Set<string>>(() => new Set());
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);
  const [hoveredSubId, setHoveredSubId] = useState<string | null>(null);
  const [activeFlag, setActiveFlag] = useState<FlagDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const mapConfig = CONTINENT_MAPS[params.slug] || CONTINENT_MAPS.asia;
  const cName = CONTINENT_NAMES[params.slug] || {
    id: params.slug,
    en: params.slug,
  };

  useEffect(() => {
    if (!params.slug) return;
    setLoading(true);
    Promise.all([
      api.getContinentLevels(params.slug),
      api.getFlagsByContinent(params.slug),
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
  }, [params.slug, profile.id]);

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
    api.exploreFlag(flag.iso2).catch(() => {});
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

      {/* Color-Coded Subregion Filter Legend Strip (100% D-Pad friendly, "Semua Wilayah" first) */}
      {subregionMeta.length > 0 && (
        <div className="flex shrink-0 flex-wrap items-center justify-center gap-2.5">
          <TvFocusableButton
            defaultFocus={!selectedSubId}
            onClick={() => {
              audioManager.playSfx("tick");
              setSelectedSubId(null);
              setActiveFlag(null);
            }}
            className={`flex items-center gap-2 rounded-full border-[3px] px-4 py-1 text-sm font-extrabold shadow-sm transition-transform lg:text-base ${
              !selectedSubId
                ? "border-blue-600 bg-blue-600 text-white"
                : "border-blue-400 bg-white text-slate-800"
            }`}
          >
            <GlobeStoryIcon className="h-5 w-5 shrink-0" />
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
                className="flex items-center gap-2 rounded-full border-[3px] px-4 py-1 text-sm font-extrabold shadow-sm transition-transform lg:text-base"
              >
                <span
                  style={{
                    backgroundColor: isSelected ? "#FFFFFF" : style.border,
                  }}
                  className="h-3.5 w-3.5 shrink-0 rounded-full"
                />
                <span>{primaryLang(mode, sub.title.id, sub.title.en)}</span>
                <span className={isSelected ? "opacity-90" : "text-slate-500"}>
                  ({explored}/{flags.length})
                </span>
                {done && <CheckBadgeStoryIcon className="h-5 w-5 shrink-0" />}
              </TvFocusableButton>
            );
          })}
        </div>
      )}

      {/* Main 3D Perspective Storybook Map Stage */}
      {loading ? (
        <div className="flex flex-1 items-center justify-center font-display text-3xl text-slate-600">
          {bi(mode, "Menyiapkan Peta 3D...", "Preparing 3D Map...")}
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3">
          {/* 3D Ocean Diorama Table */}
          <div className="relative flex min-h-0 w-full max-w-6xl flex-1 items-center justify-center overflow-visible">
            <div
              className="relative aspect-[1000/560] h-full max-h-full max-w-full rounded-[32px] border-4 border-sky-300 border-b-[10px] border-b-sky-500/80 bg-gradient-to-b from-[#5EC4FA] via-[#8AD9FF] to-[#C2EBFF] shadow-2xl transition-transform duration-500"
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
                            className="flex items-center gap-2 whitespace-nowrap rounded-full border-[3px] bg-white/95 px-3.5 py-1.5 text-sm font-extrabold text-slate-800 shadow-lg lg:text-base"
                          >
                            <span
                              style={{ backgroundColor: style.badgeBg }}
                              className="flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold text-white"
                            >
                              {flags.length}
                            </span>
                            <span>
                              {primaryLang(mode, sub.title.id, sub.title.en)}
                            </span>
                            {done && (
                              <CheckBadgeStoryIcon className="h-5 w-5 shrink-0" />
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
                                className="mb-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-extrabold text-white shadow-md lg:text-sm"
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
                  className={`animate-pin-pop absolute ${spotlightCornerClass} z-30 flex cursor-pointer flex-col items-center gap-2 rounded-3xl border-4 bg-white/95 p-3 shadow-2xl transition-transform hover:scale-105 lg:p-3.5`}
                >
                  <FlagDisplay
                    iso2={activeFlag.iso2}
                    alt={bi(mode, activeFlag.name.id, activeFlag.name.en)}
                    waving
                    className="h-[16vh] max-h-[145px] aspect-[4/3] rounded-xl shadow-sm"
                  />
                  <span
                    style={{ backgroundColor: selectedMeta.style.badgeBg }}
                    className="font-display max-w-[200px] truncate rounded-full px-3.5 py-0.5 text-sm font-bold text-white shadow-sm lg:text-base"
                  >
                    {primaryLang(mode, activeFlag.name.id, activeFlag.name.en)}
                  </span>
                </button>
              )}

              {/* Subtle Footnote Right Below the Compass Rose (overview mode only) */}
              {!selectedSubId && (
                <div className="pointer-events-none absolute bottom-2.5 left-4 z-20 flex items-center gap-1.5 rounded-full bg-white/75 px-3 py-1 text-xs font-extrabold text-sky-900 shadow-sm lg:text-sm">
                  <PinStoryIcon className="h-4 w-4 shrink-0" />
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

          {/* Bottom Country Info Dock (updates dynamically for the clicked/focused country pin) */}
          {selectedMeta && activeFlag && (
            <div
              key={activeFlag.iso2}
              style={{ borderColor: selectedMeta.style.border }}
              className="flex w-full max-w-6xl shrink-0 items-center justify-between gap-4 rounded-3xl border-[3px] bg-white px-5 py-2.5 shadow-lg"
            >
              <div className="flex min-w-0 items-center gap-4">
                <FlagDisplay
                  iso2={activeFlag.iso2}
                  alt={bi(mode, activeFlag.name.id, activeFlag.name.en)}
                  className="h-14 aspect-[4/3] shrink-0 lg:h-16"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-xl font-bold text-slate-800 lg:text-2xl">
                      {bi(mode, activeFlag.name.id, activeFlag.name.en)}
                    </span>
                    <span className="rounded-full bg-[#EFF7FF] px-3 py-0.5 text-xs font-extrabold text-blue-700 lg:text-sm">
                      {bi(mode, "Ibu Kota", "Capital")}:{" "}
                      {bi(mode, activeFlag.capital.id, activeFlag.capital.en)}
                    </span>
                    {exploredSet.has(activeFlag.iso2) && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-extrabold text-emerald-700">
                        <CheckBadgeStoryIcon className="h-4 w-4" />
                        <span>{primaryLang(mode, "Dijelajahi", "Explored")}</span>
                      </span>
                    )}
                  </div>
                  <p className="line-clamp-2 text-sm font-bold text-slate-600 lg:text-base">
                    {primaryLang(
                      mode,
                      activeFlag.mnemonic.id,
                      activeFlag.mnemonic.en
                    )}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2.5">
                <TvFocusableButton
                  onClick={() =>
                    audioManager.speakBilingual(
                      activeFlag.name,
                      profile.audio_mode,
                      profile.ui_locale
                    )
                  }
                  className="font-display flex items-center gap-2 rounded-full bg-orange-500 px-4 py-2 text-base font-bold text-white shadow-sm lg:text-lg"
                >
                  <SoundStoryIcon className="h-7 w-7" />
                  <span>{primaryLang(mode, "Suara", "Hear")}</span>
                </TvFocusableButton>

                <TvFocusableButton
                  onClick={() =>
                    audioManager.speakFlagStory(
                      activeFlag,
                      profile.audio_mode,
                      profile.ui_locale
                    )
                  }
                  className="font-display flex items-center gap-2 rounded-full border-2 border-[#DBEAFE] bg-[#EFF7FF] px-4 py-2 text-base font-bold text-slate-800 shadow-sm lg:text-lg"
                >
                  <BulbStoryIcon className="h-7 w-7" />
                  <span>{primaryLang(mode, "Cerita", "Story")}</span>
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
                  className="font-display flex items-center gap-2 rounded-full bg-blue-600 px-4 py-2 text-base font-bold text-white shadow-sm lg:text-lg"
                >
                  <CompassStoryIcon className="h-7 w-7" />
                  <span>{primaryLang(mode, "Detail", "Details")}</span>
                </TvFocusableButton>
              </div>
            </div>
          )}
        </div>
      )}
    </TvSafeFrame>
  );
}
