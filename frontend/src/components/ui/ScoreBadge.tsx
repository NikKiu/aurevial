"use client";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { interpolate } from "@/locales";

function getScoreColor(score: number): { stroke: string; text: string; bg: string } {
  if (score >= 75) {
    return {
      stroke: "#10b981",
      text: "text-emerald-700 dark:text-emerald-400",
      bg: "bg-emerald-500/10",
    };
  }
  if (score >= 60) {
    return {
      stroke: "#14b8a6",
      text: "text-teal-700 dark:text-teal-300",
      bg: "bg-teal-500/10",
    };
  }
  if (score >= 40) {
    return {
      stroke: "#f59e0b",
      text: "text-amber-700 dark:text-amber-300",
      bg: "bg-amber-500/10",
    };
  }
  return {
    stroke: "#f43f5e",
    text: "text-rose-700 dark:text-rose-400",
    bg: "bg-rose-500/10",
  };
}

export function ScoreBadge({
  score,
  size = "md",
}: {
  score: number;
  size?: "sm" | "md" | "lg";
}) {
  const { t } = useTranslation();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const color = getScoreColor(clamped);

  if (size === "sm") {
    return (
      <span
        className={`inline-flex items-center justify-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${color.bg} ${color.text}`}
      >
        {clamped}
      </span>
    );
  }

  const radius = size === "lg" ? 26 : 16;
  const dimension = size === "lg" ? 64 : 40;
  const strokeWidth = size === "lg" ? 4.5 : 3.2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - clamped / 100);

  return (
    <div
      className="relative inline-flex shrink-0 items-center justify-center"
      style={{ width: dimension, height: dimension }}
      aria-label={interpolate(t.stock.scoreAria, { score: clamped })}
    >
      <svg
        className="-rotate-90"
        width={dimension}
        height={dimension}
        viewBox={`0 0 ${dimension} ${dimension}`}
      >
        <circle
          cx={dimension / 2}
          cy={dimension / 2}
          r={radius}
          fill="none"
          className="stroke-line-strong/60"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={dimension / 2}
          cy={dimension / 2}
          r={radius}
          fill="none"
          stroke={color.stroke}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <span
        className={`font-mono font-semibold tabular-nums ${color.text} ${
          size === "lg" ? "text-lg" : "text-xs"
        }`}
      >
        {clamped}
      </span>
    </div>
  );
}
