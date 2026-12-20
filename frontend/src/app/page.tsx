import type { Metadata } from "next";

import { LandingView } from "@/components/landing/LandingView";

export const metadata: Metadata = {
  title: {
    absolute: "MarketPulse — Moderne Aktien-, Markt- & News-Analyse",
  },
  description:
    "2026 Editorial-Fintech Plattform für Live-Indizes, Tages-Marktreports, Google-News-Stil Finanznachrichten und transparente Aktien-Scores.",
};

export default function HomePage() {
  return <LandingView />;
}
