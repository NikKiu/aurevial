"use client";

import { useSyncExternalStore } from "react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { SUPPORTED_LOCALES, type AppLocale } from "@/locales";

const emptySubscribe = () => () => {};

export function LanguageSwitcher({
  compact = false,
}: {
  compact?: boolean;
}) {
  const { locale, t, setLocale } = useTranslation();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!mounted) {
    return (
      <div
        className={`inline-flex items-center rounded-lg border border-line bg-surface p-0.5 ${
          compact ? "h-8 w-[84px]" : "h-8 w-[96px]"
        }`}
        aria-hidden="true"
      />
    );
  }

  return (
    <div
      className="inline-flex shrink-0 items-center rounded-lg border border-line bg-surface p-0.5"
      role="group"
      aria-label={t.language.selectLabel}
    >
      {SUPPORTED_LOCALES.map((code: AppLocale) => {
        const active = locale === code;
        return (
          <button
            key={code}
            id={compact ? `lang-mobile-${code}` : `lang-${code}`}
            type="button"
            onClick={() => setLocale(code)}
            title={t.language.names[code]}
            aria-label={t.language.names[code]}
            aria-pressed={active}
            aria-current={active ? "true" : undefined}
            className={`inline-flex h-7 items-center justify-center rounded-md font-mono text-xs font-semibold uppercase transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 focus-visible:ring-offset-surface ${
              compact ? "px-2" : "px-2"
            } ${
              active
                ? "bg-elevated text-brand shadow-xs"
                : "text-ink-muted hover:text-ink"
            }`}
          >
            {code.toUpperCase()}
          </button>
        );
      })}
    </div>
  );
}
