"use client";

import { useEffect } from "react";
import { fetchMarketReport, fetchNewsHub, fetchRecommendations } from "@/lib/api";
import { useAuth } from "@/components/auth/AuthProvider";
import { useNewsPreferences } from "@/components/news/NewsPreferencesProvider";

export function DataPreloader() {
  const { user, loading } = useAuth();
  const { topics, languages, loading: prefsLoading } = useNewsPreferences();

  useEffect(() => {
    if (loading) return;
    void Promise.allSettled([
      fetchMarketReport(),
      fetchNewsHub({ category: "all", limit: 60 }),
      fetchRecommendations(),
    ]);
  }, [loading]);

  useEffect(() => {
    if (loading || !user || prefsLoading) return;
    void fetchNewsHub({
      category: "all",
      topics,
      languages,
      limit: 60,
    }).catch(() => {
      // Preload failures are non-fatal; /news handles retries cleanly.
    });
  }, [loading, user, prefsLoading, topics, languages]);

  return null;
}
