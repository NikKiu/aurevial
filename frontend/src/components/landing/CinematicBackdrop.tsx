"use client";

import { useEffect, useRef } from "react";
import { useReducedMotion, type MotionValue } from "framer-motion";

interface CinematicBackdropProps {
  scrollProgress: MotionValue<number>;
  className?: string;
}

export function CinematicBackdrop({
  scrollProgress,
  className = "",
}: CinematicBackdropProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d", { alpha: false });
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId: number | null = null;
    let isDark = document.documentElement.classList.contains("dark");

    // Pointer drift target (normalized -0.5 .. 0.5)
    let targetX = 0;
    let targetY = 0;
    let currentX = 0;
    let currentY = 0;

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      width = Math.max(1, Math.floor(rect.width));
      height = Math.max(1, Math.floor(rect.height));
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const drawRibbon = (
      baseY: number,
      amplitude: number,
      freq: number,
      phase: number,
      thickness: number,
      colorTop: string,
      colorMid: string
    ) => {
      const steps = 36;
      const stepX = width / steps;

      ctx.save();
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const x = i * stepX;
        const normX = i / steps;
        const env = Math.sin(normX * Math.PI);
        const y =
          baseY +
          Math.sin(normX * freq * Math.PI + phase) * amplitude * (0.45 + env * 0.55) +
          Math.cos(normX * (freq * 0.5) * Math.PI - phase * 0.6) * (amplitude * 0.35);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const x = i * stepX;
        const normX = i / steps;
        const env = Math.sin(normX * Math.PI);
        const y =
          baseY +
          thickness * (0.4 + env * 0.6) +
          Math.sin(normX * freq * Math.PI + phase + 0.55) * amplitude * (0.4 + env * 0.5) +
          Math.cos(normX * (freq * 0.5) * Math.PI - phase * 0.5) * (amplitude * 0.3);
        ctx.lineTo(x, y);
      }
      ctx.closePath();

      const grad = ctx.createLinearGradient(0, baseY - amplitude, width, baseY + thickness + amplitude);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(0.28, colorTop);
      grad.addColorStop(0.58, colorMid);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = grad;
      ctx.fill();
      ctx.restore();
    };

    const drawFrame = (timeMs: number) => {
      if (width <= 0 || height <= 0) return;
      const t = shouldReduceMotion ? 0 : timeMs * 0.00022;
      const progress = Math.max(0, Math.min(1, scrollProgress.get()));

      currentX += (targetX - currentX) * 0.035;
      currentY += (targetY - currentY) * 0.035;

      const driftX = shouldReduceMotion ? 0 : currentX * width * 0.085;
      const driftY = shouldReduceMotion ? 0 : currentY * height * 0.075;
      const scrollShiftY = shouldReduceMotion ? 0 : progress * height * 0.18;

      // 1. Base editorial canvas fill
      const baseGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (isDark) {
        baseGrad.addColorStop(0, "#07090D");
        baseGrad.addColorStop(0.55, "#0B0D11");
        baseGrad.addColorStop(1, "#0B0D11");
      } else {
        baseGrad.addColorStop(0, "#F4F6F8");
        baseGrad.addColorStop(0.5, "#F8F9FA");
        baseGrad.addColorStop(1, "#F8F9FA");
      }
      ctx.fillStyle = baseGrad;
      ctx.fillRect(0, 0, width, height);

      // 2. Volumetric key light glow (soft focal pool)
      const focalX = width * 0.5 + driftX + Math.sin(t * 0.9) * width * 0.04;
      const focalY = height * 0.34 + driftY - scrollShiftY * 0.55 + Math.cos(t * 0.7) * height * 0.025;
      const keyRadius = Math.max(width, height) * 0.62;
      const keyGlow = ctx.createRadialGradient(focalX, focalY, 0, focalX, focalY, keyRadius);
      if (isDark) {
        keyGlow.addColorStop(0, "rgba(16, 185, 129, 0.17)");
        keyGlow.addColorStop(0.32, "rgba(16, 185, 129, 0.075)");
        keyGlow.addColorStop(0.68, "rgba(15, 23, 42, 0.16)");
        keyGlow.addColorStop(1, "rgba(7, 9, 13, 0)");
      } else {
        keyGlow.addColorStop(0, "rgba(16, 185, 129, 0.115)");
        keyGlow.addColorStop(0.35, "rgba(255, 255, 255, 0.65)");
        keyGlow.addColorStop(0.7, "rgba(226, 232, 240, 0.25)");
        keyGlow.addColorStop(1, "rgba(248, 249, 250, 0)");
      }
      ctx.fillStyle = keyGlow;
      ctx.fillRect(0, 0, width, height);

      // 3. Secondary cool teal atmospheric veil
      const secX = width * 0.24 - driftX * 0.7 + Math.cos(t * 0.55) * width * 0.05;
      const secY = height * 0.62 + driftY * 0.4 - scrollShiftY * 0.3;
      const secRadius = Math.max(width, height) * 0.48;
      const secGlow = ctx.createRadialGradient(secX, secY, 0, secX, secY, secRadius);
      if (isDark) {
        secGlow.addColorStop(0, "rgba(20, 184, 166, 0.09)");
        secGlow.addColorStop(0.55, "rgba(30, 41, 59, 0.08)");
        secGlow.addColorStop(1, "rgba(11, 13, 17, 0)");
      } else {
        secGlow.addColorStop(0, "rgba(20, 184, 166, 0.065)");
        secGlow.addColorStop(0.55, "rgba(203, 213, 225, 0.18)");
        secGlow.addColorStop(1, "rgba(248, 249, 250, 0)");
      }
      ctx.fillStyle = secGlow;
      ctx.fillRect(0, 0, width, height);

      // 4. Organic silk-like volumetric light ribbons
      const ribbonBaseY = height * 0.68 - scrollShiftY * 0.45 + driftY * 0.25;
      if (isDark) {
        drawRibbon(
          ribbonBaseY - 40,
          38,
          1.7,
          t * 1.6 + progress * 1.4,
          150,
          "rgba(16, 185, 129, 0.075)",
          "rgba(20, 184, 166, 0.04)"
        );
        drawRibbon(
          ribbonBaseY + 25,
          28,
          2.1,
          -t * 1.2 + progress * 0.9 + 1.2,
          120,
          "rgba(148, 163, 184, 0.045)",
          "rgba(16, 185, 129, 0.05)"
        );
      } else {
        drawRibbon(
          ribbonBaseY - 35,
          34,
          1.6,
          t * 1.4 + progress * 1.2,
          145,
          "rgba(5, 150, 105, 0.055)",
          "rgba(255, 255, 255, 0.45)"
        );
        drawRibbon(
          ribbonBaseY + 30,
          26,
          2.0,
          -t * 1.1 + progress * 0.8 + 1.1,
          115,
          "rgba(148, 163, 184, 0.11)",
          "rgba(16, 185, 129, 0.04)"
        );
      }

      // 5. Fine horizon specular line for filmic depth
      const horizonY = height * 0.72 - scrollShiftY * 0.35 + driftY * 0.12;
      ctx.save();
      ctx.beginPath();
      const steps = 40;
      for (let i = 0; i <= steps; i++) {
        const nx = i / steps;
        const x = nx * width;
        const y = horizonY + Math.sin(nx * Math.PI * 1.8 + t * 1.3 + progress * 1.5) * 20;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const lineGrad = ctx.createLinearGradient(0, horizonY, width, horizonY);
      if (isDark) {
        lineGrad.addColorStop(0, "rgba(16, 185, 129, 0)");
        lineGrad.addColorStop(0.5, "rgba(52, 211, 153, 0.24)");
        lineGrad.addColorStop(1, "rgba(16, 185, 129, 0)");
      } else {
        lineGrad.addColorStop(0, "rgba(5, 150, 105, 0)");
        lineGrad.addColorStop(0.5, "rgba(5, 150, 105, 0.18)");
        lineGrad.addColorStop(1, "rgba(5, 150, 105, 0)");
      }
      ctx.strokeStyle = lineGrad;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();

      // 6. Soft corner vignette for editorial focus
      const vignette = ctx.createRadialGradient(
        width * 0.5,
        height * 0.45,
        Math.min(width, height) * 0.24,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.76
      );
      if (isDark) {
        vignette.addColorStop(0, "rgba(7, 9, 13, 0)");
        vignette.addColorStop(1, "rgba(5, 7, 10, 0.62)");
      } else {
        vignette.addColorStop(0, "rgba(248, 249, 250, 0)");
        vignette.addColorStop(1, "rgba(226, 232, 240, 0.34)");
      }
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, width, height);
    };

    const startLoop = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      const tick = (now: number) => {
        drawFrame(now);
        if (!shouldReduceMotion) {
          rafId = requestAnimationFrame(tick);
        }
      };
      rafId = requestAnimationFrame(tick);
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse" && event.pointerType !== "pen") return;
      targetX = event.clientX / Math.max(1, window.innerWidth) - 0.5;
      targetY = event.clientY / Math.max(1, window.innerHeight) - 0.5;
    };

    resize();
    drawFrame(0);

    const resizeObserver = new ResizeObserver(() => {
      resize();
      if (shouldReduceMotion) drawFrame(0);
    });
    resizeObserver.observe(canvas);

    const themeObserver = new MutationObserver(() => {
      isDark = document.documentElement.classList.contains("dark");
      if (shouldReduceMotion) drawFrame(0);
    });
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    if (!shouldReduceMotion) {
      window.addEventListener("pointermove", handlePointerMove, { passive: true });
      startLoop();
    }

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("pointermove", handlePointerMove);
    };
  }, [scrollProgress, shouldReduceMotion]);

  return (
    <div aria-hidden="true" className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      <canvas ref={canvasRef} className="block h-full w-full" />

      {/* Subtle inline SVG film-grain texture (CSP-safe, zero external requests) */}
      <svg
        className="absolute inset-0 h-full w-full opacity-[0.032] mix-blend-overlay dark:opacity-[0.048]"
        xmlns="http://www.w3.org/2000/svg"
      >
        <filter id="marketpulse-film-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.78"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#marketpulse-film-grain)" />
      </svg>

      {/* Seamless fade into page canvas */}
      <div
        className="absolute inset-x-0 bottom-0 h-36"
        style={{
          background:
            "linear-gradient(to bottom, transparent 0%, var(--bg-canvas) 100%)",
        }}
      />
    </div>
  );
}
