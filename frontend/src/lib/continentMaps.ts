import type { FlagDetail } from "@/types/api";

export interface SubregionMapStyle {
  id: string;
  /** Vivid distinct border color separating each subregion */
  border: string;
  /** Soft storybook fill tint for the landmass top face */
  fill: string;
  /** Deeper shade for the 3D extruded cliff/slab underneath */
  side: string;
  /** Pill/badge text accent color */
  badgeBg: string;
  /** Stylized 3D storybook landmass SVG paths in 1000x560 canvas space */
  paths: string[];
  /** Geographic label anchor in 1000x560 space */
  labelPos: { x: number; y: number };
  /** Geographic bounding box in 1000x560 space where country pins should sit */
  pinBox: { minX: number; maxX: number; minY: number; maxY: number };
}

export interface ContinentMapConfig {
  slug: string;
  /** Geographic projection bounds [minLng, maxLng, minLat, maxLat] */
  geoBounds: {
    minLng: number;
    maxLng: number;
    minLat: number;
    maxLat: number;
    wrapPacific?: boolean;
  };
  subregions: SubregionMapStyle[];
}

export const CONTINENT_MAPS: Record<string, ContinentMapConfig> = {
  asia: {
    slug: "asia",
    geoBounds: { minLng: 28, maxLng: 146, minLat: -11, maxLat: 52 },
    subregions: [
      {
        id: "asia-middle-east",
        border: "#F97316", // Coral Orange
        fill: "#FFEDD5",
        side: "#C2410C",
        badgeBg: "#EA580C",
        paths: [
          // Anatolia, Levant & Arabian Peninsula
          "M 70 175 C 95 152, 165 150, 215 162 C 255 170, 295 190, 312 225 C 325 252, 318 292, 295 316 C 268 345, 218 368, 178 360 C 145 352, 128 318, 114 282 C 98 242, 58 205, 70 175 Z",
        ],
        labelPos: { x: 192, y: 258 },
        pinBox: { minX: 78, maxX: 308, minY: 162, maxY: 356 },
      },
      {
        id: "asia-central",
        border: "#EAB308", // Golden Yellow
        fill: "#FEF9C3",
        side: "#A16207",
        badgeBg: "#CA8A04",
        paths: [
          // Caucasus & Central Asian Steppes
          "M 230 142 C 272 95, 368 74, 468 82 C 530 88, 578 115, 584 152 C 590 185, 548 212, 488 215 C 415 218, 338 208, 282 194 C 242 184, 214 162, 230 142 Z",
        ],
        labelPos: { x: 416, y: 146 },
        pinBox: { minX: 245, maxX: 565, minY: 92, maxY: 205 },
      },
      {
        id: "asia-south",
        border: "#8B5CF6", // Vivid Purple
        fill: "#EDE9FE",
        side: "#6D28D9",
        badgeBg: "#7C3AED",
        paths: [
          // Indian Subcontinent + Himalayan arc
          "M 326 218 C 385 206, 472 214, 535 232 C 578 245, 594 278, 574 316 C 550 362, 512 428, 474 446 C 440 462, 408 424, 384 378 C 356 325, 304 252, 326 218 Z",
          // Sri Lanka
          "M 492 452 C 504 448, 514 462, 506 476 C 498 486, 484 476, 486 462 Z",
          // Maldives dots
          "M 426 468 C 434 464, 442 474, 434 482 C 426 486, 420 476, 426 468 Z",
        ],
        labelPos: { x: 462, y: 318 },
        pinBox: { minX: 345, maxX: 572, minY: 222, maxY: 465 },
      },
      {
        id: "asia-east",
        border: "#2563EB", // Bright Royal Blue
        fill: "#DBEAFE",
        side: "#1D4ED8",
        badgeBg: "#2563EB",
        paths: [
          // Mongolia, China & Korean Peninsula
          "M 578 96 C 648 70, 765 72, 838 112 C 878 134, 885 188, 864 238 C 842 288, 782 315, 712 312 C 648 310, 596 278, 582 225 C 570 178, 545 118, 578 96 Z",
          // Japan archipelago
          "M 896 146 C 918 136, 944 155, 942 186 C 940 218, 916 258, 888 268 C 870 274, 862 252, 876 226 C 890 200, 882 158, 896 146 Z",
        ],
        labelPos: { x: 745, y: 196 },
        pinBox: { minX: 595, maxX: 932, minY: 96, maxY: 292 },
      },
      {
        id: "asia-southeast",
        border: "#10B981", // Emerald Mint
        fill: "#D1FAE5",
        side: "#047857",
        badgeBg: "#059669",
        paths: [
          // Mainland SE Asia (Indochina + Malay Peninsula)
          "M 608 316 C 655 304, 728 316, 760 348 C 782 370, 770 412, 738 424 C 708 434, 676 416, 656 442 C 642 460, 624 446, 616 418 C 606 382, 585 334, 608 316 Z",
          // Philippines
          "M 806 346 C 828 338, 852 358, 854 390 C 856 418, 836 436, 816 426 C 798 416, 792 364, 806 346 Z",
          // Indonesia & Borneo Archipelago
          "M 612 468 C 668 456, 745 454, 804 468 C 864 480, 918 476, 932 500 C 942 518, 898 534, 834 532 C 756 530, 668 526, 616 508 C 594 500, 592 474, 612 468 Z",
        ],
        labelPos: { x: 746, y: 446 },
        pinBox: { minX: 604, maxX: 916, minY: 325, maxY: 518 },
      },
    ],
  },

  europe: {
    slug: "europe",
    geoBounds: { minLng: -20, maxLng: 48, minLat: 35, maxLat: 67 },
    subregions: [
      {
        id: "europe-north",
        border: "#06B6D4", // Cyan
        fill: "#CFFAFE",
        side: "#0E7490",
        badgeBg: "#0891B2",
        paths: [
          // Iceland
          "M 86 98 C 122 82, 172 90, 178 122 C 184 150, 146 168, 108 160 C 78 152, 68 114, 86 98 Z",
          // Scandinavia & Baltics
          "M 366 138 C 415 74, 535 54, 612 88 C 664 110, 678 175, 650 226 C 625 270, 562 284, 502 268 C 455 256, 422 282, 386 266 C 350 250, 336 182, 366 138 Z",
        ],
        labelPos: { x: 516, y: 162 },
        pinBox: { minX: 105, maxX: 646, minY: 82, maxY: 262 },
      },
      {
        id: "europe-west",
        border: "#2563EB", // Blue
        fill: "#DBEAFE",
        side: "#1D4ED8",
        badgeBg: "#2563EB",
        paths: [
          // British Isles
          "M 188 228 C 218 202, 268 214, 274 260 C 280 302, 248 332, 206 322 C 172 314, 166 254, 188 228 Z",
          // France, Benelux, Germany, Alpine
          "M 294 274 C 345 248, 446 246, 514 274 C 556 292, 562 346, 534 384 C 502 422, 412 426, 338 408 C 286 394, 266 308, 294 274 Z",
        ],
        labelPos: { x: 406, y: 332 },
        pinBox: { minX: 196, maxX: 540, minY: 235, maxY: 402 },
      },
      {
        id: "europe-south",
        border: "#F97316", // Coral Orange
        fill: "#FFEDD5",
        side: "#C2410C",
        badgeBg: "#EA580C",
        paths: [
          // Iberia, Italy & Balkan Mediterranean
          "M 182 412 C 228 386, 315 398, 355 432 C 392 464, 365 516, 302 522 C 232 528, 158 504, 152 462 C 148 436, 162 422, 182 412 Z",
          // Italy & Balkans
          "M 392 418 C 462 396, 578 398, 636 436 C 674 462, 668 514, 614 526 C 546 540, 456 528, 404 494 C 374 474, 364 432, 392 418 Z",
        ],
        labelPos: { x: 452, y: 468 },
        pinBox: { minX: 185, maxX: 646, minY: 412, maxY: 518 },
      },
      {
        id: "europe-east",
        border: "#8B5CF6", // Vivid Purple
        fill: "#EDE9FE",
        side: "#6D28D9",
        badgeBg: "#7C3AED",
        paths: [
          // Eastern Europe & European Russia
          "M 564 252 C 632 184, 785 135, 892 178 C 948 202, 956 308, 916 378 C 874 448, 742 466, 646 434 C 584 412, 542 325, 564 252 Z",
        ],
        labelPos: { x: 752, y: 312 },
        pinBox: { minX: 576, maxX: 912, minY: 185, maxY: 425 },
      },
    ],
  },

  "north-america": {
    slug: "north-america",
    geoBounds: { minLng: -125, maxLng: -56, minLat: 7, maxLat: 62 },
    subregions: [
      {
        id: "north-america-north",
        border: "#2563EB", // Royal Blue
        fill: "#DBEAFE",
        side: "#1D4ED8",
        badgeBg: "#2563EB",
        paths: [
          // Canada, USA & Mexico landmass
          "M 118 112 C 195 54, 425 46, 588 86 C 662 104, 678 182, 628 242 C 574 306, 484 328, 422 362 C 362 394, 294 374, 232 318 C 165 256, 76 164, 118 112 Z",
        ],
        labelPos: { x: 378, y: 204 },
        pinBox: { minX: 165, maxX: 585, minY: 96, maxY: 345 },
      },
      {
        id: "north-america-central",
        border: "#10B981", // Emerald
        fill: "#D1FAE5",
        side: "#047857",
        badgeBg: "#059669",
        paths: [
          // Central American Isthmus
          "M 342 382 C 388 366, 456 382, 502 426 C 538 460, 565 496, 548 522 C 526 544, 466 528, 412 496 C 360 464, 314 406, 342 382 Z",
        ],
        labelPos: { x: 446, y: 454 },
        pinBox: { minX: 356, maxX: 538, minY: 386, maxY: 516 },
      },
      {
        id: "north-america-caribbean",
        border: "#F97316", // Coral Orange
        fill: "#FFEDD5",
        side: "#C2410C",
        badgeBg: "#EA580C",
        paths: [
          // Greater & Lesser Antilles Island Arc
          "M 578 332 C 646 298, 768 308, 848 352 C 906 384, 922 448, 886 488 C 846 530, 738 526, 654 484 C 584 448, 536 364, 578 332 Z",
        ],
        labelPos: { x: 742, y: 408 },
        pinBox: { minX: 586, maxX: 896, minY: 325, maxY: 498 },
      },
    ],
  },

  "south-america": {
    slug: "south-america",
    geoBounds: { minLng: -83, maxLng: -34, minLat: -48, maxLat: 13 },
    subregions: [
      {
        id: "south-america-north",
        border: "#10B981", // Amazon Green
        fill: "#D1FAE5",
        side: "#047857",
        badgeBg: "#059669",
        paths: [
          // Northern South America & Amazon Basin (Brazil, Colombia, Venezuela, Guianas)
          "M 278 118 C 355 56, 546 58, 692 126 C 778 166, 804 248, 742 308 C 678 368, 538 372, 424 336 C 318 302, 224 186, 278 118 Z",
        ],
        labelPos: { x: 525, y: 205 },
        pinBox: { minX: 295, maxX: 745, minY: 96, maxY: 325 },
      },
      {
        id: "south-america-andes",
        border: "#8B5CF6", // Andes Violet
        fill: "#EDE9FE",
        side: "#6D28D9",
        badgeBg: "#7C3AED",
        paths: [
          // Andes & Southern Cone (Peru, Bolivia, Chile, Argentina, Paraguay, Uruguay)
          "M 294 294 C 368 292, 488 326, 588 358 C 632 374, 628 438, 572 482 C 516 524, 434 544, 386 522 C 338 498, 286 418, 276 346 C 272 316, 276 296, 294 294 Z",
        ],
        labelPos: { x: 454, y: 422 },
        pinBox: { minX: 298, maxX: 602, minY: 316, maxY: 514 },
      },
    ],
  },

  africa: {
    slug: "africa",
    geoBounds: { minLng: -25, maxLng: 58, minLat: -35, maxLat: 37 },
    subregions: [
      {
        id: "africa-north",
        border: "#F59E0B", // Desert Gold
        fill: "#FEF3C7",
        side: "#B45309",
        badgeBg: "#D97706",
        paths: [
          // Sahara & Mediterranean North Africa
          "M 226 98 C 325 54, 548 56, 672 98 C 722 116, 734 172, 692 204 C 636 244, 436 242, 274 214 C 216 204, 186 126, 226 98 Z",
        ],
        labelPos: { x: 468, y: 146 },
        pinBox: { minX: 242, maxX: 695, minY: 82, maxY: 212 },
      },
      {
        id: "africa-west",
        border: "#F97316", // Sunset Coral
        fill: "#FFEDD5",
        side: "#C2410C",
        badgeBg: "#EA580C",
        paths: [
          // West African Coast & Cape Verde
          "M 118 228 C 175 198, 318 206, 396 232 C 436 246, 444 304, 412 342 C 374 384, 248 394, 168 358 C 110 332, 86 254, 118 228 Z",
        ],
        labelPos: { x: 268, y: 296 },
        pinBox: { minX: 118, maxX: 416, minY: 218, maxY: 368 },
      },
      {
        id: "africa-central",
        border: "#10B981", // Rainforest Mint
        fill: "#D1FAE5",
        side: "#047857",
        badgeBg: "#059669",
        paths: [
          // Congo Basin & Central Africa
          "M 418 242 C 478 224, 578 232, 616 276 C 646 312, 636 382, 594 408 C 546 436, 456 426, 422 384 C 394 348, 386 258, 418 242 Z",
        ],
        labelPos: { x: 518, y: 326 },
        pinBox: { minX: 418, maxX: 618, minY: 246, maxY: 404 },
      },
      {
        id: "africa-east",
        border: "#2563EB", // Rift Valley Blue
        fill: "#DBEAFE",
        side: "#1D4ED8",
        badgeBg: "#2563EB",
        paths: [
          // Horn of Africa & East Africa
          "M 628 214 C 692 198, 796 218, 846 274 C 878 310, 862 396, 804 432 C 742 468, 668 456, 634 408 C 606 368, 596 238, 628 214 Z",
          // Madagascar
          "M 846 426 C 868 416, 892 438, 888 478 C 884 514, 858 532, 838 518 C 820 504, 826 440, 846 426 Z",
        ],
        labelPos: { x: 742, y: 336 },
        pinBox: { minX: 626, maxX: 882, minY: 222, maxY: 506 },
      },
      {
        id: "africa-south",
        border: "#8B5CF6", // Cape Violet
        fill: "#EDE9FE",
        side: "#6D28D9",
        badgeBg: "#7C3AED",
        paths: [
          // Southern Africa
          "M 454 426 C 522 406, 636 414, 682 454 C 712 480, 696 524, 638 536 C 566 550, 488 540, 452 504 C 428 480, 424 438, 454 426 Z",
        ],
        labelPos: { x: 568, y: 482 },
        pinBox: { minX: 458, maxX: 682, minY: 428, maxY: 528 },
      },
    ],
  },

  oceania: {
    slug: "oceania",
    geoBounds: {
      minLng: 112,
      maxLng: 205,
      minLat: -45,
      maxLat: 12,
      wrapPacific: true,
    },
    subregions: [
      {
        id: "oceania-australasia",
        border: "#F97316", // Outback Coral
        fill: "#FFEDD5",
        side: "#C2410C",
        badgeBg: "#EA580C",
        paths: [
          // Australia
          "M 112 292 C 165 244, 304 238, 384 282 C 438 312, 444 406, 396 456 C 344 508, 212 512, 138 468 C 82 434, 72 336, 112 292 Z",
          // New Zealand
          "M 512 436 C 546 412, 588 432, 584 476 C 580 516, 536 536, 502 518 C 476 504, 482 456, 512 436 Z",
        ],
        labelPos: { x: 288, y: 382 },
        pinBox: { minX: 145, maxX: 558, minY: 288, maxY: 505 },
      },
      {
        id: "oceania-melanesia",
        border: "#10B981", // Island Mint
        fill: "#D1FAE5",
        side: "#047857",
        badgeBg: "#059669",
        paths: [
          // Papua New Guinea, Solomon Islands, Vanuatu, Fiji arc
          "M 316 168 C 386 144, 526 162, 608 214 C 658 246, 668 308, 626 336 C 574 370, 448 342, 356 286 C 296 250, 276 186, 316 168 Z",
        ],
        labelPos: { x: 486, y: 248 },
        pinBox: { minX: 332, maxX: 636, minY: 175, maxY: 325 },
      },
      {
        id: "oceania-poly-micro",
        border: "#2563EB", // Pacific Blue
        fill: "#DBEAFE",
        side: "#1D4ED8",
        badgeBg: "#2563EB",
        paths: [
          // Micronesia & Polynesia Pacific Island Triangle
          "M 578 88 C 668 62, 826 84, 896 154 C 948 206, 944 332, 882 384 C 818 438, 704 422, 654 348 C 612 284, 522 122, 578 88 Z",
        ],
        labelPos: { x: 778, y: 238 },
        pinBox: { minX: 598, maxX: 906, minY: 102, maxY: 388 },
      },
    ],
  },
};

