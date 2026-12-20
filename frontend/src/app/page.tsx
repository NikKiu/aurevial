import type { Metadata } from "next";

import { LandingView } from "@/components/landing/LandingView";

export const metadata: Metadata = {
  title: {
    absolute: "MarketPulse — Finanzmärkte klar lesen",
  },
  description:
    "Redaktionelle Finanzplattform für fünf globale Leitindizes, transparentes 0–100-Scoring, kuratiertes News-Sentiment und deine geräteübergreifende Watchlist.",
  openGraph: {
    type: "website",
    locale: "de_DE",
    url: "https://full-stack-stocks-and-news.vercel.app",
    siteName: "MarketPulse",
    title: "MarketPulse — Finanzmärkte klar lesen",
    description:
      "Fünf Leitindizes, transparentes 0–100-Scoring, kuratiertes News-Sentiment und geräteübergreifende Watchlist.",
  },
};

export default function HomePage() {
  return <LandingView />;
}
