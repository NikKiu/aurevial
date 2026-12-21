import type { Metadata } from "next";
import Link from "next/link";

import { LegalLanguageNotice } from "@/components/legal/LegalLanguageNotice";

export const metadata: Metadata = {
  title: "Datenschutz",
  description:
    "Informationen zur Datenverarbeitung bei MarketPulse (Hosting, Supabase Auth/Watchlist, localStorage, Marktdaten-APIs).",
};

export default function DatenschutzPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-6 py-4">
      <LegalLanguageNotice />
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
          Rechtliches
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Datenschutzerklärung</h1>
        <p className="text-sm text-ink-secondary">
          Kompakte Übersicht darüber, welche Daten beim Besuch von MarketPulse verarbeitet werden.
          Verantwortliche Stelle siehe{" "}
          <Link href="/impressum" className="font-medium text-brand hover:underline">
            Impressum
          </Link>
          .
        </p>
      </header>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">1. Hosting (Vercel &amp; Render)</h2>
        <p>
          Das Frontend wird bei <strong className="text-ink">Vercel Inc.</strong> gehostet, die
          REST-API bei <strong className="text-ink">Render Services Inc.</strong> Beim Aufruf der
          Website werden technisch notwendige Server-Logs (z.&nbsp;B. IP-Adresse, Zeitstempel,
          aufgerufene Route) verarbeitet, um Auslieferung, Betriebssicherheit und Rate-Limiting zu
          gewährleisten (Art. 6 Abs. 1 lit. f DSGVO).
        </p>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">
          2. Freiwilliges Konto &amp; Watchlist (Supabase Auth &amp; Datenbank)
        </h2>
        <p>
          MarketPulse ist vollständig ohne Registrierung nutzbar. Wenn du freiwillig ein Konto
          erstellst, werden E-Mail-Adresse, verschlüsselte Anmeldedaten (ausschließlich über{" "}
          <strong className="text-ink">Supabase Auth</strong>), optionaler Anzeigename,
          Design-Präferenz (<code className="font-mono text-xs">profiles</code>) sowie deine
          gespeicherten Watchlist-Ticker (<code className="font-mono text-xs">watchlist_items</code>)
          in einer Supabase-PostgreSQL-Datenbank gespeichert (Art. 6 Abs. 1 lit. b DSGVO). Der
          Zugriff ist durch Row Level Security (RLS) streng auf dein eigenes Konto beschränkt.
        </p>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">
          3. Lokaler Speicher (localStorage) &amp; keine Tracking-Cookies
        </h2>
        <p>
          MarketPulse setzt <strong className="text-ink">keine Tracking-, Analyse- oder Marketing-Cookies</strong>{" "}
          ein. Im lokalen Browser-Speicher (<code className="font-mono text-xs">localStorage</code>)
          werden ausschließlich dein gewähltes Farbschema (System/Hell/Dunkel) und — sofern du nicht
          angemeldet bist — deine lokale Gast-Watchlist abgelegt. Bei der Anmeldung kann die lokale
          Gast-Watchlist einmalig in dein Supabase-Konto übertragen und anschließend lokal geleert
          werden.
        </p>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">
          4. Externe Marktdaten &amp; Nachrichten-Links
        </h2>
        <p>
          Kursdaten, Analystenziele und Schlagzeilen werden serverseitig über das Backend von
          öffentlichen Marktdaten-Quellen (Yahoo Finance sowie optional Finnhub) abgerufen. Externe
          News-Bilder und ausgehende Artikel-Links führen direkt zu den jeweiligen Anbietern, die
          eigene Datenschutzbestimmungen anwenden.
        </p>
      </section>

      <section className="space-y-2.5 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">5. Deine Rechte</h2>
        <p>
          Du hast gemäß DSGVO das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der
          Verarbeitung sowie Datenübertragbarkeit. Für die Löschung eines freiwilligen Kontos oder
          sonstige Anfragen wende dich an die im{" "}
          <Link href="/impressum" className="font-medium text-brand hover:underline">
            Impressum
          </Link>{" "}
          angegebene Kontaktadresse.
        </p>
      </section>
    </article>
  );
}
