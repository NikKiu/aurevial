"use client";

import type { HTMLAttributes, PointerEvent } from "react";

export interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  as?: "div" | "article" | "section";
  interactive?: boolean;
  tilt?: boolean;
}

/** Lightweight GPU-friendly card with optional desktop-only cursor glow and lift. */
export function SpotlightCard({
  as = "div",
  interactive = true,
  tilt = false,
  className = "",
  onPointerMove,
  onPointerLeave,
  children,
  ...props
}: SpotlightCardProps) {
  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (
      interactive &&
      (event.pointerType === "mouse" || event.pointerType === "pen")
    ) {
      const rect = event.currentTarget.getBoundingClientRect();
      event.currentTarget.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
      event.currentTarget.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
      event.currentTarget.dataset.spotActive = "true";
    }
    if (
      tilt &&
      (event.pointerType === "mouse" || event.pointerType === "pen")
    ) {
      const rect = event.currentTarget.getBoundingClientRect();
      const x = (event.clientX - rect.left) / rect.width - 0.5;
      const y = (event.clientY - rect.top) / rect.height - 0.5;
      event.currentTarget.style.setProperty("--tilt-x", `${-y * 8}deg`);
      event.currentTarget.style.setProperty("--tilt-y", `${x * 8}deg`);
      event.currentTarget.style.setProperty("--glare-x", `${(x + 0.5) * 100}%`);
      event.currentTarget.style.setProperty("--glare-y", `${(y + 0.5) * 100}%`);
      event.currentTarget.dataset.tiltActive = "true";
    }
    onPointerMove?.(event as PointerEvent<HTMLDivElement>);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
    if (interactive) {
      delete event.currentTarget.dataset.spotActive;
    }
    delete event.currentTarget.dataset.tiltActive;
    onPointerLeave?.(event as PointerEvent<HTMLDivElement>);
  };

  const Tag = as;
  const surfaceClasses = interactive
    ? `editorial-surface editorial-surface-interactive spotlight-surface${tilt ? " tilt-glass-card" : ""}`
    : "editorial-surface";

  return (
    <Tag
      {...(props as HTMLAttributes<HTMLElement>)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`${surfaceClasses} ${className}`}
    >
      {children}
    </Tag>
  );
}

export function TiltGlassCard(props: Omit<SpotlightCardProps, "tilt">) {
  return <SpotlightCard {...props} tilt />;
}
