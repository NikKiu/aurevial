"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

interface LandingScrollContextValue {
  scrollToElement: (target: string | HTMLElement | null) => void;
}

const LandingScrollContext = createContext<LandingScrollContextValue>({
  scrollToElement: () => undefined,
});

export function LandingMotionProvider({ children }: { children: ReactNode }) {
  const lenisRef = useRef<Lenis | null>(null);

  useEffect(() => {
    const reducedMedia = window.matchMedia("(prefers-reduced-motion: reduce)");
    gsap.registerPlugin(ScrollTrigger);

    if (reducedMedia.matches) {
      return undefined;
    }

    const lenis = new Lenis({
      lerp: 0.085,
      smoothWheel: true,
      syncTouch: false,
    });
    lenisRef.current = lenis;

    const onScroll = () => ScrollTrigger.update();
    lenis.on("scroll", onScroll);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    const refreshRaf = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(refreshRaf);
      lenis.off("scroll", onScroll);
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  const scrollToElement = useCallback((target: string | HTMLElement | null) => {
    if (typeof window === "undefined" || !target) return;
    const el =
      typeof target === "string" ? document.getElementById(target) : target;
    if (!el) return;

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (lenisRef.current && !reduced) {
      lenisRef.current.scrollTo(el, { offset: -88, duration: 1.05 });
      return;
    }

    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - 88);
    window.scrollTo({ top, behavior: reduced ? "auto" : "smooth" });
  }, []);

  const value = useMemo<LandingScrollContextValue>(
    () => ({ scrollToElement }),
    [scrollToElement]
  );

  return (
    <LandingScrollContext.Provider value={value}>
      {children}
    </LandingScrollContext.Provider>
  );
}

export function useLandingScroll() {
  return useContext(LandingScrollContext);
}
