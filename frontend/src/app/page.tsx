import type { Metadata } from "next";

import { LandingView } from "@/components/landing/LandingView";

export const metadata: Metadata = {
  title: {
    absolute: "Aurevial — Finanzmärkte klar lesen",
  },
  description:
    "Redaktionelle Finanzplattform für fünf globale Leitindizes, transparentes 0–100-Scoring, kuratiertes News-Sentiment und deine geräteübergreifende Watchlist.",
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: "https://full-stack-stocks-and-news.vercel.app",
    siteName: "Aurevial",
    title: "Aurevial — Market Intelligence & Scoring",
    description:
      "Five benchmark indices, transparent 0–100 stock scoring, curated news sentiment and a cross-device watchlist."
  },
};

export default function HomePage() {
  return <LandingView />;
}
