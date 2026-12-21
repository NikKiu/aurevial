"use client";

import type { HTMLAttributes, PointerEvent } from "react";

interface SpotlightCardProps extends HTMLAttributes<HTMLDivElement> {
  as?: "div" | "article";
}

/** React Bits inspired spotlight card with subtle surface glow and 1px edge highlight on pointer devices. */
export function SpotlightCard({
  as = "div",
  className = "",
  onPointerMove,
  onPointerLeave,
  children,
  ...props
}: SpotlightCardProps) {
  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === "mouse" || event.pointerType === "pen") {
      const rect = event.currentTarget.getBoundingClientRect();
      event.currentTarget.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
      event.currentTarget.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
      event.currentTarget.dataset.spotActive = "true";
    }
    onPointerMove?.(event as PointerEvent<HTMLDivElement>);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
    delete event.currentTarget.dataset.spotActive;
    onPointerLeave?.(event as PointerEvent<HTMLDivElement>);
  };

  const Tag = as;

  return (
    <Tag
      {...(props as HTMLAttributes<HTMLElement>)}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className={`spotlight-card ${className}`}
    >
      {children}
    </Tag>
  );
}
