"use client";

import { formatPercent, formatPrice, translateRecommendationKey } from "@/lib/format";
import type { AnalystTargets, RatingDistribution } from "@/lib/types";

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
  const hasRange =
    targets.low !== null && targets.high !== null && targets.high >= targets.low;
  const priceRef = targets.current_price ?? currentPrice;

  const minVal = hasRange
    ? Math.min(targets.low as number, priceRef)
    : 0;
  const maxVal = hasRange
    ? Math.max(targets.high as number, priceRef)
    : 1;
  const span = maxVal - minVal || 1;

  const positionOf = (val: number) =>
    Math.max(0, Math.min(100, ((val - minVal) / span) * 100));

  const upsidePos = (targets.upside_percent ?? 0) >= 0;

  const ratingRows = [
    { label: "Strong Buy", count: ratings.strong_buy, color: "bg-emerald-400" },
    { label: "Buy", count: ratings.buy, color: "bg-teal-400" },
    { label: "Hold", count: ratings.hold, color: "bg-amber-300" },
    { label: "Sell", count: ratings.sell, color: "bg-orange-400" },
    { label: "Strong Sell", count: ratings.strong_sell, color: "bg-rose-400" },
  ];

  return (
    <section className="rounded-xl border border-slate-800/80 bg-[#0f141b] p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-2 border-b border-slate-800/70 pb-3">
        <h2 className="text-base font-semibold tracking-tight text-slate-100">
          Analysten-Kursziele & Ratings
        </h2>
        {targets.analyst_count !== null && (
          <span className="font-mono text-xs text-slate-500">
            {targets.analyst_count} Analysten
          </span>
        )}
      </div>

      {/* Price Target Range */}
      {hasRange || targets.mean !== null ? (
        <div className="space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <p className="text-xs text-slate-500">Durchschnittliches Kursziel</p>
              <p className="mt-0.5 font-mono text-2xl font-semibold text-slate-100 tabular-nums">
                {formatPrice(targets.mean, currency)}
              </p>
            </div>
            {targets.upside_percent !== null && (
              <span
                className={`rounded-md border px-2.5 py-1 font-mono text-sm font-semibold tabular-nums ${
                  upsidePos
                    ? "border-emerald-500/25 bg-emerald-500/10 text-emerald-400"
                    : "border-rose-500/25 bg-rose-500/10 text-rose-400"
                }`}
              >
                {formatPercent(targets.upside_percent)}
              </span>
            )}
          </div>

          {hasRange && (
            <div className="pt-2">
              <div className="relative h-2.5 rounded-full bg-slate-800">
                <div
                  className="absolute top-0 h-2.5 rounded-full bg-gradient-to-r from-rose-400/50 via-amber-300/60 to-emerald-400/70"
                  style={{
                    left: `${positionOf(targets.low as number)}%`,
                    width: `${Math.max(
                      2,
                      positionOf(targets.high as number) - positionOf(targets.low as number)
                    )}%`,
                  }}
                />
                {targets.mean !== null && (
                  <div
                    className="absolute top-1/2 h-4 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-slate-100"
                    style={{ left: `${positionOf(targets.mean)}%` }}
                    title={`Ø Kursziel: ${formatPrice(targets.mean, currency)}`}
                  />
                )}
                <div
                  className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#0f141b] bg-sky-400 shadow"
                  style={{ left: `${positionOf(priceRef)}%` }}
                  title={`Aktuell: ${formatPrice(priceRef, currency)}`}
                />
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                <div>
                  <p className="font-sans text-[11px] text-slate-500">Tief</p>
                  <p className="mt-0.5 text-slate-300">{formatPrice(targets.low, currency)}</p>
                </div>
                <div className="text-center">
                  <p className="font-sans text-[11px] text-slate-500">Aktuell / Ø</p>
                  <p className="mt-0.5 text-sky-300">{formatPrice(priceRef, currency)}</p>
                </div>
                <div className="text-right">
                  <p className="font-sans text-[11px] text-slate-500">Hoch</p>
                  <p className="mt-0.5 text-slate-300">{formatPrice(targets.high, currency)}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <p className="rounded-lg border border-slate-800 bg-[#0b1016] px-4 py-3 text-xs text-slate-400">
          Für diesen Titel sind aktuell keine Analysten-Kursziele verfügbar. Das Scoring-Modell
          gewichtet stattdessen die verfügbaren Faktoren höher.
        </p>
      )}

      {/* Rating Distribution */}
      <div className="mt-6 border-t border-slate-800/70 pt-4">
        <div className="mb-2.5 flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-300">Rating-Verteilung</span>
          <span className="font-mono text-slate-400">
            Konsens: {translateRecommendationKey(targets.recommendation_key)}
          </span>
        </div>

        {ratings.total > 0 ? (
          <div className="space-y-3">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-800">
              {ratingRows.map((row) =>
                row.count > 0 ? (
                  <div
                    key={row.label}
                    className={`${row.color} h-full`}
                    style={{ width: `${(row.count / ratings.total) * 100}%` }}
                    title={`${row.label}: ${row.count}`}
                  />
                ) : null
              )}
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 sm:grid-cols-5">
              {ratingRows.map((row) => (
                <div key={row.label} className="flex items-center justify-between gap-1.5 text-xs sm:block">
                  <span className="flex items-center gap-1.5 text-slate-400">
                    <span className={`h-2 w-2 rounded-full ${row.color}`} aria-hidden="true" />
                    <span className="truncate">{row.label}</span>
                  </span>
                  <span className="font-mono font-semibold text-slate-200 tabular-nums sm:mt-0.5 sm:block">
                    {row.count}
                  </span>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-slate-500">
            Keine detaillierte Verteilung der Analysten-Ratings vorhanden.
          </p>
        )}
      </div>
    </section>
  );
}
