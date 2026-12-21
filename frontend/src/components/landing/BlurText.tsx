"use client";

import { Fragment, useEffect, useRef, useState } from "react";

interface BlurTextProps {
  text: string;
  className?: string;
  animateOnMount?: boolean;
  delayStepMs?: number;
}

/** React Bits inspired staggered word reveal with clean reduced-motion fallback and natural wrapping. */
export function BlurText({
  text,
  className = "",
  animateOnMount = false,
  delayStepMs = 42,
}: BlurTextProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const [revealed, setRevealed] = useState(animateOnMount);

  useEffect(() => {
    if (animateOnMount) return undefined;
    const el = containerRef.current;
    if (!el) return undefined;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setRevealed(true);
          observer.disconnect();
        }
      },
      { threshold: 0.2 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [animateOnMount]);

  const words = text.trim().split(/\s+/).filter(Boolean);

  return (
    <span ref={containerRef} className={`inline ${className}`}>
      {words.map((word, index) => (
        <Fragment key={`${word}-${index}`}>
          <span
            className={
              animateOnMount
                ? "blur-word-mount"
                : revealed
                ? "blur-word blur-word-visible"
                : "blur-word"
            }
            style={
              animateOnMount
                ? { animationDelay: `${index * delayStepMs}ms` }
                : { transitionDelay: `${Math.min(index, 8) * delayStepMs}ms` }
            }
          >
            {word}
          </span>
          {index < words.length - 1 ? " " : null}
        </Fragment>
      ))}
    </span>
  );
}
