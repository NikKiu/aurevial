"use client";

export function Sparkline({
  values,
  positive,
  className = "h-8 w-20",
}: {
  values: number[];
  positive: boolean;
  className?: string;
}) {
  if (!values || values.length < 2) {
    return <div className={`${className} rounded bg-elevated`} aria-hidden="true" />;
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const width = 100;
  const height = 32;
  const pad = 2;

  const points = values.map((val, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = height - pad - ((val - min) / range) * (height - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const linePath = `M ${points.join(" L ")}`;
  const strokeColor = positive ? "var(--positive)" : "var(--negative)";

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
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
