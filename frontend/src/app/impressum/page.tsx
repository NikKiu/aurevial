import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Impressum",
  description: "Anbieterkennzeichnung und rechtliche Angaben zu MarketPulse.",
};

export default function ImpressumPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 py-4">
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
          Rechtliches
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Impressum</h1>
        <p className="text-sm text-ink-secondary">
          Angaben gemäß § 5 DDG (vormals § 5 TMG). Bitte ersetze die markierten Platzhalter vor
          der öffentlichen Nutzung durch deine tatsächlichen Kontaktdaten.
        </p>
      </header>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">Diensteanbieter</h2>
        <p>
          [Vor- und Nachname / Firmenname]
          <br />
          [Straße und Hausnummer]
          <br />
          [PLZ und Ort]
          <br />
          [Land, z. B. Deutschland]
        </p>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">Kontakt</h2>
        <p>
          E-Mail: [kontakt@beispiel.de]
          <br />
          Telefon: [+49 (0) 123 456789 — optional]
        </p>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">
          Verantwortlich für den Inhalt nach § 18 Abs. 2 MStV
        </h2>
        <p>
          [Vor- und Nachname]
          <br />
          [Anschrift wie oben]
        </p>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">Haftungshinweis &amp; Inhalte</h2>
        <p>
          Alle auf MarketPulse bereitgestellten Marktdaten, Analysen, News-Zusammenfassungen und
          automatisiert berechneten Signale dienen ausschließlich zu Informations- und
          Bildungszwecken und stellen keine Anlage-, Finanz- oder Rechtsberatung dar.
        </p>
        <p>
          Informationen zur Verarbeitung personenbezogener Daten findest du in der{" "}
          <Link href="/datenschutz" className="font-medium text-brand hover:underline">
            Datenschutzerklärung
          </Link>
          .
        </p>
      </section>
    </article>
  );
}
