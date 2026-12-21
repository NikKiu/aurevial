import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export type ThemePreference = "system" | "light" | "dark";
export type LanguagePreference = "de" | "en" | "ru";

export interface ProfileRow {
  id: string;
  display_name: string | null;
  theme_preference: ThemePreference | null;
  language_preference?: LanguagePreference | null;
  default_currency: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface WatchlistItemRow {
  id: string;
  user_id: string;
  ticker: string;
  note: string | null;
  created_at: string;
}

export interface UserNewsPreferencesRow {
  user_id: string;
  subscribed_topics: string[];
  subscribed_languages: string[];
  updated_at: string;
}

function isValidSupabaseUrl(raw: string): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === "https:") return true;
    return (
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    );
  } catch {
    return false;
  }
}

const supabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
const supabaseAnonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

export const isSupabaseConfigured =
  isValidSupabaseUrl(supabaseUrl) && supabaseAnonKey.length > 0;

let browserClient: SupabaseClient | null = null;

/**
 * Returns a lazy singleton Supabase browser client using only the public anon key.
 * All table access is enforced via Row Level Security (RLS) inside Supabase.
 */
export function getSupabaseClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) {
    return null;
  }
  if (typeof window === "undefined") {
    return null;
  }
  if (!browserClient) {
    browserClient = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return browserClient;
}
