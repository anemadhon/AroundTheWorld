import type { AgeGroup, BilingualText } from "@/types/api";

export type BuilderColorId =
  | "red"
  | "white"
  | "blue"
  | "sky"
  | "yellow"
  | "green"
  | "black"
  | "orange";

export type BuilderSymbolId =
  | "red_circle"
  | "yellow_circle"
  | "white_cross"
  | "red_cross"
  | "yellow_star"
  | "white_star"
  | "black_star"
  | "crescent_stars"
  | "maple_leaf"
  | "sun_emblem"
  | "brazil_globe"
  | "eagle_emblem";

export interface BuilderColorDef {
  id: BuilderColorId;
  hex: string;
  strokeHex: string;
  label: BilingualText;
}

export interface BuilderSymbolDef {
  id: BuilderSymbolId;
  label: BilingualText;
}

export const BUILDER_COLORS: Record<BuilderColorId, BuilderColorDef> = {
  red: {
    id: "red",
    hex: "#DC2626",
    strokeHex: "#991B1B",
    label: { id: "Merah", en: "Red" },
  },
  white: {
    id: "white",
    hex: "#FFFFFF",
    strokeHex: "#94A3B8",
    label: { id: "Putih", en: "White" },
  },
  blue: {
    id: "blue",
    hex: "#1D4ED8",
    strokeHex: "#1E3A8A",
    label: { id: "Biru", en: "Blue" },
  },
  sky: {
    id: "sky",
    hex: "#38BDF8",
    strokeHex: "#0284C7",
    label: { id: "Biru Langit", en: "Sky Blue" },
  },
  yellow: {
    id: "yellow",
    hex: "#FACC15",
    strokeHex: "#CA8A04",
    label: { id: "Kuning", en: "Yellow" },
  },
  green: {
    id: "green",
    hex: "#16A34A",
    strokeHex: "#166534",
    label: { id: "Hijau", en: "Green" },
  },
  black: {
    id: "black",
    hex: "#1E293B",
    strokeHex: "#0F172A",
    label: { id: "Hitam", en: "Black" },
  },
  orange: {
    id: "orange",
    hex: "#F97316",
    strokeHex: "#C2410C",
    label: { id: "Oranye", en: "Orange" },
  },
};

export const BUILDER_SYMBOLS: Record<BuilderSymbolId, BuilderSymbolDef> = {
  red_circle: {
    id: "red_circle",
    label: { id: "Lingkaran Merah", en: "Red Circle" },
  },
  yellow_circle: {
    id: "yellow_circle",
    label: { id: "Bulan Kuning", en: "Yellow Moon" },
  },
  white_cross: {
    id: "white_cross",
    label: { id: "Palang Putih", en: "White Cross" },
  },
  red_cross: {
    id: "red_cross",
    label: { id: "Palang Merah", en: "Red Cross" },
  },
  yellow_star: {
    id: "yellow_star",
    label: { id: "Bintang Kuning", en: "Yellow Star" },
  },
  white_star: {
    id: "white_star",
    label: { id: "Bintang Putih", en: "White Star" },
  },
  black_star: {
    id: "black_star",
    label: { id: "Bintang Hitam", en: "Black Star" },
  },
  crescent_stars: {
    id: "crescent_stars",
    label: { id: "Bulan & Bintang", en: "Crescent & Stars" },
  },
  maple_leaf: {
    id: "maple_leaf",
    label: { id: "Daun Maple", en: "Maple Leaf" },
  },
  sun_emblem: {
    id: "sun_emblem",
    label: { id: "Matahari Emas", en: "Golden Sun" },
  },
  brazil_globe: {
    id: "brazil_globe",
    label: { id: "Bola Biru", en: "Blue Globe" },
  },
  eagle_emblem: {
    id: "eagle_emblem",
    label: { id: "Lambang Elang", en: "Eagle Emblem" },
  },
};

