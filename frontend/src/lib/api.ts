import { getSafeApiBaseUrl, isValidNewsId, validateTickerInput } from "./security";
import type {
  ChartRange,
  MarketReportResponse,
  NewsCategory,
  NewsDetailResponse,
  NewsHubResponse,
  RecommendationsResponse,
  SignalCategory,
  StockDetailResponse,
  SymbolSearchResult,
} from "./types";

export const API_BASE_URL = getSafeApiBaseUrl(process.env.NEXT_PUBLIC_API_URL);

const REQUEST_TIMEOUT_MS = 55_000;
const CACHE_TTL_MS = 3 * 60_000;
const responseCache = new Map<string, { value: unknown; expires: number }>();
const inFlight = new Map<string, Promise<unknown>>();

export type ApiErrorKind =
  | "not_found"
  | "bad_request"
  | "rate_limited"
  | "sleeping"
  | "server_error"
  | "network";

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;

  constructor(kind: ApiErrorKind, message: string, status?: number) {
    super(message);
    this.name = "ApiError";
    this.kind = kind;
    this.status = status;
  }
}

async function requestJson<T>(
  path: string,
  externalSignal?: AbortSignal,
  bypassCache = false
): Promise<T> {
  const normalizedPath = `/${path.replace(/^\/+/, "")}`;
  if (!bypassCache) {
    const cached = responseCache.get(normalizedPath);
    if (cached && cached.expires > Date.now()) return cached.value as T;
    const pending = inFlight.get(normalizedPath);
    if (pending) return pending as Promise<T>;
  }
  const task = requestJsonUncached<T>(normalizedPath, externalSignal);
  inFlight.set(normalizedPath, task);
  try {
    return await task;
  } finally {
    if (inFlight.get(normalizedPath) === task) inFlight.delete(normalizedPath);
  }
}

