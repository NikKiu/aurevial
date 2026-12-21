"use client";

import type { MouseEvent } from "react";
import { Star } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { interpolate } from "@/locales";
import { useWatchlist } from "./WatchlistProvider";

interface WatchlistButtonProps {
  ticker: string;
  compact?: boolean;
  className?: string;
}

export function WatchlistButton({
  ticker,
  compact = false,
  className = "",
}: WatchlistButtonProps) {
  const { t } = useTranslation();
  const { isWatched, toggleTicker } = useWatchlist();
  const normalized = ticker.trim().toUpperCase();
  const watched = isWatched(normalized);

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    event.stopPropagation();
    void toggleTicker(normalized);
  };

  const ariaLabel = interpolate(
    watched ? t.watchlist.toggleRemoveAria : t.watchlist.toggleAddAria,
    { ticker: normalized }
  );

  if (compact) {
    return (
      <button
        type="button"
        onClick={handleClick}
        aria-pressed={watched}
        aria-label={ariaLabel}
        title={watched ? t.watchlist.toggleSavedTitle : t.watchlist.toggleSaveTitle}
        className={`inline-flex shrink-0 items-center justify-center rounded-lg border p-1.5 transition ${
          watched
            ? "border-amber-500/35 bg-amber-500/12 text-amber-600 dark:text-amber-300"
            : "border-line bg-surface text-ink-muted hover:border-amber-500/35 hover:text-amber-600 dark:hover:text-amber-300"
        } ${className}`}
      >
        <Star className={`h-3.5 w-3.5 ${watched ? "fill-current" : ""}`} />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-pressed={watched}
      aria-label={ariaLabel}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
        watched
          ? "border-amber-500/35 bg-amber-500/12 text-amber-700 hover:bg-amber-500/20 dark:text-amber-300"
          : "border-line bg-surface text-ink-secondary hover:border-amber-500/40 hover:text-amber-700 dark:hover:text-amber-300"
      } ${className}`}
    >
      <Star className={`h-3.5 w-3.5 ${watched ? "fill-current" : ""}`} />
      <span>{watched ? t.watchlist.saved : t.watchlist.save}</span>
    </button>
  );
}
