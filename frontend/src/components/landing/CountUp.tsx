"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { getIntlLocale, type AppLocale } from "@/locales";

interface CountUpProps {
  value: number;
  locale: AppLocale;
  decimals?: number;
  signed?: boolean;
  prefix?: string;
  suffix?: string;
  durationMs?: number;
  startRatio?: number;
  className?: string;
}

/** React Bits inspired one-shot CountUp with SSR-safe initial output and reduced-motion support. */
export function CountUp({
  value,
  locale,
  decimals = 0,
  signed = false,
  prefix = "",
  suffix = "",
  durationMs = 900,
  startRatio = 0,
  className = "",
}: CountUpProps) {
  const spanRef = useRef<HTMLSpanElement | null>(null);
  const animatedRef = useRef(false);
  const [displayValue, setDisplayValue] = useState<number | null>(null);

  useEffect(() => {
    const el = spanRef.current;
    if (!el || animatedRef.current) return undefined;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      animatedRef.current = true;
      return undefined;
    }

    let rafId: number | null = null;
    const observer = new IntersectionObserver(
      (entries) => {
        if (animatedRef.current) return;
        const visible = entries.some((entry) => entry.isIntersecting);
        if (!visible) return;

        animatedRef.current = true;
        observer.disconnect();

        const startValue = value * startRatio;
        const startTime = performance.now();

        const step = (now: number) => {
          const elapsed = now - startTime;
          const progress = Math.min(1, Math.max(0, elapsed / durationMs));
          const eased = 1 - Math.pow(1 - progress, 3);
          const next = startValue + (value - startValue) * eased;

          if (progress < 1) {
            setDisplayValue(next);
            rafId = window.requestAnimationFrame(step);
          } else {
            setDisplayValue(null);
          }
        };

        rafId = window.requestAnimationFrame(step);
      },
      { threshold: 0.2 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
      }
    };
  }, [value, durationMs, startRatio]);

  const formatted = useMemo(() => {
    const numeric = displayValue ?? value;
    const intlLocale = getIntlLocale(locale);
    const absFormatted = Math.abs(numeric).toLocaleString(intlLocale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    const sign =
      signed && numeric > 0
        ? "+"
        : numeric < 0
        ? "-"
        : "";
    return `${prefix}${sign}${absFormatted}${suffix}`;
  }, [displayValue, value, locale, decimals, signed, prefix, suffix]);

  return (
    <span ref={spanRef} className={`tabular-nums ${className}`}>
      {formatted}
    </span>
  );
}
