"use client";

import { useEffect, useState } from "react";

import { fetchMarketReport } from "@/lib/api";
import type { IndexQuote, NewsItem } from "@/lib/types";
import { HorizontalChartJourney } from "./HorizontalChartJourney";
import { LandingMotionProvider } from "./LandingMotionProvider";

export function LandingView() {
  const [previewIndices, setPreviewIndices] = useState<IndexQuote[] | null>(null);
  const [previewNews, setPreviewNews] = useState<NewsItem[] | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);

  // Silent, non-blocking fetch so stations enrich with live market data when the backend is awake.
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
    <div className="-mt-6 -mb-14 bg-canvas text-ink sm:-mt-8">
      <LandingMotionProvider>
        <HorizontalChartJourney
          indices={previewIndices}
          news={previewNews}
          updatedAt={updatedAt}
        />
      </LandingMotionProvider>
    </div>
  );
}
