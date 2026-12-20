"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { LogIn, LogOut, Menu, Search, User, X } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import { TICKER_MAX_LENGTH, validateTickerInput } from "@/lib/security";
import { ThemeToggle } from "./ThemeToggle";

const NAV_ITEMS = [
  { href: "/market", label: "Markt-Report" },
  { href: "/news", label: "News" },
  { href: "/recommendations", label: "Kaufempfehlungen" },
  { href: "/watchlist", label: "Watchlist" },
  { href: "/stock", label: "Ticker-Suche" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, signOut, loading: authLoading } = useAuth();
  const { tickers } = useWatchlist();
  const [query, setQuery] = useState("");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`);

  const accountLabel =
    profile?.display_name ||
    (typeof user?.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ||
    (user?.email ? user.email.split("@")[0] : null) ||
    "Konto";

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = validateTickerInput(query);
    if (!result.valid) {
      setSearchError("Ungültiges Symbol (1–15 Zeichen).");
      return;
    }
    setSearchError(null);
    setMobileOpen(false);
    setQuery("");
    router.push(`/stock/${encodeURIComponent(result.normalized)}`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-canvas/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 lg:gap-6">
          <Link
            href="/"
            className="flex shrink-0 items-center gap-2.5 text-ink transition hover:opacity-85"
            aria-label="MarketPulse Startseite"
          >
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="1"
                y="1"
                width="26"
                height="26"
                rx="7"
                className="fill-surface stroke-brand/45"
                strokeWidth="1.25"
              />
              <path
                d="M6.5 18L11 13.5L14.5 16L21.5 9.5"
                className="stroke-brand"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="21.5" cy="9.5" r="2.1" className="fill-brand" />
            </svg>
            <span className="text-base font-semibold tracking-tight">MarketPulse</span>
          </Link>

          <nav aria-label="Hauptnavigation" className="hidden items-center gap-1 lg:flex">
            {NAV_ITEMS.filter((item) => item.href !== "/watchlist" || (!authLoading && Boolean(user))).map((item) => {
              const active = isActive(item.href);
              const showCount = item.href === "/watchlist" && tickers.length > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-sm font-medium whitespace-nowrap transition xl:px-3 ${
                    active
                      ? "bg-brand-soft text-brand"
                      : "text-ink-secondary hover:bg-elevated hover:text-ink"
                  }`}
                >
                  <span>{item.label}</span>
                  {showCount && (
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums ${
                        active ? "bg-brand/15 text-brand" : "bg-elevated text-ink-muted"
                      }`}
                    >
                      {tickers.length}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2 lg:flex">
          <form onSubmit={handleSearch} className="w-40 xl:w-52" role="search" noValidate>
            <div className="relative w-full">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                id="nav-ticker-search"
                type="search"
                maxLength={TICKER_MAX_LENGTH}
                spellCheck={false}
                autoComplete="off"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (searchError) setSearchError(null);
                }}
                placeholder="AAPL, SAP.DE"
                aria-label="Ticker suchen"
                aria-invalid={Boolean(searchError)}
                className={`w-full rounded-lg border bg-surface py-1.5 pl-8 pr-2.5 text-xs text-ink placeholder:text-ink-muted transition focus:outline-none xl:text-sm ${
                  searchError
                    ? "border-rose-500/70 focus:border-rose-500"
                    : "border-line focus:border-brand"
                }`}
              />
              {searchError && (
                <p
                  role="alert"
                  className="absolute left-0 top-full mt-1 rounded-md border border-line bg-surface px-2 py-0.5 text-[11px] text-rose-600 shadow-sm dark:text-rose-400"
                >
                  {searchError}
                </p>
              )}
            </div>
          </form>

          <ThemeToggle />

          {user ? (
            <div className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface p-0.5">
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-ink transition hover:bg-elevated"
                title={user.email || accountLabel}
              >
                <User className="h-3.5 w-3.5 text-brand" />
                <span className="max-w-[96px] truncate">{accountLabel}</span>
              </Link>
              <button
                id="nav-sign-out"
                type="button"
                onClick={() => void signOut()}
                aria-label="Abmelden"
                title="Abmelden"
                className="inline-flex h-7 w-7 items-center justify-center rounded-md text-ink-muted transition hover:bg-elevated hover:text-ink"
              >
                <LogOut className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <Link
              id="nav-login-link"
              href="/login"
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition ${
                isActive("/login")
                  ? "border-brand/40 bg-brand-soft text-brand"
                  : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink"
              }`}
            >
              <LogIn className="h-3.5 w-3.5" />
              <span>Anmelden</span>
            </Link>
          )}
        </div>

        <div className="flex items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            id="mobile-menu-toggle"
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label="Navigation öffnen"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-secondary transition hover:text-ink"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="border-t border-line bg-surface px-4 pb-4 pt-3 lg:hidden">
          <form onSubmit={handleSearch} className="mb-3" role="search" noValidate>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" />
              <input
                id="mobile-nav-ticker-search"
                type="search"
                maxLength={TICKER_MAX_LENGTH}
                spellCheck={false}
                autoComplete="off"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  if (searchError) setSearchError(null);
                }}
                placeholder="AAPL, NVDA, SAP.DE …"
                aria-label="Ticker suchen"
                aria-invalid={Boolean(searchError)}
                className={`w-full rounded-lg border bg-canvas py-2 pl-9 pr-3 text-sm text-ink placeholder:text-ink-muted focus:outline-none ${
                  searchError
                    ? "border-rose-500/70 focus:border-rose-500"
                    : "border-line focus:border-brand"
                }`}
              />
            </div>
            {searchError && (
              <p role="alert" className="mt-1.5 text-xs text-rose-600 dark:text-rose-400">
                {searchError}
              </p>
            )}
          </form>
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.filter((item) => item.href !== "/watchlist" || (!authLoading && Boolean(user))).map((item) => {
              const active = isActive(item.href);
              const showCount = item.href === "/watchlist" && tickers.length > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-brand-soft text-brand"
                      : "text-ink-secondary hover:bg-elevated hover:text-ink"
                  }`}
                >
                  <span>{item.label}</span>
                  {showCount && (
                    <span className="rounded bg-elevated px-1.5 py-0.5 font-mono text-[11px] text-ink-muted tabular-nums">
                      {tickers.length}
                    </span>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-line pt-3">
            {user ? (
              <div className="flex items-center justify-between gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex min-w-0 items-center gap-2 text-sm font-medium text-ink"
                >
                  <User className="h-4 w-4 shrink-0 text-brand" />
                  <span className="truncate">{accountLabel}</span>
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    void signOut();
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink-secondary"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Abmelden
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-canvas px-3.5 py-2 text-sm font-medium text-ink transition hover:border-brand hover:text-brand"
              >
                <LogIn className="h-4 w-4" />
                Anmelden / Registrieren
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
