"use client";

import { useEffect } from "react";
import {
  FULL_NEWS_HUB_QUERY,
  fetchMarketReport,
  fetchNewsHub,
  fetchRecommendations,
} from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";

export function DataPreloader() {
  const { loading } = useAuth();

  useEffect(() => {
    if (loading) return;
    void Promise.allSettled([
      fetchMarketReport(),
      fetchNewsHub(FULL_NEWS_HUB_QUERY),
      fetchRecommendations(),
    ]);
  }, [loading]);

  return null;
}
