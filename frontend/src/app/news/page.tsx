import type { Metadata } from "next";
import { Suspense } from "react";

import { NewsHubView } from "@/components/news/NewsHubView";
import { NewsHubSkeleton } from "@/components/ui/Skeletons";

export const metadata: Metadata = {
  title: "News Hub",
  description:
    "Curated market, corporate, and policy news with topic filters, sentiment scoring, and structured analysis.",
};

export default function NewsHubPage() {
  return (
    <Suspense fallback={<NewsHubSkeleton />}>
      <NewsHubView />
    </Suspense>
  );
}
