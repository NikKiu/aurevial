export function Footer() {
  return (
    <footer className="mt-14 border-t border-slate-800/70 bg-[#080b0f]">
      <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-6 text-xs text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="max-w-3xl leading-relaxed">
          <span className="font-medium text-slate-400">Hinweis:</span> Alle Scores,
          Stimmungsindikatoren und Kaufempfehlungen werden automatisiert auf Basis öffentlicher
          Marktdaten berechnet und stellen ausdrücklich keine Anlageberatung, Finanzanalyse oder
          Kaufempfehlung im Sinne des WpHG dar.
        </p>
        <p className="shrink-0 font-mono text-[11px] text-slate-600">
          Datenquelle: Yahoo Finance
        </p>
      </div>
    </footer>
  );
}
