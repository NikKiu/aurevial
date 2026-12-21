import type { Metadata } from "next";

import { NewsHubView } from "@/components/news/NewsHubView";

export const metadata: Metadata = {
  title: "News Hub",
  description:
    "Curated market, corporate, and policy news with topic filters, sentiment scoring, and structured analysis.",
};

export default function NewsHubPage() {
  return <NewsHubView />;
}
