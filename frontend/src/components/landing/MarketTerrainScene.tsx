"use client";

import { useEffect, useRef, useState, type RefObject } from "react";

const VERTEX_SHADER = `
attribute vec3 aPosition;
uniform vec3 uCamera;
uniform vec3 uTarget;
uniform float uTime;
uniform float uAspect;
uniform float uPointSize;
uniform float uZoom;
uniform float uRoll;
varying float vHeight;
varying float vAccent;

float terrainHeight(float x, float z) {
  return sin(x * 0.52 + uTime * 0.12) * 0.18
    + cos(z * 0.48 - uTime * 0.1) * 0.15
    + sin((x + z) * 0.25 + uTime * 0.08) * 0.12;
}

void main() {
  float height = terrainHeight(aPosition.x, aPosition.z);
  vec3 world = vec3(aPosition.x, height, aPosition.z);
  vec3 forward = normalize(uTarget - uCamera);
  vec3 right = normalize(cross(forward, vec3(0.0, 1.0, 0.0)));
  vec3 up = cross(right, forward);
  vec3 relative = world - uCamera;
  float depth = dot(relative, forward);
  vec2 projected = vec2(dot(relative, right) / uAspect, dot(relative, up));
  float rollCos = cos(uRoll);
  float rollSin = sin(uRoll);
  projected = mat2(rollCos, -rollSin, rollSin, rollCos) * projected * uZoom;

  if (depth <= 0.1) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  } else {
    gl_Position = vec4(projected, 0.0, depth);
  }
  gl_PointSize = uPointSize;
  vHeight = height;
  vAccent = 0.5 + 0.5 * sin(aPosition.x * 0.24 + aPosition.z * 0.35);
}
`;

const FRAGMENT_SHADER = `
precision mediump float;
uniform vec3 uMain;
uniform vec3 uAccent;
uniform float uIsPoint;
uniform float uLineAlpha;
uniform float uPointAlpha;
varying float vHeight;
varying float vAccent;

void main() {
  if (uIsPoint > 0.5) {
    vec2 point = gl_PointCoord - vec2(0.5);
    float distanceFromCenter = length(point);
    float edge = 1.0 - smoothstep(0.18, 0.5, distanceFromCenter);
    float core = 1.0 - smoothstep(0.02, 0.2, distanceFromCenter);
    gl_FragColor = vec4(uAccent, max(edge * 0.8, core) * uPointAlpha);
  } else {
    float wave = clamp(0.48 + vHeight * 0.8, 0.0, 1.0);
    vec3 color = mix(uMain, uAccent, wave * vAccent * 0.48);
    gl_FragColor = vec4(color, (0.32 + wave * 0.22) * uLineAlpha);
  }
}
`;

function createShader(
  gl: WebGLRenderingContext,
  type: number,
  source: string,
): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;

  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    console.error("Market terrain shader compilation failed:", gl.getShaderInfoLog(shader));
    gl.deleteShader(shader);
    return null;
  }
  return shader;
}

function makeGrid(): { positions: Float32Array; indices: Uint16Array } {
  const columns = 48;
  const rows = 40;
  const positions = new Float32Array(columns * rows * 3);
  const indices = new Uint16Array(
    columns * (rows - 1) * 2 + rows * (columns - 1) * 2,
  );
  let positionIndex = 0;
  let indexIndex = 0;

  for (let row = 0; row < rows; row += 1) {
    const z = (row / (rows - 1) - 0.5) * 18;
    for (let column = 0; column < columns; column += 1) {
      const x = (column / (columns - 1) - 0.5) * 20;
      positions[positionIndex++] = x;
      positions[positionIndex++] = 0;
      positions[positionIndex++] = z;

      const current = row * columns + column;
      if (column < columns - 1) {
        indices[indexIndex++] = current;
        indices[indexIndex++] = current + 1;
      }
      if (row < rows - 1) {
        indices[indexIndex++] = current;
        indices[indexIndex++] = current + columns;
      }
    }
  }

  return { positions, indices };
}

function makeDataNodes(): Float32Array {
  const nodes = new Float32Array(180 * 3);
  for (let index = 0; index < 180; index += 1) {
    const x = ((index * 37) % 191) / 190;
    const z = ((index * 71) % 179) / 178;
    nodes[index * 3] = (x - 0.5) * 19;
    nodes[index * 3 + 1] = 0;
    nodes[index * 3 + 2] = (z - 0.5) * 17;
  }
  return nodes;
}

type Rgb = readonly [number, number, number];
type Palette = readonly [Rgb, Rgb];

