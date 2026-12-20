"use client";

import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { formatDateFull, formatDateShort, formatPrice } from "@/lib/format";
import type { ChartRange, PricePoint } from "@/lib/types";

const RANGES: { value: ChartRange; label: string }[] = [
  { value: "1M", label: "1M" },
  { value: "6M", label: "6M" },
  { value: "1Y", label: "1Y" },
];

interface TooltipPayloadEntry {
  dataKey?: string;
  value?: number;
  payload?: PricePoint;
}

function CustomChartTooltip({
  active,
  payload,
  currency,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  currency: string;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-lg border border-slate-700/80 bg-[#0b1016]/95 px-3.5 py-2.5 shadow-xl">
      <p className="font-mono text-[11px] text-slate-400">{formatDateFull(point.date)}</p>
      <p className="mt-1 font-mono text-sm font-semibold text-slate-100 tabular-nums">
        Schluss: {formatPrice(point.close, currency)}
      </p>
      {point.sma_30 !== null && (
        <p className="mt-0.5 font-mono text-xs text-amber-300 tabular-nums">
          SMA-30: {formatPrice(point.sma_30, currency)}
        </p>
      )}
      {point.high !== null && point.low !== null && (
        <p className="mt-1 font-mono text-[11px] text-slate-500 tabular-nums">
          Tagespanne: {formatPrice(point.low, currency)} – {formatPrice(point.high, currency)}
        </p>
      )}
    </div>
  );
}

export function StockPriceChart({
  history,
  currency,
  range,
  onRangeChange,
  loadingRange,
}: {
  history: PricePoint[];
  currency: string;
  range: ChartRange;
  onRangeChange: (next: ChartRange) => void;
  loadingRange: boolean;
}) {
  const firstClose = history.length > 0 ? history[0].close : 0;
  const lastClose = history.length > 0 ? history[history.length - 1].close : 0;
  const isPositive = lastClose >= firstClose;
  const strokeColor = isPositive ? "#34d399" : "#f87171";
  const gradientId = isPositive ? "priceAreaPositive" : "priceAreaNegative";
  const hasSma = history.some((pt) => pt.sma_30 !== null);

  return (
    <section className="rounded-xl border border-slate-800/80 bg-[#0f141b] p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-slate-100">Kursverlauf</h2>
          <div className="mt-1 flex items-center gap-4 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: strokeColor }}
                aria-hidden="true"
              />
              Schlusskurs
            </span>
            {hasSma && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 bg-amber-300/85" aria-hidden="true" />
                SMA-30
              </span>
            )}
          </div>
        </div>

        <div
          className="inline-flex rounded-lg border border-slate-800 bg-[#090c10] p-1"
          role="group"
          aria-label="Chart-Zeitraum"
        >
          {RANGES.map((opt) => {
            const active = opt.value === range;
            return (
              <button
                key={opt.value}
                id={`range-${opt.value}`}
                type="button"
                disabled={loadingRange}
                onClick={() => onRangeChange(opt.value)}
                className={`rounded-md px-3 py-1 font-mono text-xs font-medium transition ${
                  active
                    ? "bg-sky-500/20 text-sky-300"
                    : "text-slate-400 hover:text-slate-100"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {history.length < 2 ? (
        <div className="flex h-[280px] items-center justify-center text-sm text-slate-500">
          Nicht genügend historische Kursdaten für diesen Zeitraum vorhanden.
        </div>
      ) : (
        <div
          className={`h-[300px] w-full transition-opacity sm:h-[360px] ${
            loadingRange ? "opacity-55" : "opacity-100"
          }`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <ComposedChart data={history} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={0.26} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="rgba(148,163,184,0.08)" strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={formatDateShort}
                minTickGap={32}
                tick={{ fill: "#64748b", fontSize: 11 }}
                axisLine={{ stroke: "rgba(148,163,184,0.14)" }}
                tickLine={false}
              />
              <YAxis
                domain={["auto", "auto"]}
                orientation="right"
                width={66}
                tickFormatter={(val: number) =>
                  val.toLocaleString("de-DE", { maximumFractionDigits: 0 })
                }
                tick={{ fill: "#64748b", fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<CustomChartTooltip currency={currency} />} />
              <Area
                type="monotone"
                dataKey="close"
                stroke={strokeColor}
                strokeWidth={2}
                fill={`url(#${gradientId})`}
                isAnimationActive={false}
              />
              {hasSma && (
                <Line
                  type="monotone"
                  dataKey="sma_30"
                  stroke="#fbbf24"
                  strokeWidth={1.5}
                  strokeDasharray="4 4"
                  dot={false}
                  isAnimationActive={false}
                  connectNulls
                />
              )}
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}
