import { feature } from "topojson-client";
import type { Topology, GeometryCollection } from "topojson-specification";
import type { FlagDetail } from "@/types/api";

/**
 * Complete ISO2 -> ISO-3166-1 numeric ID lookup for world-atlas/countries-50m.json
 * (194 of 195 UN countries have real Natural Earth 50m vector borders;
 * tiny atoll TV gets a cute stylized 3D tropical island fallback).
 */
const ISO2_TO_NUMERIC: Record<string, string> = {
  ID: "360", JP: "392", KR: "410", SG: "702", MY: "458", CN: "156", IN: "356",
  TH: "764", VN: "704", PH: "608", SA: "682", TR: "792", AE: "784", QA: "634",
  PS: "275", PK: "586", BD: "050", LK: "144", NP: "524", BT: "064", BN: "096",
  KH: "116", LA: "418", MM: "104", TL: "626", IR: "364", IQ: "368", JO: "400",
  KW: "414", OM: "512", BH: "048", LB: "422", SY: "760", YE: "887", IL: "376",
  KZ: "398", UZ: "860", TM: "795", KG: "417", TJ: "762", AF: "004", MN: "496",
  KP: "408", MV: "462", AZ: "031", AM: "051", GE: "268", CY: "196", GB: "826",
  FR: "250", IT: "380", DE: "276", CH: "756", NL: "528", ES: "724", PT: "620",
  SE: "752", GR: "300", BE: "056", AT: "040", PL: "616", IE: "372", DK: "208",
  NO: "578", FI: "246", IS: "352", RU: "643", UA: "804", CZ: "203", HU: "348",
  RO: "642", HR: "191", VA: "336", MC: "492", LU: "442", SK: "703", SI: "705",
  BG: "100", RS: "688", BA: "070", AL: "008", MK: "807", ME: "499", EE: "233",
  LV: "428", LT: "440", BY: "112", MD: "498", MT: "470", AD: "020", LI: "438",
  SM: "674", US: "840", CA: "124", MX: "484", CU: "192", JM: "388", CR: "188",
  PA: "591", GT: "320", HN: "340", SV: "222", NI: "558", BZ: "084", DO: "214",
  HT: "332", BS: "044", BB: "052", TT: "780", AG: "028", DM: "212", GD: "308",
  KN: "659", LC: "662", VC: "670", BR: "076", AR: "032", CO: "170", PE: "604",
  CL: "152", UY: "858", EC: "218", VE: "862", BO: "068", PY: "600", GY: "328",
  SR: "740", EG: "818", ZA: "710", MA: "504", KE: "404", NG: "566", GH: "288",
  ET: "231", TZ: "834", DZ: "012", TN: "788", SN: "686", CM: "120", CI: "384",
  UG: "800", RW: "646", MG: "450", MU: "480", SC: "690", BW: "072", NA: "516",
  ZW: "716", ZM: "894", AO: "024", MZ: "508", MW: "454", LY: "434", SD: "729",
  SS: "728", SO: "706", DJ: "262", ER: "232", CD: "180", CG: "178", GA: "266",
  GQ: "226", ML: "466", GN: "324", BF: "854", NE: "562", TD: "148", BJ: "204",
  TG: "768", LR: "430", SL: "694", GM: "270", GW: "624", CV: "132", MR: "478",
  CF: "140", BI: "108", KM: "174", ST: "678", LS: "426", SZ: "748", AU: "036",
  NZ: "554", PG: "598", FJ: "242", WS: "882", TO: "776", VU: "548", SB: "090",
  PW: "585", FM: "583", KI: "296", MH: "584", NR: "520",
};

export interface Country3DGeometry {
  /** Real country SVG path strings in 800x540 space */
  countryPaths: string[];
  /** Surrounding neighbor landmasses in the same 800x540 camera frame */
  neighborPaths: string[];
  /** Glowing capital/country pin anchor in 800x540 space */
  pinX: number;
  pinY: number;
  /** Whether real Natural Earth borders were rendered (vs stylized micro-island) */
  isRealBorder: boolean;
}

type Ring = [number, number][];
type PolygonCoords = Ring[];

interface SimpleFeature {
  id: string;
  polygons: PolygonCoords[];
}

let cachedFeatures: SimpleFeature[] | null = null;

