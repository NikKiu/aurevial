"use client";

import { type HTMLAttributes } from "react";

/** BlurText style word reveal with a fully readable reduced-motion fallback. */
export function BlurText({ children, className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span {...props} className={`blur-text ${className}`}>{children}</span>;
}
