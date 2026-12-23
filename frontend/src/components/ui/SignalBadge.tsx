"use client";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import type { SignalCategory } from "@/lib/types";
import type { TranslationDictionary } from "@/locales";

const SIGNAL_LABEL_KEYS: Record<
  SignalCategory,
  keyof TranslationDictionary["signals"]
> = {
  "Strong Buy": "strongBuy",
  Watch: "watch",
  Hold: "hold",
  Avoid: "avoid",
};

const SIGNAL_STYLES: Record<SignalCategory, string> = {
  "Strong Buy": "bg-positive-soft text-positive border-positive-border",
  Watch: "bg-brand-soft text-brand border-brand/35",
  Hold: "bg-amber-500/12 text-amber-800 border-amber-500/30 dark:text-amber-300 dark:border-amber-400/30",
  Avoid: "bg-negative-soft text-negative border-negative-border",
};

const SIGNAL_DOT_STYLES: Record<SignalCategory, string> = {
  "Strong Buy": "bg-positive",
  Watch: "bg-brand",
  Hold: "bg-amber-500 dark:bg-amber-300",
  Avoid: "bg-negative",
};

export function SignalBadge({
  signal,
  className = "",
}: {
  signal: SignalCategory;
  className?: string;
}) {
  const { t } = useTranslation();
  const style = SIGNAL_STYLES[signal] || SIGNAL_STYLES.Hold;
  const dot = SIGNAL_DOT_STYLES[signal] || SIGNAL_DOT_STYLES.Hold;
  const labelKey = SIGNAL_LABEL_KEYS[signal];
  const label = labelKey ? t.signals[labelKey] : signal;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap shadow-[inset_0_1px_0_rgba(255,255,255,0.55),0_1px_2px_rgba(11,19,43,0.06)] dark:shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_1px_3px_rgba(0,0,0,0.38)] ${style} ${className}`}
    >
      <span
        className={`h-1.5 w-1.5 shrink-0 rounded-full ${dot}`}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  );
}
