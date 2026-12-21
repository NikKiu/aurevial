"use client";

import {
  Component,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

import {
  CORRIDOR_Z_START,
  FLOOR_Y,
  computeCameraPose,
  getFinancialCorridorData,
  priceToY,
  smoothstep,
  type OhlcCandle,
} from "./financialCorridorData";

export type InvalidateRef = MutableRefObject<(() => void) | null>;

export interface DepthChartCanvasProps {
  scrollProgressRef: MutableRefObject<number>;
  invalidateRef: InvalidateRef;
  isDark: boolean;
  isMobile: boolean;
  reducedMotion: boolean;
  fallbackNotice: string;
}

interface ThemePalette {
  bg: string;
  fogNear: number;
  fogFar: number;
  mainCurve: string;
  mainEmissive: string;
  mainEmissiveIntensity: number;
  mainMetalness: number;
  mainRoughness: number;
  glowColor: string;
  glowOpacity: number;
  glowBlending: THREE.Blending;
  ribbonColor: string;
  ribbonTopOpacity: number;
  refCurve: string;
  refEmissive: string;
  refEmissiveIntensity: number;
  refOpacity: number;
  floorDot: string;
  floorDotOpacity: number;
  horizonTop: string;
  horizonMid: string;
  horizonBottom: string;
  horizonOpacity: number;
  bullish: string;
  bearish: string;
  candleOpacity: number;
  wickOpacity: number;
  nvda: string;
  sap: string;
  compOpacity: number;
  nvdaLabelColor: string;
  sapLabelColor: string;
  particlePrimary: string;
  particleSecondary: string;
  particleOpacity: number;
  particleBlending: THREE.Blending;
  volumeOpacity: number;
  labelAccent: string;
  labelBg: string;
  ambientIntensity: number;
  keyIntensity: number;
  keyColor: string;
  fillIntensity: number;
  fillColor: string;
  rimIntensity: number;
  rimColor: string;
}

const DARK_PALETTE: ThemePalette = {
  bg: "#060913",
  fogNear: 16,
  fogFar: 72,
  mainCurve: "#E5C76B",
  mainEmissive: "#C5A044",
  mainEmissiveIntensity: 0.55,
  mainMetalness: 0.35,
  mainRoughness: 0.28,
  glowColor: "#E5C76B",
  glowOpacity: 0.14,
  glowBlending: THREE.AdditiveBlending,
  ribbonColor: "#C5A044",
  ribbonTopOpacity: 0.22,
  refCurve: "#64748B",
  refEmissive: "#334155",
  refEmissiveIntensity: 0.1,
  refOpacity: 0.42,
  floorDot: "#94A3B8",
  floorDotOpacity: 0.11,
  horizonTop: "#060913",
  horizonMid: "#1A2744",
  horizonBottom: "#3D3420",
  horizonOpacity: 0.72,
  bullish: "#10B981",
  bearish: "#F43F5E",
  candleOpacity: 0.52,
  wickOpacity: 0.58,
  nvda: "#EED68A",
  sap: "#7DD3FC",
  compOpacity: 0.78,
  nvdaLabelColor: "#F2DF9F",
  sapLabelColor: "#BAE6FD",
  particlePrimary: "#E5C76B",
  particleSecondary: "#6366A0",
  particleOpacity: 0.48,
  particleBlending: THREE.AdditiveBlending,
  volumeOpacity: 0.1,
  labelAccent: "#E5C76B",
  labelBg: "rgba(6, 9, 19, 0.88)",
  ambientIntensity: 0.32,
  keyIntensity: 0.95,
  keyColor: "#FFF4DC",
  fillIntensity: 0.28,
  fillColor: "#6B7BA8",
  rimIntensity: 0.42,
  rimColor: "#C5A044",
};

const LIGHT_PALETTE: ThemePalette = {
  bg: "#F6F5F1",
  fogNear: 18,
  fogFar: 78,
  mainCurve: "#11224D",
  mainEmissive: "#1A326B",
  mainEmissiveIntensity: 0.22,
  mainMetalness: 0.18,
  mainRoughness: 0.32,
  glowColor: "#C5A044",
  glowOpacity: 0.12,
  glowBlending: THREE.NormalBlending,
  ribbonColor: "#11224D",
  ribbonTopOpacity: 0.18,
  refCurve: "#C5A044",
  refEmissive: "#B8923A",
  refEmissiveIntensity: 0.14,
  refOpacity: 0.62,
  floorDot: "#8A8478",
  floorDotOpacity: 0.09,
  horizonTop: "#F6F5F1",
  horizonMid: "#EDE6D6",
  horizonBottom: "#D9C9A0",
  // ~25% softer than cinematic dark — reads as natural counter-light, not a gold panel
  horizonOpacity: 0.48,
  bullish: "#047857",
  bearish: "#B91C1C",
  candleOpacity: 0.55,
  wickOpacity: 0.62,
  nvda: "#B8923A",
  sap: "#52637A",
  compOpacity: 0.72,
  nvdaLabelColor: "#85651E",
  sapLabelColor: "#334155",
  particlePrimary: "#11224D",
  particleSecondary: "#C5A044",
  particleOpacity: 0.38,
  particleBlending: THREE.NormalBlending,
  volumeOpacity: 0.08,
  labelAccent: "#11224D",
  labelBg: "rgba(255, 255, 255, 0.92)",
  ambientIntensity: 0.72,
  keyIntensity: 0.88,
  keyColor: "#FFFBF2",
  fillIntensity: 0.45,
  fillColor: "#FAF5E8",
  rimIntensity: 0.38,
  rimColor: "#C5A044",
};

const NEWS_LABEL_Y_OFFSETS = [0.78, 0.9, 1.08] as const;
const FLOOR_DOT_Z_END = -132;
const RIBBON_DROP = 2.65;
const RIBBON_SAMPLES = 140;

function createParticleDotTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const cx = size / 2;
  const grad = ctx.createRadialGradient(cx, cx, 0, cx, cx, cx);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.22, "rgba(255,255,255,0.85)");
  grad.addColorStop(0.55, "rgba(255,255,255,0.28)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  tex.premultiplyAlpha = true;
  return tex;
}

