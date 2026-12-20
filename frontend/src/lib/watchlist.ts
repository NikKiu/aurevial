import type { SupabaseClient } from "@supabase/supabase-js";

import { validateTickerInput } from "./security";
import type { WatchlistItemRow } from "./supabase";

export const GUEST_WATCHLIST_STORAGE_KEY = "marketpulse_guest_watchlist_v1";
const MAX_WATCHLIST_ITEMS = 100;

export interface WatchlistEntry {
  ticker: string;
  note: string | null;
  created_at: string | null;
}

export function normalizeWatchlistTicker(raw: string): string | null {
  const result = validateTickerInput(raw);
  if (!result.valid) return null;
  return result.normalized;
}

export function readGuestWatchlist(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(GUEST_WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const valid: string[] = [];
    for (const item of parsed) {
      if (typeof item !== "string") continue;
      const normalized = normalizeWatchlistTicker(item);
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      valid.push(normalized);
      if (valid.length >= MAX_WATCHLIST_ITEMS) break;
    }
    return valid;
  } catch {
    return [];
  }
}

export function writeGuestWatchlist(tickers: string[]): void {
  if (typeof window === "undefined") return;
  try {
    const seen = new Set<string>();
    const clean: string[] = [];
    for (const raw of tickers) {
      const normalized = normalizeWatchlistTicker(raw);
      if (!normalized || seen.has(normalized)) continue;
      seen.add(normalized);
      clean.push(normalized);
      if (clean.length >= MAX_WATCHLIST_ITEMS) break;
    }
    window.localStorage.setItem(GUEST_WATCHLIST_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota or private-mode errors cleanly.
  }
}

export function clearGuestWatchlist(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(GUEST_WATCHLIST_STORAGE_KEY);
  } catch {
    // Ignore storage access errors cleanly.
  }
}

export async function fetchRemoteWatchlist(
  supabase: SupabaseClient,
  userId: string
): Promise<WatchlistEntry[]> {
  const { data, error } = await supabase
    .from("watchlist_items")
    .select("id, user_id, ticker, note, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    throw error;
  }

  const rows = (data ?? []) as WatchlistItemRow[];
  const seen = new Set<string>();
  const entries: WatchlistEntry[] = [];
  for (const row of rows) {
    const normalized = normalizeWatchlistTicker(row.ticker);
    if (!normalized || seen.has(normalized)) continue;
    seen.add(normalized);
    entries.push({
      ticker: normalized,
      note: row.note ?? null,
      created_at: row.created_at ?? null,
    });
  }
  return entries;
}

/**
 * Migrates guest localStorage tickers into Supabase watchlist_items once upon login.
 * Conflicts on (user_id, ticker) are ignored so existing entries remain untouched.
 */
export async function migrateGuestWatchlistToSupabase(
  supabase: SupabaseClient,
  userId: string
): Promise<number> {
  const localTickers = readGuestWatchlist();
  if (localTickers.length === 0) {
    return 0;
  }

  const rows = localTickers.map((ticker) => ({
    user_id: userId,
    ticker,
  }));

  const { error } = await supabase
    .from("watchlist_items")
    .upsert(rows, { onConflict: "user_id,ticker", ignoreDuplicates: true });

  if (error) {
    throw error;
  }

  clearGuestWatchlist();
  return rows.length;
}

export async function addRemoteWatchlistItem(
  supabase: SupabaseClient,
  userId: string,
  ticker: string,
  note?: string | null
): Promise<void> {
  const normalized = normalizeWatchlistTicker(ticker);
  if (!normalized) {
    throw new Error("Ungültiges Ticker-Symbol.");
  }

  const payload: { user_id: string; ticker: string; note?: string | null } = {
    user_id: userId,
    ticker: normalized,
  };
  if (note !== undefined) {
    payload.note = note;
  }

  const { error } = await supabase
    .from("watchlist_items")
    .upsert(payload, { onConflict: "user_id,ticker", ignoreDuplicates: true });

  if (error) {
    throw error;
  }
}

export async function removeRemoteWatchlistItem(
  supabase: SupabaseClient,
  userId: string,
  ticker: string
): Promise<void> {
  const normalized = normalizeWatchlistTicker(ticker);
  if (!normalized) return;

  const { error } = await supabase
    .from("watchlist_items")
    .delete()
    .eq("user_id", userId)
    .eq("ticker", normalized);

  if (error) {
    throw error;
  }
}
