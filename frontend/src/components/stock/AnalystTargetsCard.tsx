"use client";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import {
  formatPercent,
  formatPrice,
  translateRecommendationKey,
} from "@/lib/format";
import type { AnalystTargets, RatingDistribution } from "@/lib/types";
import { interpolate } from "@/locales";

export function AnalystTargetsCard({
  targets,
  ratings,
  currency,
  currentPrice,
}: {
  targets: AnalystTargets;
  ratings: RatingDistribution;
  currency: string;
  currentPrice: number;
}) {
  const { locale, t } = useTranslation();
  const hasRange =
    targets.low !== null &&
    targets.high !== null &&
    targets.high >= targets.low;
  const priceRef = targets.current_price ?? currentPrice;

  const minVal = hasRange ? Math.min(targets.low as number, priceRef) : 0;
  const maxVal = hasRange ? Math.max(targets.high as number, priceRef) : 1;
  const span = maxVal - minVal || 1;

  const positionOf = (val: number) =>
    Math.max(0, Math.min(100, ((val - minVal) / span) * 100));

  const upsidePos = (targets.upside_percent ?? 0) >= 0;

  const ratingRows = [
    {
      id: "strong_buy",
      label: t.ratings.strong_buy,
      count: ratings.strong_buy,
      color: "bg-positive",
    },
    { id: "buy", label: t.ratings.buy, count: ratings.buy, color: "bg-brand" },
    {
      id: "hold",
      label: t.ratings.hold,
      count: ratings.hold,
      color: "bg-amber-400",
    },
    {
      id: "sell",
      label: t.ratings.sell,
      count: ratings.sell,
      color: "bg-orange-400",
    },
    {
      id: "strong_sell",
      label: t.ratings.strong_sell,
      count: ratings.strong_sell,
      color: "bg-negative",
    },
  ];

  return (
    <section className="editorial-surface rounded-2xl p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-line/60 pb-3">
        <h2 className="text-base font-semibold tracking-tight text-ink">
          {t.stock.targetsTitle}
        </h2>
        {targets.analyst_count !== null && (
          <span className="font-mono text-xs text-ink-muted tabular-nums">
            {interpolate(t.stock.analystsCount, {
              count: targets.analyst_count,
            })}
          </span>
        )}
      </div>

      {hasRange || targets.mean !== null ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-ink-muted">{t.stock.avgTarget}</p>
              <p className="mt-0.5 font-mono text-2xl font-semibold text-ink tabular-nums">
                {formatPrice(targets.mean, currency, locale)}
              </p>
            </div>
            {targets.upside_percent !== null && (
              <span
                className={`rounded-full px-3 py-1 font-mono text-sm font-semibold tabular-nums ${
                  upsidePos
                    ? "bg-positive-soft text-positive"
                    : "bg-negative-soft text-negative"
                }`}
              >
                {formatPercent(targets.upside_percent, true, 2, locale)}
              </span>
            )}
          </div>

          {hasRange && (
            <div className="pt-2">
              <div className="relative h-2.5 rounded-full bg-elevated">
                <div
                  className="absolute top-0 h-2.5 rounded-full bg-gradient-to-r from-[var(--negative)]/60 via-amber-400/60 to-[var(--positive)]/75"
                  style={{
                    left: `${positionOf(targets.low as number)}%`,
                    width: `${Math.max(
                      2,
                      positionOf(targets.high as number) -
                        positionOf(targets.low as number),
                    )}%`,
                  }}
                />
                {targets.mean !== null && (
                  <div
                    className="absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-ink"
                    style={{ left: `${positionOf(targets.mean)}%` }}
                    title={`${t.stock.avgTarget}: ${formatPrice(targets.mean, currency, locale)}`}
                  />
                )}
                <div
                  className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-brand shadow"
                  style={{ left: `${positionOf(priceRef)}%` }}
                  title={`${t.stock.targetCurrentAvg}: ${formatPrice(priceRef, currency, locale)}`}
                />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                <div>
                  <p className="font-sans text-[11px] text-ink-muted">
                    {t.stock.targetLow}
                  </p>
                  <p className="mt-0.5 text-ink-secondary">
                    {formatPrice(targets.low, currency, locale)}
                  </p>
                </div>
                <div className="text-center">
                  <p className="font-sans text-[11px] text-ink-muted">
                    {t.stock.targetCurrentAvg}
                  </p>
                  <p className="mt-0.5 text-brand">
                    {formatPrice(priceRef, currency, locale)}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-sans text-[11px] text-ink-muted">
                    {t.stock.targetHigh}
                  </p>
                  <p className="mt-0.5 text-ink-secondary">
                    {formatPrice(targets.high, currency, locale)}
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="rounded-xl bg-elevated/70 px-4 py-3 text-xs text-ink-secondary">
          {t.stock.noTargets}
        </p>
      )}

      <div className="mt-6 border-t border-line/60 pt-4">
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-ink-secondary">
            {t.stock.ratingDistribution}
          </span>
          <span className="font-mono text-ink-muted">
            {t.stock.consensusPrefix}:{" "}
            {translateRecommendationKey(targets.recommendation_key, t.ratings)}
          </span>
        </div>

        {ratings.total > 0 ? (
          <div className="space-y-3">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-elevated">
              {ratingRows.map((row) =>
                row.count > 0 ? (
                  <div
                    key={row.id}
                    className={`${row.color} h-full`}
                    style={{ width: `${(row.count / ratings.total) * 100}%` }}
                    title={`${row.label}: ${row.count}`}
                  />
                ) : null,
              )}
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-5">
              {ratingRows.map((row) => (
                <div
                  key={row.id}
                  className="flex items-center justify-between gap-1.5 text-xs sm:block"
                >
                  <span className="flex items-center gap-1.5 text-ink-secondary">
                    <span
                      className={`h-2 w-2 rounded-full ${row.color}`}
                      aria-hidden="true"
                    />
                    <span className="truncate">{row.label}</span>
                  </span>
                  <span className="font-mono font-semibold text-ink tabular-nums sm:mt-0.5 sm:block">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-ink-muted">{t.stock.noRatings}</p>
        )}
      </div>
    </section>
  );
}
