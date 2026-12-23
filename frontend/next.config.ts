import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";
const PROD_API_ORIGIN = "https://full-stack-stocks-and-news.onrender.com";
const DEV_API_ORIGIN = "http://localhost:7860";

function resolveApiOrigin(rawUrl: string | undefined): string {
  const fallback = isProduction ? PROD_API_ORIGIN : DEV_API_ORIGIN;
  const candidate = (rawUrl || fallback).trim().replace(/\/+$/, "");
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.origin;
    }
  } catch {
    // Ignore malformed build-time URL and fall back to self-only connect-src.
  }
  return "";
}

function resolveOptionalOrigin(rawUrl: string | undefined): string {
  const candidate = (rawUrl || "").trim().replace(/\/+$/, "");
  if (!candidate || candidate.startsWith("/")) {
    return "";
  }
  try {
    const parsed = new URL(candidate);
    if (
      parsed.protocol === "https:" ||
      (!isProduction && parsed.protocol === "http:")
    ) {
      return parsed.origin;
    }
  } catch {
    // Ignore malformed optional build-time URL.
  }
  return "";
}

const apiOrigin = resolveApiOrigin(process.env.NEXT_PUBLIC_API_URL);
const briefingOrigin = resolveOptionalOrigin(
  process.env.NEXT_PUBLIC_BRIEFING_BASE_URL,
);

if (isProduction && !(process.env.NEXT_PUBLIC_BRIEFING_BASE_URL || "").trim()) {
  console.warn(
    "[aurevial] NEXT_PUBLIC_BRIEFING_BASE_URL is not set: the daily briefing will serve the stale files " +
      "bundled in /briefing instead of the latest Supabase uploads. " +
      "Set it to https://<project-ref>.supabase.co/storage/v1/object/public/briefings.",
  );
}

function isCoveredBySupabaseWildcard(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    return (
      parsed.protocol === "https:" && parsed.hostname.endsWith(".supabase.co")
    );
  } catch {
    return false;
  }
}

const connectSrcParts = ["'self'"];
if (apiOrigin) {
  connectSrcParts.push(apiOrigin);
}
connectSrcParts.push("https://*.supabase.co", "wss://*.supabase.co");
const mediaSrcParts = ["'self'", "blob:", "https://*.supabase.co"];
const rawSupabaseUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL || "")
  .trim()
  .replace(/\/+$/, "");
if (rawSupabaseUrl) {
  try {
    const parsedSupabase = new URL(rawSupabaseUrl);
    if (
      (parsedSupabase.protocol === "https:" || !isProduction) &&
      !parsedSupabase.hostname.endsWith(".supabase.co")
    ) {
      connectSrcParts.push(parsedSupabase.origin);
      mediaSrcParts.push(parsedSupabase.origin);
      const wsOrigin = parsedSupabase.origin.replace(/^http/, "ws");
      connectSrcParts.push(wsOrigin);
    }
  } catch {
    // Ignore malformed optional Supabase build-time URL.
  }
}
if (briefingOrigin && !isCoveredBySupabaseWildcard(briefingOrigin)) {
  if (!connectSrcParts.includes(briefingOrigin)) {
    connectSrcParts.push(briefingOrigin);
  }
  if (!mediaSrcParts.includes(briefingOrigin)) {
    mediaSrcParts.push(briefingOrigin);
  }
}
if (!isProduction) {
  connectSrcParts.push("ws://localhost:3000", "ws://127.0.0.1:3000");
}

const cspDirectives = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "img-src 'self' data: blob: https:",
  "media-src " + mediaSrcParts.join(" "),
  "font-src 'self' data:",
  "style-src 'self' 'unsafe-inline'",
  isProduction
    ? "script-src 'self' 'unsafe-inline'"
    : "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
  `connect-src ${connectSrcParts.join(" ")}`,
  ...(isProduction ? ["upgrade-insecure-requests"] : []),
];

const securityHeaders = [
  {
    key: "Content-Security-Policy",
    value: cspDirectives.join("; "),
  },
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  {
    key: "Permissions-Policy",
    value:
      "camera=(), microphone=(), geolocation=(), interest-cohort=(), payment=(), usb=()",
  },
  {
    key: "X-DNS-Prefetch-Control",
    value: "off",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  cacheComponents: true,
  partialPrefetching: true,
  env: {
    NEXT_PUBLIC_SUPABASE_ANON_KEY:
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "",
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
