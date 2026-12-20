"use client";

import { useEffect, useRef } from "react";
import type { MotionValue } from "framer-motion";
import { useReducedMotion } from "framer-motion";
import { useTheme } from "next-themes";

interface Vec3 {
  x: number;
  y: number;
  z: number;
}

interface Projected {
  x: number;
  y: number;
  z: number;
  scale: number;
}

const CANDLES: { x: number; open: number; close: number; low: number; high: number; z: number }[] = [
  { x: -1.65, open: -0.25, close: 0.1, low: -0.45, high: 0.28, z: -0.25 },
  { x: -1.32, open: 0.08, close: -0.14, low: -0.32, high: 0.22, z: -0.18 },
  { x: -0.99, open: -0.12, close: 0.22, low: -0.28, high: 0.4, z: -0.1 },
  { x: -0.66, open: 0.2, close: 0.45, low: 0.02, high: 0.62, z: -0.04 },
  { x: -0.33, open: 0.42, close: 0.26, low: 0.12, high: 0.56, z: 0.02 },
  { x: 0.0, open: 0.24, close: 0.58, low: 0.08, high: 0.78, z: 0.08 },
  { x: 0.33, open: 0.55, close: 0.42, low: 0.28, high: 0.72, z: 0.14 },
  { x: 0.66, open: 0.4, close: 0.78, low: 0.26, high: 0.96, z: 0.18 },
  { x: 0.99, open: 0.76, close: 0.92, low: 0.58, high: 1.08, z: 0.24 },
  { x: 1.32, open: 0.9, close: 0.68, low: 0.55, high: 1.02, z: 0.28 },
  { x: 1.65, open: 0.66, close: 1.04, low: 0.54, high: 1.22, z: 0.34 },
];

const ORBIT_NODES: { angle: number; radius: number; y: number; label: string }[] = [
  { angle: 0.35, radius: 2.05, y: 0.35, label: "DAX" },
  { angle: 1.95, radius: 2.05, y: 0.55, label: "S&P 500" },
  { angle: 3.55, radius: 2.05, y: 0.22, label: "NVDA" },
  { angle: 5.05, radius: 2.05, y: 0.48, label: "SAP.DE" },
];

function projectPoint(
  p: Vec3,
  rotX: number,
  rotY: number,
  width: number,
  height: number
): Projected {
  const cosY = Math.cos(rotY);
  const sinY = Math.sin(rotY);
  const x1 = p.x * cosY - p.z * sinY;
  const z1 = p.x * sinY + p.z * cosY;

  const cosX = Math.cos(rotX);
  const sinX = Math.sin(rotX);
  const y2 = p.y * cosX - z1 * sinX;
  const z2 = p.y * sinX + z1 * cosX;

  const fov = Math.min(width, height) * 0.88;
  const dist = 4.65;
  const depth = Math.max(1.2, dist + z2);
  const scale = fov / depth;

  return {
    x: width / 2 + x1 * scale,
    y: height * 0.56 - y2 * scale,
    z: z2,
    scale,
  };
}

