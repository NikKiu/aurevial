"use client";

import {
  Component,
  memo,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import * as THREE from "three";

export interface PandaModeratorCanvasProps {
  analyserRef: RefObject<AnalyserNode | null>;
  isPlayingRef: RefObject<boolean>;
  isPlaying: boolean;
  isDark: boolean;
  reducedMotion: boolean;
  fallbackLabel: string;
  canvasAriaLabel: string;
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

function StaticPandaFallback({
  isDark,
  isPlaying,
  fallbackLabel,
}: {
  isDark: boolean;
  isPlaying: boolean;
  fallbackLabel: string;
}) {
  const porcelain = isDark ? "#EAE7E0" : "#F3F1EC";
  const porcelainEdge = isDark ? "#C7C2B6" : "#DFDAD0";
  const charcoal = "#1A1D24";
  const suit = "#11224D";
  const lapel = "#172C60";
  const tie = isDark ? "#D8B75E" : "#C9A84C";

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden px-3 pt-6 pb-2">
      <svg
        viewBox="0 0 220 200"
        className={`h-full max-h-[172px] w-auto transition-transform duration-700 ${
          isPlaying ? "scale-[1.015]" : ""
        }`}
        aria-hidden="true"
      >
        {/* Minimalist Midnight-Navy suit shoulders */}
        <path
          d="M36 200 C40 150 72 134 110 134 C148 134 180 150 184 200 Z"
          fill={suit}
        />
        {/* Crisp matte off-white shirt V-front */}
        <path d="M90 134 L110 192 L130 134 Z" fill="#F6F5F0" />
        {/* Architectural blazer lapels */}
        <path d="M84 135 L110 194 L72 162 Z" fill={lapel} />
        <path d="M136 135 L110 194 L148 162 Z" fill={lapel} />
        {/* Folded shirt collar */}
        <path d="M90 134 L110 148 L96 149 Z" fill="#ECEAE3" />
        <path d="M130 134 L110 148 L124 149 Z" fill="#ECEAE3" />
        {/* Champagne-Gold Windsor knot & slender tie */}
        <path d="M104 143 L116 143 L113.5 152 L106.5 152 Z" fill={tie} />
        <path d="M106.5 152 L113.5 152 L117.5 190 L110 198 L102.5 190 Z" fill={tie} />
        {/* Fine Champagne-Gold tie clip */}
        <rect x="104" y="168" width="12" height="1.8" rx="0.9" fill="#E5C76B" />
        {/* Matte charcoal ears */}
        <circle cx="70" cy="48" r="16" fill={charcoal} />
        <circle cx="150" cy="48" r="16" fill={charcoal} />
        {/* Unified matte porcelain head */}
        <ellipse
          cx="110"
          cy="86"
          rx="52"
          ry="47"
          fill={porcelain}
          stroke={porcelainEdge}
          strokeWidth="1"
        />
        {/* Calm tilted oval eye patches */}
        <ellipse cx="89" cy="82" rx="14" ry="12" transform="rotate(-12 89 82)" fill={charcoal} />
        <ellipse cx="131" cy="82" rx="14" ry="12" transform="rotate(12 131 82)" fill={charcoal} />
        {/* Calm obsidian eyes with ONE soft glint each */}
        <circle cx="91" cy="82" r="4.3" fill="#0E1117" />
        <circle cx="92.4" cy="80.6" r="1.15" fill="#F5F1E6" fillOpacity="0.52" />
        <circle cx="129" cy="82" r="4.3" fill="#0E1117" />
        <circle cx="130.4" cy="80.6" r="1.15" fill="#F5F1E6" fillOpacity="0.52" />
        {/* Minimalist nose */}
        <ellipse cx="110" cy="99" rx="5.5" ry="3.4" fill={charcoal} />
        {/* Serene mouth line / restrained speaking aperture */}
        {isPlaying ? (
          <rect x="102" y="108" width="16" height="4.5" rx="2.25" fill="#232730" />
        ) : (
          <path
            d="M101 109 Q110 113 119 109"
            fill="none"
            stroke={charcoal}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        )}
      </svg>
      <span className="mt-1 rounded-full bg-surface/75 px-2 py-0.5 font-mono text-[9px] text-ink-muted">
        {fallbackLabel}
      </span>
    </div>
  );
}

interface PandaRigProps {
  analyserRef: RefObject<AnalyserNode | null>;
  isPlayingRef: RefObject<boolean>;
  isDark: boolean;
  reducedMotion: boolean;
}

function PandaRig({ analyserRef, isPlayingRef, isDark, reducedMotion }: PandaRigProps) {
  const rootGroupRef = useRef<THREE.Group | null>(null);
  const torsoGroupRef = useRef<THREE.Group | null>(null);
  const headGroupRef = useRef<THREE.Group | null>(null);
  const mouthGapRef = useRef<THREE.Mesh | null>(null);
  const chinShiftRef = useRef<THREE.Group | null>(null);
  const leftEyeGroupRef = useRef<THREE.Group | null>(null);
  const rightEyeGroupRef = useRef<THREE.Group | null>(null);

  const audioBufferRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const smoothMouthRef = useRef(0);
  const silentFramesRef = useRef(0);
  const blinkStateRef = useRef({ nextBlinkAt: 4.3, blinkStart: -1 });

  const materials = useMemo(() => {
    return {
      porcelainWhite: new THREE.MeshStandardMaterial({
        color: isDark ? "#EAE7E0" : "#F3F1EC",
        roughness: 0.85,
        metalness: 0.04,
      }),
      anthraciteMatte: new THREE.MeshStandardMaterial({
        color: "#1A1D24",
        roughness: 0.82,
        metalness: 0.05,
      }),
      eyeDark: new THREE.MeshStandardMaterial({
        color: "#0E1117",
        roughness: 0.34,
        metalness: 0.06,
      }),
      eyeSoftGlint: new THREE.MeshBasicMaterial({
        color: "#F5F1E6",
        transparent: true,
        opacity: 0.52,
      }),
      mouthMatte: new THREE.MeshStandardMaterial({
        color: "#232730",
        roughness: 0.9,
        metalness: 0.0,
      }),
      blazerNavy: new THREE.MeshStandardMaterial({
        color: "#11224D",
        roughness: 0.86,
        metalness: 0.04,
      }),
      blazerLapel: new THREE.MeshStandardMaterial({
        color: "#172C60",
        roughness: 0.72,
        metalness: 0.07,
      }),
      shirtCotton: new THREE.MeshStandardMaterial({
        color: "#F6F5F0",
        roughness: 0.85,
        metalness: 0.02,
      }),
      shirtCollarShade: new THREE.MeshStandardMaterial({
        color: "#E8E5DC",
        roughness: 0.86,
        metalness: 0.02,
      }),
      tieSilk: new THREE.MeshStandardMaterial({
        color: isDark ? "#D8B75E" : "#C9A84C",
        emissive: isDark ? "#7A5D1B" : "#000000",
        emissiveIntensity: isDark ? 0.07 : 0,
        roughness: 0.48,
        metalness: 0.25,
      }),
      tieClipGold: new THREE.MeshStandardMaterial({
        color: "#E5C76B",
        roughness: 0.32,
        metalness: 0.62,
      }),
    };
  }, [isDark]);

  const geometries = useMemo(() => {
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.088, 0.008, -0.008),
      new THREE.Vector3(-0.042, -0.012, 0.008),
      new THREE.Vector3(0, -0.018, 0.012),
      new THREE.Vector3(0.042, -0.012, 0.008),
      new THREE.Vector3(0.088, 0.008, -0.008),
    ]);

    const shirtVShape = new THREE.Shape();
    shirtVShape.moveTo(-0.22, 0.31);
    shirtVShape.lineTo(0.22, 0.31);
    shirtVShape.lineTo(0, -0.34);
    shirtVShape.closePath();

    const tieKnotShape = new THREE.Shape();
    tieKnotShape.moveTo(-0.056, 0.046);
    tieKnotShape.lineTo(0.056, 0.046);
    tieKnotShape.lineTo(0.036, -0.036);
    tieKnotShape.lineTo(-0.036, -0.036);
    tieKnotShape.closePath();

    const tieBladeShape = new THREE.Shape();
    tieBladeShape.moveTo(-0.032, 0.0);
    tieBladeShape.lineTo(0.032, 0.0);
    tieBladeShape.lineTo(0.068, -0.44);
    tieBladeShape.lineTo(0, -0.54);
    tieBladeShape.lineTo(-0.068, -0.44);
    tieBladeShape.closePath();

    const collarWingShape = new THREE.Shape();
    collarWingShape.moveTo(0, 0.055);
    collarWingShape.lineTo(0.19, 0.025);
    collarWingShape.lineTo(0.125, -0.085);
    collarWingShape.closePath();

    return {
      head: new THREE.SphereGeometry(0.58, 48, 36),
      ear: new THREE.SphereGeometry(0.175, 28, 22),
      eyePatch: new THREE.SphereGeometry(0.16, 28, 22),
      eyeBall: new THREE.SphereGeometry(0.05, 24, 20),
      eyeGlint: new THREE.SphereGeometry(0.011, 12, 10),
      muzzleFlat: new THREE.SphereGeometry(0.23, 28, 20),
      nose: new THREE.SphereGeometry(0.054, 24, 18),
      smileArc: new THREE.TubeGeometry(smileCurve, 24, 0.0085, 10, false),
      mouthGap: new THREE.SphereGeometry(0.052, 20, 14),
      chinLine: new THREE.SphereGeometry(0.145, 20, 14),
      neck: new THREE.CylinderGeometry(0.22, 0.27, 0.26, 28),
      torso: new THREE.CapsuleGeometry(0.53, 0.42, 16, 32),
      shoulder: new THREE.SphereGeometry(0.29, 24, 18),
      shirtV: new THREE.ExtrudeGeometry(shirtVShape, {
        depth: 0.05,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.008,
        bevelThickness: 0.008,
      }),
      collarWing: new THREE.ExtrudeGeometry(collarWingShape, {
        depth: 0.028,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.005,
        bevelThickness: 0.005,
      }),
      lapel: new THREE.BoxGeometry(0.135, 0.64, 0.046),
      tieKnot: new THREE.ExtrudeGeometry(tieKnotShape, {
        depth: 0.036,
        bevelEnabled: true,
        bevelSegments: 3,
        bevelSize: 0.01,
        bevelThickness: 0.01,
      }),
      tieBlade: new THREE.ExtrudeGeometry(tieBladeShape, {
        depth: 0.024,
        bevelEnabled: true,
        bevelSegments: 2,
        bevelSize: 0.006,
        bevelThickness: 0.006,
      }),
      tieClip: new THREE.BoxGeometry(0.118, 0.017, 0.016),
    };
  }, []);

  useEffect(() => {
    return () => {
      Object.values(geometries).forEach((geometry) => geometry.dispose());
    };
  }, [geometries]);

  useEffect(() => {
    return () => {
      Object.values(materials).forEach((material) => material.dispose());
    };
  }, [materials]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const playing = isPlayingRef.current;

    let targetMouth = 0;
    if (playing) {
      const analyser = analyserRef.current;
      let rms = 0;
      if (analyser) {
        const needed = analyser.fftSize;
        if (!audioBufferRef.current || audioBufferRef.current.length !== needed) {
          audioBufferRef.current = new Uint8Array(new ArrayBuffer(needed));
        }
        const buf = audioBufferRef.current;
        analyser.getByteTimeDomainData(buf);
        let sumSq = 0;
        for (let i = 0; i < buf.length; i += 1) {
          const sample = (buf[i] - 128) / 128;
          sumSq += sample * sample;
        }
        rms = Math.sqrt(sumSq / buf.length);
      }

      if (rms > 0.01) {
        silentFramesRef.current = 0;
        targetMouth = Math.min(1, Math.max(0, rms * 3.8 - 0.03));
      } else {
        silentFramesRef.current += 1;
        // Subtle speech cadence fallback when analyser yields zeros (e.g. restricted audio context)
        if (silentFramesRef.current > 15) {
          const cadence = Math.max(
            0,
            Math.sin(t * 8.6) * 0.5 + Math.sin(t * 13.1) * 0.28 + Math.sin(t * 3.7) * 0.22
          );
          targetMouth = Math.min(0.68, cadence * 0.54);
        }
      }
    } else {
      silentFramesRef.current = 0;
    }

    const rate = targetMouth > smoothMouthRef.current ? 15 : 10;
    const factor = 1 - Math.exp(-rate * dt);
    smoothMouthRef.current += (targetMouth - smoothMouthRef.current) * factor;
    const mouth = smoothMouthRef.current;

    // Restrained, architectural lip-sync aperture (never gaping)
    if (mouthGapRef.current) {
      const openWidth = 1.0 + mouth * 0.28;
      const openHeight = 0.08 + mouth * 0.56;
      mouthGapRef.current.scale.set(openWidth, openHeight, 0.32);
      mouthGapRef.current.visible = mouth > 0.025;
      mouthGapRef.current.position.y = -0.148 - mouth * 0.008;
    }
    if (chinShiftRef.current) {
      chinShiftRef.current.position.y = -0.225 - mouth * 0.018;
    }

    if (reducedMotion) {
      if (rootGroupRef.current) rootGroupRef.current.position.y = -0.12;
      if (torsoGroupRef.current) torsoGroupRef.current.scale.set(1, 1, 1);
      if (headGroupRef.current) headGroupRef.current.rotation.set(0, 0, 0);
      if (leftEyeGroupRef.current) leftEyeGroupRef.current.scale.y = 1;
      if (rightEyeGroupRef.current) rightEyeGroupRef.current.scale.y = 1;
      return;
    }

    // Calm, steady breathing
    const breath = Math.sin(t * (playing ? 1.55 : 1.15));
    if (rootGroupRef.current) {
      rootGroupRef.current.position.y = -0.12 + breath * 0.011;
    }
    if (torsoGroupRef.current) {
      torsoGroupRef.current.scale.set(1 + breath * 0.004, 1 + breath * 0.008, 1);
    }

    // Subtle speaking nod & serene idle gaze
    if (headGroupRef.current) {
      const targetRotX = playing
        ? Math.sin(t * 2.5) * 0.024 + mouth * 0.032 + breath * 0.008
        : breath * 0.01;
      const targetRotY = playing
        ? Math.sin(t * 1.15) * 0.068
        : Math.sin(t * 0.45) * 0.035;
      const targetRotZ = playing
        ? Math.sin(t * 1.7) * 0.02
        : Math.sin(t * 0.6) * 0.008;

      const headLerp = 1 - Math.exp(-4.8 * dt);
      headGroupRef.current.rotation.x += (targetRotX - headGroupRef.current.rotation.x) * headLerp;
      headGroupRef.current.rotation.y += (targetRotY - headGroupRef.current.rotation.y) * headLerp;
      headGroupRef.current.rotation.z += (targetRotZ - headGroupRef.current.rotation.z) * headLerp;
    }

    // Deterministic calm blinking every 4.0–6.2 seconds
    const blink = blinkStateRef.current;
    const blinkDuration = 0.16;
    if (blink.blinkStart < 0 && t >= blink.nextBlinkAt) {
      blink.blinkStart = t;
    }
    let eyeScaleY = 1;
    if (blink.blinkStart >= 0) {
      const progress = (t - blink.blinkStart) / blinkDuration;
      if (progress >= 1) {
        blink.blinkStart = -1;
        const jitter = (((Math.sin(t * 12.9898) * 43758.5453) % 1) + 1) % 1;
        blink.nextBlinkAt = t + 4.0 + jitter * 2.2;
      } else {
        eyeScaleY = 1 - Math.sin(progress * Math.PI) * 0.94;
      }
    }
    if (leftEyeGroupRef.current) leftEyeGroupRef.current.scale.y = eyeScaleY;
    if (rightEyeGroupRef.current) rightEyeGroupRef.current.scale.y = eyeScaleY;
  });

  return (
    <group ref={rootGroupRef} position={[0, -0.12, 0]}>
      {/* Tailored Midnight-Navy Suit Bust & Champagne-Gold Tie */}
      <group ref={torsoGroupRef} position={[0, -0.68, 0]}>
        {/* Main suit torso */}
        <mesh
          geometry={geometries.torso}
          material={materials.blazerNavy}
          position={[0, -0.05, -0.05]}
          scale={[1.05, 0.96, 0.62]}
        />
        {/* Structured shoulders */}
        <mesh
          geometry={geometries.shoulder}
          material={materials.blazerNavy}
          position={[-0.47, 0.19, -0.07]}
          scale={[0.98, 0.78, 0.66]}
        />
        <mesh
          geometry={geometries.shoulder}
          material={materials.blazerNavy}
          position={[0.47, 0.19, -0.07]}
          scale={[0.98, 0.78, 0.66]}
        />
        {/* Porcelain neck */}
        <mesh
          geometry={geometries.neck}
          material={materials.porcelainWhite}
          position={[0, 0.44, 0.0]}
        />
        {/* Crisp matte off-white shirt V-front */}
        <mesh
          geometry={geometries.shirtV}
          material={materials.shirtCotton}
          position={[0, 0.14, 0.25]}
          rotation={[-0.08, 0, 0]}
        />
        {/* Folded shirt collar wings */}
        <mesh
          geometry={geometries.collarWing}
          material={materials.shirtCollarShade}
          position={[0.02, 0.41, 0.285]}
          rotation={[-0.08, -0.16, 0.04]}
        />
        <mesh
          geometry={geometries.collarWing}
          material={materials.shirtCollarShade}
          position={[-0.02, 0.41, 0.285]}
          rotation={[-0.08, 0.16, -0.04]}
          scale={[-1, 1, 1]}
        />
        {/* Architectural blazer lapels */}
        <mesh
          geometry={geometries.lapel}
          material={materials.blazerLapel}
          position={[-0.19, 0.13, 0.295]}
          rotation={[-0.04, 0.2, -0.34]}
        />
        <mesh
          geometry={geometries.lapel}
          material={materials.blazerLapel}
          position={[0.19, 0.13, 0.295]}
          rotation={[-0.04, -0.2, 0.34]}
        />

        {/* Slender Champagne-Gold silk tie + Windsor knot + fine tie clip */}
        <group position={[0, 0.39, 0.315]} rotation={[-0.07, 0, 0]}>
          <mesh
            geometry={geometries.tieKnot}
            material={materials.tieSilk}
            position={[0, 0.0, 0.008]}
          />
          <mesh
            geometry={geometries.tieBlade}
            material={materials.tieSilk}
            position={[0, -0.032, 0.0]}
          />
          <mesh
            geometry={geometries.tieClip}
            material={materials.tieClipGold}
            position={[0, -0.275, 0.032]}
          />
        </group>
      </group>

      {/* Head Group pivoted calmly at neck */}
      <group ref={headGroupRef} position={[0, 0.28, 0]}>
        {/* Unified matte porcelain head ellipsoid (no bulging cheeks) */}
        <mesh
          geometry={geometries.head}
          material={materials.porcelainWhite}
          scale={[1.05, 0.96, 0.94]}
        />

        {/* Compact matte anthracite ears */}
        <mesh
          geometry={geometries.ear}
          material={materials.anthraciteMatte}
          position={[-0.44, 0.44, -0.05]}
          scale={[0.96, 0.92, 0.46]}
          rotation={[0.04, 0.16, 0.28]}
        />
        <mesh
          geometry={geometries.ear}
          material={materials.anthraciteMatte}
          position={[0.44, 0.44, -0.05]}
          scale={[0.96, 0.92, 0.46]}
          rotation={[0.04, -0.16, -0.28]}
        />

        {/* Flat, minimalist oval eye patches hugging the porcelain silhouette */}
        <mesh
          geometry={geometries.eyePatch}
          material={materials.anthraciteMatte}
          position={[-0.21, 0.055, 0.492]}
          rotation={[0.04, -0.22, -0.2]}
          scale={[0.88, 1.06, 0.24]}
        />
        <mesh
          geometry={geometries.eyePatch}
          material={materials.anthraciteMatte}
          position={[0.21, 0.055, 0.492]}
          rotation={[0.04, 0.22, 0.2]}
          scale={[0.88, 1.06, 0.24]}
        />

        {/* Calm obsidian eyes — at most ONE small soft warm glint per eye */}
        <group ref={leftEyeGroupRef} position={[-0.195, 0.055, 0.515]}>
          <mesh geometry={geometries.eyeBall} material={materials.eyeDark} />
          <mesh
            geometry={geometries.eyeGlint}
            material={materials.eyeSoftGlint}
            position={[0.017, 0.018, 0.045]}
          />
        </group>
        <group ref={rightEyeGroupRef} position={[0.195, 0.055, 0.515]}>
          <mesh geometry={geometries.eyeBall} material={materials.eyeDark} />
          <mesh
            geometry={geometries.eyeGlint}
            material={materials.eyeSoftGlint}
            position={[0.017, 0.018, 0.045]}
          />
        </group>

        {/* Flat, integrated subtle muzzle */}
        <mesh
          geometry={geometries.muzzleFlat}
          material={materials.porcelainWhite}
          position={[0, -0.105, 0.485]}
          scale={[1.02, 0.56, 0.28]}
        />
        {/* Small refined matte nose */}
        <mesh
          geometry={geometries.nose}
          material={materials.anthraciteMatte}
          position={[0, -0.05, 0.556]}
          scale={[1.22, 0.66, 0.52]}
        />
        {/* Calm slender resting smile curve */}
        <mesh
          geometry={geometries.smileArc}
          material={materials.anthraciteMatte}
          position={[0, -0.132, 0.548]}
        />
        {/* Restrained dark-slate speaking aperture driven by AnalyserNode RMS */}
        <mesh
          ref={mouthGapRef}
          geometry={geometries.mouthGap}
          material={materials.mouthMatte}
          position={[0, -0.148, 0.546]}
          scale={[1.0, 0.08, 0.32]}
          visible={false}
        />
        {/* Subtle lower chin micro-shift (no gaping jaw) */}
        <group ref={chinShiftRef} position={[0, -0.225, 0.45]}>
          <mesh
            geometry={geometries.chinLine}
            material={materials.porcelainWhite}
            scale={[0.92, 0.36, 0.34]}
          />
        </group>
      </group>
    </group>
  );
}

