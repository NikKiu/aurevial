"use client";

import { useId } from "react";

export function Sparkline({
  values,
  positive,
  className = "h-8 w-20",
  filled = true,
}: {
  values: number[];
  positive: boolean;
  className?: string;
  filled?: boolean;
}) {
  const rawId = useId();
  const gradientId = `spark-grad-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  if (!values || values.length < 2) {
    return <div className={`${className} rounded bg-elevated`} aria-hidden="true" />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const width = 100;
  const height = 34;
  const padTop = 3;
  const padBottom = 3;

  const coords = values.map((val, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - padBottom - ((val - min) / range) * (height - padTop - padBottom);
    return { x, y };
  });

  const linePath = `M ${coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" L ")}`;
  const areaPath = `${linePath} L ${width},${height} L 0,${height} Z`;
  const strokeColor = positive ? "var(--positive)" : "var(--negative)";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      {filled && (
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
          </linearGradient>
        </defs>
      )}
      {filled && <path d={areaPath} fill={`url(#${gradientId})`} />}
      <path
        d={linePath}
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
