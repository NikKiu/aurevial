"use client";

import Link from "next/link";

import { useTranslation } from "@/components/i18n/LocaleProvider";

export function DatenschutzView() {
  const { locale, t } = useTranslation();
  const copy = t.legal.privacy;

  return (
    <article className="mx-auto max-w-3xl space-y-6 py-4">
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
          {t.legal.eyebrow}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{copy.title}</h1>
        <p className="text-sm text-ink-secondary">
          {copy.subtitleBefore}{" "}
          <Link href="/impressum" className="font-medium text-brand hover:underline">
            {copy.subtitleImprintLink}
          </Link>
          {copy.subtitleAfter}
        </p>
      </header>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">{copy.hostingHeading}</h2>
        <p>
          {copy.hostingPart1} <strong className="text-ink">Vercel Inc.</strong>
          {copy.hostingPart2} <strong className="text-ink">Render Services Inc.</strong>.
          {copy.hostingPart3}
        </p>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">{copy.accountHeading}</h2>
        <p>
          {copy.accountPart1} <strong className="text-ink">Supabase Auth</strong>
          {copy.accountPart2}
          <code className="font-mono text-xs">profiles</code>
          {copy.accountPart3}
          <code className="font-mono text-xs">watchlist_items</code>
          {copy.accountPart4}
        </p>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">{copy.storageHeading}</h2>
        <p>
          {copy.storagePart1}{" "}
          <strong className="text-ink">{copy.storageNoCookiesStrong}</strong>
          {copy.storagePart2}
          <code className="font-mono text-xs">localStorage</code>
          {copy.storagePart3}
        </p>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">{copy.externalHeading}</h2>
        <p>{copy.externalBody}</p>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">{copy.rightsHeading}</h2>
        <p>
          {copy.rightsTextBefore}{" "}
          <Link href="/impressum" className="font-medium text-brand hover:underline">
            {copy.rightsImprintLink}
          </Link>
          {copy.rightsTextAfter}
        </p>
      </section>

      {locale !== "de" && t.legal.germanPrevailsNote && (
        <p className="text-xs text-ink-muted">{t.legal.germanPrevailsNote}</p>
      )}
    </article>
  );
}
