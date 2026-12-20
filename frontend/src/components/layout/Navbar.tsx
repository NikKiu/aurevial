"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { FormEvent, useState } from "react";
import { Menu, Search, X } from "lucide-react";

const NAV_ITEMS = [
  { href: "/", label: "Markt-Report" },
  { href: "/recommendations", label: "Kaufempfehlungen" },
  { href: "/stock", label: "Ticker-Suche" },
];

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [mobileOpen, setMobileOpen] = useState(false);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname.startsWith(`${href}/`);
  };

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleaned = query.trim().toUpperCase();
    if (!cleaned) return;
    setMobileOpen(false);
    setQuery("");
    router.push(`/stock/${encodeURIComponent(cleaned)}`);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#090c10]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="flex items-center gap-2.5 text-slate-100 transition hover:opacity-90"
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
                fill="#0f172a"
                stroke="rgba(56,189,248,0.35)"
                strokeWidth="1.2"
              />
              <path
                d="M6.5 18L11 13.5L14.5 16L21.5 9.5"
                stroke="#38bdf8"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="21.5" cy="9.5" r="2" fill="#34d399" />
            </svg>
            <span className="text-base font-semibold tracking-tight">MarketPulse</span>
          </Link>

          <nav aria-label="Hauptnavigation" className="hidden items-center gap-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-slate-800/80 text-sky-300"
                      : "text-slate-400 hover:bg-slate-800/40 hover:text-slate-100"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <form
          onSubmit={handleSearch}
          className="hidden w-full max-w-xs items-center md:flex"
          role="search"
        >
          <div className="relative w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <input
              id="nav-ticker-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Ticker suchen (z. B. AAPL, SAP.DE)"
              aria-label="Ticker suchen"
              className="w-full rounded-lg border border-slate-700/70 bg-[#0f141b] py-1.5 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 transition focus:border-sky-400/60 focus:outline-none"
            />
          </div>
        </form>

        <button
          id="mobile-menu-toggle"
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Navigation öffnen"
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-[#0f141b] text-slate-300 transition hover:text-slate-100 md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-slate-800/80 bg-[#0b1016] px-4 pb-4 pt-3 md:hidden">
          <form onSubmit={handleSearch} className="mb-3" role="search">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                id="mobile-nav-ticker-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="AAPL, NVDA, SAP.DE …"
                aria-label="Ticker suchen"
                className="w-full rounded-lg border border-slate-700/70 bg-[#0f141b] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder:text-slate-500 focus:border-sky-400/60 focus:outline-none"
              />
            </div>
          </form>
          <nav aria-label="Mobile Navigation" className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3.5 py-2.5 text-sm font-medium transition ${
                    active
                      ? "bg-slate-800/80 text-sky-300"
                      : "text-slate-300 hover:bg-slate-800/50"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      )}
    </header>
  );
}
