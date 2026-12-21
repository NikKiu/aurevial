import * as THREE from "three";

export const CORRIDOR_Z_START = 20;
export const CORRIDOR_Z_END = -90;
export const CAMERA_Z_START = 18;
export const CAMERA_Z_END = -68;
export const FLOOR_Y = -4.5;
export const PRICE_WALL_X = 4.8;

export const DESKTOP_CANDLE_COUNT = 60;
export const MOBILE_CANDLE_COUNT = 32;
export const DESKTOP_PARTICLE_COUNT = 180;
export const MOBILE_PARTICLE_COUNT = 80;

export interface OhlcCandle {
  index: number;
  z: number;
  x: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  bullish: boolean;
}

export interface NewsCurveMarker {
  id: string;
  language: "DE" | "EN" | "RU";
  sentiment: "positive" | "neutral" | "negative";
  z: number;
  position: THREE.Vector3;
}

export interface CurveLut {
  points: THREE.Vector3[];
  zValues: number[];
}

export interface FinancialCorridorData {
  desktopCandles: OhlcCandle[];
  mobileCandles: OhlcCandle[];
  mainCurve: THREE.CatmullRomCurve3;
  refCurve: THREE.CatmullRomCurve3;
  nvdaCurve: THREE.CatmullRomCurve3;
  sapCurve: THREE.CatmullRomCurve3;
  mainLut: CurveLut;
  newsMarkers: NewsCurveMarker[];
  desktopParticles: Float32Array;
  mobileParticles: Float32Array;
  desktopParticleKinds: Uint8Array;
  mobileParticleKinds: Uint8Array;
  priceTicks: { price: number; y: number; label: string }[];
}

