"use client";

import { Info } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";

export function LegalLanguageNotice() {
  const { locale, t } = useTranslation();

  if (locale === "de") {
    return null;
  }

  return (
    <div
      role="note"
      className="flex items-start gap-2.5 rounded-xl border border-line-strong bg-elevated/70 px-4 py-3 text-xs leading-relaxed text-ink-secondary"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
      <span>{t.legal.originalLanguageNotice}</span>
    </div>
  );
}