function PandaModeratorCanvasInner({
  analyserRef,
  isPlayingRef,
  isPlaying,
  isDark,
  reducedMotion,
  fallbackLabel,
  canvasAriaLabel,
}: PandaModeratorCanvasProps) {
  const [webglAvailable, setWebglAvailable] = useState(true);

  useEffect(() => {
    let active = true;
    if (!detectWebGLSupport()) {
      Promise.resolve().then(() => {
        if (active) setWebglAvailable(false);
      });
    }
    return () => {
      active = false;
    };
  }, []);

  const fallback = (
    <StaticPandaFallback isDark={isDark} isPlaying={isPlaying} fallbackLabel={fallbackLabel} />
  );

  if (!webglAvailable) {
    return fallback;
  }

  return (
    <CanvasErrorBoundary fallback={fallback}>
      <div className="h-full w-full" role="img" aria-label={canvasAriaLabel}>
        <Canvas
          dpr={[1, 1.5]}
          camera={{ position: [0, 0.14, 3.05], fov: 32, near: 0.1, far: 30 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.0,
          }}
        >
          {/* Soft photographic 3-point studio lighting */}
          {isDark ? (
            <>
              <ambientLight intensity={0.42} color="#D4DCEE" />
              <hemisphereLight args={["#ECEEF4", "#0D1528", 0.56]} />
              {/* Key */}
              <directionalLight position={[2.6, 3.4, 4.0]} intensity={1.38} color="#FFF8EC" />
              {/* Fill */}
              <directionalLight position={[-3.2, 1.2, 2.4]} intensity={0.58} color="#9BB0D8" />
              {/* Subtle Champagne-Gold Rim */}
              <directionalLight position={[-0.8, 2.4, -3.4]} intensity={0.85} color="#E5C76B" />
            </>
          ) : (
            <>
              <ambientLight intensity={0.78} color="#FAF8F3" />
              <hemisphereLight args={["#FFFFFF", "#E6DFD0", 0.72]} />
              {/* Key */}
              <directionalLight position={[2.5, 3.6, 4.2]} intensity={1.08} color="#FFFBF4" />
              {/* Fill */}
              <directionalLight position={[-3.0, 1.4, 2.5]} intensity={0.55} color="#ECE6D8" />
              {/* Subtle Rim */}
              <directionalLight position={[-0.8, 2.2, -3.2]} intensity={0.52} color="#D8BE72" />
            </>
          )}
          <PandaRig
            analyserRef={analyserRef}
            isPlayingRef={isPlayingRef}
            isDark={isDark}
            reducedMotion={reducedMotion}
          />
        </Canvas>
      </div>
    </CanvasErrorBoundary>
  );
}

export const PandaModeratorCanvas = memo(PandaModeratorCanvasInner);
