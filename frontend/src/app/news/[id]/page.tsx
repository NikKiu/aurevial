import type { Metadata } from "next";
import { Suspense } from "react";

import { NewsDetailView } from "@/components/news/NewsDetailView";
import { NewsDetailSkeleton } from "@/components/ui/Skeletons";

function formatSlugTitle(rawId: string): string {
  const stripped = (rawId || "").replace(/-[0-9a-f]{8}$/i, "").replace(/-/g, " ").trim();
  if (!stripped || stripped.toLowerCase() === "news") {
    return "Markt-Artikel";
  }
  const capitalized = stripped
    .split(/\s+/)
    .slice(0, 12)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
  return capitalized.slice(0, 80);
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const title = formatSlugTitle(id);
  const description =
    "Strukturierte Einordnung, Marktrelevanz, betroffene Aktien und automatisierte Sentiment-Bewertung.";
  const url = `https://full-stack-stocks-and-news.vercel.app/news/${encodeURIComponent(id)}`;
  return {
    title,
    description,
    openGraph: {
      type: "article",
      locale: "de_DE",
      siteName: "MarketPulse",
      url,
      title: `${title} | MarketPulse`,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | MarketPulse`,
      description,
    },
  };
}

async function NewsDetailLoader({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <NewsDetailView key={id} id={id} />;
}

export default function NewsDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<NewsDetailSkeleton />}>
      <NewsDetailLoader params={params} />
    </Suspense>
  );
}