const LIGHT_PALETTES: readonly Palette[] = [
  [[0.067, 0.133, 0.302], [0.722, 0.537, 0.125]],
  [[0.067, 0.133, 0.302], [0.784, 0.612, 0.212]],
  [[0.118, 0.204, 0.424], [0.722, 0.537, 0.125]],
  [[0.102, 0.173, 0.357], [0.816, 0.675, 0.345]],
  [[0.067, 0.133, 0.302], [0.722, 0.537, 0.125]],
];

const DARK_PALETTES: readonly Palette[] = [
  [[0.898, 0.780, 0.420], [0.231, 0.510, 0.965]],
  [[0.898, 0.780, 0.420], [0.231, 0.510, 0.965]],
  [[0.898, 0.780, 0.420], [0.31, 0.58, 0.98]],
  [[0.925, 0.831, 0.545], [0.18, 0.42, 0.84]],
  [[0.898, 0.780, 0.420], [0.231, 0.510, 0.965]],
];

function blendPalette(palette: readonly Palette[], progress: number): Palette {
  const phase = progress * (palette.length - 1);
  const index = Math.min(Math.floor(phase), palette.length - 2);
  const blend = Math.min(1, phase - index);
  const blendColor = (from: Rgb, to: Rgb): Rgb => [
    from[0] + (to[0] - from[0]) * blend,
    from[1] + (to[1] - from[1]) * blend,
    from[2] + (to[2] - from[2]) * blend,
  ];
  return [
    blendColor(palette[index][0], palette[index + 1][0]),
    blendColor(palette[index][1], palette[index + 1][1]),
  ];
}