async function loadWorldFeatures(): Promise<SimpleFeature[]> {
  if (cachedFeatures) return cachedFeatures;
  const mod = await import("world-atlas/countries-50m.json");
  const topo = (mod.default ?? mod) as unknown as Topology<{
    countries: GeometryCollection;
  }>;
  const fc = feature(topo, topo.objects.countries);

  const out: SimpleFeature[] = [];
  for (const f of fc.features) {
    const id = String(f.id ?? "");
    const geom = f.geometry;
    if (!geom) continue;
    let polygons: PolygonCoords[] = [];
    if (geom.type === "Polygon") {
      polygons = [geom.coordinates as PolygonCoords];
    } else if (geom.type === "MultiPolygon") {
      polygons = geom.coordinates as PolygonCoords[];
    }
    if (polygons.length > 0) {
      out.push({ id, polygons });
    }
  }
  cachedFeatures = out;
  return out;
}

function polygonBounds(poly: PolygonCoords, shiftNegLng: boolean) {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const ring of poly) {
    for (const [rawLng, lat] of ring) {
      const lng = shiftNegLng && rawLng < 0 ? rawLng + 360 : rawLng;
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    }
  }
  const areaApprox = (maxLng - minLng) * (maxLat - minLat);
  return {
    minLng,
    maxLng,
    minLat,
    maxLat,
    cx: (minLng + maxLng) / 2,
    cy: (minLat + maxLat) / 2,
    areaApprox,
  };
}

function chooseShiftMode(polygons: PolygonCoords[]): boolean {
  let rawMin = Infinity;
  let rawMax = -Infinity;
  let shiftMin = Infinity;
  let shiftMax = -Infinity;

  for (const poly of polygons) {
    for (const ring of poly) {
      for (const [lng] of ring) {
        if (lng < rawMin) rawMin = lng;
        if (lng > rawMax) rawMax = lng;
        const sl = lng < 0 ? lng + 360 : lng;
        if (sl < shiftMin) shiftMin = sl;
        if (sl > shiftMax) shiftMax = sl;
      }
    }
  }
  return shiftMax - shiftMin < rawMax - rawMin;
}