export interface PositionedPin {
  flag: FlagDetail;
  x: number;
  y: number;
}

/**
 * Projects each country inside a subregion to its geographic position inside `pinBox`,
 * then applies gentle deterministic repulsion so pins never pile up on top of each other.
 */
export function computeSubregionPins(
  flags: FlagDetail[],
  subregion: SubregionMapStyle,
  continent: ContinentMapConfig
): PositionedPin[] {
  if (flags.length === 0) return [];

  const { pinBox } = subregion;
  const wrap = Boolean(continent.geoBounds.wrapPacific);

  const normLng = (lng: number) => {
    if (wrap && lng < 0) return lng + 360;
    if (continent.slug === "europe") return Math.min(Math.max(lng, -20), 48);
    return lng;
  };

  const lngs = flags.map((f) => normLng(f.map_lng));
  const lats = flags.map((f) => f.map_lat);

  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);

  const lngSpan = Math.max(maxLng - minLng, 4);
  const latSpan = Math.max(maxLat - minLat, 3);

  const padX = 24;
  const padY = 22;
  const bx0 = pinBox.minX + padX;
  const bx1 = pinBox.maxX - padX;
  const by0 = pinBox.minY + padY;
  const by1 = pinBox.maxY - padY;

  const pins: PositionedPin[] = flags.map((flag, i) => {
    const nl = normLng(flag.map_lng);
    const rx = flags.length === 1 ? 0.5 : (nl - minLng) / lngSpan;
    const ry = flags.length === 1 ? 0.5 : 1 - (flag.map_lat - minLat) / latSpan;
    // Tiny deterministic tie-breaker jitter so identical coordinates separate cleanly
    const jx = ((i % 3) - 1) * 4;
    const jy = (Math.floor(i / 3) % 2 === 0 ? -1 : 1) * 3;
    return {
      flag,
      x: bx0 + rx * Math.max(bx1 - bx0, 40) + jx,
      y: by0 + ry * Math.max(by1 - by0, 40) + jy,
    };
  });

  // Gentle iterative collision spread so every flag pin is clearly visible & clickable
  const minDist = flags.length > 12 ? 56 : flags.length > 8 ? 64 : 74;
  for (let iter = 0; iter < 28; iter++) {
    for (let i = 0; i < pins.length; i++) {
      for (let j = i + 1; j < pins.length; j++) {
        const dx = pins[j].x - pins[i].x;
        const dy = pins[j].y - pins[i].y;
        const dist = Math.hypot(dx, dy) || 0.1;
        if (dist < minDist) {
          const push = (minDist - dist) * 0.52;
          const ux = dx / dist;
          const uy = dy / dist;
          pins[i].x -= ux * push;
          pins[i].y -= uy * push;
          pins[j].x += ux * push;
          pins[j].y += uy * push;
        }
      }
      // Keep pins neatly inside the visible map canvas with safe margins
      pins[i].x = Math.min(Math.max(pins[i].x, Math.max(55, pinBox.minX - 18)), Math.min(945, pinBox.maxX + 18));
      pins[i].y = Math.min(Math.max(pins[i].y, Math.max(58, pinBox.minY - 14)), Math.min(505, pinBox.maxY + 14));
    }
  }

  return pins;
}