function createTextSpriteTexture(
  text: string,
  opts: { color: string; bg?: string; border?: string; fontSize?: number }
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 200;
  canvas.height = 68;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.strokeStyle = opts.border || "rgba(255,255,255,0.2)";
    ctx.lineWidth = 1.75;
    ctx.beginPath();
    ctx.roundRect(14, 12, canvas.width - 28, canvas.height - 24, 12);
    ctx.fill();
    ctx.stroke();
  }

  ctx.font = `700 ${opts.fontSize ?? 30}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Widely spaced perspective dots — spatial depth without CAD graph paper. */
function buildDotFloorGeometry(isMobile: boolean): THREE.BufferGeometry {
  const positions: number[] = [];
  const minX = -11;
  const maxX = 9.5;
  const xStep = isMobile ? 3.2 : 2.15;
  const zStep = isMobile ? 3.6 : 2.4;

  for (let x = minX; x <= maxX + 0.001; x += xStep) {
    for (let z = CORRIDOR_Z_START; z >= FLOOR_DOT_Z_END - 0.001; z -= zStep) {
      // Soft stagger so the matrix reads as atmosphere, not a ruler.
      const stagger = ((Math.floor((CORRIDOR_Z_START - z) / zStep) % 2) * xStep) * 0.5;
      positions.push(x + stagger, FLOOR_Y + 0.015, z);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return geo;
}

/** Soft vertical light curtain under the main price trajectory. */
function buildAreaRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  samples = RIBBON_SAMPLES,
  drop = RIBBON_DROP
): THREE.BufferGeometry {
  const pts = curve.getSpacedPoints(samples);
  const vertCount = (samples + 1) * 2;
  const positions = new Float32Array(vertCount * 3);
  const uvs = new Float32Array(vertCount * 2);
  const indices: number[] = [];

  for (let i = 0; i <= samples; i++) {
    const p = pts[i];
    const top = i * 2;
    const bot = top + 1;
    const u = i / samples;

    positions[top * 3] = p.x;
    positions[top * 3 + 1] = p.y;
    positions[top * 3 + 2] = p.z;
    uvs[top * 2] = u;
    uvs[top * 2 + 1] = 1;

    positions[bot * 3] = p.x;
    positions[bot * 3 + 1] = p.y - drop;
    positions[bot * 3 + 2] = p.z;
    uvs[bot * 2] = u;
    uvs[bot * 2 + 1] = 0;

    if (i < samples) {
      const a = top;
      const b = bot;
      const c = top + 2;
      const d = bot + 2;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function InvalidateBridge({
  invalidateRef,
  isDark,
  isMobile,
  reducedMotion,
}: {
  invalidateRef: InvalidateRef;
  isDark: boolean;
  isMobile: boolean;
  reducedMotion: boolean;
}) {
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    invalidateRef.current = invalidate;
    invalidate();

    const onResize = () => invalidate();
    window.addEventListener("resize", onResize, { passive: true });

    return () => {
      window.removeEventListener("resize", onResize);
      if (invalidateRef.current === invalidate) {
        invalidateRef.current = null;
      }
    };
  }, [invalidate, invalidateRef]);

  useEffect(() => {
    invalidate();
  }, [invalidate, isDark, isMobile, reducedMotion]);

  return null;
}

function CandlestickInstancedSystem({
  candles,
  palette,
}: {
  candles: OhlcCandle[];
  palette: ThemePalette;
}) {
  const bodyRef = useRef<THREE.InstancedMesh | null>(null);
  const wickRef = useRef<THREE.InstancedMesh | null>(null);
  const volumeRef = useRef<THREE.InstancedMesh | null>(null);

  const resources = useMemo(() => {
    // Narrower crystalline proportions — keep OHLC heights from data.
    const bodyGeo = new THREE.BoxGeometry(0.068, 1, 0.052);
    const wickGeo = new THREE.BoxGeometry(0.007, 1, 0.007);
    const volGeo = new THREE.BoxGeometry(0.06, 1, 0.06);

    // Base color MUST stay #ffffff because Three.js multiplies material.color * instanceColor.
    const bodyMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      emissive: "#ffffff",
      emissiveIntensity: 0.08,
    });
    const wickMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.22,
      metalness: 0.35,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      emissive: "#ffffff",
      emissiveIntensity: 0.14,
    });

    return { bodyGeo, wickGeo, volGeo, bodyMat, wickMat };
  }, []);

  useEffect(() => {
    return () => {
      resources.bodyGeo.dispose();
      resources.wickGeo.dispose();
      resources.volGeo.dispose();
      resources.bodyMat.dispose();
      resources.wickMat.dispose();
    };
  }, [resources]);

  /* Three.js materials are intentionally mutated on theme change (no Canvas remount). */
  /* eslint-disable react-hooks/immutability */
  useEffect(() => {
    resources.bodyMat.opacity = palette.candleOpacity;
    resources.wickMat.opacity = palette.wickOpacity;
  }, [resources, palette.candleOpacity, palette.wickOpacity]);
  /* eslint-enable react-hooks/immutability */

  // Populate instance transforms whenever candle density changes.
  useEffect(() => {
    const bodyMesh = bodyRef.current;
    const wickMesh = wickRef.current;
    const volMesh = volumeRef.current;
    if (!bodyMesh || !wickMesh || !volMesh) return;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const cx = c.x - 0.1;
      const yOpen = priceToY(c.open);
      const yClose = priceToY(c.close);
      const yHigh = priceToY(c.high);
      const yLow = priceToY(c.low);

      const bodyHeight = Math.max(0.26, Math.abs(yClose - yOpen));
      dummy.position.set(cx, (yOpen + yClose) * 0.5, c.z);
      dummy.scale.set(1, bodyHeight, 1);
      dummy.updateMatrix();
      bodyMesh.setMatrixAt(i, dummy.matrix);

      const wickHeight = Math.max(0.52, yHigh - yLow);
      dummy.position.set(cx, (yHigh + yLow) * 0.5, c.z);
      dummy.scale.set(1, wickHeight, 1);
      dummy.updateMatrix();
      wickMesh.setMatrixAt(i, dummy.matrix);

      const volHeight = Math.max(0.16, c.volume * 1.15);
      dummy.position.set(cx, FLOOR_Y + volHeight * 0.5, c.z);
      dummy.scale.set(1, volHeight, 1);
      dummy.updateMatrix();
      volMesh.setMatrixAt(i, dummy.matrix);
    }

    bodyMesh.instanceMatrix.needsUpdate = true;
    wickMesh.instanceMatrix.needsUpdate = true;
    volMesh.instanceMatrix.needsUpdate = true;
    bodyMesh.renderOrder = 2;
    wickMesh.renderOrder = 3;
    volMesh.renderOrder = 1;
  }, [candles]);

  // Update theme colors in-place without recreating geometries or remounting Canvas.
  useEffect(() => {
    const bodyMesh = bodyRef.current;
    const wickMesh = wickRef.current;
    const volMesh = volumeRef.current;
    if (!bodyMesh || !wickMesh || !volMesh) return;

    const bullColor = new THREE.Color(palette.bullish);
    const bearColor = new THREE.Color(palette.bearish);

    for (let i = 0; i < candles.length; i++) {
      const color = candles[i].bullish ? bullColor : bearColor;
      bodyMesh.setColorAt(i, color);
      wickMesh.setColorAt(i, color);
      volMesh.setColorAt(i, color);
    }

    if (bodyMesh.instanceColor) bodyMesh.instanceColor.needsUpdate = true;
    if (wickMesh.instanceColor) wickMesh.instanceColor.needsUpdate = true;
    if (volMesh.instanceColor) volMesh.instanceColor.needsUpdate = true;
  }, [candles, palette.bullish, palette.bearish]);

  return (
    <group>
      <instancedMesh
        ref={bodyRef}
        args={[resources.bodyGeo, resources.bodyMat, candles.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={wickRef}
        args={[resources.wickGeo, resources.wickMat, candles.length]}
        frustumCulled={false}
      />
      <instancedMesh
        ref={volumeRef}
        args={[resources.volGeo, undefined, candles.length]}
        frustumCulled={false}
      >
        <meshBasicMaterial
          color="#ffffff"
          transparent
          opacity={palette.volumeOpacity}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}

function DotFloor({
  isMobile,
  palette,
}: {
  isMobile: boolean;
  palette: ThemePalette;
}) {
  const geometry = useMemo(() => buildDotFloorGeometry(isMobile), [isMobile]);
  const { material, dotTex } = useMemo(() => {
    const tex = createParticleDotTexture();
    const mat = new THREE.PointsMaterial({
      color: palette.floorDot,
      map: tex ?? undefined,
      size: isMobile ? 0.085 : 0.07,
      sizeAttenuation: true,
      transparent: true,
      opacity: palette.floorDotOpacity,
      depthWrite: false,
      blending: THREE.NormalBlending,
    });
    return { material: mat, dotTex: tex };
  }, [isMobile]); // eslint-disable-line react-hooks/exhaustive-deps

  /* eslint-disable react-hooks/immutability */
  useEffect(() => {
    material.color.set(palette.floorDot);
    material.opacity = palette.floorDotOpacity;
  }, [material, palette.floorDot, palette.floorDotOpacity]);
  /* eslint-enable react-hooks/immutability */

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
      dotTex?.dispose();
    };
  }, [geometry, material, dotTex]);

  return <points geometry={geometry} material={material} frustumCulled={false} />;
}

function HorizonAtmosphere({ palette }: { palette: ThemePalette }) {
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      depthTest: true,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uCore: { value: new THREE.Color(palette.horizonBottom) },
        uMid: { value: new THREE.Color(palette.horizonMid) },
        uOuter: { value: new THREE.Color(palette.horizonTop) },
        uOpacity: { value: palette.horizonOpacity },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uCore;
        uniform vec3 uMid;
        uniform vec3 uOuter;
        uniform float uOpacity;
        varying vec2 vUv;
        void main() {
          // Elliptical radial falloff — alpha must hit 0.0 before any plane edge.
          vec2 c = vUv - vec2(0.55, 0.42);
          float d = length(c * vec2(1.05, 1.35));
          float glow = smoothstep(0.48, 0.0, d);
          if (glow < 0.004) discard;

          vec3 col = mix(uOuter, uMid, smoothstep(0.0, 0.35, glow));
          col = mix(col, uCore, smoothstep(0.35, 0.95, glow));
          float alpha = uOpacity * glow * glow;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* eslint-disable react-hooks/immutability */
  useEffect(() => {
    material.uniforms.uCore.value.set(palette.horizonBottom);
    material.uniforms.uMid.value.set(palette.horizonMid);
    material.uniforms.uOuter.value.set(palette.horizonTop);
    material.uniforms.uOpacity.value = palette.horizonOpacity;
  }, [material, palette.horizonTop, palette.horizonMid, palette.horizonBottom, palette.horizonOpacity]);
  /* eslint-enable react-hooks/immutability */

  useEffect(() => {
    return () => {
      material.dispose();
    };
  }, [material]);

  return (
    <mesh
      position={[2.2, 0.8, -98]}
      rotation={[0, 0, 0]}
      renderOrder={-2}
      frustumCulled={false}
    >
      {/* Oversized plane so the radial glow dies inside the geometry, never at a hard edge */}
      <planeGeometry args={[72, 36]} />
      <primitive object={material} attach="material" />
    </mesh>
  );
}

/** Far, hairline luminous trail — upper depth only, never competes with hero typography. */
function DistantHorizonRibbon({ isDark }: { isDark: boolean }) {
  const { geometry, material } = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-9.5, 4.6, -78),
        new THREE.Vector3(-5.2, 5.1, -92),
        new THREE.Vector3(-0.8, 4.4, -108),
        new THREE.Vector3(3.5, 4.9, -118),
      ],
      false,
      "catmullrom",
      0.5
    );
    const geo = new THREE.TubeGeometry(curve, 48, 0.012, 5, false);
    const mat = new THREE.MeshBasicMaterial({
      color: isDark ? "#C5A044" : "#11224D",
      transparent: true,
      opacity: isDark ? 0.12 : 0.1,
      depthWrite: false,
      toneMapped: false,
    });
    return { geometry: geo, material: mat };
  }, [isDark]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <mesh
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={-1}
    />
  );
}

function AreaRibbon({
  curve,
  palette,
}: {
  curve: THREE.CatmullRomCurve3;
  palette: ThemePalette;
}) {
  const geometry = useMemo(() => buildAreaRibbonGeometry(curve), [curve]);
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.NormalBlending,
      uniforms: {
        uColor: { value: new THREE.Color(palette.ribbonColor) },
        uTopOpacity: { value: palette.ribbonTopOpacity },
      },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uTopOpacity;
        varying vec2 vUv;
        void main() {
          // Soft vertical falloff — no hard lower edge.
          float fade = pow(clamp(vUv.y, 0.0, 1.0), 1.55);
          // Mild longitudinal soft-ends so the ribbon dissolves into fog.
          float ends = smoothstep(0.0, 0.06, vUv.x) * smoothstep(1.0, 0.94, vUv.x);
          float alpha = uTopOpacity * fade * ends;
          if (alpha < 0.004) discard;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  /* eslint-disable react-hooks/immutability */
  useEffect(() => {
    material.uniforms.uColor.value.set(palette.ribbonColor);
    material.uniforms.uTopOpacity.value = palette.ribbonTopOpacity;
  }, [material, palette.ribbonColor, palette.ribbonTopOpacity]);
  /* eslint-enable react-hooks/immutability */

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  return (
    <mesh
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={1}
    />
  );
}

function DataParticles({
  positions,
  kinds,
  palette,
  isMobile,
}: {
  positions: Float32Array;
  kinds: Uint8Array;
  palette: ThemePalette;
  isMobile: boolean;
}) {
  const pointsRef = useRef<THREE.Points | null>(null);
  const matRef = useRef<THREE.PointsMaterial | null>(null);

  const { geometry, dotTex } = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const colors = new Float32Array(positions.length);
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return { geometry: geo, dotTex: createParticleDotTexture() };
  }, [positions]);

  useEffect(() => {
    const pts = pointsRef.current;
    if (!pts) return;
    const attr = pts.geometry.getAttribute("color") as THREE.BufferAttribute;
    const primary = new THREE.Color(palette.particlePrimary);
    const secondary = new THREE.Color(palette.particleSecondary);
    for (let i = 0; i < kinds.length; i++) {
      const c = kinds[i] === 0 ? primary : secondary;
      attr.setXYZ(i, c.r, c.g, c.b);
    }
    attr.needsUpdate = true;

    if (matRef.current) {
      matRef.current.opacity = palette.particleOpacity;
      matRef.current.blending = palette.particleBlending;
      matRef.current.needsUpdate = true;
    }
  }, [kinds, palette.particlePrimary, palette.particleSecondary, palette.particleOpacity, palette.particleBlending]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      dotTex?.dispose();
    };
  }, [geometry, dotTex]);

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false} renderOrder={4}>
      <pointsMaterial
        ref={matRef}
        size={isMobile ? 0.22 : 0.2}
        sizeAttenuation
        vertexColors
        transparent
        opacity={palette.particleOpacity}
        depthWrite={false}
        map={dotTex ?? undefined}
        blending={palette.particleBlending}
        toneMapped={false}
      />
    </points>
  );
}

function FinancialScene({
  scrollProgressRef,
  invalidateRef,
  isDark,
  isMobile,
  reducedMotion,
}: Omit<DepthChartCanvasProps, "fallbackNotice">) {
  const palette = isDark ? DARK_PALETTE : LIGHT_PALETTE;
  const data = useMemo(() => getFinancialCorridorData(), []);
  const { camera } = useThree();

  const candles = isMobile ? data.mobileCandles : data.desktopCandles;
  const particlePositions = isMobile ? data.mobileParticles : data.desktopParticles;
  const particleKinds = isMobile ? data.mobileParticleKinds : data.desktopParticleKinds;

  const posScratch = useRef(new THREE.Vector3());
  const targetScratch = useRef(new THREE.Vector3());
  const ringRefs = useRef<(THREE.Group | null)[]>([]);
  const newsSpriteRefs = useRef<(THREE.Sprite | null)[]>([]);
  const newsSpriteMatRefs = useRef<(THREE.SpriteMaterial | null)[]>([]);
  const nvdaMeshRef = useRef<THREE.Mesh | null>(null);
  const sapMeshRef = useRef<THREE.Mesh | null>(null);
  const nvdaSpriteRef = useRef<THREE.Sprite | null>(null);
  const sapSpriteRef = useRef<THREE.Sprite | null>(null);
  const nvdaSpriteMatRef = useRef<THREE.SpriteMaterial | null>(null);
  const sapSpriteMatRef = useRef<THREE.SpriteMaterial | null>(null);
  const glowMatRef = useRef<THREE.MeshBasicMaterial | null>(null);

  const curveGeos = useMemo(() => {
    const main = new THREE.TubeGeometry(data.mainCurve, 220, 0.036, 10, false);
    const mainGlow = new THREE.TubeGeometry(data.mainCurve, 180, 0.11, 12, false);
    const ref = new THREE.TubeGeometry(data.refCurve, 180, 0.016, 8, false);
    const nvda = new THREE.TubeGeometry(data.nvdaCurve, 160, 0.022, 8, false);
    const sap = new THREE.TubeGeometry(data.sapCurve, 160, 0.022, 8, false);
    const nvdaIndexCount = nvda.index ? nvda.index.count : nvda.attributes.position.count;
    const sapIndexCount = sap.index ? sap.index.count : sap.attributes.position.count;
    return { main, mainGlow, ref, nvda, sap, nvdaIndexCount, sapIndexCount };
  }, [data]);

  const markerGeos = useMemo(() => {
    const sphere = new THREE.SphereGeometry(0.075, 14, 14);
    const ring = new THREE.TorusGeometry(0.18, 0.014, 8, 24);
    const dropLines = data.newsMarkers.map((m, idx) => {
      const geo = new THREE.BufferGeometry();
      const stemTopY = m.position.y + (NEWS_LABEL_Y_OFFSETS[idx] ?? 0.78) - 0.18;
      geo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [m.position.x, FLOOR_Y, m.position.z, m.position.x, stemTopY, m.position.z],
          3
        )
      );
      return geo;
    });
    return { sphere, ring, dropLines };
  }, [data.newsMarkers]);

  const badgeTextures = useMemo(() => {
    const news = data.newsMarkers.map((m) => {
      const accent =
        m.sentiment === "positive"
          ? palette.bullish
          : m.sentiment === "negative"
          ? palette.bearish
          : palette.labelAccent;
      return {
        id: m.id,
        accent,
        tex: createTextSpriteTexture(m.language, {
          color: accent,
          bg: palette.labelBg,
          border: accent,
          fontSize: 32,
        }),
      };
    });
    const nvdaTex = createTextSpriteTexture("NVDA", {
      color: palette.nvdaLabelColor,
      bg: palette.labelBg,
      border: palette.nvda,
      fontSize: 30,
    });
    const sapTex = createTextSpriteTexture("SAP.DE", {
      color: palette.sapLabelColor,
      bg: palette.labelBg,
      border: palette.sap,
      fontSize: 28,
    });
    return { news, nvdaTex, sapTex };
  }, [data.newsMarkers, palette]);

  useEffect(() => {
    return () => {
      curveGeos.main.dispose();
      curveGeos.mainGlow.dispose();
      curveGeos.ref.dispose();
      curveGeos.nvda.dispose();
      curveGeos.sap.dispose();
      markerGeos.sphere.dispose();
      markerGeos.ring.dispose();
      markerGeos.dropLines.forEach((g) => g.dispose());
    };
  }, [curveGeos, markerGeos]);

  useEffect(() => {
    return () => {
      badgeTextures.news.forEach((b) => b.tex?.dispose());
      badgeTextures.nvdaTex?.dispose();
      badgeTextures.sapTex?.dispose();
    };
  }, [badgeTextures]);

  useEffect(() => {
    if (!glowMatRef.current) return;
    glowMatRef.current.color.set(palette.glowColor);
    glowMatRef.current.opacity = palette.glowOpacity;
    glowMatRef.current.blending = palette.glowBlending;
    glowMatRef.current.needsUpdate = true;
  }, [palette.glowColor, palette.glowOpacity, palette.glowBlending]);

  const applyFrameState = (progress: number) => {
    computeCameraPose(
      progress,
      isMobile,
      reducedMotion,
      data.mainLut,
      posScratch.current,
      targetScratch.current
    );
    camera.position.copy(posScratch.current);
    camera.lookAt(targetScratch.current);

    // Progressive reveal for Station 04 comparison curves via mesh refs.
    const reveal = reducedMotion ? 1 : smoothstep(0.72, 0.96, progress);
    const nvdaCount = Math.floor((reveal * curveGeos.nvdaIndexCount) / 3) * 3;
    const sapCount = Math.floor((reveal * curveGeos.sapIndexCount) / 3) * 3;
    if (nvdaMeshRef.current) nvdaMeshRef.current.geometry.setDrawRange(0, nvdaCount);
    if (sapMeshRef.current) sapMeshRef.current.geometry.setDrawRange(0, sapCount);

    const tipOpacity = reducedMotion ? 0.9 : smoothstep(0.8, 0.93, progress) * 0.92;
    if (nvdaSpriteMatRef.current) nvdaSpriteMatRef.current.opacity = tipOpacity;
    if (nvdaSpriteRef.current) nvdaSpriteRef.current.visible = tipOpacity > 0.04;
    if (sapSpriteMatRef.current) sapSpriteMatRef.current.opacity = tipOpacity;
    if (sapSpriteRef.current) sapSpriteRef.current.visible = tipOpacity > 0.04;

    // Show Station 03 curve badges strictly inside the News & Sentiment chapter; hard-cull faint ghosts.
    const newsVisibility = reducedMotion
      ? 0.85
      : smoothstep(0.58, 0.65, progress) * (1 - smoothstep(0.75, 0.81, progress));
    const markerScale = 0.8 + newsVisibility * 0.35;
    for (let i = 0; i < ringRefs.current.length; i++) {
      const grp = ringRefs.current[i];
      if (grp) grp.scale.setScalar(markerScale);

      const sprMat = newsSpriteMatRefs.current[i];
      const spr = newsSpriteRefs.current[i];
      if (sprMat && spr) {
        const dist = Math.abs(data.newsMarkers[i].position.z - camera.position.z);
        const nearFade = reducedMotion ? 1 : smoothstep(5.5, 8.2, dist);
        const farFade = reducedMotion ? 1 : 1 - smoothstep(21.0, 29.0, dist);
        const labelOpacity = newsVisibility * nearFade * farFade * 0.94;
        sprMat.opacity = labelOpacity;
        spr.visible = labelOpacity > 0.05;
      }
    }
  };

  // Apply initial deterministic pose immediately on mount and config changes.
  useEffect(() => {
    applyFrameState(scrollProgressRef.current);
    invalidateRef.current?.();
  });

  // Deterministic frame update: reads scrollProgressRef directly with ZERO delta easing and ZERO React setState.
  useFrame(() => {
    applyFrameState(scrollProgressRef.current);
  });

  const nvdaEnd = useMemo(() => data.nvdaCurve.getPoint(1), [data.nvdaCurve]);
  const sapEnd = useMemo(() => data.sapCurve.getPoint(1), [data.sapCurve]);

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.bg, palette.fogNear, palette.fogFar]} />

      <ambientLight intensity={palette.ambientIntensity} />
      <directionalLight
        position={[8, 12, 10]}
        intensity={palette.keyIntensity}
        color={palette.keyColor}
      />
      <directionalLight
        position={[-10, 6, 18]}
        intensity={palette.fillIntensity}
        color={palette.fillColor}
      />
      <directionalLight
        position={[4, 4, -48]}
        intensity={palette.rimIntensity}
        color={palette.rimColor}
      />
      {/* Soft champagne accent near the curve corridor — restrained, not neon. */}
      <pointLight
        position={[1.2, 2.4, -20]}
        intensity={isDark ? 0.55 : 0.28}
        color={isDark ? "#E5C76B" : "#C5A044"}
        distance={42}
        decay={2}
      />

      <InvalidateBridge
        invalidateRef={invalidateRef}
        isDark={isDark}
        isMobile={isMobile}
        reducedMotion={reducedMotion}
      />

      <HorizonAtmosphere palette={palette} />
      <DistantHorizonRibbon isDark={isDark} />
      <DotFloor isMobile={isMobile} palette={palette} />
      <AreaRibbon curve={data.mainCurve} palette={palette} />
      <CandlestickInstancedSystem candles={candles} palette={palette} />
      <DataParticles
        positions={particlePositions}
        kinds={particleKinds}
        palette={palette}
        isMobile={isMobile}
      />

      {/* Outer luminous glow shell — same trajectory, soft aura. */}
      <mesh geometry={curveGeos.mainGlow} frustumCulled={false} renderOrder={1}>
        <meshBasicMaterial
          ref={glowMatRef}
          color={palette.glowColor}
          transparent
          opacity={palette.glowOpacity}
          depthWrite={false}
          blending={palette.glowBlending}
          toneMapped={false}
        />
      </mesh>

      {/* Crisp inner light core. */}
      <mesh geometry={curveGeos.main} frustumCulled={false} renderOrder={2}>
        <meshStandardMaterial
          color={palette.mainCurve}
          emissive={palette.mainEmissive}
          emissiveIntensity={palette.mainEmissiveIntensity}
          metalness={palette.mainMetalness}
          roughness={palette.mainRoughness}
        />
      </mesh>

      <mesh geometry={curveGeos.ref} frustumCulled={false}>
        <meshStandardMaterial
          color={palette.refCurve}
          emissive={palette.refEmissive}
          emissiveIntensity={palette.refEmissiveIntensity}
          transparent
          opacity={palette.refOpacity}
          metalness={0.2}
          roughness={0.4}
          depthWrite={false}
        />
      </mesh>

      <mesh ref={nvdaMeshRef} geometry={curveGeos.nvda} frustumCulled={false}>
        <meshStandardMaterial
          color={palette.nvda}
          emissive="#C9A449"
          emissiveIntensity={isDark ? 0.22 : 0.12}
          transparent
          opacity={palette.compOpacity}
          metalness={isDark ? 0.35 : 0.22}
          roughness={0.32}
        />
      </mesh>
      <mesh ref={sapMeshRef} geometry={curveGeos.sap} frustumCulled={false}>
        <meshStandardMaterial
          color={palette.sap}
          emissive={isDark ? "#38BDF8" : "#475569"}
          emissiveIntensity={isDark ? 0.16 : 0.06}
          transparent
          opacity={palette.compOpacity}
          metalness={isDark ? 0.28 : 0.18}
          roughness={0.36}
        />
      </mesh>

      {badgeTextures.nvdaTex && (
        <sprite
          ref={nvdaSpriteRef}
          position={[nvdaEnd.x, nvdaEnd.y + (isMobile ? 0.98 : 0.56), nvdaEnd.z + 2.5]}
          scale={[isMobile ? 1.05 : 1.24, isMobile ? 0.35 : 0.41, 1]}
          visible={false}
        >
          <spriteMaterial
            ref={nvdaSpriteMatRef}
            map={badgeTextures.nvdaTex}
            transparent
            opacity={0}
            fog={false}
            depthWrite={false}
          />
        </sprite>
      )}
      {badgeTextures.sapTex && (
        <sprite
          ref={sapSpriteRef}
          position={[sapEnd.x, sapEnd.y + 0.56, sapEnd.z + 2.5]}
          scale={[isMobile ? 1.05 : 1.24, isMobile ? 0.35 : 0.41, 1]}
          visible={false}
        >
          <spriteMaterial
            ref={sapSpriteMatRef}
            map={badgeTextures.sapTex}
            transparent
            opacity={0}
            fog={false}
            depthWrite={false}
          />
        </sprite>
      )}

      {data.newsMarkers.map((marker, idx) => {
        const badge = badgeTextures.news[idx];
        const labelOffsetY = NEWS_LABEL_Y_OFFSETS[idx] ?? 0.78;
        return (
          <group key={marker.id}>
            <lineSegments geometry={markerGeos.dropLines[idx]} frustumCulled={false}>
              <lineBasicMaterial color={badge.accent} transparent opacity={0.22} />
            </lineSegments>
            <group
              ref={(el) => {
                ringRefs.current[idx] = el;
              }}
              position={[marker.position.x, marker.position.y, marker.position.z]}
            >
              <mesh geometry={markerGeos.sphere}>
                <meshStandardMaterial
                  color={badge.accent}
                  emissive={badge.accent}
                  emissiveIntensity={isDark ? 0.45 : 0.14}
                  roughness={0.35}
                />
              </mesh>
              <mesh geometry={markerGeos.ring} rotation={[Math.PI / 2, 0, 0]}>
                <meshBasicMaterial color={badge.accent} transparent opacity={0.62} />
              </mesh>
            </group>
            {badge.tex && (
              <sprite
                ref={(el) => {
                  newsSpriteRefs.current[idx] = el;
                }}
                position={[marker.position.x, marker.position.y + labelOffsetY, marker.position.z]}
                scale={[0.92, 0.31, 1]}
                visible={false}
              >
                <spriteMaterial
                  ref={(el) => {
                    newsSpriteMatRefs.current[idx] = el;
                  }}
                  map={badge.tex}
                  transparent
                  opacity={0}
                  fog={false}
                  depthWrite={false}
                />
              </sprite>
            )}
          </group>
        );
      })}
    </>
  );
}

function StaticDepthFallback({
  isDark,
  fallbackNotice,
}: {
  isDark: boolean;
  fallbackNotice: string;
}) {
  const bg = isDark ? "#060913" : "#F6F5F1";
  const curve = isDark ? "#E5C76B" : "#11224D";
  const accent = isDark ? "#1A2744" : "#EDE6D6";
  const bull = isDark ? "#10B981" : "#047857";
  const bear = isDark ? "#F43F5E" : "#B91C1C";

  return (
    <div
      className="fixed inset-0 z-0 overflow-hidden"
      style={{ backgroundColor: bg }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
      >
        <defs>
          <radialGradient id="horizonGlow" cx="72%" cy="42%" r="48%">
            <stop offset="0%" stopColor={isDark ? "#3D3420" : "#D9C9A0"} stopOpacity="0.45" />
            <stop offset="55%" stopColor={accent} stopOpacity="0.22" />
            <stop offset="100%" stopColor={bg} stopOpacity="0" />
          </radialGradient>
          <linearGradient id="areaRibbon" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={curve} stopOpacity="0.22" />
            <stop offset="100%" stopColor={curve} stopOpacity="0" />
          </linearGradient>
        </defs>
        <rect width="1440" height="900" fill="url(#horizonGlow)" />
        {/* Soft perspective dots — no CAD grid. */}
        {Array.from({ length: 9 }, (_, row) =>
          Array.from({ length: 14 }, (_, col) => {
            const x = 180 + col * 90 + (row % 2) * 45;
            const y = 520 + row * 42;
            return (
              <circle
                key={`${row}-${col}`}
                cx={x}
                cy={y}
                r="1.4"
                fill={isDark ? "#94A3B8" : "#8A8478"}
                opacity={0.12 - row * 0.01}
              />
            );
          })
        )}
        <polygon
          points="720,700 840,650 940,590 1020,610 1120,490 1210,410 1280,435 1350,310 1420,250 1420,520 720,780"
          fill="url(#areaRibbon)"
        />
        <polyline
          points="720,700 840,650 940,590 1020,610 1120,490 1210,410 1280,435 1350,310 1420,250"
          fill="none"
          stroke={curve}
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.95"
        />
        <polyline
          points="720,700 840,650 940,590 1020,610 1120,490 1210,410 1280,435 1350,310 1420,250"
          fill="none"
          stroke={curve}
          strokeWidth="7"
          strokeLinecap="round"
          strokeLinejoin="round"
          opacity="0.14"
        />
        {[
          [820, 635, 42, true],
          [930, 575, 48, true],
          [1015, 595, 50, false],
          [1110, 470, 62, true],
          [1200, 395, 56, true],
          [1270, 420, 44, false],
          [1345, 295, 58, true],
        ].map(([x, y, h, isBull], idx) => (
          <g key={idx} opacity="0.55">
            <line
              x1={Number(x)}
              y1={Number(y) - 16}
              x2={Number(x)}
              y2={Number(y) + Number(h) + 16}
              stroke={isBull ? bull : bear}
              strokeWidth="1"
            />
            <rect
              x={Number(x) - 2.5}
              y={Number(y)}
              width="5"
              height={Number(h)}
              rx="0.5"
              fill={isBull ? bull : bear}
              opacity="0.7"
            />
          </g>
        ))}
      </svg>
      <div className="absolute bottom-14 left-4 rounded-full border border-line/60 bg-surface/80 px-3 py-1 font-mono text-[10px] text-ink-muted">
        {fallbackNotice}
      </div>
    </div>
  );
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class CanvasErrorBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function detectWebGLSupport(): boolean {
  if (typeof window === "undefined") return true;
  try {
    const canvas = document.createElement("canvas");
    const gl =
      canvas.getContext("webgl2") ||
      canvas.getContext("webgl") ||
      canvas.getContext("experimental-webgl");
    if (!gl) return false;
    const ext = (gl as WebGLRenderingContext).getExtension("WEBGL_lose_context");
    ext?.loseContext();
    return true;
  } catch {
    return false;
  }
}

function DepthChartCanvasInner({
  scrollProgressRef,
  invalidateRef,
  isDark,
  isMobile,
  reducedMotion,
  fallbackNotice,
}: DepthChartCanvasProps) {
  const [webglAvailable, setWebglAvailable] = useState(true);

  useEffect(() => {
    let active = true;
    const ok = detectWebGLSupport();
    if (!ok) {
      Promise.resolve().then(() => {
        if (active) setWebglAvailable(false);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const fallback = <StaticDepthFallback isDark={isDark} fallbackNotice={fallbackNotice} />;

  if (!webglAvailable) {
    return fallback;
  }

  return (
    <CanvasErrorBoundary fallback={fallback}>
      <div
        className="fixed inset-0 z-0 pointer-events-none"
        aria-hidden="true"
      >
        <Canvas
          frameloop="demand"
          dpr={isMobile ? 1 : [1, 1.5]}
          gl={{
            antialias: !isMobile,
            alpha: false,
            powerPreference: "high-performance",
          }}
          camera={{ fov: isMobile ? 56 : 46, near: 0.1, far: 145 }}
        >
          <FinancialScene
            scrollProgressRef={scrollProgressRef}
            invalidateRef={invalidateRef}
            isDark={isDark}
            isMobile={isMobile}
            reducedMotion={reducedMotion}
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}

export const DepthChartCanvas = memo(DepthChartCanvasInner);
