"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { TvSafeFrame } from "@/components/TvSafeFrame";
import { TopHud } from "@/components/TopHud";
import { FlagDisplay } from "@/components/FlagDisplay";
import {
  BulbStoryIcon,
  ContinentStoryIcon,
  GlobeStoryIcon,
  PinStoryIcon,
  SoundStoryIcon,
  SparkleStoryIcon,
} from "@/components/StoryIcons";
import { TvFocusableButton, useTvSpatialNavigation } from "@/lib/tvNav";
import { api } from "@/lib/api";
import { audioManager } from "@/lib/audio";
import { useProfile } from "@/context/ProfileContext";
import { bi, primaryLang } from "@/lib/i18n";
import {
  buildCountry3DGeometry,
  type Country3DGeometry,
} from "@/lib/country3dMap";
import type { FlagDetail } from "@/types/api";

const CONTINENT_THEMES: Record<
  string,
  { nameId: string; nameEn: string; fill: string; border: string; side: string; sideDeep: string }
> = {
  asia: {
    nameId: "Asia",
    nameEn: "Asia",
    fill: "#FED7AA",
    border: "#EA580C",
    side: "#C2410C",
    sideDeep: "#9A3412",
  },
  europe: {
    nameId: "Eropa",
    nameEn: "Europe",
    fill: "#DDD6FE",
    border: "#7C3AED",
    side: "#6D28D9",
    sideDeep: "#5B21B6",
  },
  "north-america": {
    nameId: "Amerika Utara",
    nameEn: "North America",
    fill: "#A5F3FC",
    border: "#0891B2",
    side: "#0E7490",
    sideDeep: "#155E75",
  },
  "south-america": {
    nameId: "Amerika Selatan",
    nameEn: "South America",
    fill: "#A7F3D0",
    border: "#059669",
    side: "#047857",
    sideDeep: "#065F46",
  },
  africa: {
    nameId: "Afrika",
    nameEn: "Africa",
    fill: "#FDE68A",
    border: "#D97706",
    side: "#B45309",
    sideDeep: "#92400E",
  },
  oceania: {
    nameId: "Oseania",
    nameEn: "Oceania",
    fill: "#FBCFE8",
    border: "#DB2777",
    side: "#BE185D",
    sideDeep: "#9D174D",
  },
};

type CameraPreset = "tilt" | "rotate" | "top";

const CAMERA_TRANSFORMS: Record<CameraPreset, string> = {
  tilt: "perspective(1100px) rotateX(22deg) rotateZ(-3deg)",
  rotate: "perspective(1100px) rotateX(19deg) rotateZ(6deg)",
  top: "perspective(1100px) rotateX(0deg) rotateZ(0deg)",
};