function ringsToSvgPath(
  polygons: PolygonCoords[],
  project: (lng: number, lat: number) => [number, number],
  shiftNegLng: boolean
): string[] {
  const paths: string[] = [];
  for (const poly of polygons) {
    const parts: string[] = [];
    for (const ring of poly) {
      if (ring.length < 3) continue;
      let d = "";
      for (let i = 0; i < ring.length; i++) {
        const rawLng = ring[i][0];
        const lat = ring[i][1];
        const lng = shiftNegLng && rawLng < 0 ? rawLng + 360 : rawLng;
        const [x, y] = project(lng, lat);
        d += i === 0 ? `M${x.toFixed(1)} ${y.toFixed(1)}` : `L${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      d += "Z";
      parts.push(d);
    }
    if (parts.length > 0) {
      paths.push(parts.join(" "));
    }
  }
  return paths;
}

const FALLBACK_MICRO_ISLAND =
  "M 275 268 C 295 190, 395 150, 488 178 C 562 200, 590 278, 550 342 C 508 408, 392 426, 318 386 C 264 358, 256 312, 275 268 Z";

export async function buildCountry3DGeometry(
  flag: FlagDetail
): Promise<Country3DGeometry> {
  const features = await loadWorldFeatures();
  const numericId = ISO2_TO_NUMERIC[flag.iso2.toUpperCase()];
  const target = numericId ? features.find((f) => f.id === numericId) : undefined;

  if (!target || target.polygons.length === 0) {
    return {
      countryPaths: [FALLBACK_MICRO_ISLAND],
      neighborPaths: [],
      pinX: 418,
      pinY: 280,
      isRealBorder: false,
    };
  }

  const shiftNegLng = chooseShiftMode(target.polygons);
  const polyInfos = target.polygons.map((poly) => ({
    poly,
    b: polygonBounds(poly, shiftNegLng),
  }));

  // Anchor homeland cluster around the polygon closest to flag's map_lat/map_lng (or largest polygon)
  const targetLng =
    shiftNegLng && flag.map_lng < 0 ? flag.map_lng + 360 : flag.map_lng;
  const targetLat = flag.map_lat;

  const sortedByArea = [...polyInfos].sort((a, b) => b.b.areaApprox - a.b.areaApprox);
  const anchor =
    polyInfos.find(
      (p) =>
        targetLng >= p.b.minLng - 4 &&
        targetLng <= p.b.maxLng + 4 &&
        targetLat >= p.b.minLat - 4 &&
        targetLat <= p.b.maxLat + 4
    ) || sortedByArea[0];

  // Keep homeland cluster polygons (prevents distant overseas territories like French Guiana
  // from shrinking France or distant Pacific atolls from shrinking US/Netherlands).
  const radiusDeg = flag.iso2 === "RU" ? 130 : flag.iso2 === "ID" ? 36 : flag.iso2 === "US" ? 38 : 26;
  const homeland = polyInfos.filter((p) => {
    const dist = Math.hypot(p.b.cx - anchor.b.cx, p.b.cy - anchor.b.cy);
    return dist <= radiusDeg;
  });
  const activePolys = homeland.length > 0 ? homeland : polyInfos;

  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const { b } of activePolys) {
    if (b.minLng < minLng) minLng = b.minLng;
    if (b.maxLng > maxLng) maxLng = b.maxLng;
    if (b.minLat < minLat) minLat = b.minLat;
    if (b.maxLat > maxLat) maxLat = b.maxLat;
  }

  // Ensure minimum zoom span so tiny countries (Monaco, Vatican, Singapore) frame gracefully with context
  const midLat = (minLat + maxLat) / 2;
  const midLng = (minLng + maxLng) / 2;
  const cosLat = Math.max(0.28, Math.cos((midLat * Math.PI) / 180));

  const rawLngSpan = Math.max(maxLng - minLng, 0.45);
  const rawLatSpan = Math.max(maxLat - minLat, 0.35);

  const W = 800;
  const H = 540;
  const padX = 95;
  const padY = 78;
  const usableW = W - padX * 2;
  const usableH = H - padY * 2;

  const effectiveLngSpan = rawLngSpan * cosLat;
  const scale = Math.min(usableW / effectiveLngSpan, usableH / rawLatSpan);

  const project = (lng: number, lat: number): [number, number] => {
    const x = W / 2 + (lng - midLng) * cosLat * scale;
    const y = H / 2 - (lat - midLat) * scale;
    return [x, y];
  };

  const countryPaths = ringsToSvgPath(
    activePolys.map((p) => p.poly),
    project,
    shiftNegLng
  );

  // Compute visible geographic window to draw muted neighboring countries for geographic context
  const halfLngView = (W / 2) / (cosLat * scale) + 4;
  const halfLatView = (H / 2) / scale + 4;
  const viewMinLng = midLng - halfLngView;
  const viewMaxLng = midLng + halfLngView;
  const viewMinLat = midLat - halfLatView;
  const viewMaxLat = midLat + halfLatView;

  const neighborPaths: string[] = [];
  for (const other of features) {
    if (other.id === target.id) continue;
    const visiblePolys: PolygonCoords[] = [];
    for (const poly of other.polygons) {
      const b = polygonBounds(poly, shiftNegLng);
      // Skip antimeridian-spanning artifacts for neighbor background
      if (b.maxLng - b.minLng > 180) continue;
      if (
        b.maxLng >= viewMinLng &&
        b.minLng <= viewMaxLng &&
        b.maxLat >= viewMinLat &&
        b.minLat <= viewMaxLat
      ) {
        visiblePolys.push(poly);
      }
    }
    if (visiblePolys.length > 0) {
      neighborPaths.push(...ringsToSvgPath(visiblePolys, project, shiftNegLng));
    }
  }

  // Place glowing capital/country pin nicely inside the homeland
  const [rawPinX, rawPinY] = project(targetLng, targetLat);
  const pinInBounds =
    rawPinX >= 110 && rawPinX <= W - 110 && rawPinY >= 95 && rawPinY <= H - 95;
  const [anchorX, anchorY] = project(anchor.b.cx, anchor.b.cy);
  const pinX = pinInBounds ? rawPinX : anchorX;
  const pinY = pinInBounds ? rawPinY : anchorY;

  return {
    countryPaths,
    neighborPaths,
    pinX: Math.min(Math.max(pinX, 110), W - 110),
    pinY: Math.min(Math.max(pinY, 95), H - 95),
    isRealBorder: true,
  };
}
