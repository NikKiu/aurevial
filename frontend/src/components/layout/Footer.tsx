import Link from "next/link";

export function Footer() {
  return (
    <footer className="mt-14 border-t border-line bg-surface/70">
      <div className="mx-auto flex max-w-7xl flex-col gap-4 px-4 py-6 text-xs text-ink-muted sm:px-6 lg:flex-row lg:items-start lg:justify-between lg:px-8">
        <p className="max-w-4xl leading-relaxed">
          <span className="font-semibold text-ink-secondary">
            Hinweis &amp; Haftungsausschluss:
          </span>{" "}
          Alle auf MarketPulse dargestellten Daten, Analysen, News-Zusammenfassungen und
          automatisiert berechneten Signale bzw. Kaufempfehlungen dienen ausschließlich zu
          Informations- und Bildungszwecken. Sie stellen keine Anlage-, Finanz- oder Rechtsberatung
          dar und sind keine Aufforderung zum Kauf oder Verkauf von Wertpapieren. Für die
          Richtigkeit, Vollständigkeit, Aktualität oder Verfügbarkeit der Daten sowie für etwaige
          finanzielle Verluste oder Schäden wird keine Haftung übernommen. Es bestehen keinerlei
          Garantien.
        </p>
        <div className="flex shrink-0 flex-col gap-2 lg:items-end lg:pt-0.5">
          <nav aria-label="Rechtliche Links" className="flex items-center gap-4 text-xs">
            <Link href="/impressum" className="transition hover:text-ink">
              Impressum
            </Link>
            <Link href="/datenschutz" className="transition hover:text-ink">
              Datenschutz
            </Link>
          </nav>
          <p className="font-mono text-[11px] text-ink-muted">
            Datenquellen: Yahoo Finance / Finnhub
          </p>
        </div>
      </div>
    </footer>
  );
}
