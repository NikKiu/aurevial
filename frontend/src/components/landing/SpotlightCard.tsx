"use client";

import { type HTMLAttributes, type PointerEvent } from "react";

/** Local React Bits inspired spotlight surface. */
export function SpotlightCard({ className = "", onPointerMove, ...props }: HTMLAttributes<HTMLDivElement>) {
  const move = (event: PointerEvent<HTMLDivElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--spot-x", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--spot-y", `${event.clientY - rect.top}px`);
    onPointerMove?.(event);
  };
  return <div {...props} onPointerMove={move} className={`spotlight-card ${className}`} />;
}