export function MarketScene3D({
  scrollProgress,
}: {
  scrollProgress: MotionValue<number>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerRef = useRef({ x: 0, y: 0 });
  const shouldReduceMotion = useReducedMotion();
  const { resolvedTheme } = useTheme();

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const isDark = resolvedTheme === "dark";
    const colors = {
      mesh: isDark ? "rgba(148, 163, 184, 0.22)" : "rgba(15, 23, 42, 0.14)",
      meshHighlight: isDark ? "rgba(16, 185, 129, 0.42)" : "rgba(5, 150, 105, 0.34)",
      ring: isDark ? "rgba(16, 185, 129, 0.32)" : "rgba(5, 150, 105, 0.28)",
      ringAlt: isDark ? "rgba(148, 163, 184, 0.18)" : "rgba(15, 23, 42, 0.12)",
      bull: isDark ? "#10b981" : "#059669",
      bullFill: isDark ? "rgba(16, 185, 129, 0.78)" : "rgba(5, 150, 105, 0.78)",
      bear: isDark ? "#f43f5e" : "#e11d48",
      bearFill: isDark ? "rgba(244, 63, 94, 0.75)" : "rgba(225, 29, 72, 0.75)",
      nodeBg: isDark ? "#13161c" : "#ffffff",
      nodeBorder: isDark ? "rgba(16, 185, 129, 0.5)" : "rgba(5, 150, 105, 0.45)",
      nodeText: isDark ? "#e2e8f0" : "#0f172a",
      glow: isDark ? "rgba(16, 185, 129, 0.14)" : "rgba(16, 185, 129, 0.11)",
    };

    let width = 0;
    let height = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      width = Math.max(260, rect.width);
      height = Math.max(260, rect.height);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const drawFrame = (timeSec: number) => {
      const progress = shouldReduceMotion ? 0.15 : scrollProgress.get();
      const rotY =
        -0.48 +
        progress * 2.15 +
        (shouldReduceMotion ? 0 : timeSec * 0.16 + pointerRef.current.x * 0.28);
      const rotX =
        0.46 -
        progress * 0.22 +
        (shouldReduceMotion ? 0 : pointerRef.current.y * 0.14);

      ctx.clearRect(0, 0, width, height);

      // Soft radial core glow (no neon border)
      const grad = ctx.createRadialGradient(
        width * 0.5,
        height * 0.52,
        width * 0.04,
        width * 0.5,
        height * 0.52,
        Math.min(width, height) * 0.5
      );
      grad.addColorStop(0, colors.glow);
      grad.addColorStop(1, "transparent");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // 1. Dynamic 3D Market Surface Mesh
      const cols = 12;
      const rows = 9;
      const wavePhase = shouldReduceMotion ? 0 : timeSec * 0.9;

      for (let r = 0; r < rows; r++) {
        const z = -1.65 + (r / (rows - 1)) * 3.3;
        ctx.beginPath();
        for (let c = 0; c < cols; c++) {
          const x = -2.1 + (c / (cols - 1)) * 4.2;
          const y =
            -0.78 +
            Math.sin(x * 1.15 + wavePhase) * 0.12 +
            Math.cos(z * 1.25 - wavePhase * 0.7) * 0.1 +
            (x + 2.1) * 0.08;
          const pt = projectPoint({ x, y, z }, rotX, rotY, width, height);
          if (c === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = r === 4 ? colors.meshHighlight : colors.mesh;
        ctx.lineWidth = r === 4 ? 1.4 : 0.95;
        ctx.stroke();
      }

      for (let c = 0; c < cols; c++) {
        const x = -2.1 + (c / (cols - 1)) * 4.2;
        ctx.beginPath();
        for (let r = 0; r < rows; r++) {
          const z = -1.65 + (r / (rows - 1)) * 3.3;
          const y =
            -0.78 +
            Math.sin(x * 1.15 + wavePhase) * 0.12 +
            Math.cos(z * 1.25 - wavePhase * 0.7) * 0.1 +
            (x + 2.1) * 0.08;
          const pt = projectPoint({ x, y, z }, rotX, rotY, width, height);
          if (r === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = colors.mesh;
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }

      // 2. Tilted 3D Data Orbit Rings
      const drawRing = (radius: number, tilt: number, color: string, lineWidth: number) => {
        const steps = 64;
        ctx.beginPath();
        for (let i = 0; i <= steps; i++) {
          const a = (i / steps) * Math.PI * 2;
          const x = Math.cos(a) * radius;
          const z = Math.sin(a) * radius;
          const y = Math.sin(a) * tilt + 0.15;
          const pt = projectPoint({ x, y, z }, rotX, rotY, width, height);
          if (i === 0) ctx.moveTo(pt.x, pt.y);
          else ctx.lineTo(pt.x, pt.y);
        }
        ctx.strokeStyle = color;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      };

      drawRing(2.05, 0.34, colors.ring, 1.3);
      drawRing(1.52, -0.26, colors.ringAlt, 1.0);

      // 3. 3D Candlesticks sorted back-to-front
      const sortedCandles = CANDLES.map((c) => {
        const center = projectPoint(
          { x: c.x, y: (c.open + c.close) / 2, z: c.z },
          rotX,
          rotY,
          width,
          height
        );
        return { candle: c, depth: center.z };
      }).sort((a, b) => b.depth - a.depth);

      // Connecting trend spline across candlestick closes
      ctx.beginPath();
      CANDLES.forEach((c, idx) => {
        const pt = projectPoint({ x: c.x, y: c.close, z: c.z }, rotX, rotY, width, height);
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = colors.bull;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      for (const { candle } of sortedCandles) {
        const isBull = candle.close >= candle.open;
        const pLow = projectPoint({ x: candle.x, y: candle.low, z: candle.z }, rotX, rotY, width, height);
        const pHigh = projectPoint({ x: candle.x, y: candle.high, z: candle.z }, rotX, rotY, width, height);
        const pOpen = projectPoint({ x: candle.x, y: candle.open, z: candle.z }, rotX, rotY, width, height);
        const pClose = projectPoint({ x: candle.x, y: candle.close, z: candle.z }, rotX, rotY, width, height);

        ctx.beginPath();
        ctx.moveTo(pLow.x, pLow.y);
        ctx.lineTo(pHigh.x, pHigh.y);
        ctx.strokeStyle = isBull ? colors.bull : colors.bear;
        ctx.lineWidth = 1.6;
        ctx.stroke();

        const barWidth = Math.max(7, Math.min(16, pClose.scale * 0.14));
        const topY = Math.min(pOpen.y, pClose.y);
        const barHeight = Math.max(5, Math.abs(pClose.y - pOpen.y));

        ctx.fillStyle = isBull ? colors.bullFill : colors.bearFill;
        ctx.beginPath();
        ctx.roundRect(pClose.x - barWidth / 2, topY, barWidth, barHeight, 3);
        ctx.fill();
      }

      // 4. Orbiting Market Nodes
      const orbitSpin = shouldReduceMotion ? 0 : timeSec * 0.28 + progress * 1.4;
      for (const node of ORBIT_NODES) {
        const a = node.angle + orbitSpin;
        const pt = projectPoint(
          {
            x: Math.cos(a) * node.radius,
            y: Math.sin(a) * 0.34 + 0.15,
            z: Math.sin(a) * node.radius,
          },
          rotX,
          rotY,
          width,
          height
        );

        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 4.2, 0, Math.PI * 2);
        ctx.fillStyle = colors.bull;
        ctx.fill();

        if (pt.z < 1.2) {
          ctx.font = "600 10px ui-monospace, SFMono-Regular, monospace";
          const textWidth = ctx.measureText(node.label).width;
          const padX = 7;
          const pillW = textWidth + padX * 2;
          const pillH = 19;
          const px = pt.x + 8;
          const py = pt.y - pillH / 2;

          ctx.fillStyle = colors.nodeBg;
          ctx.strokeStyle = colors.nodeBorder;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(px, py, pillW, pillH, 5);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = colors.nodeText;
          ctx.textBaseline = "middle";
          ctx.fillText(node.label, px + padX, pt.y + 0.5);
        }
      }
    };

    if (shouldReduceMotion) {
      drawFrame(0);
      return () => {
        window.removeEventListener("resize", resize);
      };
    }

    let rafId = 0;
    const startTime = performance.now();

    const loop = (now: number) => {
      drawFrame((now - startTime) / 1000);
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
    };
  }, [resolvedTheme, scrollProgress, shouldReduceMotion]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerRef.current = { x: nx * 1.4, y: ny * 1.4 };
  };

  const handlePointerLeave = () => {
    pointerRef.current = { x: 0, y: 0 };
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative h-[320px] w-full overflow-hidden rounded-2xl border border-line bg-surface sm:h-[400px] lg:h-[440px]"
      aria-label="Interaktive 3D-Visualisierung von Marktdaten, Kerzenchart und Indizes"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="pointer-events-none absolute bottom-3 left-4 right-4 flex items-center justify-between font-mono text-[11px] text-ink-muted">
        <span>3D-Marktmodell</span>
        <span>{shouldReduceMotion ? "Statische Ansicht" : "Scroll & Cursor aktiv"}</span>
      </div>
    </div>
  );
}
