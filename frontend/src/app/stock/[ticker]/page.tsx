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
  const title = `${decoded} Analysis`;
  const description = `Price chart, analyst targets, rating distribution, news sentiment, and score breakdown for ${decoded}.`;
  const url = `https://full-stack-stocks-and-news.vercel.app/stock/${encodeURIComponent(decoded)}`;
  return {
    title,
    description,
    openGraph: {
      type: "website",
      locale: "en_US",
      siteName: "Aurevial",
      url,
      title: `${title} | Aurevial`,
      description,
    },
    twitter: {
      card: "summary_large_image",
      title: `${title} | Aurevial`,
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
