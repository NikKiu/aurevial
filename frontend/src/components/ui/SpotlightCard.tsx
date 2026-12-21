"use client";

import type { HTMLAttributes, PointerEvent } from "react";

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  as?: "div" | "article" | "section";
  interactive?: boolean;
}

/** Lightweight GPU-friendly card with optional desktop-only cursor glow and lift. */
export function SpotlightCard({
  as = "div",
  interactive = true,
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
    onPointerMove?.(event as PointerEvent<HTMLDivElement>);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
    if (interactive) {
      delete event.currentTarget.dataset.spotActive;
    }
    onPointerLeave?.(event as PointerEvent<HTMLDivElement>);
  };

  const Tag = as;
  const surfaceClasses = interactive
    ? "editorial-surface editorial-surface-interactive spotlight-surface"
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
