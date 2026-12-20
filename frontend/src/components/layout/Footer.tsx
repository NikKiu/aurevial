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
          finanzielle Verluste oder Schäden wird keine Haftung übernommen; es bestehen keinerlei
          Garantien.
        </p>
        <p className="shrink-0 font-mono text-[11px] text-ink-muted lg:pt-0.5">
          Datenquelle: Yahoo Finance
        </p>
      </div>
    </footer>
  );
}
