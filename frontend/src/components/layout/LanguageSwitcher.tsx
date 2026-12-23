"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, ChevronDown, Globe } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { SUPPORTED_LOCALES, type AppLocale } from "@/locales";

const emptySubscribe = () => () => {};

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { locale, t, setLocale } = useTranslation();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || compact) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, compact]);

  if (!mounted) {
    return (
      <div
        className={`inline-flex shrink-0 items-center rounded-lg border border-line bg-surface p-px ${
          compact ? "h-8 w-[84px]" : "h-8 w-[68px]"
        }`}
        aria-hidden="true"
      />
    );
  }

  if (compact) {
    return (
      <div
        className="inline-flex h-8 shrink-0 items-center rounded-lg border border-line bg-surface p-px"
        role="group"
        aria-label={t.language.selectLabel}
      >
        {SUPPORTED_LOCALES.map((code: AppLocale) => {
          const active = locale === code;
          return (
            <button
              key={code}
              id={`lang-mobile-${code}`}
              type="button"
              onClick={() => setLocale(code)}
              title={t.language.names[code]}
              aria-label={t.language.names[code]}
              aria-pressed={active}
              aria-current={active ? "true" : undefined}
              className={`inline-flex h-7 items-center justify-center rounded-md px-1.5 font-mono text-xs font-semibold uppercase transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 focus-visible:ring-offset-surface ${
                active
                  ? "bg-elevated text-brand shadow-xs"
                  : "text-ink-muted hover:text-ink"
              }`}
            >
              {code.toUpperCase()}
            </button>
          );
        })}
      </div>
    );
  }

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        id="lang-switcher-trigger"
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t.language.selectLabel}
        title={t.language.selectLabel}
        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-line bg-surface px-2 font-mono text-xs font-semibold uppercase text-ink transition hover:border-line-strong hover:text-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-1 focus-visible:ring-offset-surface"
      >
        <Globe
          className="h-3.5 w-3.5 shrink-0 text-ink-muted"
          aria-hidden="true"
        />
        <span>{locale.toUpperCase()}</span>
        <ChevronDown
          className={`h-3 w-3 shrink-0 text-ink-muted transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label={t.language.selectLabel}
          className="absolute right-0 top-full z-50 mt-1.5 w-36 rounded-xl border border-line-strong bg-elevated p-1 shadow-xl"
        >
          {SUPPORTED_LOCALES.map((code: AppLocale) => {
            const active = locale === code;
            return (
              <button
                key={code}
                id={`lang-${code}`}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setLocale(code);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${
                  active
                    ? "bg-brand-soft font-semibold text-brand"
                    : "text-ink-secondary hover:bg-canvas hover:text-ink"
                }`}
              >
                <span className="inline-flex items-center gap-2">
                  <span className="font-mono font-semibold uppercase">
                    {code.toUpperCase()}
                  </span>
                  <span className="truncate">{t.language.names[code]}</span>
                </span>
                {active && (
                  <Check
                    className="h-3.5 w-3.5 shrink-0 text-brand"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
