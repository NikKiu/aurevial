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
  mainClearcoat: number;
  mainClearcoatRoughness: number;
  refCurve: string;
  refEmissive: string;
  refEmissiveIntensity: number;
  refOpacity: number;
  gridMajor: string;
  gridMinor: string;
  bullish: string;
  bearish: string;
  nvda: string;
  sap: string;
  compOpacity: number;
  nvdaLabelColor: string;
  sapLabelColor: string;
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
  mainEmissiveIntensity: 0.36,
  mainMetalness: 0.62,
  mainRoughness: 0.22,
  mainClearcoat: 0.65,
  mainClearcoatRoughness: 0.18,
  refCurve: "#64748B",
  refEmissive: "#334155",
  refEmissiveIntensity: 0.12,
  refOpacity: 0.52,
  gridMajor: "#334155",
  gridMinor: "#1E293B",
  bullish: "#10B981",
  bearish: "#F43F5E",
  nvda: "#EED68A",
  sap: "#7DD3FC",
  compOpacity: 0.82,
  nvdaLabelColor: "#F2DF9F",
  sapLabelColor: "#BAE6FD",
  particlePrimary: "#E5C76B",
  particleSecondary: "#60A5FA",
  particleOpacity: 0.55,
  volumeOpacity: 0.18,
  labelText: "#CBD5E1",
  labelAccent: "#E5C76B",
  labelBg: "rgba(6, 9, 19, 0.88)",
  labelBorder: "rgba(229, 199, 107, 0.38)",
  ambientIntensity: 0.88,
  keyIntensity: 1.35,
  rimIntensity: 0.65,
  rimColor: "#93C5FD",
};

const LIGHT_PALETTE: ThemePalette = {
  bg: "#F6F5F1",
  fogNear: 14,
  fogFar: 62,
  mainCurve: "#11224D",
  mainEmissive: "#1A326B",
  mainEmissiveIntensity: 0.16,
  mainMetalness: 0.28,
  mainRoughness: 0.24,
  mainClearcoat: 0.72,
  mainClearcoatRoughness: 0.16,
  refCurve: "#C9A449",
  refEmissive: "#B8923A",
  refEmissiveIntensity: 0.18,
  refOpacity: 0.72,
  gridMajor: "#B6BCC8",
  gridMinor: "#D6D1C6",
  bullish: "#047857",
  bearish: "#B91C1C",
  nvda: "#B8923A",
  sap: "#52637A",
  compOpacity: 0.75,
  nvdaLabelColor: "#85651E",
  sapLabelColor: "#334155",
  particlePrimary: "#11224D",
  particleSecondary: "#B8923A",
  particleOpacity: 0.42,
  volumeOpacity: 0.14,
  labelText: "#475569",
  labelAccent: "#11224D",
  labelBg: "rgba(255, 255, 255, 0.92)",
  labelBorder: "rgba(17, 34, 77, 0.24)",
  ambientIntensity: 1.28,
  keyIntensity: 1.15,
  rimIntensity: 0.62,
  rimColor: "#C9A449",
};

const NEWS_LABEL_Y_OFFSETS = [0.78, 0.9, 1.08] as const;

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

