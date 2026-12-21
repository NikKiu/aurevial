export const TICKER_MAX_LENGTH = 15;
export const TICKER_REGEX = /^(?!.*\.\.)[A-Z0-9^][A-Z0-9.\-^=]{0,14}$/;

const CONTROL_CHARS_RE = /[\x00-\x1f\x7f]/;
const MAX_URL_LENGTH = 2048;

export type TickerValidationErrorCode =
  | "invalid_ticker_empty"
  | "invalid_ticker_format";

export interface TickerValidationResult {
  valid: boolean;
  normalized: string;
  errorCode?: TickerValidationErrorCode;
}

export function validateTickerInput(raw: string): TickerValidationResult {
  const normalized = (raw || "").trim().toUpperCase();
  if (!normalized) {
    return {
      valid: false,
      normalized,
      errorCode: "invalid_ticker_empty",
    };
  }
  if (normalized.length > TICKER_MAX_LENGTH || !TICKER_REGEX.test(normalized)) {
    return {
      valid: false,
      normalized,
      errorCode: "invalid_ticker_format",
    };
  }
  return { valid: true, normalized };
}

export function safeDecodeTicker(raw: string): string {
  let decoded = raw || "";
  try {
    decoded = decodeURIComponent(decoded);
  } catch {
    // Keep raw value on malformed percent-encoding instead of throwing during SSR.
  }
  return decoded.trim().slice(0, 32).toUpperCase();
}

export function getSafeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  if (CONTROL_CHARS_RE.test(trimmed)) return null;
  if (!/^https?:\/\//i.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return null;
    }
    if (!parsed.hostname || parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getSafeApiBaseUrl(raw: string | undefined): string {
  const fallback =
    process.env.NODE_ENV === "production"
      ? "https://full-stack-stocks-and-news.onrender.com"
      : "http://localhost:7860";
  const candidate = (raw || fallback).trim().replace(/\/+$/, "");
  if (!candidate || CONTROL_CHARS_RE.test(candidate) || !/^https?:\/\//i.test(candidate)) {
    return fallback;
  }
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return fallback;
    }
    return candidate.replace(/\/+$/, "");
  } catch {
    return fallback;
  }
}

export const NEWS_ID_REGEX = /^[a-z0-9][a-z0-9\-]{2,95}$/;

export function isValidNewsId(raw: string | null | undefined): boolean {
  if (!raw) return false;
  return NEWS_ID_REGEX.test(raw.trim());
}

export function getSafeImageUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = String(raw).trim();
  if (!trimmed || trimmed.length > MAX_URL_LENGTH) return null;
  if (CONTROL_CHARS_RE.test(trimmed)) return null;
  if (!/^https:\/\//i.test(trimmed)) return null;

  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return null;
    }
    if (!parsed.hostname || parsed.username || parsed.password) {
      return null;
    }
    return parsed.toString();
  } catch {
    return null;
  }
}
