import type { Metadata } from "next";

import { NewsHubView } from "@/components/news/NewsHubView";

export const metadata: Metadata = {
  title: "News-Hub",
  description:
    "Kuratierte Börsen-, Unternehmens- und Politiknachrichten mit Kategorie-Filtern, Sentiment und Detail-Einordnung.",
};

export default function NewsHubPage() {
  return <NewsHubView />;
}
