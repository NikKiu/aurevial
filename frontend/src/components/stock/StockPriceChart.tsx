"use client";

import { useTheme } from "next-themes";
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

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { formatDateFull, formatDateShort, formatPrice } from "@/lib/format";
import type { ChartRange, PricePoint } from "@/lib/types";
import { getIntlLocale, type AppLocale } from "@/locales";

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
  locale,
  closeLabel,
  dayRangeLabel,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  currency: string;
  locale: AppLocale;
  closeLabel: string;
  dayRangeLabel: string;
}) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }
  const point = payload[0]?.payload;
  if (!point) return null;

  return (
    <div className="rounded-lg border border-line bg-surface/95 px-3.5 py-2.5 shadow-lg">
      <p className="font-mono text-[11px] text-ink-muted">{formatDateFull(point.date, locale)}</p>
      <p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">
        {closeLabel}: {formatPrice(point.close, currency, locale)}
      </p>
      {point.sma_30 !== null && (
        <p className="mt-0.5 font-mono text-xs text-amber-600 tabular-nums dark:text-amber-300">
          SMA-30: {formatPrice(point.sma_30, currency, locale)}
        </p>
      )}
      {point.high !== null && point.low !== null && (
        <p className="mt-1 font-mono text-[11px] text-ink-muted tabular-nums">
          {dayRangeLabel}: {formatPrice(point.low, currency, locale)} –{" "}
          {formatPrice(point.high, currency, locale)}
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
  const { resolvedTheme } = useTheme();
  const { locale, t } = useTranslation();
  const isDark = resolvedTheme === "dark";

  const firstClose = history.length > 0 ? history[0].close : 0;
  const lastClose = history.length > 0 ? history[history.length - 1].close : 0;
  const isPositive = lastClose >= firstClose;
  const strokeColor = isPositive
    ? isDark
      ? "#34D399"
      : "#047857"
    : isDark
    ? "#FB7185"
    : "#B91C1C";
  const gridColor = isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.07)";
  const tickColor = isDark ? "#8494A7" : "#5B6B80";
  const axisColor = isDark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.12)";
  const gradientId = isPositive ? "priceAreaPositive" : "priceAreaNegative";
  const hasSma = history.some((pt) => pt.sma_30 !== null);

  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold tracking-tight text-ink">{t.stock.chartTitle}</h2>
          <div className="mt-1 flex items-center gap-4 text-xs text-ink-secondary">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="h-2 w-2 rounded-full"
                style={{ backgroundColor: strokeColor }}
                aria-hidden="true"
              />
              {t.stock.chartClose}
            </span>
            {hasSma && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-0.5 w-3.5 bg-amber-500" aria-hidden="true" />
                SMA-30
              </span>
            )}
          </div>
        </div>

        <div
          className="inline-flex rounded-lg border border-line bg-canvas p-1"
          role="group"
          aria-label={t.stock.chartRangeAria}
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
                  active ? "bg-brand-soft text-brand" : "text-ink-muted hover:text-ink"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      {history.length < 2 ? (
        <div className="flex h-[280px] items-center justify-center text-sm text-ink-muted">
          {t.stock.chartNotEnoughData}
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
                  <stop offset="5%" stopColor={strokeColor} stopOpacity={isDark ? 0.25 : 0.18} />
                  <stop offset="95%" stopColor={strokeColor} stopOpacity={0.01} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke={gridColor} strokeDasharray="3 3" vertical={false} />
              <XAxis
                dataKey="date"
                tickFormatter={(d: string) => formatDateShort(d, locale)}
                minTickGap={32}
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={{ stroke: axisColor }}
                tickLine={false}
              />
              <YAxis
                domain={["auto", "auto"]}
                orientation="right"
                width={66}
                tickFormatter={(val: number) =>
                  val.toLocaleString(getIntlLocale(locale), { maximumFractionDigits: 0 })
                }
                tick={{ fill: tickColor, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={
                  <CustomChartTooltip
                    currency={currency}
                    locale={locale}
                    closeLabel={t.stock.tooltipClose}
                    dayRangeLabel={t.stock.tooltipDayRange}
                  />
                }
              />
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
                  stroke="#f59e0b"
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
