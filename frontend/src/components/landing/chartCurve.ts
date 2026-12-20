export const VIEWBOX_WIDTH = 5000;
export const VIEWBOX_HEIGHT = 1000;

export interface CurvePoint {
  x: number;
  y: number;
}

export interface StationNode {
  index: number;
  x: number;
  y: number;
  progressStop: number;
  leftPct: string;
  topPct: string;
  shortLabel: string;
  ariaLabel: string;
}

// Strictly monotonic in x so binary search sampling is exact and O(log n).
const CONTROL_POINTS: CurvePoint[] = [
  // Station 0 (0..1000): calm opening base along bottom edge
  { x: 0, y: 835 },
  { x: 260, y: 815 },
  { x: 420, y: 825 },
  { x: 580, y: 795 }, // Node 0 resting head
  { x: 820, y: 780 },
  { x: 1000, y: 765 },
  // Station 1 (1000..2000): gentle uptrend with minor pullback
  { x: 1220, y: 755 },
  { x: 1500, y: 735 }, // Node 1
  { x: 1760, y: 748 },
  { x: 2000, y: 705 },
  // Station 2 (2000..3000): decisive scoring breakout
  { x: 2200, y: 665 },
  { x: 2440, y: 585 }, // Node 2
  { x: 2720, y: 515 },
  { x: 3000, y: 468 },
  // Station 3 (3000..4000): elevated consolidation plateau
  { x: 3240, y: 458 },
  { x: 3500, y: 450 }, // Node 3
  { x: 3760, y: 462 },
  { x: 4000, y: 415 },
  // Station 4 (4000..5000): summit surge & gentle deceleration
  { x: 4240, y: 320 },
  { x: 4500, y: 235 }, // Node 4 Summit
  { x: 4780, y: 224 },
  { x: 5000, y: 228 },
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

function buildSampledCurve(points: CurvePoint[], segmentsPerSpan = 16): CurvePoint[] {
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
      const clampedX = Math.max(prevX, Math.min(VIEWBOX_WIDTH, x));
      samples.push({
        x: Math.round(clampedX * 10) / 10,
        y: Math.round(Math.max(80, Math.min(VIEWBOX_HEIGHT - 20, y)) * 10) / 10,
      });
    }
  }

  samples.push({ ...points[lastIdx] });
  return samples;
}

export const CURVE_SAMPLES: CurvePoint[] = buildSampledCurve(CONTROL_POINTS, 16);

export const CURVE_PATH: string = CURVE_SAMPLES.map((pt, idx) =>
  idx === 0 ? `M ${pt.x},${pt.y}` : `L ${pt.x},${pt.y}`
).join(" ");

export const AREA_PATH: string = `${CURVE_PATH} L ${VIEWBOX_WIDTH},${VIEWBOX_HEIGHT} L 0,${VIEWBOX_HEIGHT} Z`;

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

const RAW_NODES: {
  index: number;
  x: number;
  progressStop: number;
  shortLabel: string;
  ariaLabel: string;
}[] = [
  {
    index: 0,
    x: 580,
    progressStop: 0,
    shortLabel: "00 · Einstieg",
    ariaLabel: "Zu Station 0: Einstieg",
  },
  {
    index: 1,
    x: 1500,
    progressStop: 0.25,
    shortLabel: "01 · Markt",
    ariaLabel: "Zu Station 1: Live-Markt-Überblick",
  },
  {
    index: 2,
    x: 2440,
    progressStop: 0.5,
    shortLabel: "02 · Scoring",
    ariaLabel: "Zu Station 2: Transparentes Scoring",
  },
  {
    index: 3,
    x: 3500,
    progressStop: 0.75,
    shortLabel: "03 · News",
    ariaLabel: "Zu Station 3: Kuratiertes News-Sentiment",
  },
  {
    index: 4,
    x: 4500,
    progressStop: 1,
    shortLabel: "04 · Start",
    ariaLabel: "Zu Station 4: Watchlist-Sync und Start",
  },
];

export const STATION_NODES: StationNode[] = RAW_NODES.map((node) => {
  const y = Math.round(sampleChartY(node.x) * 10) / 10;
  return {
    ...node,
    y,
    leftPct: `${(node.x / VIEWBOX_WIDTH) * 100}%`,
    topPct: `${(y / VIEWBOX_HEIGHT) * 100}%`,
  };
});

export const PRICE_GRID_LINES = [
  { y: 220, label: "+40 %" },
  { y: 375, label: "+30 %" },
  { y: 530, label: "+20 %" },
  { y: 685, label: "+10 %" },
  { y: 840, label: "+0 %" },
] as const;

export const TIME_GRID_LINES = [
  250, 500, 750, 1000, 1250, 1500, 1750, 2000, 2250, 2500, 2750, 3000, 3250,
  3500, 3750, 4000, 4250, 4500, 4750,
] as const;
