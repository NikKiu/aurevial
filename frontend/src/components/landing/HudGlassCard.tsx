"use client";

import type { HTMLAttributes, PointerEvent } from "react";

export interface HudGlassCardProps extends HTMLAttributes<HTMLDivElement> {
  as?: "div" | "article";
  interactive?: boolean;
}

/**
 * GPU-accelerated Premium Glass HUD surface with cursor-tracking warm-gold spotlight hover.
 * Mutates only CSS custom properties and data attributes on mouse/pen events (zero React state).
 */
export function HudGlassCard({
  as = "div",
  interactive = true,
  className = "",
  onPointerMove,
  onPointerLeave,
  children,
  ...props
}: HudGlassCardProps) {
  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (
      interactive &&
      (event.pointerType === "mouse" || event.pointerType === "pen")
    ) {
      const rect = event.currentTarget.getBoundingClientRect();
      event.currentTarget.style.setProperty("--hud-spot-x", `${event.clientX - rect.left}px`);
      event.currentTarget.style.setProperty("--hud-spot-y", `${event.clientY - rect.top}px`);
      event.currentTarget.dataset.hudSpot = "true";
    }
    onPointerMove?.(event as PointerEvent<HTMLDivElement>);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
    if (interactive) {
      delete event.currentTarget.dataset.hudSpot;
    }
    onPointerLeave?.(event as PointerEvent<HTMLDivElement>);
  };

  const Tag = as;

  return (
    <Tag
      {...(props as HTMLAttributes<HTMLElement>)}
      onPointerMove={interactive ? handlePointerMove : onPointerMove}
      onPointerLeave={interactive ? handlePointerLeave : onPointerLeave}
      className={`landing-hud-panel ${interactive ? "landing-hud-interactive" : ""} ${className}`}
    >
      {children}
    </Tag>
  );
}
