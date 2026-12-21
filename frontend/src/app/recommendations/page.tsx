import type { Metadata } from "next";

import { RecommendationsView } from "@/components/recommendations/RecommendationsView";

export const metadata: Metadata = {
  title: "Top Picks",
  description:
    "Automated 0–100 stock scores with filters for Strong Buy, Watch, Hold, and Avoid including analyst upside.",
};

export default function RecommendationsPage() {
  return <RecommendationsView />;
}
