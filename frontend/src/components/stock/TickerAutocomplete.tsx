"use client";

import { useRouter } from "next/navigation";
import {
  type FormEvent,
  type KeyboardEvent,
  useEffect,
  useId,
  useRef,
  useState,
} from "react";
import { Loader2, Search, X } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { searchSymbols } from "@/lib/api";
import { validateTickerInput } from "@/lib/security";
import type { SymbolSearchResult } from "@/lib/types";

export interface TickerAutocompleteProps {
  id: string;
  initialValue?: string;
  variant: "navbar" | "mobile-nav" | "page" | "compact-page";
  placeholder: string;
  ariaLabel: string;
  showSubmitButton?: boolean;
  clearOnSelect?: boolean;
  autoFocus?: boolean;
  onNavigate?: (symbol: string) => void;
}

export function TickerAutocomplete({
  id,
  initialValue = "",
  variant,
  placeholder,
  ariaLabel,
  showSubmitButton = false,
  clearOnSelect = false,
  autoFocus = false,
  onNavigate,
}: TickerAutocompleteProps) {
  const router = useRouter();
  const { t } = useTranslation();
  const listboxId = useId();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const debounceTimerRef = useRef<number | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [query, setQuery] = useState(initialValue);
  const [results, setResults] = useState<SymbolSearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [hasError, setHasError] = useState(false);
  const error = hasError ? t.search.noMatchError : null;
  const [submitting, setSubmitting] = useState(false);

  const cancelPending = () => {
    if (debounceTimerRef.current !== null) {
      window.clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }
    if (abortRef.current) {
      abortRef.current.abort();
      abortRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      cancelPending();
    };
  }, []);

  useEffect(() => {
    if (autoFocus) {
      inputRef.current?.focus();
    }
  }, [autoFocus]);

  useEffect(() => {
    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, []);

  const scheduleSearch = (rawValue: string) => {
    cancelPending();
    const trimmed = rawValue.trim();

    if (trimmed.length < 2) {
      setResults([]);
      setLoading(false);
      setHasSearched(false);
      setActiveIndex(-1);
      setOpen(false);
      return;
    }

    setLoading(true);
    setOpen(true);
    setActiveIndex(-1);

    debounceTimerRef.current = window.setTimeout(() => {
      const controller = new AbortController();
      abortRef.current = controller;
      searchSymbols(trimmed, controller.signal)
        .then((hits) => {
          if (abortRef.current !== controller) return;
          setResults(hits);
          setHasSearched(true);
          setLoading(false);
          setActiveIndex(hits.length > 0 ? 0 : -1);
        })
        .catch((err: unknown) => {
          if (err instanceof DOMException && err.name === "AbortError") {
            return;
          }
          if (abortRef.current !== controller) return;
          setResults([]);
          setHasSearched(true);
          setLoading(false);
        });
    }, 220);
  };

  const navigateToSymbol = (symbol: string) => {
    const validation = validateTickerInput(symbol);
    if (!validation.valid) {
      setHasError(true);
      return;
    }
    cancelPending();
    setHasError(false);
    setOpen(false);
    setActiveIndex(-1);
    setLoading(false);
    if (clearOnSelect) {
      setQuery("");
      setResults([]);
      setHasSearched(false);
    } else {
      setQuery(validation.normalized);
    }
    onNavigate?.(validation.normalized);
    router.push(`/stock/${encodeURIComponent(validation.normalized)}`);
  };

  const handleClear = () => {
    cancelPending();
    setQuery("");
    setResults([]);
    setLoading(false);
    setHasSearched(false);
    setActiveIndex(-1);
    setOpen(false);
    setHasError(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      setHasError(true);
      return;
    }

    if (open && activeIndex >= 0 && results[activeIndex]) {
      navigateToSymbol(results[activeIndex].symbol);
      return;
    }

    if (results.length > 0) {
      navigateToSymbol(results[0].symbol);
      return;
    }

    if (trimmed.length >= 2) {
      cancelPending();
      setSubmitting(true);
      setLoading(true);
      try {
        const hits = await searchSymbols(trimmed);
        setResults(hits);
        setHasSearched(true);
        if (hits.length > 0) {
          navigateToSymbol(hits[0].symbol);
          return;
        }
      } catch {
        // Fall through to direct ticker validation below.
      } finally {
        setSubmitting(false);
        setLoading(false);
      }
    }

    const validation = validateTickerInput(trimmed);
    if (validation.valid && !trimmed.includes(" ")) {
      navigateToSymbol(validation.normalized);
      return;
    }
    setHasError(true);
    setOpen(true);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      if (results.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev < results.length - 1 ? prev + 1 : 0));
    } else if (event.key === "ArrowUp") {
      if (results.length === 0) return;
      event.preventDefault();
      setOpen(true);
      setActiveIndex((prev) => (prev > 0 ? prev - 1 : results.length - 1));
    } else if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
    }
  };

  const trimmedLen = query.trim().length;
  const showDropdown =
    open && trimmedLen >= 2 && (loading || results.length > 0 || hasSearched);
  const isNavbar = variant === "navbar";
  const isMobileNav = variant === "mobile-nav";
  const isPageLarge = variant === "page";

  const inputPadding = isNavbar
    ? "py-1.5 pl-8 pr-7 text-xs"
    : isMobileNav
      ? "py-2 pl-9 pr-9 text-sm"
      : isPageLarge
        ? "py-3.5 pl-11 pr-10 text-sm sm:text-base"
        : "py-2.5 pl-10 pr-9 text-sm";

  const inputSurface = isMobileNav ? "bg-canvas" : "bg-surface";
  const inputRadius = isNavbar || isMobileNav ? "rounded-lg" : "rounded-xl";
  const iconSize = isPageLarge ? "h-5 w-5" : "h-4 w-4";
  const iconLeft = isNavbar ? "left-2.5" : isMobileNav ? "left-3" : "left-3.5";
  const dropdownAlign = isNavbar ? "right-0 min-w-[310px]" : "left-0 right-0";

  return (
    <div ref={containerRef} className="relative w-full">
      <form onSubmit={(e) => void handleSubmit(e)} role="search" noValidate>
        <div
          className={
            showSubmitButton ? "flex flex-col gap-2 sm:flex-row" : "relative"
          }
        >
          <div className="relative flex-1">
            <Search
              className={`pointer-events-none absolute top-1/2 -translate-y-1/2 text-ink-muted ${iconLeft} ${iconSize}`}
              aria-hidden="true"
            />
            <input
              ref={inputRef}
              id={id}
              type="text"
              role="combobox"
              maxLength={60}
              spellCheck={false}
              autoComplete="off"
              aria-label={ariaLabel}
              aria-expanded={showDropdown}
              aria-controls={listboxId}
              aria-autocomplete="list"
              aria-activedescendant={
                showDropdown && activeIndex >= 0 && results[activeIndex]
                  ? `${listboxId}-opt-${activeIndex}`
                  : undefined
              }
              aria-invalid={Boolean(error)}
              value={query}
              onChange={(event) => {
                const next = event.target.value;
                setQuery(next);
                if (hasError) setHasError(false);
                scheduleSearch(next);
              }}
              onFocus={() => {
                if (
                  trimmedLen >= 2 &&
                  (results.length > 0 || hasSearched || loading)
                ) {
                  setOpen(true);
                }
              }}
              onKeyDown={handleKeyDown}
              placeholder={placeholder}
              className={`w-full border text-ink placeholder:text-ink-muted transition focus:outline-none ${inputRadius} ${inputSurface} ${inputPadding} ${
                error
                  ? "border-negative focus:border-negative"
                  : "border-line focus:border-brand"
              }`}
            />

            <div className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {loading && (
                <Loader2
                  className="h-3.5 w-3.5 animate-spin text-brand"
                  aria-label={t.search.searching}
                />
              )}
              {query.length > 0 && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label={t.search.clearAria}
                  className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-ink-muted transition hover:bg-elevated hover:text-ink"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {showDropdown && (
              <div
                className={`absolute top-full z-40 mt-1.5 overflow-hidden rounded-xl border border-line-strong bg-elevated shadow-xl ${dropdownAlign}`}
              >
                {loading && results.length === 0 ? (
                  <div className="flex items-center gap-2 px-4 py-3 text-xs text-ink-secondary">
                    <Loader2
                      className="h-3.5 w-3.5 animate-spin text-brand"
                      aria-hidden="true"
                    />
                    <span>{t.search.searching}</span>
                  </div>
                ) : results.length === 0 ? (
                  <div className="px-4 py-3 text-xs text-ink-secondary">
                    {t.search.noResults}
                  </div>
                ) : (
                  <ul
                    id={listboxId}
                    role="listbox"
                    aria-label={t.search.resultsAria}
                    className="max-h-80 divide-y divide-line overflow-y-auto"
                  >
                    {results.map((item, idx) => {
                      const active = idx === activeIndex;
                      return (
                        <li
                          key={`${item.symbol}-${idx}`}
                          id={`${listboxId}-opt-${idx}`}
                          role="option"
                          aria-selected={active}
                        >
                          <button
                            type="button"
                            onMouseEnter={() => setActiveIndex(idx)}
                            onMouseDown={(event) => {
                              event.preventDefault();
                              navigateToSymbol(item.symbol);
                            }}
                            className={`flex w-full cursor-pointer items-center justify-between gap-3 px-3.5 py-2.5 text-left transition ${
                              active ? "bg-brand-soft" : "hover:bg-canvas"
                            }`}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm">
                                <span className="font-mono font-bold text-ink">
                                  {item.symbol}
                                </span>
                              </p>
                              <p className="truncate text-xs text-ink-secondary">
                                {item.name}
                              </p>
                            </div>
                            <span className="shrink-0 rounded-md border border-line bg-canvas px-2 py-0.5 font-mono text-[10px] font-medium whitespace-nowrap text-ink-muted">
                              {item.exchange} · {item.type}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            )}
          </div>

          {showSubmitButton && (
            <button
              id="ticker-search-submit"
              type="submit"
              disabled={submitting}
              className={`shrink-0 cursor-pointer rounded-xl bg-brand px-5 font-semibold text-brand-ink transition hover:bg-brand-hover disabled:opacity-60 ${
                isPageLarge ? "py-3.5 text-sm" : "py-2.5 text-sm"
              }`}
            >
              {t.stock.analyzeButton}
            </button>
          )}
        </div>

        {error && (
          <p
            role="alert"
            className={
              isNavbar
                ? "absolute left-0 top-full z-40 mt-1 rounded-md border border-negative-border bg-elevated px-2.5 py-1 text-[11px] text-negative shadow-sm"
                : "mt-1.5 text-xs text-negative"
            }
          >
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
