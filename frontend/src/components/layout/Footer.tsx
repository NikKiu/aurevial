"use client";

import Link from "next/link";

import { AurevialLogo } from "@/components/AurevialLogo";
import { useTranslation } from "@/components/i18n/LocaleProvider";

export function Footer() {
  const { t } = useTranslation();

  return (
    <footer className="mt-14 border-t border-line bg-surface/70">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-ink-muted sm:px-6 lg:flex-row lg:items-start lg:justify-between lg:px-8">
        <p className="max-w-4xl leading-relaxed">
          <span className="font-semibold text-ink-secondary">
            {t.footer.disclaimerTitle}
          </span>{" "}
          {t.footer.disclaimerBody}
        </p>
        <div className="flex shrink-0 flex-col gap-2 lg:items-end lg:pt-0.5">
          <Link href="/" aria-label={t.nav.homeAria} className="w-fit">
            <AurevialLogo size={28} />
          </Link>
          <nav aria-label={t.footer.legalNavAria} className="flex items-center gap-4 text-xs">
            <Link href="/impressum" className="transition hover:text-ink">
              {t.footer.imprint}
            </Link>
            <Link href="/datenschutz" className="transition hover:text-ink">
              {t.footer.privacy}
            </Link>
          </nav>
          <p className="font-mono text-xs text-ink-muted">
            {t.footer.sources}
          </p>
        </div>
      </div>
    </footer>
  );
}
