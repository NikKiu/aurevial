"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";

import { fetchMarketReport, getCachedMarketReport } from "@/lib/api";
import type { IndexQuote, NewsItem } from "@/lib/types";
import { VerticalChartJourney } from "./VerticalChartJourney";

const MarketTerrainScene = dynamic(
  () => import("./MarketTerrainScene").then((module) => module.MarketTerrainScene),
  { ssr: false },
);

export function LandingView() {
  const landingRootRef = useRef<HTMLDivElement | null>(null);
  const [previewIndices, setPreviewIndices] = useState<IndexQuote[] | null>(() => {
    const cached = getCachedMarketReport();
    if (!cached) return null;
    return cached.indices.some((idx) => idx.price !== null) ? cached.indices : null;
  });
  const [previewNews, setPreviewNews] = useState<NewsItem[] | null>(() => {
    const cached = getCachedMarketReport();
    return cached && cached.news.length > 0 ? cached.news.slice(0, 4) : null;
  });
  const [updatedAt, setUpdatedAt] = useState<string | null>(() => {
    const cached = getCachedMarketReport();
    return cached?.updated_at ?? null;
  });

  // Silent, non-blocking refresh so hero terminal and stations enrich with live market data.
  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    fetchMarketReport(controller.signal)
      .then((res) => {
        if (!active) return;
        const validIndices = res.indices.filter((idx) => idx.price !== null);
        if (validIndices.length > 0) {
          setPreviewIndices(res.indices);
        }
        if (res.news.length > 0) {
          setPreviewNews(res.news.slice(0, 4));
        }
        if (res.updated_at) {
          setUpdatedAt(res.updated_at);
        }
      })
      .catch(() => {
        // Keep the landing stage smooth and uncluttered if the backend is cold-starting.
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  return (
    <div
      ref={landingRootRef}
      className="relative isolate -mt-6 -mb-14 text-ink sm:-mt-8"
    >
      <MarketTerrainScene scrollRootRef={landingRootRef} />
      <VerticalChartJourney
        indices={previewIndices}
        news={previewNews}
        updatedAt={updatedAt}
      />
    </div>
  );
}
