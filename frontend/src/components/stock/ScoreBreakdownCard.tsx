"use client";

import { Info } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import {
  formatScoreComponentDetail,
  formatScoreSummaryReason,
} from "@/lib/localizedContent";
import type { ScoreBreakdown, StockDetailResponse } from "@/lib/types";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { SignalBadge } from "@/components/ui/SignalBadge";
import { interpolate } from "@/locales";

function barColor(score: number | null): string {
  if (score === null) return "bg-line-strong";
  if (score >= 75) return "bg-emerald-500";
  if (score >= 60) return "bg-teal-500";
  if (score >= 40) return "bg-amber-400";
  return "bg-rose-500";
}

export function ScoreBreakdownCard({
  score,
  stock,
}: {
  score: ScoreBreakdown;
  stock?: StockDetailResponse;
}) {
  const { locale, t } = useTranslation();
  const localizedSummary = formatScoreSummaryReason(score, stock, locale, t);

  return (
    <section className="rounded-xl border border-line bg-surface p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-line pb-3">
        <h2 className="text-base font-semibold tracking-tight text-ink">
          {t.stock.scoreBreakdownTitle}
        </h2>
        <SignalBadge signal={score.signal} />
      </div>

      <div className="flex items-center gap-4">
        <ScoreBadge score={score.total_score} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-relaxed text-ink">{localizedSummary}</p>
          <p className="mt-1 font-mono text-[11px] text-ink-muted tabular-nums">
            {interpolate(t.stock.dataCoverage, { pct: Math.round(score.data_completeness * 100) })}
          </p>
        </div>
      </div>

      {score.redistributed_weights && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/25 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{t.stock.redistributedHint}</span>
        </div>
      )}

      <div className="mt-5 space-y-4">
        {score.components.map((comp) => {
          const pctBase = Math.round(comp.base_weight * 100);
          const pctEffective = Math.round(comp.effective_weight * 100);
          const componentName = t.analysis.componentNames[comp.key] ?? comp.name;
          const componentDetail = formatScoreComponentDetail(comp, stock, locale, t);

          return (
            <div key={comp.key} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-ink">{componentName}</span>
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                  <span className="text-ink-muted">
                    {comp.available
                      ? score.redistributed_weights && pctBase !== pctEffective
                        ? interpolate(t.stock.effectiveWeight, { eff: pctEffective, base: pctBase })
                        : `${pctEffective} %`
                      : interpolate(t.stock.notAvailableWeight, { base: pctBase })}
                  </span>
                  <span className="w-11 text-right font-semibold text-ink">
                    {comp.score !== null ? `${Math.round(comp.score)}/100` : "—"}
                  </span>
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-elevated">
                <div
                  className={`h-full rounded-full transition-all ${barColor(comp.score)}`}
                  style={{
                    width: `${comp.score !== null ? Math.min(100, Math.max(2, comp.score)) : 0}%`,
                  }}
                />
              </div>

              <p className="text-xs text-ink-secondary">{componentDetail}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
