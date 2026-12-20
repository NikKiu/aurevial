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
  const title = `${decoded} Analyse`;
  const description = `Kurs-Chart, Analysten-Kursziele, Rating-Verteilung, News-Sentiment und Score-Details für ${decoded}.`;
  const url = `https://full-stack-stocks-and-news.vercel.app/stock/${encodeURIComponent(decoded)}`;
  return {
    title,
    description,
    openGraph: {
      type: "website",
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
