"use client";

import Link from "next/link";

import { useTranslation } from "@/components/i18n/LocaleProvider";

export function ImpressumView() {
  const { locale, t } = useTranslation();
  const copy = t.legal.imprint;

  return (
    <article className="mx-auto max-w-3xl space-y-8 py-4">
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
          {t.legal.eyebrow}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">{copy.title}</h1>
        <p className="text-sm text-ink-secondary">{copy.subtitle}</p>
      </header>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">{copy.projectHeading}</h2>
        <p>{copy.projectParagraph1}</p>
        <p>{copy.projectParagraph2}</p>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">{copy.contactHeading}</h2>
        <p>
          {copy.contactBeforeEmail}{" "}
          <span className="font-medium text-ink">ni_ku@gmx.net</span>
        </p>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">{copy.disclaimerHeading}</h2>
        <p>{copy.disclaimerParagraph1}</p>
        <p>
          {copy.privacyBefore}{" "}
          <Link href="/datenschutz" className="font-medium text-brand hover:underline">
            {copy.privacyLink}
          </Link>
          {copy.privacyAfter}
        </p>
      </section>

      {locale !== "de" && t.legal.germanPrevailsNote && (
        <p className="text-xs text-ink-muted">{t.legal.germanPrevailsNote}</p>
      )}
    </article>
  );
}
