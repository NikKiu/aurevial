"use client";

import { useEffect, useRef } from "react";

const VERTEX_SHADER = `
attribute vec3 aPosition;
uniform vec3 uCamera;
uniform vec3 uTarget;
uniform float uTime;
uniform float uAspect;
uniform float uPointSize;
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
  vec2 projected = vec2(dot(relative, right) / uAspect, dot(relative, up)) * 1.55;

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
varying float vHeight;
varying float vAccent;

void main() {
  if (uIsPoint > 0.5) {
    vec2 point = gl_PointCoord - vec2(0.5);
    float edge = smoothstep(0.5, 0.2, length(point));
    gl_FragColor = vec4(uAccent, edge * 0.72);
  } else {
    float wave = clamp(0.48 + vHeight * 0.8, 0.0, 1.0);
    vec3 color = mix(uMain, uAccent, wave * vAccent * 0.48);
    gl_FragColor = vec4(color, 0.2 + wave * 0.18);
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

export function MarketTerrainScene() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const mobile = window.matchMedia("(max-width: 1023px)");
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (mobile.matches || reducedMotion.matches) return;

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
    const mainColorLocation = gl.getUniformLocation(program, "uMain");
    const accentColorLocation = gl.getUniformLocation(program, "uAccent");
    const isPointLocation = gl.getUniformLocation(program, "uIsPoint");
    const scrollProgressRef = { current: 0 };
    let cameraProgress = 0;
    let animationFrame = 0;
    let lastFrameTime = 0;
    let visible = true;
    let darkTheme = document.documentElement.classList.contains("dark");

    const updateScrollProgress = () => {
      const page = document.scrollingElement;
      if (!page) return;
      const scrollable = page.scrollHeight - window.innerHeight;
      scrollProgressRef.current = scrollable > 0
        ? Math.min(1, Math.max(0, page.scrollTop / scrollable))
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

      const cameraZ = 5.5 - cameraProgress * 10;
      const cameraX = Math.sin(cameraProgress * Math.PI * 2) * 1.25;
      const targetZ = cameraZ - 6;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform3f(cameraLocation, cameraX, 3.2, cameraZ);
      gl.uniform3f(targetLocation, Math.sin(cameraProgress * Math.PI * 2 + 0.4) * 0.8, 0, targetZ);
      gl.uniform1f(timeLocation, now * 0.001);
      gl.uniform1f(aspectLocation, canvas.width / Math.max(canvas.height, 1));
      gl.uniform1f(pointSizeLocation, Math.max(2, Math.min(3.2, window.devicePixelRatio || 1)));
      if (darkTheme) {
        gl.uniform3f(mainColorLocation, 0.82, 0.68, 0.23);
        gl.uniform3f(accentColorLocation, 0.52, 0.62, 0.84);
      } else {
        gl.uniform3f(mainColorLocation, 0.07, 0.13, 0.3);
        gl.uniform3f(accentColorLocation, 0.65, 0.48, 0.12);
      }

      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform1f(isPointLocation, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer);
      gl.enableVertexAttribArray(positionLocation);
      gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
      gl.drawElements(gl.LINES, indices.length, gl.UNSIGNED_SHORT, 0);

      gl.uniform1f(isPointLocation, 1);
      gl.bindBuffer(gl.ARRAY_BUFFER, nodeBuffer);
      gl.vertexAttribPointer(positionLocation, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, nodes.length / 3);
      animationFrame = window.requestAnimationFrame(draw);
    };

    const start = () => {
      if (
        !animationFrame &&
        visible &&
        !mobile.matches &&
        !reducedMotion.matches &&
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
    const updateCapability = () => {
      const enabled = !mobile.matches && !reducedMotion.matches;
      canvas.style.visibility = enabled ? "visible" : "hidden";
      if (enabled) start();
      else stop();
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
    mobile.addEventListener("change", updateCapability);
    reducedMotion.addEventListener("change", updateCapability);
    canvas.addEventListener("webglcontextlost", onContextLost);
    updateCapability();

    return () => {
      stop();
      observer.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", updateScrollProgress);
      document.removeEventListener("visibilitychange", onVisibilityChange);
      mobile.removeEventListener("change", updateCapability);
      reducedMotion.removeEventListener("change", updateCapability);
      canvas.removeEventListener("webglcontextlost", onContextLost);
      gl.deleteBuffer(positionBuffer);
      gl.deleteBuffer(indexBuffer);
      gl.deleteBuffer(nodeBuffer);
      gl.deleteShader(vertexShader);
      gl.deleteShader(fragmentShader);
      gl.deleteProgram(program);
    };
  }, []);

  return (
    <div className="landing-cinematic" aria-hidden="true">
      <canvas ref={canvasRef} />
    </div>
  );
}
