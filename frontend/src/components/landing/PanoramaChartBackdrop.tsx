"use client";

import type { MutableRefObject } from "react";

const VIEW_W = 4000;
const VIEW_H = 720;

// Realistic multi-phase market curve across the 4 stations (400vw):
// consolidation -> pullback -> breakout impulse -> volatility retest -> institutional uptrend.
const PRICE_POINTS: [number, number][] = [
  [0, 560],
  [75, 548],
  [150, 558],
  [225, 530],
  [300, 542],
  [380, 504],
  [440, 514],
  [500, 468], // Pin 0: Station 01 (Markt)
  [580, 482],
  [670, 498],
  [760, 474],
  [845, 488],
  [930, 466],
  [1015, 496],
  [1100, 484],
  [1190, 456],
  [1265, 468],
  [1355, 422],
  [1435, 392],
  [1520, 358], // Pin 1: Station 02 (Scoring)
  [1610, 384],
  [1705, 372],
  [1795, 396],
  [1885, 356],
  [1975, 338],
  [2065, 354],
  [2155, 318],
  [2245, 346],
  [2335, 326],
  [2420, 304],
  [2500, 286], // Pin 2: Station 03 (News)
  [2590, 312],
  [2680, 298],
  [2770, 320],
  [2860, 288],
  [2950, 272],
  [3040, 284],
  [3130, 256],
  [3220, 264],
  [3310, 236],
  [3395, 242],
  [3480, 212], // Pin 3: Station 04 (Start / Watchlist)
  [3585, 224],
  [3690, 198],
  [3800, 206],
  [3900, 188],
  [4000, 182],
];

// Gentle moving-average companion trace derived from the same market structure
const SMA_POINTS: [number, number][] = PRICE_POINTS.map(([x], idx, arr) => {
  const start = Math.max(0, idx - 3);
  const end = Math.min(arr.length - 1, idx + 1);
  let sum = 0;
  let count = 0;
  for (let i = start; i <= end; i += 1) {
    sum += arr[i][1];
    count += 1;
  }
  return [x, Math.round(sum / count) + 18];
});

const PRICE_LINE_PATH = `M ${PRICE_POINTS.map(([x, y]) => `${x},${y}`).join(" L ")}`;
const PRICE_AREA_PATH = `${PRICE_LINE_PATH} L ${VIEW_W},${VIEW_H} L 0,${VIEW_H} Z`;
const SMA_LINE_PATH = `M ${SMA_POINTS.map(([x, y]) => `${x},${y}`).join(" L ")}`;

const GRID_Y = [140, 250, 360, 470, 580];
const SESSION_X = Array.from({ length: 15 }, (_, i) => (i + 1) * 250);

const SIGNAL_PINS = [
  { index: 0, x: 500, y: 468 },
  { index: 1, x: 1520, y: 358 },
  { index: 2, x: 2500, y: 286 },
  { index: 3, x: 3480, y: 212 },
] as const;

interface PanoramaChartBackdropProps {
  pinRefs: MutableRefObject<(HTMLDivElement | null)[]>;
  daxLabel: string;
  newsLabel: string;
  watchlistLabel: string;
}

/**
 * Full-width continuous financial line/area chart that travels 1:1 with the 400vw desktop track.
 * Uses pure SVG paths and HTML pin overlays (no blur filters, no SVG text distortion).
 */
export function PanoramaChartBackdrop({
  pinRefs,
  daxLabel,
  newsLabel,
  watchlistLabel,
}: PanoramaChartBackdropProps) {
  const pinTexts = [daxLabel, "Strong Buy · 84", newsLabel, watchlistLabel];

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 hidden overflow-hidden lg:block"
    >
      <svg
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        preserveAspectRatio="none"
        className="h-full w-full text-brand"
      >
        <defs>
          <linearGradient id="mp-panorama-area" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.14" />
            <stop offset="52%" stopColor="currentColor" stopOpacity="0.045" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
          </linearGradient>
        </defs>

        {/* Horizontal price gridlines */}
        {GRID_Y.map((y) => (
          <line
            key={y}
            x1={0}
            y1={y}
            x2={VIEW_W}
            y2={y}
            stroke="currentColor"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            className="text-slate-900/[0.06] dark:text-white/[0.06]"
          />
        ))}

        {/* Vertical session dividers & bottom axis ticks */}
        {SESSION_X.map((x) => (
          <g key={x}>
            <line
              x1={x}
              y1={64}
              x2={x}
              y2={VIEW_H - 36}
              stroke="currentColor"
              strokeWidth={1}
              strokeDasharray="2 8"
              vectorEffect="non-scaling-stroke"
              className="text-slate-900/[0.045] dark:text-white/[0.045]"
            />
            <line
              x1={x}
              y1={VIEW_H - 42}
              x2={x}
              y2={VIEW_H - 32}
              stroke="currentColor"
              strokeWidth={1}
              vectorEffect="non-scaling-stroke"
              className="text-slate-900/[0.14] dark:text-white/[0.14]"
            />
          </g>
        ))}

        {/* Soft area fill under price curve */}
        <path d={PRICE_AREA_PATH} fill="url(#mp-panorama-area)" />

        {/* Secondary dashed SMA companion line */}
        <path
          d={SMA_LINE_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.2}
          strokeOpacity={0.28}
          strokeDasharray="5 6"
          vectorEffect="non-scaling-stroke"
        />

        {/* Subtle outer stroke halo for depth without CSS blur */}
        <path
          d={PRICE_LINE_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth={5.5}
          strokeOpacity={0.11}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        {/* Primary institutional price line */}
        <path
          d={PRICE_LINE_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* Non-distorted HTML signal & order markers positioned directly on the curve */}
      {SIGNAL_PINS.map((pin) => (
        <div
          key={pin.index}
          ref={(el) => {
            pinRefs.current[pin.index] = el;
          }}
          data-pin-active={pin.index === 0 ? "true" : "false"}
          style={{
            left: `${(pin.x / VIEW_W) * 100}%`,
            top: `${(pin.y / VIEW_H) * 100}%`,
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 scale-95 opacity-55 transition-[opacity,transform] duration-300 data-[pin-active=true]:scale-100 data-[pin-active=true]:opacity-100"
        >
          <div className="relative flex flex-col items-center">
            <span className="absolute -top-9 whitespace-nowrap rounded-md border border-slate-900/[0.1] bg-white/90 px-2 py-0.5 font-mono text-[11px] font-semibold text-ink shadow-xs tabular-nums dark:border-white/[0.12] dark:bg-[#11161C]/90">
              {pinTexts[pin.index]}
            </span>
            <span className="block h-2.5 w-2.5 rounded-full bg-brand ring-4 ring-canvas" />
            <span className="h-24 w-px bg-gradient-to-b from-brand/45 to-transparent" />
          </div>
        </div>
      ))}
    </div>
  );
}

/** Lightweight upward micro-chart accent shown on mobile (< 1024px) station headers. */
export function MobileMiniChartAccent({ id }: { id: string }) {
  const gradId = `mp-mob-chart-${id}`;
  return (
    <svg
      viewBox="0 0 220 36"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="h-8 w-full text-brand lg:hidden"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />
          <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        d="M 0,28 L 28,24 L 52,27 L 80,19 L 106,21 L 134,13 L 164,16 L 194,8 L 220,6 L 220,36 L 0,36 Z"
        fill={`url(#${gradId})`}
      />
      <path
        d="M 0,28 L 28,24 L 52,27 L 80,19 L 106,21 L 134,13 L 164,16 L 194,8 L 220,6"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
