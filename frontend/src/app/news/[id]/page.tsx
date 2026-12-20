import type { Metadata } from "next";
import { Suspense } from "react";

import { NewsDetailView } from "@/components/news/NewsDetailView";
import { NewsDetailSkeleton } from "@/components/ui/Skeletons";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Artikel ${id.slice(0, 28)}`,
    description: "Strukturierte Einordnung, betroffene Aktien und Sentiment-Bewertung.",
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
