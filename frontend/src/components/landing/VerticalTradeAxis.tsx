"use client";

import type { RefObject } from "react";

export const AXIS_VIEW_W = 112;
export const AXIS_VIEW_H = 1600;

// Organic vertical trading trajectory running down the central 112px corridor.
// Moves laterally with authentic impulses, pullbacks, and consolidations.
const AXIS_POINTS: [number, number][] = [
  [56, 0],
  [52, 48],
  [66, 98],
  [58, 148],
  [76, 198],
  [64, 248],
  [56, 300], // Station 01 anchor zone
  [40, 354],
  [48, 408],
  [30, 464],
  [44, 520],
  [62, 578],
  [54, 636],
  [78, 694],
  [68, 752],
  [56, 800], // Station 02 anchor zone
  [36, 856],
  [48, 912],
  [28, 968],
  [42, 1024],
  [68, 1080],
  [60, 1136],
  [82, 1192],
  [70, 1248],
  [56, 1300], // Station 03 anchor zone
  [42, 1352],
  [52, 1404],
  [36, 1456],
  [50, 1504],
  [64, 1548],
  [56, 1600], // Station 04 finish
];

export const VERTICAL_AXIS_PATH = `M ${AXIS_POINTS.map(([x, y]) => `${x},${y}`).join(" L ")}`;

const TICK_Y = Array.from({ length: 21 }, (_, i) => i * 80);

/** Returns the interpolated SVG X coordinate (0..AXIS_VIEW_W) for a vertical scroll progress (0..1). */
export function sampleVerticalAxisX(progress: number): number {
  const clamped = Math.max(0, Math.min(1, progress));
  const targetY = clamped * AXIS_VIEW_H;

  for (let i = 0; i < AXIS_POINTS.length - 1; i += 1) {
    const [x0, y0] = AXIS_POINTS[i];
    const [x1, y1] = AXIS_POINTS[i + 1];
    if (targetY >= y0 && targetY <= y1) {
      const span = y1 - y0 || 1;
      const t = (targetY - y0) / span;
      return x0 + (x1 - x0) * t;
    }
  }
  return AXIS_POINTS[AXIS_POINTS.length - 1][0];
}

interface VerticalTradeAxisProps {
  spineRef: RefObject<HTMLDivElement | null>;
  drawPathRef: RefObject<SVGPathElement | null>;
  beaconRef: RefObject<HTMLDivElement | null>;
}

/**
 * Dedicated 112px central desktop SVG trade spine driven purely by
 * GSAP ScrollTrigger strokeDashoffset + GPU translate3d beacon.
 */
export function VerticalTradeAxis({
  spineRef,
  drawPathRef,
  beaconRef,
}: VerticalTradeAxisProps) {
  return (
    <div
      ref={spineRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-y-0 left-1/2 z-0 hidden w-[112px] -translate-x-1/2 lg:block"
    >
      <svg
        viewBox={`0 0 ${AXIS_VIEW_W} ${AXIS_VIEW_H}`}
        preserveAspectRatio="none"
        className="h-full w-full text-brand"
      >
        <defs>
          <linearGradient id="mp-axis-glow" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />
            <stop offset="50%" stopColor="currentColor" stopOpacity="0.12" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.22" />
          </linearGradient>
        </defs>

        {/* Central hairline axis */}
        <line
          x1={AXIS_VIEW_W / 2}
          y1={0}
          x2={AXIS_VIEW_W / 2}
          y2={AXIS_VIEW_H}
          stroke="currentColor"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
          className="text-slate-900/[0.08] dark:text-white/[0.08]"
        />

        {/* Horizontal coordinate ticks */}
        {TICK_Y.map((y) => (
          <line
            key={y}
            x1={AXIS_VIEW_W / 2 - 10}
            y1={y}
            x2={AXIS_VIEW_W / 2 + 10}
            y2={y}
            stroke="currentColor"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
            className="text-slate-900/[0.11] dark:text-white/[0.11]"
          />
        ))}

        {/* Dashed ghost trajectory showing the full trade path ahead */}
        <path
          d={VERTICAL_AXIS_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth={1.2}
          strokeDasharray="3 7"
          strokeOpacity={0.25}
          vectorEffect="non-scaling-stroke"
        />

        {/* Subtle SVG-only backing ribbon for depth (no CSS filter blur) */}
        <path
          d={VERTICAL_AXIS_PATH}
          fill="none"
          stroke="url(#mp-axis-glow)"
          strokeWidth={7}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />

        {/* Live scroll-drawn Brand-Teal trade curve */}
        <path
          ref={drawPathRef}
          d={VERTICAL_AXIS_PATH}
          fill="none"
          stroke="currentColor"
          strokeWidth={2.4}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>

      {/* GPU-positioned glowing active-node beacon locked to exact path X/Y */}
      <div
        ref={beaconRef}
        style={{ transform: "translate3d(56px, 0px, 0)" }}
        className="absolute left-0 top-0 -ml-2 -mt-2 will-change-transform"
      >
        <span className="block h-4 w-4 rounded-full bg-brand/25 p-1">
          <span className="block h-2 w-2 rounded-full bg-brand ring-2 ring-canvas" />
        </span>
      </div>
    </div>
  );
}
