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
  CORRIDOR_Z_END,
  CORRIDOR_Z_START,
  FLOOR_Y,
  PRICE_WALL_X,
  computeCameraPose,
  getFinancialCorridorData,
  priceToY,
  smoothstep,
  type FinancialCorridorData,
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
  refCurve: string;
  refOpacity: number;
  gridMajor: string;
  gridMinor: string;
  bullish: string;
  bearish: string;
  nvda: string;
  sap: string;
  particlePrimary: string;
  particleSecondary: string;
  particleOpacity: number;
  volumeOpacity: number;
  labelText: string;
  labelAccent: string;
  labelBg: string;
  labelBorder: string;
  ambientIntensity: number;
  keyIntensity: number;
  rimIntensity: number;
  rimColor: string;
}

const DARK_PALETTE: ThemePalette = {
  bg: "#060913",
  fogNear: 12,
  fogFar: 58,
  mainCurve: "#E5C76B",
  mainEmissive: "#8A6D1F",
  mainEmissiveIntensity: 0.42,
  mainMetalness: 0.55,
  mainRoughness: 0.28,
  refCurve: "#64748B",
  refOpacity: 0.65,
  gridMajor: "#334155",
  gridMinor: "#1E293B",
  bullish: "#10B981",
  bearish: "#F43F5E",
  nvda: "#FBE08C",
  sap: "#7DD3FC",
  particlePrimary: "#E5C76B",
  particleSecondary: "#60A5FA",
  particleOpacity: 0.62,
  volumeOpacity: 0.24,
  labelText: "#CBD5E1",
  labelAccent: "#E5C76B",
  labelBg: "rgba(6, 9, 19, 0.80)",
  labelBorder: "rgba(229, 199, 107, 0.36)",
  ambientIntensity: 0.85,
  keyIntensity: 1.35,
  rimIntensity: 0.65,
  rimColor: "#93C5FD",
};

const LIGHT_PALETTE: ThemePalette = {
  bg: "#F6F5F1",
  fogNear: 14,
  fogFar: 62,
  mainCurve: "#11224D",
  mainEmissive: "#1E3A8A",
  mainEmissiveIntensity: 0.24,
  mainMetalness: 0.14,
  mainRoughness: 0.42,
  refCurve: "#A67C1E",
  refOpacity: 0.88,
  gridMajor: "#94A3B8",
  gridMinor: "#CBD5E1",
  bullish: "#047857",
  bearish: "#B91C1C",
  nvda: "#A67C1E",
  sap: "#475569",
  particlePrimary: "#11224D",
  particleSecondary: "#A67C1E",
  particleOpacity: 0.48,
  volumeOpacity: 0.2,
  labelText: "#334155",
  labelAccent: "#11224D",
  labelBg: "rgba(255, 255, 255, 0.86)",
  labelBorder: "rgba(17, 34, 77, 0.24)",
  ambientIntensity: 1.32,
  keyIntensity: 1.1,
  rimIntensity: 0.55,
  rimColor: "#C8A45D",
};