async function requestJsonUncached<T>(normalizedPath: string, externalSignal?: AbortSignal): Promise<T> {
  const controller = new AbortController();
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  const forwardAbort = () => controller.abort();
  if (externalSignal) {
    if (externalSignal.aborted) {
      clearTimeout(timer);
      throw new DOMException("Aborted", "AbortError");
    }
    externalSignal.addEventListener("abort", forwardAbort, { once: true });
  }

  try {
    const response = await fetch(`${API_BASE_URL}${normalizedPath}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
      credentials: "omit",
      referrerPolicy: "strict-origin-when-cross-origin",
      signal: controller.signal,
    });

    if (!response.ok) {
      let detail = "";
      if (response.status < 500) {
        try {
          const body = (await response.json()) as { detail?: string };
          if (typeof body?.detail === "string") {
            detail = body.detail.slice(0, 240);
          }
        } catch {
          // Response body is not JSON.
        }
      }

      if (response.status === 404) {
        throw new ApiError(
          "not_found",
          detail || "Das angeforderte Symbol wurde nicht gefunden.",
          404
        );
      }
      if (response.status === 429) {
        throw new ApiError(
          "rate_limited",
          "Zu viele Anfragen in kurzer Zeit. Bitte warte einen Moment und versuche es erneut.",
          429
        );
      }
      if (response.status === 400 || response.status === 422) {
        throw new ApiError(
          "bad_request",
          detail || "Ungültige Anfrageparameter.",
          response.status
        );
      }
      if (response.status === 502 || response.status === 503 || response.status === 504) {
        throw new ApiError(
          "sleeping",
          "Das Analyse-Backend startet gerade oder ist vorübergehend nicht erreichbar.",
          response.status
        );
      }
      throw new ApiError(
        "server_error",
        "Beim Abrufen der Marktdaten ist ein unerwarteter Serverfehler aufgetreten.",
        response.status
      );
    }

    const body = (await response.json()) as T;
    responseCache.set(normalizedPath, { value: body, expires: Date.now() + CACHE_TTL_MS });
    return body;
  } catch (err) {
    if (err instanceof ApiError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === "AbortError") {
      if (timedOut) {
        throw new ApiError(
          "sleeping",
          "Zeitüberschreitung: Der Analyse-Server startet vermutlich aus dem Ruhemodus. Bitte in wenigen Sekunden erneut versuchen."
        );
      }
      throw err;
    }
    throw new ApiError(
      "network",
      "Keine Verbindung zum Analyse-Backend möglich. Bitte prüfe, ob der Server erreichbar ist oder gerade aufwacht."
    );
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", forwardAbort);
    }
  }
}

export function getCachedMarketReport(): MarketReportResponse | null {
  const cached = responseCache.get("/api/market-report");
  if (cached && cached.expires > Date.now()) {
    return cached.value as MarketReportResponse;
  }
  return null;
}

export function fetchMarketReport(signal?: AbortSignal): Promise<MarketReportResponse> {
  return requestJson<MarketReportResponse>("/api/market-report", signal);
}

export function fetchStockDetail(
  ticker: string,
  range: ChartRange = "6M",
  signal?: AbortSignal
): Promise<StockDetailResponse> {
  const validation = validateTickerInput(ticker);
  if (!validation.valid) {
    return Promise.reject(
      new ApiError("bad_request", validation.error || "Ungültiges Ticker-Symbol.", 400)
    );
  }
  const encoded = encodeURIComponent(validation.normalized);
  const params = new URLSearchParams({ range });
  return requestJson<StockDetailResponse>(`/api/stock/${encoded}?${params.toString()}`, signal);
}

export function fetchRecommendations(
  signalFilter?: SignalCategory,
  abortSignal?: AbortSignal
): Promise<RecommendationsResponse> {
  const query = signalFilter ? `?${new URLSearchParams({ signal: signalFilter }).toString()}` : "";
  return requestJson<RecommendationsResponse>(`/api/recommendations${query}`, abortSignal);
}

export interface NewsHubQuery {
  category?: NewsCategory;
  topics?: string[];
  languages?: string[];
  limit?: number;
  bypassCache?: boolean;
}

export const FULL_NEWS_HUB_QUERY: NewsHubQuery = {
  category: "all",
  limit: 120,
};

function buildNewsHubPath(options?: NewsCategory | NewsHubQuery): string {
  const opts: NewsHubQuery =
    typeof options === "string" ? { category: options } : options ?? {};
  const params = new URLSearchParams();
  if (opts.category && opts.category !== "all") {
    params.set("category", opts.category);
  } else {
    params.set("category", "all");
  }
  if (opts.topics && opts.topics.length > 0) {
    const sortedTopics = Array.from(new Set(opts.topics)).sort();
    params.set("topics", sortedTopics.join(","));
  }
  if (opts.languages && opts.languages.length > 0) {
    const sortedLangs = Array.from(new Set(opts.languages)).sort();
    params.set("languages", sortedLangs.join(","));
  }
  if (opts.limit && opts.limit > 0) {
    params.set("limit", String(Math.min(120, Math.max(1, Math.round(opts.limit)))));
  }
  return `/api/news?${params.toString()}`;
}

export function getCachedNewsHub(
  options?: NewsCategory | NewsHubQuery
): NewsHubResponse | null {
  const path = buildNewsHubPath(options);
  const cached = responseCache.get(path);
  if (cached && cached.expires > Date.now()) {
    return cached.value as NewsHubResponse;
  }
  return null;
}

export function fetchNewsHub(
  options?: NewsCategory | NewsHubQuery,
  abortSignal?: AbortSignal
): Promise<NewsHubResponse> {
  const bypassCache = typeof options === "object" && Boolean(options?.bypassCache);
  return requestJson<NewsHubResponse>(buildNewsHubPath(options), abortSignal, bypassCache);
}

export function fetchNewsDetail(
  id: string,
  abortSignal?: AbortSignal
): Promise<NewsDetailResponse> {
  const cleaned = (id || "").trim();
  if (!isValidNewsId(cleaned)) {
    return Promise.reject(
      new ApiError("bad_request", "Ungültige Artikel-ID.", 400)
    );
  }
  return requestJson<NewsDetailResponse>(`/api/news/${encodeURIComponent(cleaned)}`, abortSignal);
}

export function searchSymbols(
  query: string,
  abortSignal?: AbortSignal
): Promise<SymbolSearchResult[]> {
  const trimmed = query.trim();
  if (trimmed.length < 2) {
    return Promise.resolve([]);
  }
  const params = new URLSearchParams({ q: trimmed.slice(0, 60) });
  return requestJson<SymbolSearchResult[]>(`/api/search?${params.toString()}`, abortSignal);
}