export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function priceToY(price: number): number {
  // Maps illustrative index levels (~95..190) cleanly above the y=-4.5 floor with crisp vertical separation.
  return -2.45 + ((price - 95) / 95) * 9.0;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

// 60 deterministic close targets spanning 7 realistic market phases:
// 1. Initial consolidation (0..8)
// 2. Small upward movement (9..17)
// 3. Volatile correction (18..25)
// 4. Strong breakout (26..37)
// 5. Pullback / retest (38..43)
// 6. Trend continuation (44..52)
// 7. Final controlled movement (53..59)
const CLOSE_ANCHORS: readonly number[] = [
  104.2, 106.8, 104.1, 107.6, 105.0, 108.4, 105.8, 107.9, 106.5,
  109.6, 112.4, 110.2, 113.8, 116.5, 114.2, 118.9, 121.6, 123.8,
  119.5, 115.2, 119.4, 112.8, 116.9, 110.6, 114.1, 111.0,
  116.2, 121.0, 125.4, 122.8, 129.6, 135.4, 132.2, 139.8, 145.6, 150.2, 147.8, 154.6,
  150.2, 146.1, 149.4, 143.8, 145.6, 141.2,
  146.8, 152.0, 149.6, 156.8, 162.4, 160.1, 167.2, 173.0, 176.4,
  173.8, 177.9, 175.4, 179.2, 177.6, 181.0, 182.4,
];

function computeLateralSpineX(index: number, total: number): number {
  const t = index / Math.max(1, total - 1);
  // Controlled architectural lateral weave inside [-0.75, +0.95] clear of the left HUD safe-zone and x=+4.8 axis wall.
  if (t < 0.25) {
    return THREE.MathUtils.lerp(-0.25, 0.55, smoothstep(0, 0.25, t));
  }
  if (t < 0.5) {
    return THREE.MathUtils.lerp(0.55, -0.75, smoothstep(0.25, 0.5, t));
  }
  if (t < 0.78) {
    return THREE.MathUtils.lerp(-0.75, 0.95, smoothstep(0.5, 0.78, t));
  }
  return THREE.MathUtils.lerp(0.95, 0.15, smoothstep(0.78, 1.0, t));
}

function buildDesktopCandles(): OhlcCandle[] {
  const rng = mulberry32(20261221);
  const candles: OhlcCandle[] = [];
  const stepZ = 1.8; // 18.0 down to -88.2 (60 candles inside +20..-90)

  for (let i = 0; i < DESKTOP_CANDLE_COUNT; i++) {
    const z = Number((18.0 - i * stepZ).toFixed(3));
    const close = CLOSE_ANCHORS[i];
    const open = i === 0 ? 100.8 : CLOSE_ANCHORS[i - 1] + (rng() - 0.5) * 1.4;
    const isCorrection = i >= 18 && i <= 25;
    const isBreakout = i >= 26 && i <= 37;
    const isPullback = i >= 38 && i <= 43;
    const bodySpan = Math.abs(close - open);
    const wickScale = isCorrection ? 3.2 : isBreakout ? 2.1 : isPullback ? 2.4 : 1.75;

    const high = Math.max(open, close) + 1.1 + rng() * wickScale;
    const low = Math.min(open, close) - 1.1 - rng() * wickScale;
    const volumeBase = isBreakout
      ? 0.68
      : isCorrection
      ? 0.58
      : isPullback
      ? 0.44
      : i >= 44 && i <= 52
      ? 0.62
      : 0.3;
    const volume = THREE.MathUtils.clamp(
      volumeBase + Math.min(0.24, bodySpan * 0.04) + rng() * 0.16,
      0.22,
      1.0
    );

    candles.push({
      index: i,
      z,
      x: computeLateralSpineX(i, DESKTOP_CANDLE_COUNT),
      open,
      high,
      low,
      close,
      volume,
      bullish: close >= open,
    });
  }

  return candles;
}

function buildMobileCandles(source: OhlcCandle[]): OhlcCandle[] {
  const result: OhlcCandle[] = [];
  const count = MOBILE_CANDLE_COUNT;
  for (let i = 0; i < count; i++) {
    const startIdx = Math.floor((i * source.length) / count);
    const endIdx = Math.max(startIdx + 1, Math.floor(((i + 1) * source.length) / count));
    const slice = source.slice(startIdx, Math.min(source.length, endIdx));
    const first = slice[0];
    const last = slice[slice.length - 1];
    let high = -Infinity;
    let low = Infinity;
    let volSum = 0;
    let zSum = 0;
    let xSum = 0;
    for (const c of slice) {
      if (c.high > high) high = c.high;
      if (c.low < low) low = c.low;
      volSum += c.volume;
      zSum += c.z;
      xSum += c.x;
    }
    const open = first.open;
    const close = last.close;
    result.push({
      index: i,
      z: zSum / slice.length,
      x: xSum / slice.length,
      open,
      high,
      low,
      close,
      volume: volSum / slice.length,
      bullish: close >= open,
    });
  }
  return result;
}

function buildCurveLut(curve: THREE.CatmullRomCurve3, samples = 400): CurveLut {
  const points: THREE.Vector3[] = [];
  const zValues: number[] = [];
  for (let i = 0; i <= samples; i++) {
    const pt = curve.getPoint(i / samples);
    points.push(pt);
    // Enforce strictly non-increasing Z in case CatmullRom tension causes tiny overshoot.
    const z = i === 0 ? pt.z : Math.min(zValues[i - 1] - 1e-5, pt.z);
    zValues.push(z);
  }
  return { points, zValues };
}

export function sampleCurveAtZ(lut: CurveLut, targetZ: number, out: THREE.Vector3): THREE.Vector3 {
  const { points, zValues } = lut;
  const last = zValues.length - 1;
  if (targetZ >= zValues[0]) {
    return out.copy(points[0]);
  }
  if (targetZ <= zValues[last]) {
    return out.copy(points[last]);
  }

  // Binary search on descending zValues: find i such that zValues[i] >= targetZ >= zValues[i + 1]
  let lo = 0;
  let hi = last - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (zValues[mid] >= targetZ && targetZ >= zValues[mid + 1]) {
      const span = zValues[mid] - zValues[mid + 1] || 1;
      const alpha = THREE.MathUtils.clamp((zValues[mid] - targetZ) / span, 0, 1);
      return out.lerpVectors(points[mid], points[mid + 1], alpha);
    }
    if (zValues[mid] < targetZ) {
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  return out.copy(points[last]);
}

function buildParticles(
  count: number,
  seed: number,
  lut: CurveLut
): { positions: Float32Array; kinds: Uint8Array } {
  const rng = mulberry32(seed);
  const positions = new Float32Array(count * 3);
  const kinds = new Uint8Array(count);
  const scratch = new THREE.Vector3();

  for (let i = 0; i < count; i++) {
    const z = THREE.MathUtils.lerp(CORRIDOR_Z_START - 1, CORRIDOR_Z_END + 2, rng());
    sampleCurveAtZ(lut, z, scratch);

    // ~18% of bokeh seeds occupy the upper-left depth volume for soft parallax above the hero.
    if (i % 6 === 0) {
      positions[i * 3] = THREE.MathUtils.lerp(-10.5, -1.2, rng());
      positions[i * 3 + 1] = THREE.MathUtils.lerp(2.15, 6.8, rng());
      positions[i * 3 + 2] = THREE.MathUtils.lerp(-12, CORRIDOR_Z_END + 8, rng());
      kinds[i] = rng() > 0.45 ? 0 : 1;
      continue;
    }

    const corridorTight = i % 3 !== 0;
    const xSpread = corridorTight ? (rng() - 0.5) * 10.5 : (rng() - 0.5) * 18.0;
    const ySpread = corridorTight ? (rng() - 0.5) * 5.8 : (rng() - 0.5) * 9.5;
    positions[i * 3] = THREE.MathUtils.clamp(scratch.x + xSpread, -11.5, PRICE_WALL_X - 0.4);
    positions[i * 3 + 1] = THREE.MathUtils.clamp(scratch.y + ySpread, FLOOR_Y + 0.35, 7.2);
    positions[i * 3 + 2] = z;
    // 0 = primary accent (Gold / Navy), 1 = secondary accent (Blue / Antique Gold)
    kinds[i] = rng() > 0.38 ? 0 : 1;
  }

  return { positions, kinds };
}

let cachedData: FinancialCorridorData | null = null;

export function getFinancialCorridorData(): FinancialCorridorData {
  if (cachedData) return cachedData;

  const desktopCandles = buildDesktopCandles();
  const mobileCandles = buildMobileCandles(desktopCandles);

  // Main close-price trajectory aligned tightly beside the filigree candle bodies.
  const mainControlPoints: THREE.Vector3[] = [
    new THREE.Vector3(desktopCandles[0].x + 0.1, priceToY(desktopCandles[0].open - 0.4), CORRIDOR_Z_START),
    ...desktopCandles.map(
      (c) => new THREE.Vector3(c.x + 0.1, priceToY(c.close), c.z)
    ),
    new THREE.Vector3(
      desktopCandles[desktopCandles.length - 1].x + 0.1,
      priceToY(desktopCandles[desktopCandles.length - 1].close + 0.6),
      CORRIDOR_Z_END
    ),
  ];
  const mainCurve = new THREE.CatmullRomCurve3(mainControlPoints, false, "centripetal", 0.5);
  const mainLut = buildCurveLut(mainCurve, 400);

  // 7-period moving average reference curve.
  const refPoints: THREE.Vector3[] = [];
  for (let i = 0; i < desktopCandles.length; i++) {
    const start = Math.max(0, i - 6);
    let sum = 0;
    for (let j = start; j <= i; j++) sum += desktopCandles[j].close;
    const sma = sum / (i - start + 1);
    refPoints.push(new THREE.Vector3(desktopCandles[i].x - 0.05, priceToY(sma), desktopCandles[i].z));
  }
  refPoints.unshift(new THREE.Vector3(refPoints[0].x, refPoints[0].y, CORRIDOR_Z_START));
  refPoints.push(new THREE.Vector3(refPoints[refPoints.length - 1].x, refPoints[refPoints.length - 1].y, CORRIDOR_Z_END));
  const refCurve = new THREE.CatmullRomCurve3(refPoints, false, "centripetal", 0.5);

  // Station 04 comparison trajectories (z = -34 to z = -90) fanning cleanly in the right-hand vista.
  const nvdaPts: THREE.Vector3[] = [];
  const sapPts: THREE.Vector3[] = [];
  const compSteps = 22;
  const scratch = new THREE.Vector3();
  for (let i = 0; i <= compSteps; i++) {
    const t = i / compSteps;
    const z = THREE.MathUtils.lerp(-34, CORRIDOR_Z_END, t);
    sampleCurveAtZ(mainLut, z, scratch);
    const nvdaGain = 0.25 + smoothstep(0.0, 1.0, t) * 1.45 + (i === 9 ? -0.2 : i === 15 ? 0.16 : 0);
    const sapDrift = -0.18 + smoothstep(0.0, 1.0, t) * -0.95 + (i === 8 ? 0.12 : i === 14 ? -0.14 : 0);
    nvdaPts.push(new THREE.Vector3(scratch.x + THREE.MathUtils.lerp(0.12, -1.15, smoothstep(0, 0.85, t)), scratch.y + nvdaGain, z));
    sapPts.push(new THREE.Vector3(scratch.x + THREE.MathUtils.lerp(0.12, 1.25, smoothstep(0, 0.85, t)), scratch.y + sapDrift, z));
  }
  const nvdaCurve = new THREE.CatmullRomCurve3(nvdaPts, false, "centripetal", 0.5);
  const sapCurve = new THREE.CatmullRomCurve3(sapPts, false, "centripetal", 0.5);

  // Three news-to-chart markers anchored directly on the main curve for Station 03 (visible ahead around p=0.65..0.72).
  const markerSpecs: { id: string; language: "DE" | "EN" | "RU"; sentiment: "positive" | "neutral" | "negative"; z: number }[] = [
    { id: "news-de", language: "DE", sentiment: "positive", z: -51 },
    { id: "news-en", language: "EN", sentiment: "neutral", z: -57 },
    { id: "news-ru", language: "RU", sentiment: "negative", z: -63 },
  ];
  const newsMarkers: NewsCurveMarker[] = markerSpecs.map((spec) => ({
    ...spec,
    position: sampleCurveAtZ(mainLut, spec.z, new THREE.Vector3()).clone(),
  }));

  const desktopP = buildParticles(DESKTOP_PARTICLE_COUNT, 9137, mainLut);
  const mobileP = buildParticles(MOBILE_PARTICLE_COUNT, 4813, mainLut);

  const priceTicks = [
    { price: 100, y: priceToY(100), label: "100" },
    { price: 120, y: priceToY(120), label: "120" },
    { price: 140, y: priceToY(140), label: "140" },
    { price: 160, y: priceToY(160), label: "160" },
    { price: 180, y: priceToY(180), label: "180" },
  ];

  cachedData = {
    desktopCandles,
    mobileCandles,
    mainCurve,
    refCurve,
    nvdaCurve,
    sapCurve,
    mainLut,
    newsMarkers,
    desktopParticles: desktopP.positions,
    mobileParticles: mobileP.positions,
    desktopParticleKinds: desktopP.kinds,
    mobileParticleKinds: mobileP.kinds,
    priceTicks,
  };
  return cachedData;
}

const _curveHere = new THREE.Vector3();
const _curveAhead = new THREE.Vector3();

/**
 * Deterministic, strictly reversible camera pose derived from the actual financial price curve.
 * Positions the camera on the right (+X) looking slightly left-forward so the trajectory reads
 * clearly Left (foreground) -> Right (ascending into depth) while keeping the left 0–48% HUD safe-zone clear.
 */
export function computeCameraPose(
  progress: number,
  isMobile: boolean,
  reducedMotion: boolean,
  lut: CurveLut,
  posOut: THREE.Vector3,
  targetOut: THREE.Vector3
): void {
  if (reducedMotion) {
    // Fixed scenic Left -> Right overview leaving the left HUD safe-zone calm and readable.
    if (isMobile) {
      posOut.set(2.8, 4.6, -36.0);
      targetOut.set(-1.2, 1.8, -62.0);
    } else {
      posOut.set(5.2, 5.0, -34.0);
      targetOut.set(-4.8, 1.6, -64.0);
    }
    return;
  }

  const p = THREE.MathUtils.clamp(progress, 0, 1);
  const cameraZ = THREE.MathUtils.lerp(CAMERA_Z_START, CAMERA_Z_END, p);
  sampleCurveAtZ(lut, cameraZ, _curveHere);

  const lookAheadProgress = Math.min(1, p + 0.025);
  const lookAheadZ = THREE.MathUtils.lerp(CAMERA_Z_START, CAMERA_Z_END, lookAheadProgress) - 13.5;
  sampleCurveAtZ(lut, lookAheadZ, _curveAhead);

  // Smooth Station 01 vertical clearance (0.20–0.40) lifting the 3D chart above the 5 bottom index cards.
  const station1Lift = smoothstep(0.15, 0.24, p) * (1 - smoothstep(0.36, 0.45, p));

  // Final controlled overview reveal (0.80 -> 1.00) while camera Z still finishes strictly at -68.
  const revealT = smoothstep(0.8, 1.0, p);

  const offsetX = isMobile
    ? THREE.MathUtils.lerp(1.9, 2.55, revealT)
    : THREE.MathUtils.lerp(2.45, 3.05, revealT);
  const offsetY = isMobile
    ? THREE.MathUtils.lerp(1.55, 3.0, revealT) + station1Lift * 0.55
    : THREE.MathUtils.lerp(1.55, 3.05, revealT) + station1Lift * 1.25;

  const curveDriftX = (_curveAhead.x - _curveHere.x) * 0.12 * (1 - revealT);

  posOut.set(
    _curveHere.x + offsetX + curveDriftX,
    _curveHere.y + offsetY,
    cameraZ
  );

  if (isMobile) {
    targetOut.set(
      _curveAhead.x - THREE.MathUtils.lerp(1.25, 1.45, revealT),
      _curveAhead.y + THREE.MathUtils.lerp(-0.15, -0.45, revealT) - station1Lift * 1.15,
      lookAheadZ
    );
  } else {
    targetOut.set(
      _curveAhead.x - THREE.MathUtils.lerp(6.0, 5.8, revealT),
      _curveAhead.y + THREE.MathUtils.lerp(-0.35, -0.55, revealT) - station1Lift * 3.15,
      lookAheadZ
    );
  }
}