export type FlagBlueprintLayout =
  | "h2"
  | "h2_canton_symbol"
  | "h3"
  | "h3_wide_top"
  | "h3_center_symbol"
  | "h5_thai"
  | "v3"
  | "v3_center_symbol"
  | "field_symbol"
  | "nordic_cross"
  | "brazil"
  | "triangle_h3"
  | "triangle_stripes_symbol"
  | "canton_cross"
  | "band_star";

export interface FlagBlueprintSlot {
  id: string;
  kind: "color" | "symbol";
  answer: BuilderColorId | BuilderSymbolId;
  label: BilingualText;
  /** Center point in 360x240 viewBox for step badge */
  badgeX: number;
  badgeY: number;
}

export interface FlagBlueprint {
  iso2: string;
  continentSlug:
    | "asia"
    | "europe"
    | "north-america"
    | "south-america"
    | "africa"
    | "oceania";
  tier: 1 | 2;
  layout: FlagBlueprintLayout;
  fallbackName: BilingualText;
  slots: FlagBlueprintSlot[];
}

export const FLAG_BLUEPRINTS: FlagBlueprint[] = [
  // ===================== ASIA (6) =====================
  {
    iso2: "ID",
    continentSlug: "asia",
    tier: 1,
    layout: "h2",
    fallbackName: { id: "Indonesia", en: "Indonesia" },
    slots: [
      { id: "top", kind: "color", answer: "red", label: { id: "Bagian Atas", en: "Top Half" }, badgeX: 180, badgeY: 60 },
      { id: "bottom", kind: "color", answer: "white", label: { id: "Bagian Bawah", en: "Bottom Half" }, badgeX: 180, badgeY: 180 },
    ],
  },
  {
    iso2: "JP",
    continentSlug: "asia",
    tier: 1,
    layout: "field_symbol",
    fallbackName: { id: "Jepang", en: "Japan" },
    slots: [
      { id: "bg", kind: "color", answer: "white", label: { id: "Warna Latar", en: "Background" }, badgeX: 74, badgeY: 54 },
      { id: "symbol", kind: "symbol", answer: "red_circle", label: { id: "Simbol Tengah", en: "Center Symbol" }, badgeX: 180, badgeY: 120 },
    ],
  },
  {
    iso2: "VN",
    continentSlug: "asia",
    tier: 1,
    layout: "field_symbol",
    fallbackName: { id: "Vietnam", en: "Vietnam" },
    slots: [
      { id: "bg", kind: "color", answer: "red", label: { id: "Warna Latar", en: "Background" }, badgeX: 74, badgeY: 54 },
      { id: "symbol", kind: "symbol", answer: "yellow_star", label: { id: "Simbol Tengah", en: "Center Symbol" }, badgeX: 180, badgeY: 120 },
    ],
  },
  {
    iso2: "BD",
    continentSlug: "asia",
    tier: 1,
    layout: "field_symbol",
    fallbackName: { id: "Bangladesh", en: "Bangladesh" },
    slots: [
      { id: "bg", kind: "color", answer: "green", label: { id: "Warna Latar", en: "Background" }, badgeX: 74, badgeY: 54 },
      { id: "symbol", kind: "symbol", answer: "red_circle", label: { id: "Simbol Tengah", en: "Center Symbol" }, badgeX: 180, badgeY: 120 },
    ],
  },
  {
    iso2: "SG",
    continentSlug: "asia",
    tier: 2,
    layout: "h2_canton_symbol",
    fallbackName: { id: "Singapura", en: "Singapore" },
    slots: [
      { id: "top", kind: "color", answer: "red", label: { id: "Bagian Atas", en: "Top Half" }, badgeX: 250, badgeY: 60 },
      { id: "bottom", kind: "color", answer: "white", label: { id: "Bagian Bawah", en: "Bottom Half" }, badgeX: 180, badgeY: 180 },
      { id: "symbol", kind: "symbol", answer: "crescent_stars", label: { id: "Simbol Kiri Atas", en: "Top-Left Symbol" }, badgeX: 90, badgeY: 60 },
    ],
  },
  {
    iso2: "TH",
    continentSlug: "asia",
    tier: 2,
    layout: "h5_thai",
    fallbackName: { id: "Thailand", en: "Thailand" },
    slots: [
      { id: "outer", kind: "color", answer: "red", label: { id: "Garis Atas & Bawah", en: "Top & Bottom Stripes" }, badgeX: 180, badgeY: 22 },
      { id: "inner", kind: "color", answer: "white", label: { id: "Garis Dalam", en: "Inner Stripes" }, badgeX: 180, badgeY: 60 },
      { id: "center", kind: "color", answer: "blue", label: { id: "Garis Tengah Lebar", en: "Wide Center Band" }, badgeX: 180, badgeY: 120 },
    ],
  },

  // ===================== EUROPE (8) =====================
  {
    iso2: "PL",
    continentSlug: "europe",
    tier: 1,
    layout: "h2",
    fallbackName: { id: "Polandia", en: "Poland" },
    slots: [
      { id: "top", kind: "color", answer: "white", label: { id: "Bagian Atas", en: "Top Half" }, badgeX: 180, badgeY: 60 },
      { id: "bottom", kind: "color", answer: "red", label: { id: "Bagian Bawah", en: "Bottom Half" }, badgeX: 180, badgeY: 180 },
    ],
  },
  {
    iso2: "UA",
    continentSlug: "europe",
    tier: 1,
    layout: "h2",
    fallbackName: { id: "Ukraina", en: "Ukraine" },
    slots: [
      { id: "top", kind: "color", answer: "sky", label: { id: "Bagian Atas", en: "Top Half" }, badgeX: 180, badgeY: 60 },
      { id: "bottom", kind: "color", answer: "yellow", label: { id: "Bagian Bawah", en: "Bottom Half" }, badgeX: 180, badgeY: 180 },
    ],
  },
  {
    iso2: "CH",
    continentSlug: "europe",
    tier: 1,
    layout: "field_symbol",
    fallbackName: { id: "Swiss", en: "Switzerland" },
    slots: [
      { id: "bg", kind: "color", answer: "red", label: { id: "Warna Latar", en: "Background" }, badgeX: 74, badgeY: 54 },
      { id: "symbol", kind: "symbol", answer: "white_cross", label: { id: "Simbol Tengah", en: "Center Symbol" }, badgeX: 180, badgeY: 120 },
    ],
  },
  {
    iso2: "SE",
    continentSlug: "europe",
    tier: 1,
    layout: "nordic_cross",
    fallbackName: { id: "Swedia", en: "Sweden" },
    slots: [
      { id: "bg", kind: "color", answer: "blue", label: { id: "Warna Latar", en: "Background" }, badgeX: 270, badgeY: 54 },
      { id: "cross", kind: "color", answer: "yellow", label: { id: "Garis Salib", en: "Nordic Cross" }, badgeX: 126, badgeY: 120 },
    ],
  },
  {
    iso2: "FR",
    continentSlug: "europe",
    tier: 2,
    layout: "v3",
    fallbackName: { id: "Prancis", en: "France" },
    slots: [
      { id: "left", kind: "color", answer: "blue", label: { id: "Bagian Kiri", en: "Left Stripe" }, badgeX: 60, badgeY: 120 },
      { id: "center", kind: "color", answer: "white", label: { id: "Bagian Tengah", en: "Center Stripe" }, badgeX: 180, badgeY: 120 },
      { id: "right", kind: "color", answer: "red", label: { id: "Bagian Kanan", en: "Right Stripe" }, badgeX: 300, badgeY: 120 },
    ],
  },
  {
    iso2: "IT",
    continentSlug: "europe",
    tier: 2,
    layout: "v3",
    fallbackName: { id: "Italia", en: "Italy" },
    slots: [
      { id: "left", kind: "color", answer: "green", label: { id: "Bagian Kiri", en: "Left Stripe" }, badgeX: 60, badgeY: 120 },
      { id: "center", kind: "color", answer: "white", label: { id: "Bagian Tengah", en: "Center Stripe" }, badgeX: 180, badgeY: 120 },
      { id: "right", kind: "color", answer: "red", label: { id: "Bagian Kanan", en: "Right Stripe" }, badgeX: 300, badgeY: 120 },
    ],
  },
  {
    iso2: "DE",
    continentSlug: "europe",
    tier: 2,
    layout: "h3",
    fallbackName: { id: "Jerman", en: "Germany" },
    slots: [
      { id: "top", kind: "color", answer: "black", label: { id: "Garis Atas", en: "Top Stripe" }, badgeX: 180, badgeY: 40 },
      { id: "middle", kind: "color", answer: "red", label: { id: "Garis Tengah", en: "Middle Stripe" }, badgeX: 180, badgeY: 120 },
      { id: "bottom", kind: "color", answer: "yellow", label: { id: "Garis Bawah", en: "Bottom Stripe" }, badgeX: 180, badgeY: 200 },
    ],
  },
  {
    iso2: "NL",
    continentSlug: "europe",
    tier: 2,
    layout: "h3",
    fallbackName: { id: "Belanda", en: "Netherlands" },
    slots: [
      { id: "top", kind: "color", answer: "red", label: { id: "Garis Atas", en: "Top Stripe" }, badgeX: 180, badgeY: 40 },
      { id: "middle", kind: "color", answer: "white", label: { id: "Garis Tengah", en: "Middle Stripe" }, badgeX: 180, badgeY: 120 },
      { id: "bottom", kind: "color", answer: "blue", label: { id: "Garis Bawah", en: "Bottom Stripe" }, badgeX: 180, badgeY: 200 },
    ],
  },

  // ===================== NORTH AMERICA (4) =====================
  {
    iso2: "CA",
    continentSlug: "north-america",
    tier: 1,
    layout: "v3_center_symbol",
    fallbackName: { id: "Kanada", en: "Canada" },
    slots: [
      { id: "left", kind: "color", answer: "red", label: { id: "Sisi Kiri", en: "Left Stripe" }, badgeX: 50, badgeY: 120 },
      { id: "center", kind: "color", answer: "white", label: { id: "Latar Tengah", en: "Center Band" }, badgeX: 180, badgeY: 44 },
      { id: "right", kind: "color", answer: "red", label: { id: "Sisi Kanan", en: "Right Stripe" }, badgeX: 310, badgeY: 120 },
      { id: "symbol", kind: "symbol", answer: "maple_leaf", label: { id: "Simbol Tengah", en: "Center Symbol" }, badgeX: 180, badgeY: 132 },
    ],
  },
  {
    iso2: "MX",
    continentSlug: "north-america",
    tier: 2,
    layout: "v3_center_symbol",
    fallbackName: { id: "Meksiko", en: "Mexico" },
    slots: [
      { id: "left", kind: "color", answer: "green", label: { id: "Bagian Kiri", en: "Left Stripe" }, badgeX: 55, badgeY: 120 },
      { id: "center", kind: "color", answer: "white", label: { id: "Bagian Tengah", en: "Center Band" }, badgeX: 180, badgeY: 44 },
      { id: "right", kind: "color", answer: "red", label: { id: "Bagian Kanan", en: "Right Stripe" }, badgeX: 305, badgeY: 120 },
      { id: "symbol", kind: "symbol", answer: "eagle_emblem", label: { id: "Simbol Tengah", en: "Center Emblem" }, badgeX: 180, badgeY: 132 },
    ],
  },
  {
    iso2: "BS",
    continentSlug: "north-america",
    tier: 1,
    layout: "triangle_h3",
    fallbackName: { id: "Bahama", en: "Bahamas" },
    slots: [
      { id: "outer", kind: "color", answer: "sky", label: { id: "Garis Atas & Bawah", en: "Top & Bottom" }, badgeX: 255, badgeY: 40 },
      { id: "middle", kind: "color", answer: "yellow", label: { id: "Garis Tengah", en: "Middle Stripe" }, badgeX: 255, badgeY: 120 },
      { id: "triangle", kind: "color", answer: "black", label: { id: "Segitiga Kiri", en: "Left Triangle" }, badgeX: 60, badgeY: 120 },
    ],
  },
  {
    iso2: "CU",
    continentSlug: "north-america",
    tier: 2,
    layout: "triangle_stripes_symbol",
    fallbackName: { id: "Kuba", en: "Cuba" },
    slots: [
      { id: "stripes", kind: "color", answer: "blue", label: { id: "Garis Bendera", en: "Flag Stripes" }, badgeX: 260, badgeY: 72 },
      { id: "triangle", kind: "color", answer: "red", label: { id: "Segitiga Kiri", en: "Left Triangle" }, badgeX: 108, badgeY: 120 },
      { id: "symbol", kind: "symbol", answer: "white_star", label: { id: "Simbol Segitiga", en: "Triangle Symbol" }, badgeX: 54, badgeY: 120 },
    ],
  },

  // ===================== SOUTH AMERICA (4) =====================
  {
    iso2: "BR",
    continentSlug: "south-america",
    tier: 1,
    layout: "brazil",
    fallbackName: { id: "Brasil", en: "Brazil" },
    slots: [
      { id: "bg", kind: "color", answer: "green", label: { id: "Warna Latar", en: "Background" }, badgeX: 62, badgeY: 46 },
      { id: "diamond", kind: "color", answer: "yellow", label: { id: "Belah Ketupat", en: "Center Diamond" }, badgeX: 280, badgeY: 120 },
      { id: "symbol", kind: "symbol", answer: "brazil_globe", label: { id: "Simbol Tengah", en: "Center Globe" }, badgeX: 180, badgeY: 120 },
    ],
  },
  {
    iso2: "AR",
    continentSlug: "south-america",
    tier: 1,
    layout: "h3_center_symbol",
    fallbackName: { id: "Argentina", en: "Argentina" },
    slots: [
      { id: "top", kind: "color", answer: "sky", label: { id: "Garis Atas", en: "Top Stripe" }, badgeX: 180, badgeY: 40 },
      { id: "middle", kind: "color", answer: "white", label: { id: "Garis Tengah", en: "Middle Stripe" }, badgeX: 80, badgeY: 120 },
      { id: "bottom", kind: "color", answer: "sky", label: { id: "Garis Bawah", en: "Bottom Stripe" }, badgeX: 180, badgeY: 200 },
      { id: "symbol", kind: "symbol", answer: "sun_emblem", label: { id: "Simbol Tengah", en: "Center Sun" }, badgeX: 180, badgeY: 120 },
    ],
  },
  {
    iso2: "CO",
    continentSlug: "south-america",
    tier: 2,
    layout: "h3_wide_top",
    fallbackName: { id: "Kolombia", en: "Colombia" },
    slots: [
      { id: "top", kind: "color", answer: "yellow", label: { id: "Bagian Atas Lebar", en: "Wide Top Band" }, badgeX: 180, badgeY: 60 },
      { id: "middle", kind: "color", answer: "blue", label: { id: "Garis Tengah", en: "Middle Stripe" }, badgeX: 180, badgeY: 150 },
      { id: "bottom", kind: "color", answer: "red", label: { id: "Garis Bawah", en: "Bottom Stripe" }, badgeX: 180, badgeY: 210 },
    ],
  },
  {
    iso2: "PE",
    continentSlug: "south-america",
    tier: 1,
    layout: "v3",
    fallbackName: { id: "Peru", en: "Peru" },
    slots: [
      { id: "left", kind: "color", answer: "red", label: { id: "Bagian Kiri", en: "Left Stripe" }, badgeX: 60, badgeY: 120 },
      { id: "center", kind: "color", answer: "white", label: { id: "Bagian Tengah", en: "Center Stripe" }, badgeX: 180, badgeY: 120 },
      { id: "right", kind: "color", answer: "red", label: { id: "Bagian Kanan", en: "Right Stripe" }, badgeX: 300, badgeY: 120 },
    ],
  },

  // ===================== AFRICA (5) =====================
  {
    iso2: "SO",
    continentSlug: "africa",
    tier: 1,
    layout: "field_symbol",
    fallbackName: { id: "Somalia", en: "Somalia" },
    slots: [
      { id: "bg", kind: "color", answer: "sky", label: { id: "Warna Latar", en: "Background" }, badgeX: 74, badgeY: 54 },
      { id: "symbol", kind: "symbol", answer: "white_star", label: { id: "Simbol Tengah", en: "Center Star" }, badgeX: 180, badgeY: 120 },
    ],
  },
  {
    iso2: "NG",
    continentSlug: "africa",
    tier: 1,
    layout: "v3",
    fallbackName: { id: "Nigeria", en: "Nigeria" },
    slots: [
      { id: "left", kind: "color", answer: "green", label: { id: "Bagian Kiri", en: "Left Stripe" }, badgeX: 60, badgeY: 120 },
      { id: "center", kind: "color", answer: "white", label: { id: "Bagian Tengah", en: "Center Stripe" }, badgeX: 180, badgeY: 120 },
      { id: "right", kind: "color", answer: "green", label: { id: "Bagian Kanan", en: "Right Stripe" }, badgeX: 300, badgeY: 120 },
    ],
  },
  {
    iso2: "ML",
    continentSlug: "africa",
    tier: 2,
    layout: "v3",
    fallbackName: { id: "Mali", en: "Mali" },
    slots: [
      { id: "left", kind: "color", answer: "green", label: { id: "Bagian Kiri", en: "Left Stripe" }, badgeX: 60, badgeY: 120 },
      { id: "center", kind: "color", answer: "yellow", label: { id: "Bagian Tengah", en: "Center Stripe" }, badgeX: 180, badgeY: 120 },
      { id: "right", kind: "color", answer: "red", label: { id: "Bagian Kanan", en: "Right Stripe" }, badgeX: 300, badgeY: 120 },
    ],
  },
  {
    iso2: "GH",
    continentSlug: "africa",
    tier: 2,
    layout: "h3_center_symbol",
    fallbackName: { id: "Ghana", en: "Ghana" },
    slots: [
      { id: "top", kind: "color", answer: "red", label: { id: "Garis Atas", en: "Top Stripe" }, badgeX: 180, badgeY: 40 },
      { id: "middle", kind: "color", answer: "yellow", label: { id: "Garis Tengah", en: "Middle Stripe" }, badgeX: 80, badgeY: 120 },
      { id: "bottom", kind: "color", answer: "green", label: { id: "Garis Bawah", en: "Bottom Stripe" }, badgeX: 180, badgeY: 200 },
      { id: "symbol", kind: "symbol", answer: "black_star", label: { id: "Simbol Tengah", en: "Center Star" }, badgeX: 180, badgeY: 120 },
    ],
  },
  {
    iso2: "EG",
    continentSlug: "africa",
    tier: 2,
    layout: "h3_center_symbol",
    fallbackName: { id: "Mesir", en: "Egypt" },
    slots: [
      { id: "top", kind: "color", answer: "red", label: { id: "Garis Atas", en: "Top Stripe" }, badgeX: 180, badgeY: 40 },
      { id: "middle", kind: "color", answer: "white", label: { id: "Garis Tengah", en: "Middle Stripe" }, badgeX: 80, badgeY: 120 },
      { id: "bottom", kind: "color", answer: "black", label: { id: "Garis Bawah", en: "Bottom Stripe" }, badgeX: 180, badgeY: 200 },
      { id: "symbol", kind: "symbol", answer: "eagle_emblem", label: { id: "Simbol Tengah", en: "Center Emblem" }, badgeX: 180, badgeY: 120 },
    ],
  },

  // ===================== OCEANIA (3) =====================
  {
    iso2: "PW",
    continentSlug: "oceania",
    tier: 1,
    layout: "field_symbol",
    fallbackName: { id: "Palau", en: "Palau" },
    slots: [
      { id: "bg", kind: "color", answer: "sky", label: { id: "Warna Latar", en: "Background" }, badgeX: 270, badgeY: 54 },
      { id: "symbol", kind: "symbol", answer: "yellow_circle", label: { id: "Simbol Bulan", en: "Moon Symbol" }, badgeX: 162, badgeY: 120 },
    ],
  },
  {
    iso2: "TO",
    continentSlug: "oceania",
    tier: 1,
    layout: "canton_cross",
    fallbackName: { id: "Tonga", en: "Tonga" },
    slots: [
      { id: "bg", kind: "color", answer: "red", label: { id: "Warna Latar", en: "Background" }, badgeX: 245, badgeY: 140 },
      { id: "canton", kind: "color", answer: "white", label: { id: "Kotak Kiri Atas", en: "Top-Left Box" }, badgeX: 145, badgeY: 32 },
      { id: "symbol", kind: "symbol", answer: "red_cross", label: { id: "Simbol Palang", en: "Cross Symbol" }, badgeX: 84, badgeY: 60 },
    ],
  },
  {
    iso2: "NR",
    continentSlug: "oceania",
    tier: 2,
    layout: "band_star",
    fallbackName: { id: "Nauru", en: "Nauru" },
    slots: [
      { id: "bg", kind: "color", answer: "blue", label: { id: "Warna Latar", en: "Background" }, badgeX: 250, badgeY: 56 },
      { id: "band", kind: "color", answer: "yellow", label: { id: "Garis Tengah", en: "Center Band" }, badgeX: 180, badgeY: 120 },
      { id: "symbol", kind: "symbol", answer: "white_star", label: { id: "Bintang Kiri Bawah", en: "Bottom-Left Star" }, badgeX: 88, badgeY: 180 },
    ],
  },
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Selects a balanced session of flags to build:
 * - Age 3–4: 3 flags, prioritizing tier-1 (2–3 simple slots)
 * - Age 5–7: 4 flags, mixing tier-1 & tier-2 (with rich symbols)
 * Prioritizes flags the child has already explored when available.
 */
export function selectBuilderSessionFlags(
  continentSlug: string | null,
  exploredIso2: Set<string>,
  ageGroup: AgeGroup
): FlagBlueprint[] {
  const candidates = continentSlug
    ? FLAG_BLUEPRINTS.filter((b) => b.continentSlug === continentSlug)
    : FLAG_BLUEPRINTS;

  const targetCount = Math.min(ageGroup === "3-4" ? 3 : 4, candidates.length);
  const explored = candidates.filter((b) => exploredIso2.has(b.iso2));
  const unexplored = candidates.filter((b) => !exploredIso2.has(b.iso2));

  const prioritizeTier = (list: FlagBlueprint[]) => {
    if (ageGroup === "3-4") {
      return [
        ...shuffle(list.filter((b) => b.tier === 1)),
        ...shuffle(list.filter((b) => b.tier === 2)),
      ];
    }
    return shuffle(list);
  };

  const ordered = [...prioritizeTier(explored), ...prioritizeTier(unexplored)];
  const picked = ordered.slice(0, targetCount);
  // Keep tier-1 earlier so the child starts with an instant confidence win
  return picked.sort((a, b) => a.tier - b.tier);
}

/**
 * Builds tactile palette choices (4 options for age 3–4, 5 options for age 5–7)
 * guaranteeing the correct answer plus visually distinct distractors.
 */
export function buildPaletteForSlot(
  slot: FlagBlueprintSlot,
  ageGroup: AgeGroup
): Array<BuilderColorId | BuilderSymbolId> {
  const optionCount = ageGroup === "3-4" ? 4 : 5;

  if (slot.kind === "color") {
    const allColors = Object.keys(BUILDER_COLORS) as BuilderColorId[];
    const answer = slot.answer as BuilderColorId;
    const distractors = shuffle(allColors.filter((c) => c !== answer)).slice(
      0,
      optionCount - 1
    );
    return shuffle([answer, ...distractors]);
  }

  const allSymbols = Object.keys(BUILDER_SYMBOLS) as BuilderSymbolId[];
  const answer = slot.answer as BuilderSymbolId;
  const distractors = shuffle(allSymbols.filter((s) => s !== answer)).slice(
    0,
    Math.min(optionCount - 1, 3)
  );
  return shuffle([answer, ...distractors]);
}