function buildGridGeometries(isMobile: boolean): {
  major: THREE.BufferGeometry;
  minor: THREE.BufferGeometry;
} {
  const majorVerts: number[] = [];
  const minorVerts: number[] = [];

  const minX = -14;
  const maxX = PRICE_WALL_X;
  const wallTopY = 5.4;
  // Extend grid well beyond CAMERA_Z_END + fogFar so the horizon dissolves cleanly into fog.
  const gridZEnd = -132;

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
      gridZEnd
    );
  }

  // Floor transverse time divisions along X.
  const zStep = isMobile ? 5.0 : 2.5;
  for (let z = CORRIDOR_Z_START; z >= gridZEnd - 0.001; z -= zStep) {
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

  // Vertical price-scale wall at x = PRICE_WALL_X.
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
      gridZEnd
    );
  }

  // Vertical reference stanchions along the price wall.
  const stanchionStep = isMobile ? 20 : 10;
  for (let z = CORRIDOR_Z_START; z >= gridZEnd - 0.001; z -= stanchionStep) {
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
  pushLine(majorVerts, maxX, wallTopY, CORRIDOR_Z_START, maxX, wallTopY, gridZEnd);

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
    const bodyGeo = new THREE.BoxGeometry(0.11, 1, 0.11);
    const wickGeo = new THREE.BoxGeometry(0.018, 1, 0.018);
    const volGeo = new THREE.BoxGeometry(0.1, 1, 0.1);

    // Base color MUST stay #ffffff because Three.js multiplies material.color * instanceColor.
    const bodyMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.24,
      metalness: 0.22,
      transparent: true,
      opacity: 0.82,
    });
    const wickMat = new THREE.MeshStandardMaterial({
      color: "#ffffff",
      roughness: 0.35,
      metalness: 0.12,
      transparent: true,
      opacity: 0.78,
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
    () => (isMobile ? [0, -38, -72] : [0, -26, -52, -76]),
    [isMobile]
  );

  const labelTextures = useMemo(() => {
    return data.priceTicks
      .filter((_, idx) => (isMobile ? idx % 2 === 0 : true))
      .map((tick) => ({
        key: `p-${tick.price}`,
        y: tick.y,
        tex: createTextSpriteTexture(tick.label, {
          color: palette.labelText,
          fontSize: 30,
        }),
      }));
  }, [data.priceTicks, isMobile, palette.labelText]);

  useEffect(() => {
    return () => {
      labelTextures.forEach((item) => item.tex?.dispose());
    };
  }, [labelTextures]);

  return (
    <group>
      <lineSegments geometry={major} material={materials.majorMat} frustumCulled={false} />
      <lineSegments geometry={minor} material={materials.minorMat} frustumCulled={false} />

      {wallLabelZs.map((z) =>
        labelTextures.map((item) =>
          item.tex ? (
            <sprite
              key={`${item.key}-${z}`}
              position={[PRICE_WALL_X + 0.08, item.y, z]}
              scale={[1.15, 0.36, 1]}
            >
              <spriteMaterial map={item.tex} transparent opacity={0.42} depthWrite={false} />
            </sprite>
          ) : null
        )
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
  const newsSpriteRefs = useRef<(THREE.Sprite | null)[]>([]);
  const newsSpriteMatRefs = useRef<(THREE.SpriteMaterial | null)[]>([]);
  const nvdaMeshRef = useRef<THREE.Mesh | null>(null);
  const sapMeshRef = useRef<THREE.Mesh | null>(null);
  const nvdaSpriteRef = useRef<THREE.Sprite | null>(null);
  const sapSpriteRef = useRef<THREE.Sprite | null>(null);
  const nvdaSpriteMatRef = useRef<THREE.SpriteMaterial | null>(null);
  const sapSpriteMatRef = useRef<THREE.SpriteMaterial | null>(null);

  const curveGeos = useMemo(() => {
    const main = new THREE.TubeGeometry(data.mainCurve, 220, 0.038, 10, false);
    const ref = new THREE.TubeGeometry(data.refCurve, 180, 0.018, 10, false);
    const nvda = new THREE.TubeGeometry(data.nvdaCurve, 160, 0.024, 10, false);
    const sap = new THREE.TubeGeometry(data.sapCurve, 160, 0.024, 10, false);
    const nvdaIndexCount = nvda.index ? nvda.index.count : nvda.attributes.position.count;
    const sapIndexCount = sap.index ? sap.index.count : sap.attributes.position.count;
    return { main, ref, nvda, sap, nvdaIndexCount, sapIndexCount };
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
        position={[10, 14, 16]}
        intensity={palette.keyIntensity}
        color={isDark ? "#FFFFFF" : "#FFFBF2"}
      />
      <directionalLight
        position={[-12, 10, 14]}
        intensity={isDark ? 0.42 : 0.7}
        color={isDark ? "#E2E8F0" : "#FAF5E8"}
      />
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
        <meshPhysicalMaterial
          color={palette.mainCurve}
          emissive={palette.mainEmissive}
          emissiveIntensity={palette.mainEmissiveIntensity}
          metalness={palette.mainMetalness}
          roughness={palette.mainRoughness}
          clearcoat={palette.mainClearcoat}
          clearcoatRoughness={palette.mainClearcoatRoughness}
        />
      </mesh>
      <mesh geometry={curveGeos.ref} frustumCulled={false}>
        <meshPhysicalMaterial
          color={palette.refCurve}
          emissive={palette.refEmissive}
          emissiveIntensity={palette.refEmissiveIntensity}
          transparent
          opacity={palette.refOpacity}
          metalness={0.34}
          roughness={0.26}
          clearcoat={0.5}
          clearcoatRoughness={0.2}
          depthWrite={false}
        />
      </mesh>

      <mesh ref={nvdaMeshRef} geometry={curveGeos.nvda} frustumCulled={false}>
        <meshPhysicalMaterial
          color={palette.nvda}
          emissive="#C9A449"
          emissiveIntensity={isDark ? 0.28 : 0.18}
          transparent
          opacity={palette.compOpacity}
          metalness={isDark ? 0.5 : 0.35}
          roughness={0.24}
          clearcoat={0.55}
          clearcoatRoughness={0.2}
        />
      </mesh>
      <mesh ref={sapMeshRef} geometry={curveGeos.sap} frustumCulled={false}>
        <meshPhysicalMaterial
          color={palette.sap}
          emissive={isDark ? "#38BDF8" : "#475569"}
          emissiveIntensity={isDark ? 0.22 : 0.08}
          transparent
          opacity={palette.compOpacity}
          metalness={isDark ? 0.38 : 0.26}
          roughness={0.3}
          clearcoat={0.45}
          clearcoatRoughness={0.22}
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
              <lineBasicMaterial color={badge.accent} transparent opacity={0.28} />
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
                <meshBasicMaterial color={badge.accent} transparent opacity={0.72} />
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
          points="720,700 840,650 940,590 1020,610 1120,490 1210,410 1280,435 1350,310 1420,250"
          fill="none"
          stroke={curve}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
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
          <g key={idx} opacity="0.82">
            <line x1={Number(x)} y1={Number(y) - 16} x2={Number(x)} y2={Number(y) + Number(h) + 16} stroke={isBull ? bull : bear} strokeWidth="1.5" />
            <rect x={Number(x) - 4} y={Number(y)} width="8" height={Number(h)} rx="1" fill={isBull ? bull : bear} />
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
