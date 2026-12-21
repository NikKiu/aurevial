import type { SupabaseClient } from "@supabase/supabase-js";

import { normalizeLanguages, normalizeTopics } from "./newsConfig";
import type { UserNewsPreferencesRow } from "./supabase";
import type { NewsLanguage, NewsTopic } from "./types";

export interface NewsPreferencesState {
  topics: NewsTopic[];
  languages: NewsLanguage[];
  hasSavedRow: boolean;
  updatedAt: string | null;
}

export async function fetchUserNewsPreferences(
  supabase: SupabaseClient,
  userId: string
): Promise<NewsPreferencesState | null> {
  const { data, error } = await supabase
    .from("user_news_preferences")
    .select("user_id, subscribed_topics, subscribed_languages, updated_at")
    .eq("user_id", userId)
    .maybeSingle();

  if (error) {
    throw error;
  }

  if (!data) {
    return null;
  }

  const row = data as UserNewsPreferencesRow;
  return {
    topics: normalizeTopics(row.subscribed_topics),
    languages: normalizeLanguages(row.subscribed_languages),
    hasSavedRow: true,
    updatedAt: row.updated_at || null,
  };
}

export async function saveUserNewsPreferences(
  supabase: SupabaseClient,
  userId: string,
  topics: NewsTopic[],
  languages: NewsLanguage[]
): Promise<NewsPreferencesState> {
  const safeTopics = normalizeTopics(topics);
  const safeLanguages = normalizeLanguages(languages);
  const nowIso = new Date().toISOString();

  const { error } = await supabase.from("user_news_preferences").upsert(
    {
      user_id: userId,
      subscribed_topics: safeTopics,
      subscribed_languages: safeLanguages,
      updated_at: nowIso,
    },
    { onConflict: "user_id" }
  );

  if (error) {
    throw error;
  }

  return {
    topics: safeTopics,
    languages: safeLanguages,
    hasSavedRow: true,
    updatedAt: nowIso,
  };
}