function createParticleDotTexture(): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const size = 64;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 1, size / 2, size / 2, size / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.35, "rgba(255,255,255,0.85)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function createTextSpriteTexture(
  text: string,
  opts: { color: string; bg?: string; border?: string; fontSize?: number }
): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 80;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (opts.bg) {
    ctx.fillStyle = opts.bg;
    ctx.strokeStyle = opts.border || "rgba(255,255,255,0.2)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(12, 10, canvas.width - 24, canvas.height - 20, 14);
    ctx.fill();
    ctx.stroke();
  }

  ctx.font = `600 ${opts.fontSize ?? 32}px "IBM Plex Mono", ui-monospace, monospace`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = opts.color;
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function buildGridGeometries(isMobile: boolean): {
  major: THREE.BufferGeometry;
  minor: THREE.BufferGeometry;
} {
  const majorVerts: number[] = [];
  const minorVerts: number[] = [];

  const minX = -14;
  const maxX = PRICE_WALL_X;
  const wallTopY = 5.4;

  const pushLine = (
    target: number[],
    x1: number,
    y1: number,
    z1: number,
    x2: number,
    y2: number,
    z2: number
  ) => {
    target.push(x1, y1, z1, x2, y2, z2);
  };

  // Floor longitudinal lines along Z.
  const xStep = isMobile ? 4.0 : 2.0;
  for (let x = minX; x <= maxX + 0.001; x += xStep) {
    const isMajor = Math.abs(x % 4) < 0.01 || Math.abs(x - maxX) < 0.01;
    pushLine(
      isMajor ? majorVerts : minorVerts,
      x,
      FLOOR_Y,
      CORRIDOR_Z_START,
      x,
      FLOOR_Y,
      CORRIDOR_Z_END
    );
  }

  // Floor transverse time divisions along X.
  const zStep = isMobile ? 5.0 : 2.5;
  for (let z = CORRIDOR_Z_START; z >= CORRIDOR_Z_END - 0.001; z -= zStep) {
    const isMajor = Math.abs(z % 10) < 0.01;
    pushLine(
      isMajor ? majorVerts : minorVerts,
      minX,
      FLOOR_Y,
      z,
      maxX,
      FLOOR_Y,
      z
    );
  }

  // Vertical price-scale wall at x = +8.0.
  const priceLevels = isMobile
    ? [100, 120, 140, 160, 180]
    : [100, 110, 120, 130, 140, 150, 160, 170, 180];
  for (const level of priceLevels) {
    const y = priceToY(level);
    const isMajor = level % 20 === 0;
    pushLine(
      isMajor ? majorVerts : minorVerts,
      maxX,
      y,
      CORRIDOR_Z_START,
      maxX,
      y,
      CORRIDOR_Z_END
    );
  }

  // Vertical reference stanchions along the price wall.
  const stanchionStep = isMobile ? 20 : 10;
  for (let z = CORRIDOR_Z_START; z >= CORRIDOR_Z_END - 0.001; z -= stanchionStep) {
    const isMajor = Math.abs(z % 20) < 0.01;
    pushLine(
      isMajor ? majorVerts : minorVerts,
      maxX,
      FLOOR_Y,
      z,
      maxX,
      wallTopY,
      z
    );
  }

  // Subtle top rail on the price wall to define the architectural corridor silhouette.
  pushLine(majorVerts, maxX, wallTopY, CORRIDOR_Z_START, maxX, wallTopY, CORRIDOR_Z_END);

  const major = new THREE.BufferGeometry();
  major.setAttribute("position", new THREE.Float32BufferAttribute(majorVerts, 3));

  const minor = new THREE.BufferGeometry();
  minor.setAttribute("position", new THREE.Float32BufferAttribute(minorVerts, 3));

  return { major, minor };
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
    const bodyGeo = new THREE.BoxGeometry(0.24, 1, 0.24);
    const wickGeo = new THREE.BoxGeometry(0.036, 1, 0.036);
    const volGeo = new THREE.BoxGeometry(0.22, 1, 0.22);

    // Base color MUST stay #ffffff because Three.js multiplies material.color * instanceColor.
    const bodyMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.34,
      metalness: 0.16,
    });
    const wickMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.44,
      metalness: 0.1,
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

  // Populate instance transforms whenever candle density changes.
  useEffect(() => {
    const bodyMesh = bodyRef.current;
    const wickMesh = wickRef.current;
    const volMesh = volumeRef.current;
    if (!bodyMesh || !wickMesh || !volMesh) return;

    const dummy = new THREE.Object3D();
    for (let i = 0; i < candles.length; i++) {
      const c = candles[i];
      const cx = c.x - 0.18;
      const yOpen = priceToY(c.open);
      const yClose = priceToY(c.close);
      const yHigh = priceToY(c.high);
      const yLow = priceToY(c.low);

      const bodyHeight = Math.max(0.24, Math.abs(yClose - yOpen));
      dummy.position.set(cx, (yOpen + yClose) * 0.5, c.z);
      dummy.scale.set(1, bodyHeight, 1);
      dummy.updateMatrix();
      bodyMesh.setMatrixAt(i, dummy.matrix);

      const wickHeight = Math.max(0.45, yHigh - yLow);
      dummy.position.set(cx, (yHigh + yLow) * 0.5, c.z);
      dummy.scale.set(1, wickHeight, 1);
      dummy.updateMatrix();
      wickMesh.setMatrixAt(i, dummy.matrix);

      const volHeight = Math.max(0.18, c.volume * 1.35);
      dummy.position.set(cx, FLOOR_Y + volHeight * 0.5, c.z);
      dummy.scale.set(1, volHeight, 1);
      dummy.updateMatrix();
      volMesh.setMatrixAt(i, dummy.matrix);
    }

    bodyMesh.instanceMatrix.needsUpdate = true;
    wickMesh.instanceMatrix.needsUpdate = true;
    volMesh.instanceMatrix.needsUpdate = true;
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

function GridAndLabels({
  data,
  isMobile,
  palette,
}: {
  data: FinancialCorridorData;
  isMobile: boolean;
  palette: ThemePalette;
}) {
  const { major, minor } = useMemo(() => buildGridGeometries(isMobile), [isMobile]);

  const materials = useMemo(() => {
    const majorMat = new THREE.LineBasicMaterial({
      color: palette.gridMajor,
      transparent: true,
      opacity: 0.72,
    });
    const minorMat = new THREE.LineBasicMaterial({
      color: palette.gridMinor,
      transparent: true,
      opacity: 0.48,
    });
    return { majorMat, minorMat };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    materials.majorMat.color.set(palette.gridMajor);
    materials.minorMat.color.set(palette.gridMinor);
  }, [materials, palette.gridMajor, palette.gridMinor]);

  useEffect(() => {
    return () => {
      major.dispose();
      minor.dispose();
      materials.majorMat.dispose();
      materials.minorMat.dispose();
    };
  }, [major, minor, materials]);

  const wallLabelZs = useMemo(
    () => (isMobile ? [0, -36, -70] : [2, -22, -48, -72]),
    [isMobile]
  );

  const labelTextures = useMemo(() => {
    const priceTexs = data.priceTicks
      .filter((_, idx) => (isMobile ? idx % 2 === 0 : true))
      .map((tick) => ({
        key: `p-${tick.price}`,
        y: tick.y,
        tex: createTextSpriteTexture(tick.label, {
          color: palette.labelText,
          fontSize: 34,
        }),
      }));

    const depthTexs = data.depthTicks
      .filter((_, idx) => (isMobile ? idx % 2 === 0 : true))
      .map((tick) => ({
        key: `d-${tick.z}`,
        z: tick.z,
        tex: createTextSpriteTexture(tick.label, {
          color: palette.labelAccent,
          fontSize: 30,
        }),
      }));

    return { priceTexs, depthTexs };
  }, [data.depthTicks, data.priceTicks, isMobile, palette.labelAccent, palette.labelText]);

  useEffect(() => {
    return () => {
      labelTextures.priceTexs.forEach((item) => item.tex?.dispose());
      labelTextures.depthTexs.forEach((item) => item.tex?.dispose());
    };
  }, [labelTextures]);

  return (
    <group>
      <lineSegments geometry={major} material={materials.majorMat} frustumCulled={false} />
      <lineSegments geometry={minor} material={materials.minorMat} frustumCulled={false} />

      {wallLabelZs.map((z) =>
        labelTextures.priceTexs.map((item) =>
          item.tex ? (
            <sprite
              key={`${item.key}-${z}`}
              position={[PRICE_WALL_X + 0.05, item.y, z]}
              scale={[1.8, 0.56, 1]}
            >
              <spriteMaterial map={item.tex} transparent opacity={0.78} depthWrite={false} />
            </sprite>
          ) : null
        )
      )}

      {labelTextures.depthTexs.map((item) =>
        item.tex ? (
          <sprite
            key={item.key}
            position={[PRICE_WALL_X - 0.9, FLOOR_Y + 0.25, item.z]}
            scale={[1.95, 0.6, 1]}
          >
            <spriteMaterial map={item.tex} transparent opacity={0.72} depthWrite={false} />
          </sprite>
        ) : null
      )}
    </group>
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
  }, [kinds, palette.particlePrimary, palette.particleSecondary]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      dotTex?.dispose();
    };
  }, [geometry, dotTex]);

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        size={isMobile ? 0.125 : 0.115}
        sizeAttenuation
        vertexColors
        transparent
        opacity={palette.particleOpacity}
        depthWrite={false}
        map={dotTex ?? undefined}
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
  const newsSpriteMatRefs = useRef<(THREE.SpriteMaterial | null)[]>([]);
  const nvdaMeshRef = useRef<THREE.Mesh | null>(null);
  const sapMeshRef = useRef<THREE.Mesh | null>(null);
  const nvdaSpriteMatRef = useRef<THREE.SpriteMaterial | null>(null);
  const sapSpriteMatRef = useRef<THREE.SpriteMaterial | null>(null);

  const curveGeos = useMemo(() => {
    const main = new THREE.TubeGeometry(data.mainCurve, 160, 0.09, 6, false);
    const ref = new THREE.TubeGeometry(data.refCurve, 120, 0.036, 5, false);
    const nvda = new THREE.TubeGeometry(data.nvdaCurve, 120, 0.056, 6, false);
    const sap = new THREE.TubeGeometry(data.sapCurve, 120, 0.052, 6, false);
    const nvdaIndexCount = nvda.index ? nvda.index.count : nvda.attributes.position.count;
    const sapIndexCount = sap.index ? sap.index.count : sap.attributes.position.count;
    return { main, ref, nvda, sap, nvdaIndexCount, sapIndexCount };
  }, [data]);

  const markerGeos = useMemo(() => {
    const sphere = new THREE.SphereGeometry(0.11, 14, 14);
    const ring = new THREE.TorusGeometry(0.24, 0.02, 8, 24);
    const dropLines = data.newsMarkers.map((m) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [m.position.x, FLOOR_Y, m.position.z, m.position.x, m.position.y, m.position.z],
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
          fontSize: 36,
        }),
      };
    });
    const nvdaTex = createTextSpriteTexture("NVDA", {
      color: palette.nvda,
      bg: palette.labelBg,
      border: palette.nvda,
      fontSize: 32,
    });
    const sapTex = createTextSpriteTexture("SAP.DE", {
      color: palette.sap,
      bg: palette.labelBg,
      border: palette.sap,
      fontSize: 30,
    });
    return { news, nvdaTex, sapTex };
  }, [data.newsMarkers, palette]);

  useEffect(() => {
    return () => {
      curveGeos.main.dispose();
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

    const tipOpacity = reducedMotion ? 0.92 : smoothstep(0.78, 0.94, progress) * 0.95;
    if (nvdaSpriteMatRef.current) nvdaSpriteMatRef.current.opacity = tipOpacity;
    if (sapSpriteMatRef.current) sapSpriteMatRef.current.opacity = tipOpacity;

    // Emphasize Station 03 curve markers deterministically in the news zone and fade badges when camera is very close or away.
    const newsEmphasis = reducedMotion
      ? 1.0
      : smoothstep(0.52, 0.62, progress) * (1 - smoothstep(0.78, 0.88, progress));
    const markerScale = 0.85 + newsEmphasis * 0.35;
    for (let i = 0; i < ringRefs.current.length; i++) {
      const grp = ringRefs.current[i];
      if (grp) grp.scale.setScalar(markerScale);

      const sprMat = newsSpriteMatRefs.current[i];
      if (sprMat) {
        const dist = Math.abs(data.newsMarkers[i].position.z - camera.position.z);
        const nearFade = reducedMotion ? 1 : smoothstep(4.5, 9.5, dist);
        sprMat.opacity = (0.14 + newsEmphasis * 0.8) * nearFade;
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
      <directionalLight position={[10, 14, 16]} intensity={palette.keyIntensity} />
      <directionalLight position={[-12, 10, 14]} intensity={isDark ? 0.35 : 0.72} />
      <directionalLight
        position={[-12, 6, -42]}
        intensity={palette.rimIntensity}
        color={palette.rimColor}
      />

      <InvalidateBridge
        invalidateRef={invalidateRef}
        isDark={isDark}
        isMobile={isMobile}
        reducedMotion={reducedMotion}
      />

      <GridAndLabels data={data} isMobile={isMobile} palette={palette} />
      <CandlestickInstancedSystem candles={candles} palette={palette} />
      <DataParticles
        positions={particlePositions}
        kinds={particleKinds}
        palette={palette}
        isMobile={isMobile}
      />

      <mesh geometry={curveGeos.main} frustumCulled={false}>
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
          transparent
          opacity={palette.refOpacity}
          roughness={0.48}
          metalness={0.25}
        />
      </mesh>

      <mesh ref={nvdaMeshRef} geometry={curveGeos.nvda} frustumCulled={false}>
        <meshStandardMaterial
          color={palette.nvda}
          emissive={palette.nvda}
          emissiveIntensity={isDark ? 0.3 : 0.14}
          roughness={0.32}
          metalness={0.35}
        />
      </mesh>
      <mesh ref={sapMeshRef} geometry={curveGeos.sap} frustumCulled={false}>
        <meshStandardMaterial
          color={palette.sap}
          emissive={palette.sap}
          emissiveIntensity={isDark ? 0.24 : 0.1}
          roughness={0.38}
          metalness={0.28}
        />
      </mesh>

      {badgeTextures.nvdaTex && (
        <sprite position={[nvdaEnd.x, nvdaEnd.y + 0.72, nvdaEnd.z + 2.5]} scale={[1.9, 0.58, 1]}>
          <spriteMaterial
            ref={nvdaSpriteMatRef}
            map={badgeTextures.nvdaTex}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </sprite>
      )}
      {badgeTextures.sapTex && (
        <sprite position={[sapEnd.x, sapEnd.y + 0.72, sapEnd.z + 2.5]} scale={[2.05, 0.62, 1]}>
          <spriteMaterial
            ref={sapSpriteMatRef}
            map={badgeTextures.sapTex}
            transparent
            opacity={0}
            depthWrite={false}
          />
        </sprite>
      )}

      {data.newsMarkers.map((marker, idx) => {
        const badge = badgeTextures.news[idx];
        return (
          <group key={marker.id}>
            <lineSegments geometry={markerGeos.dropLines[idx]} frustumCulled={false}>
              <lineBasicMaterial color={badge.accent} transparent opacity={0.38} />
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
                  emissiveIntensity={isDark ? 0.55 : 0.18}
                  roughness={0.3}
                />
              </mesh>
              <mesh geometry={markerGeos.ring} rotation={[Math.PI / 2, 0, 0]}>
                <meshBasicMaterial color={badge.accent} transparent opacity={0.75} />
              </mesh>
            </group>
            {badge.tex && (
              <sprite
                position={[marker.position.x, marker.position.y + 0.66, marker.position.z]}
                scale={[1.18, 0.37, 1]}
              >
                <spriteMaterial
                  ref={(el) => {
                    newsSpriteMatRefs.current[idx] = el;
                  }}
                  map={badge.tex}
                  transparent
                  opacity={0.85}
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
  const grid = isDark ? "#1E293B" : "#CBD5E1";
  const curve = isDark ? "#E5C76B" : "#11224D";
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
        {[0, 180, 360, 540, 720, 900, 1080, 1260, 1440].map((x) => (
          <line key={x} x1={x} y1={900} x2={720 + (x - 720) * 0.14} y2={260} stroke={grid} strokeWidth="1" opacity="0.65" />
        ))}
        {[340, 420, 520, 650, 810].map((y) => (
          <line key={y} x1={0} y1={y} x2={1440} y2={y} stroke={grid} strokeWidth="1" opacity="0.45" />
        ))}
        <polyline
          points="120,690 280,660 430,620 560,655 740,510 910,430 1060,465 1230,310 1380,255"
          fill="none"
          stroke={curve}
          strokeWidth="4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {[
          [260, 640, 52, true],
          [420, 600, 48, true],
          [560, 645, 58, false],
          [740, 495, 76, true],
          [900, 415, 64, true],
          [1060, 455, 50, false],
          [1230, 295, 70, true],
        ].map(([x, y, h, isBull], idx) => (
          <g key={idx}>
            <line x1={Number(x)} y1={Number(y) - 18} x2={Number(x)} y2={Number(y) + Number(h) + 18} stroke={isBull ? bull : bear} strokeWidth="2" />
            <rect x={Number(x) - 8} y={Number(y)} width="16" height={Number(h)} rx="2" fill={isBull ? bull : bear} opacity="0.86" />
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
          camera={{ fov: isMobile ? 58 : 48, near: 0.1, far: 145 }}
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
