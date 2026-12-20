import type { Metadata } from "next";

import { RecommendationsView } from "@/components/recommendations/RecommendationsView";

export const metadata: Metadata = {
  title: "Kaufempfehlungen",
  description:
    "Automatisierte Aktien-Scores (0–100) mit Filter für Strong Buy, Watch, Hold und Avoid inklusive Analysten-Upside.",
};

export default function RecommendationsPage() {
  return <RecommendationsView />;
}
