import type { Metadata } from "next";
import { Suspense } from "react";

import { StockDetailView } from "@/components/stock/StockDetailView";
import { StockDetailSkeleton } from "@/components/ui/Skeletons";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticker: string }>;
}): Promise<Metadata> {
  const { ticker } = await params;
  const decoded = decodeURIComponent(ticker).toUpperCase();
  return {
    title: `${decoded} Analyse`,
    description: `Kurs-Chart, Analysten-Kursziele, Rating-Verteilung, News-Sentiment und Score-Details für ${decoded}.`,
  };
}

async function StockDetailLoader({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  const decoded = decodeURIComponent(ticker).toUpperCase();
  return <StockDetailView key={decoded} ticker={decoded} />;
}

export default function StockDetailPage({
  params,
}: {
  params: Promise<{ ticker: string }>;
}) {
  return (
    <Suspense fallback={<StockDetailSkeleton />}>
      <StockDetailLoader params={params} />
    </Suspense>
  );
}
