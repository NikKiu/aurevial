"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { getSupabaseClient } from "@/lib/supabase";
import {
  addRemoteWatchlistItem,
  fetchRemoteWatchlist,
  migrateGuestWatchlistToSupabase,
  normalizeWatchlistTicker,
  readGuestWatchlist,
  removeRemoteWatchlistItem,
  writeGuestWatchlist,
  type WatchlistEntry,
} from "@/lib/watchlist";
import { interpolate } from "@/locales";

interface WatchlistContextValue {
  entries: WatchlistEntry[];
  tickers: string[];
  loading: boolean;
  syncMode: "supabase" | "local";
  migratedCount: number;
  error: string | null;
  clearError: () => void;
  isWatched: (rawTicker: string) => boolean;
  addTicker: (rawTicker: string) => Promise<boolean>;
  removeTicker: (rawTicker: string) => Promise<void>;
  toggleTicker: (rawTicker: string) => Promise<void>;
}

const WatchlistContext = createContext<WatchlistContextValue | null>(null);

export function WatchlistProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading, configured } = useAuth();
  const { t } = useTranslation();
  const [entries, setEntries] = useState<WatchlistEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [migratedCount, setMigratedCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const lastMigratedUserRef = useRef<string | null>(null);

  const syncMode: "supabase" | "local" = configured && user ? "supabase" : "local";

  useEffect(() => {
    if (authLoading) return;

    let active = true;
    const supabase = configured && user ? getSupabaseClient() : null;

    if (supabase && user) {
      const userId = user.id;
      const shouldMigrate = lastMigratedUserRef.current !== userId;

      const syncRemote = async () => {
        let migrated = 0;
        if (shouldMigrate) {
          lastMigratedUserRef.current = userId;
          try {
            migrated = await migrateGuestWatchlistToSupabase(supabase, userId);
          } catch {
            if (active) {
              setError(t.watchlist.migrateError);
            }
          }
        }
        const remote = await fetchRemoteWatchlist(supabase, userId);
        return { remote, migrated };
      };

      syncRemote()
        .then(({ remote, migrated }) => {
          if (!active) return;
          setEntries(remote);
          if (migrated > 0) {
            setMigratedCount(migrated);
          }
          setError(null);
        })
        .catch(() => {
          if (!active) return;
          setError(t.watchlist.loadError);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      lastMigratedUserRef.current = null;
      Promise.resolve().then(() => {
        if (!active) return;
        const guestTickers = readGuestWatchlist();
        setEntries(
          guestTickers.map((ticker) => ({
            ticker,
            note: null,
            created_at: null,
          }))
        );
        setMigratedCount(0);
        setError(null);
        setLoading(false);
      });
    }

    return () => {
      active = false;
    };
  }, [authLoading, configured, user, t.watchlist.migrateError, t.watchlist.loadError]);

  const tickers = useMemo(() => entries.map((e) => e.ticker), [entries]);
  const tickerSet = useMemo(() => new Set(tickers), [tickers]);

  const isWatched = useCallback(
    (rawTicker: string) => {
      const normalized = (rawTicker || "").trim().toUpperCase();
      return tickerSet.has(normalized);
    },
    [tickerSet]
  );

  const addTicker = useCallback(
    async (rawTicker: string): Promise<boolean> => {
      const normalized = normalizeWatchlistTicker(rawTicker);
      if (!normalized) {
        setError(t.watchlist.invalidTickerError);
        return false;
      }
      if (tickerSet.has(normalized)) {
        return true;
      }

      setError(null);
      const previous = entries;
      const optimistic: WatchlistEntry[] = [
        { ticker: normalized, note: null, created_at: new Date().toISOString() },
        ...entries,
      ];
      setEntries(optimistic);

      const supabase = configured && user ? getSupabaseClient() : null;
      if (supabase && user) {
        try {
          await addRemoteWatchlistItem(supabase, user.id, normalized);
          return true;
        } catch {
          setEntries(previous);
          setError(interpolate(t.watchlist.saveError, { ticker: normalized }));
          return false;
        }
      } else {
        writeGuestWatchlist(optimistic.map((item) => item.ticker));
        return true;
      }
    },
    [configured, entries, tickerSet, user, t.watchlist.invalidTickerError, t.watchlist.saveError]
  );

  const removeTicker = useCallback(
    async (rawTicker: string): Promise<void> => {
      const normalized = (rawTicker || "").trim().toUpperCase();
      if (!normalized || !tickerSet.has(normalized)) return;

      setError(null);
      const previous = entries;
      const updated = entries.filter((item) => item.ticker !== normalized);
      setEntries(updated);

      const supabase = configured && user ? getSupabaseClient() : null;
      if (supabase && user) {
        try {
          await removeRemoteWatchlistItem(supabase, user.id, normalized);
        } catch {
          setEntries(previous);
          setError(interpolate(t.watchlist.removeError, { ticker: normalized }));
        }
      } else {
        writeGuestWatchlist(updated.map((item) => item.ticker));
      }
    },
    [configured, entries, tickerSet, user, t.watchlist.removeError]
  );

  const toggleTicker = useCallback(
    async (rawTicker: string): Promise<void> => {
      const normalized = (rawTicker || "").trim().toUpperCase();
      if (tickerSet.has(normalized)) {
        await removeTicker(normalized);
      } else {
        await addTicker(normalized);
      }
    },
    [addTicker, removeTicker, tickerSet]
  );

  const clearError = useCallback(() => setError(null), []);

  const value = useMemo<WatchlistContextValue>(
    () => ({
      entries,
      tickers,
      loading,
      syncMode,
      migratedCount,
      error,
      clearError,
      isWatched,
      addTicker,
      removeTicker,
      toggleTicker,
    }),
    [
      entries,
      tickers,
      loading,
      syncMode,
      migratedCount,
      error,
      clearError,
      isWatched,
      addTicker,
      removeTicker,
      toggleTicker,
    ]
  );

  return <WatchlistContext.Provider value={value}>{children}</WatchlistContext.Provider>;
}

export function useWatchlist(): WatchlistContextValue {
  const ctx = useContext(WatchlistContext);
  if (!ctx) {
    throw new Error("useWatchlist must be used inside WatchlistProvider");
  }
  return ctx;
}
