"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useState, useSyncExternalStore } from "react";
import { LogIn, LogOut, Menu, Search, User, X } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { AurevialLogo } from "@/components/AurevialLogo";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { TickerAutocomplete } from "@/components/stock/TickerAutocomplete";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { ThemeToggle } from "./ThemeToggle";

const emptySubscribe = () => () => {};

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 focus-visible:ring-offset-canvas";

export function Navbar() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { user, profile, signOut, loading: authLoading } = useAuth();
  const { tickers } = useWatchlist();
  const { t } = useTranslation();
  const hydrated = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const showAuthUi = hydrated && !authLoading && Boolean(user);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [desktopSearchPath, setDesktopSearchPath] = useState<string | null>(
    null,
  );
  const desktopSearchOpen = desktopSearchPath === pathname;
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > 8;
      setScrolled((prev) => (prev === next ? prev : next));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!desktopSearchOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setDesktopSearchPath(null);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [desktopSearchOpen]);

  const isBriefingTab =
    pathname === "/news" && searchParams.get("tab") === "briefing";

  const navItems = [
    { href: "/market", label: t.nav.market },
    { href: "/news", label: t.nav.news },
    { href: "/news?tab=briefing", label: t.nav.briefing },
    { href: "/recommendations", label: t.nav.recommendations },
    { href: "/watchlist", label: t.nav.watchlist },
    { href: "/stock", label: t.nav.stockSearch },
  ];

  const isActive = (href: string) => {
    if (href === "/news?tab=briefing") return isBriefingTab;
    if (href === "/news") {
      return (
        (pathname === "/news" && !isBriefingTab) ||
        pathname.startsWith("/news/")
      );
    }
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const accountLabel =
    profile?.display_name ||
    (typeof user?.user_metadata?.display_name === "string"
      ? user.user_metadata.display_name
      : null) ||
    (user?.email ? user.email.split("@")[0] : null) ||
    t.nav.account;

  const isLanding = pathname === "/";

  return (
    <header
      className={`${
        isLanding ? "fixed inset-x-0 top-0 z-50" : "sticky top-0 z-40"
      } border-b transition-[background-color,border-color,box-shadow] duration-200 ${
        scrolled
          ? "border-line bg-canvas/82 shadow-[0_1px_12px_-4px_rgba(15,23,42,0.08)] backdrop-blur-md dark:shadow-[0_1px_16px_-4px_rgba(0,0,0,0.5)]"
          : isLanding
            ? "border-line/40 bg-canvas/65 backdrop-blur-md"
            : "border-line/50 bg-canvas/75 backdrop-blur-sm"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-3 px-4 sm:px-6 xl:gap-5">
        {/* Zone 1: Brand */}
        <Link
          href="/"
          className={`shrink-0 rounded-lg transition hover:opacity-85 ${FOCUS_RING}`}
          aria-label={t.nav.homeAria}
        >
          <AurevialLogo size={30} />
        </Link>

        {/* Zone 2: Navigation */}
        <nav
          aria-label={t.nav.mainAria}
          className="hidden shrink-0 items-center gap-1.5 lg:flex xl:gap-2.5 2xl:gap-4"
        >
          {navItems
            .filter((item) => item.href !== "/watchlist" || showAuthUi)
            .map((item) => {
              const active = isActive(item.href);
              const isBriefingLink = item.href === "/news?tab=briefing";
              const showCount =
                item.href === "/watchlist" && tickers.length > 0;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  prefetch
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium whitespace-nowrap transition xl:px-2.5 2xl:text-sm ${FOCUS_RING} ${
                    active
                      ? isBriefingLink
                        ? "bg-gold-soft text-gold-text"
                        : "bg-brand-soft text-brand"
                      : "text-ink-secondary hover:bg-elevated hover:text-ink"
                  }`}
                >
                  <span>{item.label}</span>
                  {showCount && (
                    <span
                      className={`rounded px-1.5 py-0.5 font-mono text-[10px] leading-none tabular-nums ${
                        active
                          ? "bg-brand/15 text-brand"
                          : "bg-elevated text-ink-muted"
                      }`}
                    >
                      {tickers.length}
                    </span>
                  )}
                </Link>
              );
            })}
        </nav>

        {/* Zone 3: Flexible Search + Compact Utility Zone */}
        <div className="hidden min-w-0 flex-1 items-center justify-end gap-2 lg:flex xl:gap-2.5">
          {/* Inline search for xl+ (>= 1280px) */}
          <div className="hidden min-w-0 max-w-44 flex-1 shrink transition-[width] duration-200 xl:block 2xl:max-w-60">
            <TickerAutocomplete
              id="nav-ticker-search"
              variant="navbar"
              placeholder={t.nav.searchPlaceholder}
              ariaLabel={t.nav.searchAria}
              clearOnSelect
            />
          </div>

          {/* Compact search toggle for lg (1024px–1279px) */}
          <button
            id="nav-search-toggle"
            type="button"
            onClick={() =>
              setDesktopSearchPath((prev) =>
                prev === pathname ? null : pathname,
              )
            }
            aria-expanded={desktopSearchOpen}
            aria-label={t.nav.searchAria}
            title={t.nav.searchAria}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line bg-surface text-ink-secondary transition hover:border-line-strong hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand xl:hidden"
          >
            {desktopSearchOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Search className="h-4 w-4" />
            )}
          </button>

          <div className="flex shrink-0 items-center gap-1.5 xl:gap-2">
            <LanguageSwitcher />
            <ThemeToggle />

            {showAuthUi ? (
              <div className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-elevated/85 p-0.5">
                <Link
                  href="/login"
                  className={`inline-flex min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-ink transition hover:bg-elevated ${FOCUS_RING}`}
                  title={user?.email || accountLabel}
                >
                  <User className="h-3.5 w-3.5 shrink-0 text-brand" />
                  <span className="max-w-[100px] truncate xl:max-w-[140px]">
                    {accountLabel}
                  </span>
                </Link>
                <button
                  id="nav-sign-out"
                  type="button"
                  onClick={() => void signOut()}
                  aria-label={t.nav.signOut}
                  title={t.nav.signOut}
                  className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-ink-muted transition hover:bg-elevated hover:text-ink ${FOCUS_RING}`}
                >
                  <LogOut className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <Link
                id="nav-login-link"
                href="/login"
                className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition ${FOCUS_RING} ${
                  isActive("/login")
                    ? "border-brand/40 bg-brand-soft text-brand"
                    : "border-line bg-surface text-ink-secondary hover:border-line-strong hover:text-ink"
                }`}
              >
                <LogIn className="h-3.5 w-3.5 shrink-0" />
                <span>{t.nav.signIn}</span>
              </Link>
            )}
          </div>
        </div>

        {/* Mobile controls (< lg) */}
        <div className="flex shrink-0 items-center gap-2 lg:hidden">
          <ThemeToggle />
          <button
            id="mobile-menu-toggle"
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-expanded={mobileOpen}
            aria-label={t.nav.openMenuAria}
            className={`inline-flex h-9 w-9 items-center justify-center rounded-lg border border-line bg-surface text-ink-secondary transition hover:border-line-strong hover:text-ink ${FOCUS_RING}`}
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Collapsible desktop search tray for lg (1024px–1279px) */}
      {desktopSearchOpen && (
        <div className="hidden border-t border-line bg-surface/95 px-6 py-2.5 backdrop-blur-md lg:block xl:hidden">
          <div className="mx-auto max-w-xl">
            <TickerAutocomplete
              id="lg-nav-ticker-search"
              variant="mobile-nav"
              placeholder={t.nav.searchPlaceholderMobile}
              ariaLabel={t.nav.searchAria}
              clearOnSelect
              autoFocus
              onNavigate={() => setDesktopSearchPath(null)}
            />
          </div>
        </div>
      )}

      {mobileOpen && (
        <div className="border-t border-line bg-surface px-4 pb-4 pt-3 lg:hidden">
          <div className="mb-3">
            <TickerAutocomplete
              id="mobile-nav-ticker-search"
              variant="mobile-nav"
              placeholder={t.nav.searchPlaceholderMobile}
              ariaLabel={t.nav.searchAria}
              clearOnSelect
              onNavigate={() => setMobileOpen(false)}
            />
          </div>

          <nav aria-label={t.nav.mobileAria} className="flex flex-col gap-1">
            {navItems
              .filter((item) => item.href !== "/watchlist" || showAuthUi)
              .map((item) => {
                const active = isActive(item.href);
                const isBriefingLink = item.href === "/news?tab=briefing";
                const showCount =
                  item.href === "/watchlist" && tickers.length > 0;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    prefetch
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${FOCUS_RING} ${
                      active
                        ? isBriefingLink
                          ? "bg-gold-soft text-gold-text"
                          : "bg-brand-soft text-brand"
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

          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-3">
            <span className="text-xs font-medium text-ink-secondary">
              {t.nav.languageLabel}
            </span>
            <LanguageSwitcher compact />
          </div>

          <div className="mt-3 border-t border-line pt-3">
            {showAuthUi ? (
              <div className="flex items-center justify-between gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className={`inline-flex min-w-0 items-center gap-2 rounded-md text-sm font-medium text-ink ${FOCUS_RING}`}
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
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-line bg-canvas px-3 py-1.5 text-xs font-medium text-ink-secondary transition hover:border-line-strong hover:text-ink ${FOCUS_RING}`}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  {t.nav.signOut}
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                onClick={() => setMobileOpen(false)}
                className={`flex w-full items-center justify-center gap-2 rounded-lg border border-line bg-canvas px-3.5 py-2 text-sm font-medium text-ink transition hover:border-brand hover:text-brand ${FOCUS_RING}`}
              >
                <LogIn className="h-4 w-4" />
                {t.nav.signInOrRegister}
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
