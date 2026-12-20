import type { Metadata } from "next";
import { Suspense } from "react";

import { StockDetailView } from "@/components/stock/StockDetailView";
import { StockDetailSkeleton } from "@/components/ui/Skeletons";
import { safeDecodeTicker } from "@/lib/security";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ ticker: string }>;
}): Promise<Metadata> {
  const { ticker } = await params;
  const decoded = safeDecodeTicker(ticker);
  return {
    title: `${decoded} Analyse`,
    description: `Kurs-Chart, Analysten-Kursziele, Rating-Verteilung, News-Sentiment und Score-Details für ${decoded}.`,
  };
}

async function StockDetailLoader({ params }: { params: Promise<{ ticker: string }> }) {
  const { ticker } = await params;
  const decoded = safeDecodeTicker(ticker);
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