export function MarketTerrainScene({
  scrollRootRef,
}: {
  scrollRootRef: RefObject<HTMLDivElement | null>;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const scrollProgressRef = useRef(0);
  const [webglEnabled, setWebglEnabled] = useState(false);

  useEffect(() => {
    const mobile = window.matchMedia("(max-width: 1023px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateCapability = () => {
      setWebglEnabled(!mobile.matches && !reducedMotion.matches);
    };

    updateCapability();
    mobile.addEventListener("change", updateCapability);
    reducedMotion.addEventListener("change", updateCapability);
    return () => {
      mobile.removeEventListener("change", updateCapability);
      reducedMotion.removeEventListener("change", updateCapability);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!webglEnabled || !canvas) return;

    const gl = canvas.getContext("webgl", {
      alpha: true,
      antialias: false,
      depth: false,
      powerPreference: "low-power",
      stencil: false,
    });
    if (!gl) return;

    const vertexShader = createShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER);
    const fragmentShader = createShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vertexShader || !fragmentShader) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vertexShader);
    gl.attachShader(program, fragmentShader);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error("Market terrain program linking failed:", gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return;
    }

    const { positions, indices } = makeGrid();
    const nodes = makeDataNodes();
    const positionBuffer = gl.createBuffer();
    const indexBuffer = gl.createBuffer();
    const nodeBuffer = gl.createBuffer();
    if (!positionBuffer || !indexBuffer || !nodeBuffer) {
      console.error("Market terrain WebGL buffer allocation failed.");
      return;
    }

    gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, indices, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, nodeBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, nodes, gl.STATIC_DRAW);

    const positionLocation = gl.getAttribLocation(program, "aPosition");
    const cameraLocation = gl.getUniformLocation(program, "uCamera");
    const targetLocation = gl.getUniformLocation(program, "uTarget");
    const timeLocation = gl.getUniformLocation(program, "uTime");
    const aspectLocation = gl.getUniformLocation(program, "uAspect");
    const pointSizeLocation = gl.getUniformLocation(program, "uPointSize");
    const zoomLocation = gl.getUniformLocation(program, "uZoom");
    const rollLocation = gl.getUniformLocation(program, "uRoll");
    const mainColorLocation = gl.getUniformLocation(program, "uMain");
    const accentColorLocation = gl.getUniformLocation(program, "uAccent");
    const isPointLocation = gl.getUniformLocation(program, "uIsPoint");
    const lineAlphaLocation = gl.getUniformLocation(program, "uLineAlpha");
    const pointAlphaLocation = gl.getUniformLocation(program, "uPointAlpha");
    let cameraProgress = 0;
    let animationFrame = 0;
    let lastFrameTime = 0;
    let visible = true;
    let darkTheme = document.documentElement.classList.contains("dark");

    const updateScrollProgress = () => {
      const page = document.scrollingElement;
      if (!page) return;
      const root = scrollRootRef.current;
      const rootTop = root ? root.getBoundingClientRect().top + window.scrollY : 0;
      const rootHeight = root?.offsetHeight ?? page.scrollHeight;
      const scrollable = rootHeight - window.innerHeight;
      scrollProgressRef.current = scrollable > 0
        ? Math.min(1, Math.max(0, (page.scrollTop - rootTop) / scrollable))
        : 0;
    };

    const resize = () => {
      const pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      const width = Math.max(1, Math.floor(window.innerWidth * pixelRatio));
      const height = Math.max(1, Math.floor(window.innerHeight * pixelRatio));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
    };

    const updateTheme = () => {
      darkTheme = document.documentElement.classList.contains("dark");
    };
    const themeObserver = new MutationObserver(updateTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const draw = (now: number) => {
      animationFrame = 0;
      if (document.visibilityState !== "visible" || !visible) return;

      const delta = lastFrameTime ? Math.min((now - lastFrameTime) / 1000, 0.05) : 0;
      lastFrameTime = now;
      cameraProgress += (scrollProgressRef.current - cameraProgress) * (1 - Math.exp(-delta * 1.8));

      const cameraPhase = cameraProgress * Math.PI * 4;
      const cameraZ = 6.2 - cameraProgress * 12;
      const cameraX = Math.sin(cameraPhase) * 1.7 + Math.cos(cameraPhase * 0.48) * 0.35;
      const cameraY = 3.05 + Math.sin(cameraPhase * 0.55) * 0.8;
      const targetZ = cameraZ - 5.8;
      const targetX = Math.cos(cameraPhase * 0.72) * 0.8;
      const palette = blendPalette(
        darkTheme ? DARK_PALETTES : LIGHT_PALETTES,
        cameraProgress,
      );
      const zoom = 1.56 + Math.cos(cameraPhase) * 0.12 + cameraProgress * 0.08;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform3f(cameraLocation, cameraX, cameraY, cameraZ);
      gl.uniform3f(targetLocation, targetX, 0, targetZ);
      gl.uniform1f(timeLocation, now * 0.001);
      gl.uniform1f(aspectLocation, canvas.width / Math.max(canvas.height, 1));
      gl.uniform1f(pointSizeLocation, Math.max(4, Math.min(6, (window.devicePixelRatio || 1) * 4)));
      gl.uniform1f(zoomLocation, zoom);
      gl.uniform1f(rollLocation, Math.sin(cameraPhase) * 0.055);
      gl.uniform3f(mainColorLocation, palette[0][0], palette[0][1], palette[0][2]);
      gl.uniform3f(accentColorLocation, palette[1][0], palette[1][1], palette[1][2]);
      gl.uniform1f(lineAlphaLocation, darkTheme ? 0.9 : 0.82);
      gl.uniform1f(pointAlphaLocation, darkTheme ? 1 : 0.94);

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(isPointLocation, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
      gl.enableVertexAttribArray(positionLocation);
      gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.drawElements(gl.LINES, indices.length, gl.UNSIGNED_SHORT, 0);

      gl.uniform1f(isPointLocation, 1);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.bindBuffer(gl.ARRAY_BUFFER, nodeBuffer);
      gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, nodes.length / 3);
      animationFrame = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (
        !animationFrame &&
        visible &&
        document.visibilityState === "visible"
      ) {
        animationFrame = window.requestAnimationFrame(draw);
      }
    };
    const stop = () => {
      if (animationFrame) window.cancelAnimationFrame(animationFrame);
      animationFrame = 0;
      lastFrameTime = 0;
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) start();
      else stop();
    });
    observer.observe(canvas);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") start();
      else stop();
    };
    const onContextLost = (event: Event) => {
      event.preventDefault();
      stop();
    };

    resize();
    updateScrollProgress();
    start();
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("scroll", updateScrollProgress, { passive: true });
    document.addEventListener("visibilitychange", onVisibilityChange);
    canvas.addEventListener("webglcontextlost", onContextLost);

    return () => {
      stop();
      observer.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", updateScrollProgress);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      gl.deleteBuffer(positionBuffer);
      gl.deleteBuffer(indexBuffer);
      gl.deleteBuffer(nodeBuffer);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      gl.deleteProgram(program);
    };
  }, [scrollRootRef, webglEnabled]);

  return (
    <div className="landing-cinematic" aria-hidden="true">
      {webglEnabled ? <canvas ref={canvasRef} /> : null}
    </div>
  );
}
