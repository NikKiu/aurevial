"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";

import {
  EMA_CURVE_PATH,
  LIQUIDITY_BAND_PATH,
  LIQUIDITY_UPPER_PATH,
  PRICE_AREA_PATH,
  PRICE_CURVE_PATH,
  PRICE_TICKS,
  STAGE_HEIGHT,
  STAGE_NODES,
  STAGE_WIDTH,
  TIME_TICKS,
} from "./chartCurve";

interface MarketDepthStageProps {
  activeStation: number;
  reducedMotion: boolean;
  revealClipRef: React.RefObject<HTMLDivElement | null>;
  activeNodeRef: React.RefObject<HTMLDivElement | null>;
  dropLineRef: React.RefObject<HTMLDivElement | null>;
  bgParallaxRef: React.RefObject<HTMLDivElement | null>;
  chartParallaxRef: React.RefObject<HTMLDivElement | null>;
}

/**
 * Architectural 3-layer financial data stage:
 * 1. Perspective grid + volumetric ambient lighting (subtle pointer drift on desktop)
 * 2. Multi-layer price/EMA/liquidity curve scrubbed by GSAP ScrollTrigger (clip-path GPU reveal)
 * 3. Active data node + chapter milestone anchors
 */
export function MarketDepthStage({
  activeStation,
  reducedMotion,
  revealClipRef,
  activeNodeRef,
  dropLineRef,
  bgParallaxRef,
  chartParallaxRef,
}: MarketDepthStageProps) {
  const glowRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (reducedMotion || !glowRef.current) return undefined;
    const el = glowRef.current;

    const xTo = gsap.quickTo(el, "x", { duration: 1.2, ease: "power3.out" });
    const yTo = gsap.quickTo(el, "y", { duration: 1.2, ease: "power3.out" });

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      const nx = event.clientX / Math.max(1, window.innerWidth) - 0.5;
      const ny = event.clientY / Math.max(1, window.innerHeight) - 0.5;
      xTo(nx * 44);
      yTo(ny * 36);
    };

    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, [reducedMotion]);

  const initialClip = reducedMotion
    ? "inset(0 0% 0 0)"
    : `inset(0 ${(100 - (STAGE_NODES[0].x / STAGE_WIDTH) * 100).toFixed(3)}% 0 0)`;

  const initialNodeLeft = reducedMotion ? STAGE_NODES[4].leftPct : STAGE_NODES[0].leftPct;
  const initialNodeTop = reducedMotion ? STAGE_NODES[4].topPct : STAGE_NODES[0].topPct;

  return (
    <div aria-hidden="true" className="pointer-events-none relative h-full w-full overflow-hidden bg-canvas">
      {/* Layer 1: Atmospheric Background (slower parallax) */}
      <div
        ref={bgParallaxRef}
        className="absolute inset-0 will-change-transform"
      >
        {/* Perspective architectural data floor grid */}
        <div className="market-depth-grid absolute inset-x-0 bottom-0 h-[78%]" />

        {/* Soft volumetric emerald/mint (light) or obsidian rim-light (dark) */}
        <div
          ref={glowRef}
          className="absolute inset-0 will-change-transform"
        >
          <div className="absolute left-1/2 top-[18%] h-[36rem] w-[58rem] -translate-x-1/2 rounded-full bg-[radial-gradient(ellipse_at_center,rgba(5,150,105,0.11)_0%,rgba(20,184,166,0.04)_42%,transparent_72%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.16)_0%,rgba(15,118,110,0.07)_42%,transparent_72%)]" />
          <div className="absolute -left-24 bottom-[10%] h-[28rem] w-[36rem] rounded-full bg-[radial-gradient(ellipse_at_center,rgba(148,163,184,0.16)_0%,transparent_70%)] dark:bg-[radial-gradient(ellipse_at_center,rgba(45,212,191,0.08)_0%,transparent_70%)]" />
        </div>

        {/* Subtle CSP-safe inline SVG film grain */}
        <svg
          className="absolute inset-0 h-full w-full opacity-[0.025] mix-blend-overlay dark:opacity-[0.04]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <filter id="mp-depth-grain">
            <feTurbulence
              type="fractalNoise"
              baseFrequency="0.82"
              numOctaves="2"
              stitchTiles="stitch"
            />
            <feColorMatrix type="saturate" values="0" />
          </filter>
          <rect width="100%" height="100%" filter="url(#mp-depth-grain)" />
        </svg>
      </div>

      {/* Layer 2: Multi-layer price & orderflow curve (midground parallax + scrub reveal) */}
      <div
        ref={chartParallaxRef}
        className="absolute inset-0 flex items-center justify-center will-change-transform"
      >
        <div className="relative h-full w-full">
          {/* Coordinate grid + faint guide trajectory + right-edge price ticks */}
          <svg
            viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
            preserveAspectRatio="none"
            className="absolute inset-0 h-full w-full"
          >
            {PRICE_TICKS.map((tick) => (
              <line
                key={tick.y}
                x1={0}
                y1={tick.y}
                x2={STAGE_WIDTH}
                y2={tick.y}
                stroke="currentColor"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
                className="text-slate-900/[0.055] dark:text-slate-100/[0.06]"
              />
            ))}
            {TIME_TICKS.map((xPos) => (
              <g key={xPos}>
                <line
                  x1={xPos}
                  y1={64}
                  x2={xPos}
                  y2={STAGE_HEIGHT - 24}
                  stroke="currentColor"
                  strokeWidth={1}
                  strokeDasharray="2 10"
                  vectorEffect="non-scaling-stroke"
                  className="text-slate-900/[0.045] dark:text-slate-100/[0.045]"
                />
                <line
                  x1={xPos}
                  y1={STAGE_HEIGHT - 32}
                  x2={xPos}
                  y2={STAGE_HEIGHT - 22}
                  stroke="currentColor"
                  strokeWidth={1}
                  vectorEffect="non-scaling-stroke"
                  className="text-slate-900/[0.14] dark:text-slate-100/[0.14]"
                />
              </g>
            ))}

            {/* Faint full-span ghost guide showing structure ahead */}
            <path
              d={PRICE_CURVE_PATH}
              fill="none"
              stroke="currentColor"
              strokeWidth={1}
              strokeDasharray="4 7"
              vectorEffect="non-scaling-stroke"
              className="text-emerald-800/18 dark:text-emerald-400/18"
            />
          </svg>

          {/* Right-edge coordinate axis labels (subtle decorative markers) */}
          <div className="hidden lg:block">
            {PRICE_TICKS.map((tick) => (
              <span
                key={`axis-${tick.y}`}
                style={{ top: `${(tick.y / STAGE_HEIGHT) * 100}%` }}
                className="absolute right-4 -translate-y-1/2 font-mono text-[11px] font-medium tracking-tight text-slate-600/45 tabular-nums dark:text-slate-400/40"
              >
                {tick.label}
              </span>
            ))}
          </div>

          {/* Scrubbed multi-layer price/liquidity/EMA trace */}
          <div
            ref={revealClipRef}
            style={{ clipPath: initialClip }}
            className="absolute inset-0 will-change-[clip-path]"
          >
            <svg
              viewBox={`0 0 ${STAGE_WIDTH} ${STAGE_HEIGHT}`}
              preserveAspectRatio="none"
              className="h-full w-full text-emerald-700 dark:text-emerald-400"
            >
              <defs>
                <linearGradient id="mp-price-area" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.14" />
                  <stop offset="48%" stopColor="currentColor" stopOpacity="0.05" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
                </linearGradient>
                <linearGradient id="mp-liquidity-band" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0.08" />
                  <stop offset="50%" stopColor="currentColor" stopOpacity="0.035" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="0.06" />
                </linearGradient>
              </defs>

              {/* Soft vertical gradient area below curve */}
              <path d={PRICE_AREA_PATH} fill="url(#mp-price-area)" />

              {/* Subtle liquidity / orderflow channel */}
              <path d={LIQUIDITY_BAND_PATH} fill="url(#mp-liquidity-band)" />
              <path
                d={LIQUIDITY_UPPER_PATH}
                fill="none"
                stroke="currentColor"
                strokeWidth={0.9}
                strokeOpacity={0.2}
                strokeDasharray="3 6"
                vectorEffect="non-scaling-stroke"
              />

              {/* Secondary smoothed EMA companion trace */}
              <path
                d={EMA_CURVE_PATH}
                fill="none"
                stroke="currentColor"
                strokeWidth={1.2}
                strokeOpacity={0.34}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />

              {/* Soft atmospheric glow under primary price line */}
              <path
                d={PRICE_CURVE_PATH}
                fill="none"
                stroke="currentColor"
                strokeWidth={6}
                strokeOpacity={0.12}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />

              {/* Razor-sharp primary institutional price curve */}
              <path
                d={PRICE_CURVE_PATH}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeLinecap="round"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>

          {/* Layer 3: Chapter Milestone Anchors + Active Data Node */}
          <div className="absolute inset-0">
            {STAGE_NODES.map((node) => {
              const reached = reducedMotion || activeStation >= node.index;
              const current = !reducedMotion && activeStation === node.index;
              return (
                <div
                  key={node.index}
                  style={{ left: node.leftPct, top: node.topPct }}
                  className="absolute -translate-x-1/2 -translate-y-1/2"
                >
                  <span
                    className={`block rounded-full border transition-all duration-500 ${
                      current
                        ? "h-3.5 w-3.5 border-white bg-emerald-700 shadow-[0_0_0_6px_rgba(16,185,129,0.2)] dark:border-[#0b0d11] dark:bg-emerald-400 dark:shadow-[0_0_0_7px_rgba(16,185,129,0.22)]"
                        : reached
                        ? "h-2.5 w-2.5 border-white/90 bg-emerald-700/85 dark:border-[#0b0d11] dark:bg-emerald-400/85"
                        : "h-2 w-2 border-emerald-800/35 bg-surface/90 dark:border-emerald-400/35"
                    }`}
                  />
                </div>
              );
            })}

            {/* Delicate vertical guide hairline dropping from the active node to the floor grid */}
            <div
              ref={dropLineRef}
              style={{ left: initialNodeLeft, top: initialNodeTop }}
              className="absolute bottom-6 w-px -translate-x-1/2 bg-gradient-to-b from-emerald-700/40 via-emerald-700/12 to-transparent dark:from-emerald-400/45 dark:via-emerald-400/15"
            />

            {/* Active Node beacon traveling smoothly along the scrubbed price path */}
            <div
              ref={activeNodeRef}
              style={{ left: initialNodeLeft, top: initialNodeTop }}
              className="absolute -translate-x-1/2 -translate-y-1/2 will-change-[left,top]"
            >
              <span className="absolute inset-0 -m-3.5 rounded-full bg-emerald-500/20 blur-[4px] dark:bg-emerald-400/25" />
              <span className="relative block h-3 w-3 rounded-full bg-emerald-700 ring-[2.5px] ring-white shadow-sm dark:bg-emerald-300 dark:ring-[#0b0d11]" />
            </div>
          </div>
        </div>
      </div>

      {/* Top/Bottom vignette fades seamlessly into page canvas */}
      <div
        className="absolute inset-x-0 top-0 h-24"
        style={{ background: "linear-gradient(to bottom, var(--bg-canvas), transparent)" }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-28"
        style={{ background: "linear-gradient(to top, var(--bg-canvas), transparent)" }}
      />
    </div>
  );
}
