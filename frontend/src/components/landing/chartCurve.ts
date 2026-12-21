export const STAGE_WIDTH = 1440;
export const STAGE_HEIGHT = 760;

export interface CurvePoint {
  x: number;
  y: number;
}

export interface StageNode {
  index: number;
  x: number;
  y: number;
  progressStop: number;
  leftPct: string;
  topPct: string;
}

// Institutional multi-swing equity trajectory (strictly monotonic in x).
const PRICE_CONTROL_POINTS: CurvePoint[] = [
  { x: 0, y: 632 },
  { x: 64, y: 618 },
  { x: 140, y: 598 }, // Node 0: Opening Hero
  { x: 210, y: 612 },
  { x: 278, y: 568 },
  { x: 356, y: 544 },
  { x: 430, y: 526 }, // Node 1: Live Market Overview
  { x: 504, y: 548 },
  { x: 576, y: 492 },
  { x: 648, y: 454 },
  { x: 720, y: 422 }, // Node 2: Scoring Methodology
  { x: 794, y: 440 },
  { x: 866, y: 392 },
  { x: 938, y: 368 },
  { x: 1010, y: 344 }, // Node 3: Curated News Sentiment
  { x: 1086, y: 358 },
  { x: 1156, y: 294 },
  { x: 1228, y: 256 },
  { x: 1300, y: 218 }, // Node 4: Summit & Watchlist CTA
  { x: 1372, y: 204 },
  { x: 1440, y: 196 },
];

function catmullRom(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

function buildSampledCurve(points: CurvePoint[], segmentsPerSpan = 12): CurvePoint[] {
  const samples: CurvePoint[] = [];
  const lastIdx = points.length - 1;

  for (let i = 0; i < lastIdx; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(lastIdx, i + 2)];

    for (let s = 0; s < segmentsPerSpan; s++) {
      const t = s / segmentsPerSpan;
      const x = catmullRom(p0.x, p1.x, p2.x, p3.x, t);
      const y = catmullRom(p0.y, p1.y, p2.y, p3.y, t);
      const prevX = samples.length > 0 ? samples[samples.length - 1].x : -Infinity;
      const clampedX = Math.max(prevX, Math.min(STAGE_WIDTH, x));
      samples.push({
        x: Math.round(clampedX * 10) / 10,
        y: Math.round(Math.max(70, Math.min(STAGE_HEIGHT - 32, y)) * 10) / 10,
      });
    }
  }

  samples.push({ ...points[lastIdx] });
  return samples;
}

function buildEmaSeries(points: CurvePoint[], alpha = 0.08): CurvePoint[] {
  let ema = points[0].y;
  return points.map((pt) => {
    ema = ema + alpha * (pt.y - ema);
    return { x: pt.x, y: Math.round(ema * 10) / 10 };
  });
}

function toPathD(points: CurvePoint[]): string {
  return points
    .map((pt, idx) => (idx === 0 ? `M ${pt.x},${pt.y}` : `L ${pt.x},${pt.y}`))
    .join(" ");
}

export const CURVE_SAMPLES: CurvePoint[] = buildSampledCurve(PRICE_CONTROL_POINTS, 12);
export const EMA_SAMPLES: CurvePoint[] = buildEmaSeries(CURVE_SAMPLES, 0.075);

export const PRICE_CURVE_PATH: string = toPathD(CURVE_SAMPLES);
export const EMA_CURVE_PATH: string = toPathD(EMA_SAMPLES);
export const PRICE_AREA_PATH: string = `${PRICE_CURVE_PATH} L ${STAGE_WIDTH},${STAGE_HEIGHT} L 0,${STAGE_HEIGHT} Z`;

// Subtle institutional liquidity/orderflow band around the price curve.
const upperBand: CurvePoint[] = CURVE_SAMPLES.map((pt, idx) => {
  const pulse = 22 + Math.sin(idx * 0.14) * 7 + Math.cos(idx * 0.05) * 4;
  return { x: pt.x, y: Math.round(Math.max(36, pt.y - pulse) * 10) / 10 };
});
const lowerBand: CurvePoint[] = CURVE_SAMPLES.map((pt, idx) => {
  const pulse = 26 + Math.cos(idx * 0.13) * 8 + Math.sin(idx * 0.06) * 5;
  return { x: pt.x, y: Math.round(Math.min(STAGE_HEIGHT - 16, pt.y + pulse) * 10) / 10 };
});

export const LIQUIDITY_UPPER_PATH: string = toPathD(upperBand);
export const LIQUIDITY_BAND_PATH: string = `${LIQUIDITY_UPPER_PATH} ${[...lowerBand]
  .reverse()
  .map((pt) => `L ${pt.x},${pt.y}`)
  .join(" ")} Z`;

export function sampleChartY(targetX: number): number {
  if (targetX <= CURVE_SAMPLES[0].x) return CURVE_SAMPLES[0].y;
  const last = CURVE_SAMPLES[CURVE_SAMPLES.length - 1];
  if (targetX >= last.x) return last.y;

  let lo = 0;
  let hi = CURVE_SAMPLES.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (CURVE_SAMPLES[mid].x <= targetX) {
      lo = mid;
    } else {
      hi = mid;
    }
  }

  const a = CURVE_SAMPLES[lo];
  const b = CURVE_SAMPLES[hi];
  const span = b.x - a.x;
  if (span <= 0) return a.y;
  const frac = (targetX - a.x) / span;
  return a.y + (b.y - a.y) * frac;
}

const RAW_NODES: { index: number; x: number; progressStop: number }[] = [
  { index: 0, x: 140, progressStop: 0 },
  { index: 1, x: 430, progressStop: 0.25 },
  { index: 2, x: 720, progressStop: 0.5 },
  { index: 3, x: 1010, progressStop: 0.75 },
  { index: 4, x: 1300, progressStop: 1 },
];

export const STAGE_NODES: StageNode[] = RAW_NODES.map((node) => {
  const y = Math.round(sampleChartY(node.x) * 10) / 10;
  return {
    ...node,
    y,
    leftPct: `${(node.x / STAGE_WIDTH) * 100}%`,
    topPct: `${(y / STAGE_HEIGHT) * 100}%`,
  };
});

export const PRICE_TICKS = [
  { y: 185, label: "+25.5%" },
  { y: 335, label: "+17.0%" },
  { y: 485, label: "+8.5%" },
  { y: 635, label: "+0.0%" },
] as const;

export const TIME_TICKS = [140, 285, 430, 575, 720, 865, 1010, 1155, 1300] as const;
