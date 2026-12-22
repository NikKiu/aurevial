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
  const fur = isDark ? "#ECEAE4" : "#FAF8F3";
  const furShade = isDark ? "#CBC6BA" : "#E6E0D3";
  const dark = isDark ? "#1C212D" : "#222733";
  const blazer = isDark ? "#11224D" : "#142A5E";
  const lapel = isDark ? "#1A326B" : "#1E3A7A";
  const gold = "#E5C76B";

  return (
    <div className="relative flex h-full w-full flex-col items-center justify-center overflow-hidden p-4">
      <svg
        viewBox="0 0 240 220"
        className={`h-full max-h-[220px] w-auto transition-transform duration-500 ${
          isPlaying ? "scale-[1.02]" : ""
        }`}
        aria-hidden="true"
      >
        <circle
          cx="120"
          cy="108"
          r="76"
          fill="none"
          stroke={gold}
          strokeWidth="1.5"
          strokeOpacity={isPlaying ? 0.55 : 0.28}
        />
        {/* Blazer shoulders */}
        <path
          d="M42 220 C44 166 76 148 120 148 C164 148 196 166 198 220 Z"
          fill={blazer}
        />
        {/* White shirt V-front */}
        <path d="M98 150 L120 198 L142 150 Z" fill="#F8F7F3" />
        {/* Lapels */}
        <path d="M92 151 L120 202 L82 182 Z" fill={lapel} />
        <path d="M148 151 L120 202 L158 182 Z" fill={lapel} />
        {/* Champagne-Gold bowtie */}
        <path d="M120 163 L101 154 L101 172 Z" fill={gold} />
        <path d="M120 163 L139 154 L139 172 Z" fill={gold} />
        <circle cx="120" cy="163" r="4.5" fill="#C9A449" />
        {/* Ears */}
        <circle cx="72" cy="54" r="20" fill={dark} />
        <circle cx="168" cy="54" r="20" fill={dark} />
        {/* Head */}
        <ellipse cx="120" cy="98" rx="64" ry="56" fill={fur} stroke={furShade} strokeWidth="1.5" />
        {/* Eye patches */}
        <ellipse cx="94" cy="92" rx="18" ry="15" transform="rotate(-16 94 92)" fill={dark} />
        <ellipse cx="146" cy="92" rx="18" ry="15" transform="rotate(16 146 92)" fill={dark} />
        {/* Eyes & catchlights */}
        <circle cx="96" cy="92" r="5.5" fill="#0B0F19" />
        <circle cx="98" cy="90" r="1.8" fill="#FFFFFF" />
        <circle cx="144" cy="92" r="5.5" fill="#0B0F19" />
        <circle cx="146" cy="90" r="1.8" fill="#FFFFFF" />
        {/* Muzzle */}
        <ellipse cx="120" cy="119" rx="22" ry="16" fill="#FFFFFF" fillOpacity="0.9" />
        {/* Nose */}
        <ellipse cx="120" cy="112" rx="7.5" ry="5" fill={dark} />
        {/* Mouth */}
        <path
          d={isPlaying ? "M110 124 Q120 135 130 124 Z" : "M111 124 Q120 130 129 124"}
          fill={isPlaying ? "#3A1F2B" : "none"}
          stroke={dark}
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </svg>
      <span className="mt-1 rounded-full border border-line/70 bg-surface/80 px-2.5 py-0.5 font-mono text-[10px] text-ink-muted">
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
  const jawGroupRef = useRef<THREE.Group | null>(null);
  const mouthCavityRef = useRef<THREE.Mesh | null>(null);
  const leftEyeGroupRef = useRef<THREE.Group | null>(null);
  const rightEyeGroupRef = useRef<THREE.Group | null>(null);
  const haloRingRef = useRef<THREE.Mesh | null>(null);

  const audioBufferRef = useRef<Uint8Array<ArrayBuffer> | null>(null);
  const smoothMouthRef = useRef(0);
  const smoothGlowRef = useRef(0);
  const silentFramesRef = useRef(0);
  const blinkStateRef = useRef({ nextBlinkAt: 3.4, blinkStart: -1 });

  const materials = useMemo(() => {
    return {
      furWhite: new THREE.MeshStandardMaterial({
        color: isDark ? "#EFECE4" : "#F8F6F1",
        roughness: 0.78,
        metalness: 0.02,
      }),
      muzzleCream: new THREE.MeshStandardMaterial({
        color: isDark ? "#F7F4ED" : "#FFFFFF",
        roughness: 0.72,
        metalness: 0.02,
      }),
      furAnthracite: new THREE.MeshStandardMaterial({
        color: isDark ? "#181D27" : "#222834",
        roughness: 0.72,
        metalness: 0.05,
      }),
      eyeGloss: new THREE.MeshStandardMaterial({
        color: "#090C14",
        roughness: 0.08,
        metalness: 0.2,
      }),
      catchlightMat: new THREE.MeshBasicMaterial({
        color: "#FFFFFF",
      }),
      snoutSkin: new THREE.MeshStandardMaterial({
        color: "#151923",
        roughness: 0.34,
        metalness: 0.12,
      }),
      mouthInterior: new THREE.MeshStandardMaterial({
        color: "#2C1620",
        roughness: 0.9,
        metalness: 0.0,
      }),
      tongueAccent: new THREE.MeshStandardMaterial({
        color: "#9E4F5E",
        roughness: 0.65,
        metalness: 0.02,
      }),
      cheekBlush: new THREE.MeshStandardMaterial({
        color: "#D9A99C",
        roughness: 0.85,
        metalness: 0.0,
        transparent: true,
        opacity: isDark ? 0.22 : 0.28,
      }),
      blazerNavy: new THREE.MeshStandardMaterial({
        color: isDark ? "#11224D" : "#142857",
        roughness: 0.58,
        metalness: 0.14,
      }),
      blazerLapel: new THREE.MeshStandardMaterial({
        color: isDark ? "#1B3470" : "#1E3A7A",
        roughness: 0.44,
        metalness: 0.22,
      }),
      shirtCrisp: new THREE.MeshStandardMaterial({
        color: "#F7F6F2",
        roughness: 0.52,
        metalness: 0.04,
      }),
      goldBowtie: new THREE.MeshStandardMaterial({
        color: isDark ? "#E5C76B" : "#D9B652",
        emissive: isDark ? "#9E7722" : "#85651E",
        emissiveIntensity: isDark ? 0.26 : 0.14,
        roughness: 0.28,
        metalness: 0.58,
      }),
      goldRingMat: new THREE.MeshStandardMaterial({
        color: isDark ? "#E5C76B" : "#B8923A",
        emissive: isDark ? "#C9A449" : "#A67C1E",
        emissiveIntensity: isDark ? 0.45 : 0.22,
        roughness: 0.32,
        metalness: 0.68,
        transparent: true,
        opacity: isDark ? 0.46 : 0.34,
      }),
    };
  }, [isDark]);

  const geometries = useMemo(() => {
    const smileCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.115, -0.02, 0.02),
      new THREE.Vector3(-0.055, -0.046, 0.042),
      new THREE.Vector3(0, -0.052, 0.046),
      new THREE.Vector3(0.055, -0.046, 0.042),
      new THREE.Vector3(0.115, -0.02, 0.02),
    ]);

    return {
      head: new THREE.SphereGeometry(0.62, 48, 36),
      cheek: new THREE.SphereGeometry(0.24, 24, 20),
      blush: new THREE.SphereGeometry(0.105, 16, 12),
      ear: new THREE.SphereGeometry(0.21, 28, 24),
      earInner: new THREE.SphereGeometry(0.105, 18, 14),
      eyePatch: new THREE.SphereGeometry(0.205, 28, 22),
      eyeBall: new THREE.SphereGeometry(0.072, 24, 20),
      catchlightBig: new THREE.SphereGeometry(0.022, 12, 10),
      catchlightSmall: new THREE.SphereGeometry(0.011, 10, 8),
      muzzleUpper: new THREE.SphereGeometry(0.255, 28, 20),
      nose: new THREE.SphereGeometry(0.082, 24, 18),
      smileLip: new THREE.TubeGeometry(smileCurve, 24, 0.013, 10, false),
      mouthCavity: new THREE.SphereGeometry(0.11, 20, 14),
      tongue: new THREE.SphereGeometry(0.068, 16, 12),
      lowerJaw: new THREE.SphereGeometry(0.185, 24, 18),
      neck: new THREE.CylinderGeometry(0.28, 0.34, 0.24, 28),
      torso: new THREE.CapsuleGeometry(0.56, 0.42, 16, 32),
      shoulderPad: new THREE.SphereGeometry(0.32, 24, 18),
      shirtFront: new THREE.ConeGeometry(0.34, 0.72, 4),
      collarBand: new THREE.TorusGeometry(0.3, 0.058, 14, 32, Math.PI * 1.15),
      lapel: new THREE.BoxGeometry(0.15, 0.56, 0.055),
      lapelPin: new THREE.SphereGeometry(0.024, 14, 12),
      bowtieWing: new THREE.ConeGeometry(0.115, 0.22, 20),
      bowtieKnot: new THREE.SphereGeometry(0.052, 20, 16),
      haloRing: new THREE.TorusGeometry(1.18, 0.012, 12, 96),
      innerHaloRing: new THREE.TorusGeometry(1.06, 0.005, 8, 72),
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
        targetMouth = Math.min(1, Math.max(0, rms * 4.5 - 0.03));
      } else {
        silentFramesRef.current += 1;
        // If analyser is unavailable or outputs silence (e.g. blocked/CORS context), blend gentle speech rhythm
        if (silentFramesRef.current > 15) {
          const syllable =
            Math.max(0, Math.sin(t * 9.5) * 0.55 + Math.sin(t * 14.3) * 0.3 + Math.sin(t * 4.1) * 0.25);
          targetMouth = Math.min(0.82, syllable * 0.65);
        }
      }
    } else {
      silentFramesRef.current = 0;
    }

    const rate = targetMouth > smoothMouthRef.current ? 18 : 11;
    const factor = 1 - Math.exp(-rate * dt);
    smoothMouthRef.current += (targetMouth - smoothMouthRef.current) * factor;
    const mouth = smoothMouthRef.current;

    const glowFactor = 1 - Math.exp(-6 * dt);
    smoothGlowRef.current += ((playing ? 0.25 + mouth * 0.75 : 0) - smoothGlowRef.current) * glowFactor;

    // Articulated jaw & recessed mouth cavity
    if (jawGroupRef.current) {
      jawGroupRef.current.rotation.x = 0.04 + mouth * 0.28;
      jawGroupRef.current.position.y = -0.195 - mouth * 0.058;
    }
    if (mouthCavityRef.current) {
      mouthCavityRef.current.scale.set(0.82 + mouth * 0.18, 0.1 + mouth * 0.92, 0.45);
      mouthCavityRef.current.position.y = -0.145 - mouth * 0.024;
    }

    // Studio halo subtle voice pulse
    if (haloRingRef.current) {
      const pulse = reducedMotion ? 1 : 1 + smoothGlowRef.current * 0.028 + Math.sin(t * 1.1) * 0.004;
      haloRingRef.current.scale.set(pulse, pulse, 1);
      const ringMat = haloRingRef.current.material;
      if (ringMat instanceof THREE.MeshStandardMaterial) {
        ringMat.emissiveIntensity =
          (isDark ? 0.42 : 0.2) + smoothGlowRef.current * (isDark ? 0.55 : 0.28);
        ringMat.opacity = (isDark ? 0.42 : 0.3) + smoothGlowRef.current * 0.22;
      }
    }

    if (reducedMotion) {
      if (rootGroupRef.current) rootGroupRef.current.position.y = -0.18;
      if (torsoGroupRef.current) torsoGroupRef.current.scale.set(1, 1, 1);
      if (headGroupRef.current) headGroupRef.current.rotation.set(0, 0, 0);
      if (leftEyeGroupRef.current) leftEyeGroupRef.current.scale.y = 1;
      if (rightEyeGroupRef.current) rightEyeGroupRef.current.scale.y = 1;
      return;
    }

    // Gentle breathing
    const breath = Math.sin(t * (playing ? 1.95 : 1.25));
    if (rootGroupRef.current) {
      rootGroupRef.current.position.y = -0.18 + breath * 0.016;
    }
    if (torsoGroupRef.current) {
      torsoGroupRef.current.scale.set(1 + breath * 0.006, 1 + breath * 0.012, 1);
    }

    // Subtle speaking head nod & calm gaze sway
    if (headGroupRef.current) {
      const targetRotX = playing
        ? Math.sin(t * 3.1) * 0.032 + mouth * 0.055 + breath * 0.012
        : breath * 0.016;
      const targetRotY = playing
        ? Math.sin(t * 1.45) * 0.095
        : Math.sin(t * 0.55) * 0.05;
      const targetRotZ = playing
        ? Math.sin(t * 2.15) * 0.038 + mouth * 0.018
        : Math.sin(t * 0.72) * 0.015;

      const headLerp = 1 - Math.exp(-5.5 * dt);
      headGroupRef.current.rotation.x += (targetRotX - headGroupRef.current.rotation.x) * headLerp;
      headGroupRef.current.rotation.y += (targetRotY - headGroupRef.current.rotation.y) * headLerp;
      headGroupRef.current.rotation.z += (targetRotZ - headGroupRef.current.rotation.z) * headLerp;
    }

    // Deterministic periodic natural blink (every 3.2 - 5.6 s)
    const blink = blinkStateRef.current;
    const blinkDuration = 0.15;
    if (blink.blinkStart < 0 && t >= blink.nextBlinkAt) {
      blink.blinkStart = t;
    }
    let eyeScaleY = 1;
    if (blink.blinkStart >= 0) {
      const progress = (t - blink.blinkStart) / blinkDuration;
      if (progress >= 1) {
        blink.blinkStart = -1;
        const jitter = ((Math.sin(t * 12.9898) * 43758.5453) % 1 + 1) % 1;
        blink.nextBlinkAt = t + 3.2 + jitter * 2.4;
      } else {
        const closed = Math.sin(progress * Math.PI);
        eyeScaleY = 1 - closed * 0.93;
      }
    }
    if (leftEyeGroupRef.current) leftEyeGroupRef.current.scale.y = eyeScaleY;
    if (rightEyeGroupRef.current) rightEyeGroupRef.current.scale.y = eyeScaleY;
  });

  return (
    <group ref={rootGroupRef} position={[0, -0.18, 0]}>
      {/* Studio champagne-gold halo rings */}
      <mesh
        ref={haloRingRef}
        geometry={geometries.haloRing}
        material={materials.goldRingMat}
        position={[0, 0.34, -0.82]}
      />
      <mesh
        geometry={geometries.innerHaloRing}
        material={materials.goldRingMat}
        position={[0, 0.34, -0.86]}
      />

      {/* Torso & Midnight-Navy Blazer */}
      <group ref={torsoGroupRef} position={[0, -0.68, 0]}>
        <mesh
          geometry={geometries.torso}
          material={materials.blazerNavy}
          position={[0, -0.02, -0.04]}
          scale={[1.08, 0.95, 0.68]}
        />
        {/* Shoulders for tailored silhouette */}
        <mesh
          geometry={geometries.shoulderPad}
          material={materials.blazerNavy}
          position={[-0.48, 0.2, -0.06]}
          scale={[0.96, 0.82, 0.72]}
        />
        <mesh
          geometry={geometries.shoulderPad}
          material={materials.blazerNavy}
          position={[0.48, 0.2, -0.06]}
          scale={[0.96, 0.82, 0.72]}
        />
        {/* Crisp white shirt V-front */}
        <mesh
          geometry={geometries.shirtFront}
          material={materials.shirtCrisp}
          position={[0, 0.14, 0.31]}
          rotation={[Math.PI - 0.14, Math.PI / 4, 0]}
          scale={[0.88, 0.95, 0.3]}
        />
        {/* Shirt neck collar */}
        <mesh
          geometry={geometries.collarBand}
          material={materials.shirtCrisp}
          position={[0, 0.42, 0.04]}
          rotation={[Math.PI / 2 - 0.1, 0, Math.PI * 0.92]}
          scale={[1.05, 0.98, 0.82]}
        />
        {/* Neck */}
        <mesh
          geometry={geometries.neck}
          material={materials.furWhite}
          position={[0, 0.44, 0.02]}
        />
        {/* Blazer lapels */}
        <mesh
          geometry={geometries.lapel}
          material={materials.blazerLapel}
          position={[-0.2, 0.18, 0.34]}
          rotation={[0.04, 0.22, -0.44]}
        />
        <mesh
          geometry={geometries.lapel}
          material={materials.blazerLapel}
          position={[0.2, 0.18, 0.34]}
          rotation={[0.04, -0.22, 0.44]}
        />
        {/* Subtle Champagne-Gold lapel pin */}
        <mesh
          geometry={geometries.lapelPin}
          material={materials.goldBowtie}
          position={[-0.31, 0.26, 0.385]}
        />

        {/* Champagne-Gold Bowtie (#E5C76B) */}
        <group position={[0, 0.34, 0.37]}>
          <mesh
            geometry={geometries.bowtieWing}
            material={materials.goldBowtie}
            position={[-0.105, 0, 0]}
            rotation={[0, 0, -Math.PI / 2]}
            scale={[0.92, 1.0, 0.48]}
          />
          <mesh
            geometry={geometries.bowtieWing}
            material={materials.goldBowtie}
            position={[0.105, 0, 0]}
            rotation={[0, 0, Math.PI / 2]}
            scale={[0.92, 1.0, 0.48]}
          />
          <mesh
            geometry={geometries.bowtieKnot}
            material={materials.goldBowtie}
            position={[0, 0, 0.018]}
            scale={[0.95, 1.1, 0.85]}
          />
        </group>
      </group>

      {/* Head Group pivoted at neck */}
      <group ref={headGroupRef} position={[0, 0.34, 0]}>
        {/* Sculpted porcelain-white head */}
        <mesh
          geometry={geometries.head}
          material={materials.furWhite}
          scale={[1.09, 0.94, 0.95]}
        />
        {/* Soft fuller cheeks */}
        <mesh
          geometry={geometries.cheek}
          material={materials.furWhite}
          position={[-0.41, -0.14, 0.22]}
          scale={[1.18, 0.86, 0.88]}
        />
        <mesh
          geometry={geometries.cheek}
          material={materials.furWhite}
          position={[0.41, -0.14, 0.22]}
          scale={[1.18, 0.86, 0.88]}
        />
        {/* Delicate blush tint */}
        <mesh
          geometry={geometries.blush}
          material={materials.cheekBlush}
          position={[-0.37, -0.14, 0.44]}
          scale={[1.15, 0.65, 0.35]}
        />
        <mesh
          geometry={geometries.blush}
          material={materials.cheekBlush}
          position={[0.37, -0.14, 0.44]}
          scale={[1.15, 0.65, 0.35]}
        />

        {/* Ears */}
        <group position={[-0.47, 0.44, -0.08]} rotation={[0.08, 0.22, 0.32]}>
          <mesh
            geometry={geometries.ear}
            material={materials.furAnthracite}
            scale={[1, 0.98, 0.62]}
          />
          <mesh
            geometry={geometries.earInner}
            material={materials.snoutSkin}
            position={[0.01, -0.01, 0.085]}
            scale={[1, 0.95, 0.42]}
          />
        </group>
        <group position={[0.47, 0.44, -0.08]} rotation={[0.08, -0.22, -0.32]}>
          <mesh
            geometry={geometries.ear}
            material={materials.furAnthracite}
            scale={[1, 0.98, 0.62]}
          />
          <mesh
            geometry={geometries.earInner}
            material={materials.snoutSkin}
            position={[-0.01, -0.01, 0.085]}
            scale={[1, 0.95, 0.42]}
          />
        </group>

        {/* Signature tilted anthracite eye patches */}
        <mesh
          geometry={geometries.eyePatch}
          material={materials.furAnthracite}
          position={[-0.245, 0.08, 0.455]}
          rotation={[0.08, -0.28, -0.34]}
          scale={[0.92, 1.06, 0.46]}
        />
        <mesh
          geometry={geometries.eyePatch}
          material={materials.furAnthracite}
          position={[0.245, 0.08, 0.455]}
          rotation={[0.08, 0.28, 0.34]}
          scale={[0.92, 1.06, 0.46]}
        />

        {/* Eyes with blinking scale groups and dual specular catchlights */}
        <group ref={leftEyeGroupRef} position={[-0.22, 0.09, 0.545]}>
          <mesh geometry={geometries.eyeBall} material={materials.eyeGloss} />
          <mesh
            geometry={geometries.catchlightBig}
            material={materials.catchlightMat}
            position={[0.024, 0.026, 0.062]}
          />
          <mesh
            geometry={geometries.catchlightSmall}
            material={materials.catchlightMat}
            position={[-0.02, -0.022, 0.064]}
          />
        </group>
        <group ref={rightEyeGroupRef} position={[0.22, 0.09, 0.545]}>
          <mesh geometry={geometries.eyeBall} material={materials.eyeGloss} />
          <mesh
            geometry={geometries.catchlightBig}
            material={materials.catchlightMat}
            position={[0.024, 0.026, 0.062]}
          />
          <mesh
            geometry={geometries.catchlightSmall}
            material={materials.catchlightMat}
            position={[-0.02, -0.022, 0.064]}
          />
        </group>

        {/* Cream upper muzzle */}
        <mesh
          geometry={geometries.muzzleUpper}
          material={materials.muzzleCream}
          position={[0, -0.11, 0.455]}
          scale={[1.08, 0.72, 0.74]}
        />
        {/* Sculpted nose */}
        <mesh
          geometry={geometries.nose}
          material={materials.snoutSkin}
          position={[0, -0.04, 0.63]}
          scale={[1.22, 0.72, 0.85]}
        />
        {/* Calm upper smile line */}
        <mesh
          geometry={geometries.smileLip}
          material={materials.furAnthracite}
          position={[0, -0.09, 0.578]}
        />

        {/* Recessed mouth cavity & subtle tongue revealed during speech */}
        <mesh
          ref={mouthCavityRef}
          geometry={geometries.mouthCavity}
          material={materials.mouthInterior}
          position={[0, -0.145, 0.56]}
          scale={[0.82, 0.1, 0.45]}
        >
          <mesh
            geometry={geometries.tongue}
            material={materials.tongueAccent}
            position={[0, -0.045, 0.04]}
            scale={[1.05, 0.52, 0.55]}
          />
        </mesh>

        {/* Articulated lower jaw / chin driven by AnalyserNode volume */}
        <group ref={jawGroupRef} position={[0, -0.195, 0.42]}>
          <mesh
            geometry={geometries.lowerJaw}
            material={materials.muzzleCream}
            scale={[1.05, 0.55, 0.78]}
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
          camera={{ position: [0, 0.24, 3.15], fov: 34, near: 0.1, far: 30 }}
          gl={{
            antialias: true,
            alpha: true,
            powerPreference: "high-performance",
            toneMapping: THREE.ACESFilmicToneMapping,
          }}
        >
          {isDark ? (
            <>
              <ambientLight intensity={0.48} color="#C9D4EE" />
              <hemisphereLight args={["#E8EBF5", "#0E1730", 0.55]} />
              <directionalLight position={[2.8, 3.2, 4.2]} intensity={1.55} color="#FFF7E6" />
              <directionalLight position={[-3.2, 1.2, 2.2]} intensity={0.72} color="#8BA4D6" />
              <directionalLight position={[-0.6, 2.6, -3.2]} intensity={1.35} color="#E5C76B" />
              <pointLight position={[1.8, -0.4, 1.6]} intensity={0.45} color="#E5C76B" distance={6} />
            </>
          ) : (
            <>
              <ambientLight intensity={0.85} color="#FAF7F0" />
              <hemisphereLight args={["#FFFFFF", "#E8E1D1", 0.72]} />
              <directionalLight position={[2.6, 3.5, 4.4]} intensity={1.2} color="#FFFBF2" />
              <directionalLight position={[-3.0, 1.4, 2.4]} intensity={0.62} color="#EAE4D3" />
              <directionalLight position={[-0.8, 2.4, -3.0]} intensity={0.85} color="#D4AF37" />
              <pointLight position={[1.6, -0.2, 1.8]} intensity={0.28} color="#D4AF37" distance={6} />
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
