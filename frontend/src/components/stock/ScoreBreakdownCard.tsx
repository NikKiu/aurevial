"use client";

import { Info } from "lucide-react";

import type { ScoreBreakdown } from "@/lib/types";
import { ScoreBadge } from "@/components/ui/ScoreBadge";
import { SignalBadge } from "@/components/ui/SignalBadge";

function barColor(score: number | null): string {
  if (score === null) return "bg-slate-700";
  if (score >= 75) return "bg-emerald-400";
  if (score >= 60) return "bg-teal-400";
  if (score >= 40) return "bg-amber-300";
  return "bg-rose-400";
}

export function ScoreBreakdownCard({ score }: { score: ScoreBreakdown }) {
  return (
    <section className="rounded-xl border border-slate-800/80 bg-[#0f141b] p-5 sm:p-6">
      <div className="mb-4 flex items-center justify-between gap-3 border-b border-slate-800/70 pb-3">
        <h2 className="text-base font-semibold tracking-tight text-slate-100">
          Score-Aufschlüsselung
        </h2>
        <SignalBadge signal={score.signal} />
      </div>

      <div className="flex items-center gap-4">
        <ScoreBadge score={score.total_score} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="text-sm leading-relaxed text-slate-200">{score.summary_reason}</p>
          <p className="mt-1 font-mono text-[11px] text-slate-500">
            Datenabdeckung: {Math.round(score.data_completeness * 100)} %
          </p>
        </div>
      </div>

      {score.redistributed_weights && (
        <div className="mt-4 flex items-start gap-2 rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs text-amber-200/90">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Einzelne Datenquellen fehlten für diesen Ticker. Die Gewichte wurden automatisch
            proportional auf die verfügbaren Komponenten umverteilt.
          </span>
        </div>
      )}

      <div className="mt-5 space-y-4">
        {score.components.map((comp) => {
          const pctBase = Math.round(comp.base_weight * 100);
          const pctEffective = Math.round(comp.effective_weight * 100);

          return (
            <div key={comp.key} className="space-y-1.5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-sm font-medium text-slate-200">{comp.name}</span>
                <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                  <span className="text-slate-500">
                    {comp.available
                      ? score.redistributed_weights && pctBase !== pctEffective
                        ? `eff. ${pctEffective} % (Basis ${pctBase} %)`
                        : `${pctEffective} %`
                      : `n. v. (Basis ${pctBase} %)`}
                  </span>
                  <span className="w-11 text-right font-semibold text-slate-100">
                    {comp.score !== null ? `${Math.round(comp.score)}/100` : "—"}
                  </span>
                </div>
              </div>

              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className={`h-full rounded-full transition-all ${barColor(comp.score)}`}
                  style={{ width: `${comp.score !== null ? Math.min(100, Math.max(2, comp.score)) : 0}%` }}
                />
              </div>

              <p className="text-xs text-slate-400">{comp.detail}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
