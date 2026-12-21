import type { Metadata } from "next";
import Link from "next/link";

import { LegalLanguageNotice } from "@/components/legal/LegalLanguageNotice";

export const metadata: Metadata = {
  title: "Impressum",
  description: "Hinweise zum privaten, nicht-kommerziellen Projekt MarketPulse.",
};

export default function ImpressumPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 py-4">
      <LegalLanguageNotice />
      <header className="space-y-2 border-b border-line pb-5">
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
          Rechtliches
        </p>
        <h1 className="text-3xl font-semibold tracking-tight text-ink">Impressum</h1>
        <p className="text-sm text-ink-secondary">
          Hinweis zum privaten und nicht-kommerziellen Charakter dieses Projekts.
        </p>
      </header>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">Projektbeschreibung</h2>
        <p>
          MarketPulse ist ein rein privates, nicht-kommerzielles Hobbyprojekt für den persönlichen
          Gebrauch und einen geschlossenen Freundeskreis. Es werden keine Waren oder
          Dienstleistungen angeboten, keine Werbung geschaltet und es besteht keine
          Gewinnerzielungsabsicht.
        </p>
        <p>
          Sollte das Projekt künftig öffentlich beworben oder kommerziell genutzt werden, werden an
          dieser Stelle die vollständigen Angaben gemäß § 5 DDG sowie § 18 Abs. 2 MStV ergänzt.
        </p>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">Kontakt</h2>
        <p>
          Bei Fragen oder Hinweisen erreichst du das Projekt unter:{" "}
          <span className="font-medium text-ink">ni_ku@gmx.net</span>
        </p>
      </section>

      <section className="space-y-3 rounded-2xl border border-line bg-surface p-6 text-sm leading-relaxed text-ink-secondary">
        <h2 className="text-base font-semibold text-ink">Haftungshinweis &amp; Datenschutz</h2>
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
