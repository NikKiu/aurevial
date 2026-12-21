"use client";

import type { RefObject } from "react";

import { useTranslation } from "@/components/i18n/LocaleProvider";

interface StationNavigationProps {
  activeStation: number;
  onSelectStation: (index: number) => void;
  progressFillRef: RefObject<HTMLDivElement | null>;
  reducedMotion: boolean;
}

const STATION_CODES = ["00", "01", "02", "03", "04"] as const;

export function StationNavigation({
  activeStation,
  onSelectStation,
  progressFillRef,
  reducedMotion,
}: StationNavigationProps) {
  const { t } = useTranslation();

  const labels = [
    t.landing.stationLabels.s0,
    t.landing.stationLabels.s1,
    t.landing.stationLabels.s2,
    t.landing.stationLabels.s3,
    t.landing.stationLabels.s4,
  ];
  const ariaLabels = [
    t.landing.stationAria.s0,
    t.landing.stationAria.s1,
    t.landing.stationAria.s2,
    t.landing.stationAria.s3,
    t.landing.stationAria.s4,
  ];

  return (
    <>
      {/* Desktop right-side vertical progress rail */}
      <aside
        aria-label={t.landing.hud.navAria}
        className="pointer-events-auto fixed right-5 top-1/2 z-30 hidden -translate-y-1/2 lg:flex"
      >
        <div className="landing-hud-chip flex flex-col items-center gap-3 rounded-full px-2 py-3.5">
          {!reducedMotion && (
            <div
              className="relative h-20 w-[2px] overflow-hidden rounded-full bg-[#11224D]/18 dark:bg-line-strong/60"
              aria-hidden="true"
            >
              <div
                ref={progressFillRef}
                className="h-full w-full origin-top scale-y-0 bg-[#B8923A] dark:bg-[#E5C76B]"
              />
            </div>
          )}
          <nav className="flex flex-col items-center gap-2">
            {STATION_CODES.map((code, index) => {
              const active = activeStation === index;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onSelectStation(index)}
                  aria-label={ariaLabels[index]}
                  aria-current={active ? "step" : undefined}
                  title={labels[index]}
                  className="group relative flex h-6 w-6 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
                >
                  <span
                    className={`rounded-full transition-all duration-200 ${
                      active
                        ? "h-2.5 w-2.5 bg-[#B8923A] ring-2 ring-[#11224D]/35 shadow-[0_0_10px_rgba(184,146,58,0.52)] dark:bg-[#E5C76B] dark:ring-[#E5C76B]/30 dark:shadow-[0_0_10px_rgba(229,199,107,0.65)]"
                        : "h-1.5 w-1.5 bg-[#11224D]/45 group-hover:h-2 group-hover:w-2 group-hover:bg-[#11224D] dark:bg-ink-muted/60 dark:group-hover:bg-ink"
                    }`}
                  />
                  <span
                    className={`pointer-events-none absolute right-8 whitespace-nowrap rounded-md px-2 py-0.5 font-mono text-[10px] transition-opacity duration-150 ${
                      active
                        ? "landing-hud-chip border-[#11224D]/22 font-semibold text-[#11224D] opacity-100 dark:border-[#E5C76B]/30 dark:text-[#E5C76B]"
                        : "landing-hud-chip font-medium text-ink-secondary opacity-0 group-hover:opacity-100"
                    }`}
                  >
                    {labels[index]}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </aside>

      {/* Mobile bottom five-point progress pill (clears 40px landing footer cleanly at 100% scroll) */}
      <nav
        aria-label={t.landing.hud.navAria}
        className="landing-hud-chip pointer-events-auto fixed bottom-12 left-1/2 z-30 flex -translate-x-1/2 items-center gap-1 rounded-full px-2.5 py-1.5 lg:hidden"
      >
        {STATION_CODES.map((code, index) => {
          const active = activeStation === index;
          return (
            <button
              key={code}
              type="button"
              onClick={() => onSelectStation(index)}
              aria-label={ariaLabels[index]}
              aria-current={active ? "step" : undefined}
              className="flex h-7 w-7 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
            >
              <span
                className={`rounded-full transition-all duration-200 ${
                  active
                    ? "h-2.5 w-2.5 bg-[#B8923A] ring-2 ring-[#11224D]/35 shadow-[0_0_8px_rgba(184,146,58,0.52)] dark:bg-[#E5C76B] dark:ring-[#E5C76B]/30 dark:shadow-[0_0_8px_rgba(229,199,107,0.65)]"
                    : "h-1.5 w-1.5 bg-[#11224D]/45 dark:bg-ink-muted/65"
                }`}
              />
            </button>
          );
        })}
      </nav>
    </>
  );
}
