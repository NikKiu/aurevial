"use client";

import { useEffect, useState } from "react";

import { useTranslation } from "@/components/i18n/LocaleProvider";

function ColdStartHint() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), 3500);
    return () => clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <p
      role="status"
      className="rounded-lg border border-brand/25 bg-brand-soft px-4 py-2.5 text-xs text-brand"
    >
      {t.feedback.backendWakeupHint}
    </p>
  );
}

function PulseBlock({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-lg bg-elevated ${className}`} />;
}

export function MarketReportSkeleton() {
  return (
    <div className="space-y-6">
      <ColdStartHint />
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="rounded-xl border border-line bg-surface p-4 space-y-3">
            <PulseBlock className="h-4 w-20" />
            <PulseBlock className="h-6 w-28" />
            <PulseBlock className="h-4 w-16" />
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-xl border border-line bg-surface p-6 space-y-4">
          <PulseBlock className="h-5 w-32" />
          <PulseBlock className="h-7 w-4/5" />
          <PulseBlock className="h-16 w-full" />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 pt-2">
            <PulseBlock className="h-24 w-full" />
            <PulseBlock className="h-24 w-full" />
            <PulseBlock className="h-24 w-full" />
          </div>
        </div>
        <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
          <PulseBlock className="h-5 w-36" />
          {Array.from({ length: 5 }).map((_, i) => (
            <PulseBlock key={i} className="h-11 w-full" />
          ))}
        </div>
      </div>
    </div>
  );
}

export function RecommendationsSkeleton() {
  return (
    <div className="space-y-5">
      <ColdStartHint />
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 5 }).map((_, i) => (
          <PulseBlock key={i} className="h-9 w-28 rounded-lg" />
        ))}
      </div>
      <div className="rounded-xl border border-line bg-surface p-4 space-y-3">
        {Array.from({ length: 8 }).map((_, i) => (
          <PulseBlock key={i} className="h-14 w-full" />
        ))}
      </div>
    </div>
  );
}

export function StockDetailSkeleton() {
  return (
    <div className="space-y-6">
      <ColdStartHint />
      <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-2">
            <PulseBlock className="h-8 w-56" />
            <PulseBlock className="h-4 w-40" />
          </div>
          <PulseBlock className="h-12 w-36" />
        </div>
      </div>
      <div className="rounded-xl border border-line bg-surface p-6 space-y-4">
        <PulseBlock className="h-6 w-32" />
        <PulseBlock className="h-[320px] w-full" />
      </div>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <PulseBlock className="h-64 w-full rounded-xl" />
        <PulseBlock className="h-64 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function NewsHubSkeleton() {
  return (
    <div className="space-y-6">
      <ColdStartHint />
      <div className="flex flex-wrap gap-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <PulseBlock key={i} className="h-9 w-32 rounded-lg" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <PulseBlock className="h-72 w-full rounded-xl lg:col-span-2" />
        <PulseBlock className="h-72 w-full rounded-xl" />
        <PulseBlock className="h-56 w-full rounded-xl" />
        <PulseBlock className="h-56 w-full rounded-xl" />
        <PulseBlock className="h-56 w-full rounded-xl" />
      </div>
    </div>
  );
}

export function NewsDetailSkeleton() {
  return (
    <div className="mx-auto max-w-[720px] space-y-5">
      <ColdStartHint />
      <PulseBlock className="h-5 w-28" />
      <PulseBlock className="h-10 w-full" />
      <PulseBlock className="h-5 w-3/5" />
      <PulseBlock className="h-64 w-full rounded-xl" />
      <PulseBlock className="h-28 w-full rounded-xl" />
      <PulseBlock className="h-32 w-full rounded-xl" />
    </div>
  );
}