export default function Country3DMapPage() {
  const params = useParams<{ iso2: string }>();
  const router = useRouter();
  const { profile } = useProfile();
  const mode = profile.audio_mode;

  const [flag, setFlag] = useState<FlagDetail | null>(null);
  const [geo, setGeo] = useState<Country3DGeometry | null>(null);
  const [camera, setCamera] = useState<CameraPreset>("tilt");
  const [loading, setLoading] = useState(true);

  const handleBack = useCallback(() => {
    audioManager.stopSpeech();
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else if (flag) {
      router.push(`/tv/explore/continent/${flag.continent_slug}`);
    } else {
      router.push("/tv/world");
    }
  }, [router, flag]);

  useTvSpatialNavigation({
    onBack: handleBack,
  });

  useEffect(() => {
    if (!params.iso2) return;
    let cancelled = false;
    setLoading(true);

    api
      .getFlag(params.iso2)
      .then(async (detail) => {
        if (cancelled) return;
        setFlag(detail);
        const built = await buildCountry3DGeometry(detail);
        if (!cancelled) {
          setGeo(built);
        }
        // Pre-warm country name, full story & fun fact voice for instant playback
        audioManager.prefetchBilingual(
          detail.name,
          profile.audio_mode,
          profile.ui_locale
        );
        audioManager.prefetchFlagStory(detail, profile.audio_mode);
        audioManager.prefetchBilingual(
          detail.fun_fact,
          profile.audio_mode,
          profile.ui_locale
        );
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
      audioManager.stopSpeech();
    };
  }, [params.iso2, profile.audio_mode, profile.ui_locale]);

  const theme =
    (flag && CONTINENT_THEMES[flag.continent_slug]) || CONTINENT_THEMES.asia;

  const speakCountryAndCapital = () => {
    if (!flag) return;
    audioManager.speakBilingual(
      {
        id: `${flag.name.id}, ibu kotanya ${flag.capital.id}.`,
        en: `${flag.name.en}, its capital is ${flag.capital.en}.`,
      },
      profile.audio_mode,
      profile.ui_locale
    );
  };

  const speakFunFact = () => {
    if (!flag) return;
    audioManager.speakBilingual(
      flag.fun_fact,
      profile.audio_mode,
      profile.ui_locale
    );
  };

  const speakStory = () => {
    if (!flag) return;
    audioManager.speakFlagStory(flag, profile.audio_mode, profile.ui_locale);
  };

  const hemisphereLabel = flag
    ? primaryLang(
        mode,
        `${flag.map_lat >= 0 ? "Utara" : "Selatan"} • ${flag.map_lng >= 0 ? "Timur" : "Barat"}`,
        `${flag.map_lat >= 0 ? "Northern" : "Southern"} • ${flag.map_lng >= 0 ? "Eastern" : "Western"}`
      )
    : "";

  return (
    <TvSafeFrame>
      <TopHud
        showBack
        onBack={handleBack}
        titleIcon={
          flag ? (
            <ContinentStoryIcon slug={flag.continent_slug} className="h-9 w-9" />
          ) : (
            <GlobeStoryIcon className="h-9 w-9" />
          )
        }
        title={
          flag
            ? bi(mode, `Peta 3D ${flag.name.id}`, `${flag.name.en} 3D Map`)
            : bi(mode, "Peta 3D Negara", "3D Country Map")
        }
        showParentLock={false}
      />

      {loading || !flag || !geo ? (
        <div className="flex flex-1 items-center justify-center font-display text-2xl text-slate-600 md:text-3xl">
          {bi(mode, "Menyiapkan Peta 3D Negara...", "Preparing 3D Country Map...")}
        </div>
      ) : (
        <div className="grid min-h-0 flex-1 grid-cols-1 items-start gap-4 md:grid-cols-12 md:items-center md:gap-6">
          {/* Top (Mobile) / Left 7 Columns (Tablet & TV): True 3D Extruded Country Landmass Diorama */}
          <div className="col-span-1 flex flex-col items-center justify-center gap-2.5 md:col-span-7 md:h-full md:min-h-0 md:gap-3">
            <div className="relative flex w-full items-center justify-center overflow-visible md:min-h-0 md:flex-1">
              <div
                onClick={speakCountryAndCapital}
                style={{ transform: CAMERA_TRANSFORMS[camera] }}
                className="relative aspect-[800/540] w-full cursor-pointer rounded-[24px] border-4 border-sky-300 border-b-[8px] border-b-sky-500/80 bg-gradient-to-b from-[#5EC4FA] via-[#8AD9FF] to-[#C2EBFF] shadow-2xl transition-transform duration-500 md:h-full md:max-h-full md:w-auto md:max-w-full md:rounded-[32px] md:border-b-[10px]"
              >
                <svg
                  viewBox="0 0 800 540"
                  className="relative z-10 h-full w-full overflow-hidden rounded-[28px]"
                  role="img"
                  aria-label={bi(mode, `Peta 3D ${flag.name.id}`, `${flag.name.en} 3D Map`)}
                >
                  <defs>
                    <linearGradient id="country-ocean" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.26" />
                      <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0" />
                      <stop offset="100%" stopColor="#0284C7" stopOpacity="0.16" />
                    </linearGradient>
                    <filter id="country-pop" x="-15%" y="-15%" width="130%" height="130%">
                      <feDropShadow
                        dx="0"
                        dy="10"
                        stdDeviation="8"
                        floodColor="#0369A1"
                        floodOpacity="0.34"
                      />
                    </filter>
                  </defs>

                  {/* Sunlit Ocean Sheen & Gentle Waves */}
                  <rect x="0" y="0" width="800" height="540" fill="url(#country-ocean)" />
                  <g
                    stroke="#FFFFFF"
                    strokeOpacity="0.3"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    fill="none"
                  >
                    <path d="M 48 76 Q 82 66 116 76 T 184 76" />
                    <path d="M 605 72 Q 638 62 672 72 T 740 72" />
                    <path d="M 590 486 Q 624 476 658 486 T 726 486" />
                  </g>

                  {/* Neighboring Countries Context (soft muted sand-cream so the child sees geography) */}
                  {geo.neighborPaths.length > 0 && (
                    <g opacity="0.68">
                      {geo.neighborPaths.map((d, idx) => (
                        <path
                          key={`nb-${idx}`}
                          d={d}
                          fill="#F1F5F9"
                          stroke="#94A3B8"
                          strokeWidth="1.5"
                          strokeLinejoin="round"
                        />
                      ))}
                    </g>
                  )}

                  {/* Target Country 3D Extruded Landmass (Real Borders!) */}
                  <g>
                    {/* 1. Deep Drop Shadow */}
                    <g transform="translate(6, 22)" opacity="0.32">
                      {geo.countryPaths.map((d, idx) => (
                        <path key={`sh-${idx}`} d={d} fill="#0369A1" />
                      ))}
                    </g>

                    {/* 2. Deepest 3D Slab Base */}
                    <g transform="translate(0, 14)">
                      {geo.countryPaths.map((d, idx) => (
                        <path
                          key={`s2-${idx}`}
                          d={d}
                          fill={theme.sideDeep}
                          stroke={theme.sideDeep}
                          strokeWidth="5"
                          strokeLinejoin="round"
                        />
                      ))}
                    </g>

                    {/* 3. Mid 3D Cliff Wall */}
                    <g transform="translate(0, 7)">
                      {geo.countryPaths.map((d, idx) => (
                        <path
                          key={`s1-${idx}`}
                          d={d}
                          fill={theme.side}
                          stroke={theme.side}
                          strokeWidth="4.5"
                          strokeLinejoin="round"
                        />
                      ))}
                    </g>

                    {/* 4. Top Face with Vivid Country Border */}
                    <g filter="url(#country-pop)">
                      {geo.countryPaths.map((d, idx) => (
                        <path
                          key={`top-${idx}`}
                          d={d}
                          fill={theme.fill}
                          stroke={theme.border}
                          strokeWidth="5"
                          strokeLinejoin="round"
                        />
                      ))}
                    </g>

                    {/* 5. Glossy Top Highlight */}
                    <g opacity="0.55">
                      {geo.countryPaths.map((d, idx) => (
                        <path
                          key={`hl-${idx}`}
                          d={d}
                          fill="none"
                          stroke="#FFFFFF"
                          strokeWidth="2"
                          strokeLinejoin="round"
                        />
                      ))}
                    </g>
                  </g>

                  {/* Storybook Compass Rose (bottom-left) */}
                  <g transform="translate(56, 480)" opacity="0.82">
                    <circle
                      cx="0"
                      cy="0"
                      r="25"
                      fill="#FFFFFF"
                      fillOpacity="0.88"
                      stroke="#0284C7"
                      strokeWidth="2.5"
                    />
                    <polygon points="0,-19 5.5,0 -5.5,0" fill="#EF4444" />
                    <polygon points="0,19 5.5,0 -5.5,0" fill="#38BDF8" />
                    <polygon points="19,0 0,4.5 0,-4.5" fill="#FBBF24" />
                    <polygon points="-19,0 0,4.5 0,-4.5" fill="#FBBF24" />
                    <circle cx="0" cy="0" r="3.5" fill="#1E293B" />
                    <text
                      x="0"
                      y="-28"
                      textAnchor="middle"
                      fill="#0C4A6E"
                      fontSize="12"
                      fontWeight="900"
                    >
                      U
                    </text>
                  </g>
                </svg>

                {/* Glowing 3D Capital & Flag Pin Overlay */}
                <div
                  style={{
                    left: `${(geo.pinX / 800) * 100}%`,
                    top: `${(geo.pinY / 540) * 100}%`,
                  }}
                  className="animate-pin-pop pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-full"
                >
                  <div className="flex flex-col items-center">
                    <span
                      style={{ backgroundColor: theme.border }}
                      className="mb-1 whitespace-nowrap rounded-full px-3 py-0.5 text-xs font-extrabold text-white shadow-md md:mb-1.5 md:px-4 md:py-1 md:text-base lg:text-lg"
                    >
                      {primaryLang(mode, flag.capital.id, flag.capital.en)}
                    </span>
                    <div
                      style={{ borderColor: "#FBBF24" }}
                      className="rounded-xl border-[3px] bg-white p-1 shadow-xl"
                    >
                      <FlagDisplay
                        iso2={flag.iso2}
                        alt={flag.name.id}
                        className="h-8 w-11 rounded-md lg:h-10 lg:w-14"
                      />
                    </div>
                    <div
                      style={{ borderTopColor: "#FBBF24" }}
                      className="h-0 w-0 border-l-[7px] border-r-[7px] border-t-[10px] border-l-transparent border-r-transparent"
                    />
                    <div className="mt-0.5 h-2 w-5 rounded-full bg-slate-900/30" />
                  </div>
                </div>
              </div>
            </div>

            {/* Interactive 3D Camera Angle Controls */}
            <div className="flex shrink-0 flex-wrap items-center justify-center gap-2 md:gap-3">
              {(
                [
                  ["tilt", primaryLang(mode, "3D Miring", "3D Tilt")],
                  ["rotate", primaryLang(mode, "3D Putar", "3D Angle")],
                  ["top", primaryLang(mode, "Tampak Atas", "Top View")],
                ] as const
              ).map(([preset, label]) => (
                <TvFocusableButton
                  key={preset}
                  onClick={() => setCamera(preset)}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-extrabold shadow-sm md:px-5 md:py-2 md:text-base lg:text-lg ${
                    camera === preset
                      ? "bg-blue-600 text-white"
                      : "border-2 border-[#DBEAFE] bg-white text-slate-700"
                  }`}
                >
                  {label}
                </TvFocusableButton>
              ))}
            </div>
          </div>

          {/* Bottom (Mobile) / Right 5 Columns (Tablet & TV): Country Spotlight Info, Capital & Fun Fact */}
          <div className="col-span-1 flex flex-col gap-3 rounded-[26px] border-4 border-[#DBEAFE] bg-white p-4 shadow-lg md:col-span-5 md:gap-4 md:rounded-[32px] md:p-6">
            {/* Flag + Country Name Header */}
            <div className="flex items-center gap-3 md:gap-4">
              <FlagDisplay
                iso2={flag.iso2}
                alt={bi(mode, flag.name.id, flag.name.en)}
                className="h-16 aspect-[4/3] shrink-0 md:h-20 lg:h-24"
              />
              <div className="min-w-0">
                <span
                  style={{
                    backgroundColor: theme.fill,
                    color: theme.sideDeep,
                  }}
                  className="inline-block rounded-full px-2.5 py-0.5 text-xs font-extrabold md:px-3.5 md:py-1 md:text-base lg:text-lg"
                >
                  {bi(mode, theme.nameId, theme.nameEn)} • {hemisphereLabel}
                </span>
                <h2 className="font-display mt-1 text-2xl font-bold leading-tight text-slate-800 md:text-3xl lg:text-4xl">
                  {bi(mode, flag.name.id, flag.name.en)}
                </h2>
              </div>
            </div>

            {/* Capital City Pill */}
            <div className="flex items-center gap-2 rounded-2xl border-2 border-[#DBEAFE] bg-[#EFF7FF] px-3.5 py-2 text-sm font-extrabold text-slate-800 md:gap-2.5 md:px-4 md:py-2.5 md:text-lg">
              <PinStoryIcon className="h-5 w-5 shrink-0 md:h-7 md:w-7" />
              <span>
                {bi(mode, "Ibu Kota", "Capital")}:{" "}
                <span className="text-blue-700">
                  {bi(mode, flag.capital.id, flag.capital.en)}
                </span>
              </span>
            </div>

            {/* Fun Fact Storybook Box */}
            <div className="rounded-3xl border-4 border-amber-400 bg-[#FFFBF2] p-3.5 shadow-sm md:p-4 lg:p-5">
              <div className="font-display flex items-center gap-2 text-base font-semibold text-amber-600 md:text-lg lg:text-xl">
                <SparkleStoryIcon className="h-6 w-6 shrink-0 md:h-7 md:w-7" />
                <span>{bi(mode, "Fakta Seru!", "Fun Fact!")}</span>
              </div>
              {mode !== "en" && (
                <p className="mt-1.5 text-sm font-extrabold leading-snug text-slate-800 md:text-lg lg:text-xl">
                  {flag.fun_fact.id}
                </p>
              )}
              {mode === "en" && (
                <p className="mt-1.5 text-sm font-extrabold leading-snug text-slate-800 md:text-lg lg:text-xl">
                  {flag.fun_fact.en}
                </p>
              )}
              {mode === "bilingual" && (
                <p className="mt-1.5 text-xs font-bold text-slate-600 md:text-base lg:text-lg">
                  &ldquo;{flag.fun_fact.en}&rdquo;
                </p>
              )}
            </div>

            {/* Voice Action Buttons */}
            <div className="grid grid-cols-2 gap-2.5 pt-1 md:gap-3">
              <TvFocusableButton
                defaultFocus
                onClick={speakCountryAndCapital}
                className="font-display flex items-center justify-center gap-1.5 rounded-full bg-orange-500 px-3 py-2.5 text-sm font-bold text-white shadow-md md:gap-2 md:px-4 md:py-3 md:text-lg lg:text-xl"
              >
                <SoundStoryIcon className="h-6 w-6 shrink-0 md:h-8 md:w-8" />
                <span>{primaryLang(mode, "Dengar Nama", "Hear Name")}</span>
              </TvFocusableButton>

              <TvFocusableButton
                onClick={speakFunFact}
                className="font-display flex items-center justify-center gap-1.5 rounded-full bg-emerald-500 px-3 py-2.5 text-sm font-bold text-white shadow-md md:gap-2 md:px-4 md:py-3 md:text-lg lg:text-xl"
              >
                <SparkleStoryIcon className="h-6 w-6 shrink-0 md:h-8 md:w-8" />
                <span>{primaryLang(mode, "Fakta Seru", "Fun Fact")}</span>
              </TvFocusableButton>

              <TvFocusableButton
                onClick={speakStory}
                className="font-display col-span-2 flex items-center justify-center gap-2 rounded-full border-[3px] border-[#DBEAFE] bg-[#EFF7FF] px-4 py-2.5 text-sm font-bold text-slate-800 shadow-sm md:text-lg lg:text-xl"
              >
                <BulbStoryIcon className="h-6 w-6 shrink-0 md:h-8 md:w-8" />
                <span>{bi(mode, "Bacakan Cerita Bendera", "Read Flag Story")}</span>
              </TvFocusableButton>
            </div>
          </div>
        </div>
      )}
    </TvSafeFrame>
  );
}
