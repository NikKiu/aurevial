from collections import deque
from dataclasses import dataclass
import ipaddress
import logging
import math
import os
import re
import threading
import time
from typing import Literal
from urllib.parse import urlparse

from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import Response

logger = logging.getLogger("stocks_api.security")

# Strict allowlist compatible with Pydantic v2 / Rust regex engine (no lookahead).
# Explicit ".." path-traversal rejection is enforced in validate_ticker_symbol().
TICKER_PATTERN = r"^[A-Za-z0-9^][A-Za-z0-9.\-^=]{0,14}$"
TICKER_REGEX = re.compile(TICKER_PATTERN)

NEWS_ID_PATTERN = r"^[a-z0-9][a-z0-9\-]{2,95}$"
NEWS_ID_REGEX = re.compile(NEWS_ID_PATTERN)

_CONTROL_CHARS_RE = re.compile(r"[\x00-\x1f\x7f]")
_MAX_URL_LENGTH = 2048
_ALLOWED_URL_SCHEMES = frozenset({"http", "https"})


def _parse_int_env(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = int(raw.strip())
    except ValueError:
        logger.warning("Ungültiger Integer-Wert für %s; nutze Standard %d.", name, default)
        return default
    return max(minimum, min(maximum, value))


def _parse_float_env(name: str, default: float, minimum: float, maximum: float) -> float:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    try:
        value = float(raw.strip())
    except ValueError:
        logger.warning("Ungültiger Float-Wert für %s; nutze Standard %.1f.", name, default)
        return default
    if math.isnan(value) or math.isinf(value):
        return default
    return max(minimum, min(maximum, value))


def _parse_bool_env(name: str, default: bool) -> bool:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return default
    return raw.strip().lower() in ("1", "true", "yes", "on")


def sanitize_text(raw_text: str | None, max_length: int = 500) -> str:
    """Strip ASCII control characters and cap string length."""
    if raw_text is None:
        return ""
    cleaned = _CONTROL_CHARS_RE.sub("", str(raw_text)).strip()
    return cleaned[:max_length]


def sanitize_external_url(raw_url: str | None) -> str:
    """Allow only well-formed http/https URLs without control characters."""
    if raw_url is None:
        return ""
    candidate = str(raw_url).strip()
    if not candidate or len(candidate) > _MAX_URL_LENGTH:
        return ""
    if _CONTROL_CHARS_RE.search(candidate):
        return ""

    try:
        parsed = urlparse(candidate)
    except ValueError:
        return ""

    if parsed.scheme.lower() not in _ALLOWED_URL_SCHEMES:
        return ""
    if not parsed.netloc:
        return ""
    if parsed.username or parsed.password:
        return ""
    return candidate


def sanitize_image_url(raw_url: str | None) -> str | None:
    """Allow only well-formed https image URLs without credentials or control characters."""
    sanitized = sanitize_external_url(raw_url)
    if not sanitized:
        return None
    if not sanitized.lower().startswith("https://"):
        return None
    return sanitized


def validate_ticker_symbol(raw_ticker: str) -> str:
    """Validate and normalize a Yahoo Finance ticker symbol."""
    if not isinstance(raw_ticker, str):
        raise ValueError("Ungültiges Ticker-Symbol.")
    cleaned = raw_ticker.strip().upper()
    if not cleaned or ".." in cleaned or not TICKER_REGEX.match(cleaned):
        raise ValueError(
            "Ungültiges Ticker-Symbol. Erlaubt sind 1–15 Zeichen (A–Z, 0–9, '.', '-', '^', '=') ohne '..'."
        )
    return cleaned


def _validate_origin(origin: str) -> str | None:
    cleaned = origin.strip().rstrip("/")
    if not cleaned:
        return None
    if cleaned == "*":
        return "*"
    try:
        parsed = urlparse(cleaned)
    except ValueError:
        return None
    if parsed.scheme.lower() not in _ALLOWED_URL_SCHEMES or not parsed.netloc:
        return None
    if parsed.path or parsed.params or parsed.query or parsed.fragment:
        return None
    return f"{parsed.scheme.lower()}://{parsed.netloc}"


@dataclass(frozen=True)
class SecuritySettings:
    environment: Literal["development", "production"]
    is_production: bool
    allowed_origins: list[str]
    allow_all_origins: bool
    rate_limit_requests: int
    rate_limit_window_seconds: int
    trust_proxy_headers: bool
    api_request_timeout_seconds: float


DEFAULT_PRODUCTION_ORIGIN = "https://full-stack-stocks-and-news.vercel.app"
DEFAULT_DEV_ORIGINS = "http://localhost:3000,http://127.0.0.1:3000"


def load_security_settings() -> SecuritySettings:
    """Load and validate security settings from environment variables."""
    raw_env = os.getenv("ENVIRONMENT", "development").strip().lower()
    environment: Literal["development", "production"] = (
        "production" if raw_env in ("production", "prod") else "development"
    )
    is_production = environment == "production"

    default_origins = DEFAULT_PRODUCTION_ORIGIN if is_production else DEFAULT_DEV_ORIGINS
    raw_origins = os.getenv("ALLOWED_ORIGINS", default_origins)

    validated_origins: list[str] = []
    saw_wildcard = False
    for entry in raw_origins.split(","):
        origin = _validate_origin(entry)
        if origin is None:
            if entry.strip():
                logger.warning("Ungültige CORS-Origin ignoriert.")
            continue
        if origin == "*":
            saw_wildcard = True
            continue
        if origin not in validated_origins:
            validated_origins.append(origin)

    allow_all = False
    if saw_wildcard:
        if is_production:
            logger.warning(
                "Wildcard '*' in ALLOWED_ORIGINS wird im Produktionsmodus aus Sicherheitsgründen ignoriert."
            )
        else:
            allow_all = True
            validated_origins = []

    if not allow_all and not validated_origins and not is_production:
        validated_origins = ["http://localhost:3000", "http://127.0.0.1:3000"]

    return SecuritySettings(
        environment=environment,
        is_production=is_production,
        allowed_origins=validated_origins,
        allow_all_origins=allow_all,
        rate_limit_requests=_parse_int_env("RATE_LIMIT_REQUESTS", 60, 5, 1000),
        rate_limit_window_seconds=_parse_int_env("RATE_LIMIT_WINDOW_SECONDS", 60, 10, 3600),
        trust_proxy_headers=_parse_bool_env("TRUST_PROXY_HEADERS", True),
        api_request_timeout_seconds=_parse_float_env("API_REQUEST_TIMEOUT_SECONDS", 45.0, 5.0, 120.0),
    )


class SlidingWindowRateLimiter:
    """Thread-safe IP-based sliding window limiter with bounded client memory."""

    def __init__(
        self,
        max_requests: int = 60,
        window_seconds: int = 60,
        max_clients: int = 10_000,
    ) -> None:
        self.max_requests = max(1, max_requests)
        self.window_seconds = max(1, window_seconds)
        self.max_clients = max(100, max_clients)
        self._lock = threading.RLock()
        self._hits: dict[str, deque[float]] = {}

    def check(self, client_id: str) -> tuple[bool, int, int]:
        """Return (allowed, remaining, retry_after_seconds)."""
        now = time.monotonic()
        cutoff = now - self.window_seconds
        safe_id = sanitize_text(client_id, max_length=64) or "unknown"

        with self._lock:
            if safe_id not in self._hits and len(self._hits) >= self.max_clients:
                self._evict_locked(cutoff)

            bucket = self._hits.get(safe_id)
            if bucket is None:
                bucket = deque()
                self._hits[safe_id] = bucket

            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= self.max_requests:
                retry_after = max(1, math.ceil(self.window_seconds - (now - bucket[0])))
                return False, 0, retry_after

            bucket.append(now)
            remaining = max(0, self.max_requests - len(bucket))
            return True, remaining, self.window_seconds

    def reset(self) -> None:
        with self._lock:
            self._hits.clear()

    def _evict_locked(self, cutoff: float) -> None:
        stale_keys = [
            key for key, bucket in self._hits.items() if not bucket or bucket[-1] <= cutoff
        ]
        for key in stale_keys:
            self._hits.pop(key, None)

        if len(self._hits) >= self.max_clients:
            oldest_key = min(
                self._hits.items(),
                key=lambda item: item[1][-1] if item[1] else 0.0,
            )[0]
            self._hits.pop(oldest_key, None)


def _extract_client_ip(request: Request, trust_proxy_headers: bool) -> str:
    if trust_proxy_headers:
        forwarded_for = request.headers.get("x-forwarded-for")
        if forwarded_for:
            # Leading hops are client-controlled; the trusted proxy appends the real peer last.
            for hop in reversed(forwarded_for.split(",")):
                candidate = hop.strip()
                try:
                    return str(ipaddress.ip_address(candidate))
                except ValueError:
                    continue
    if request.client and request.client.host:
        return sanitize_text(request.client.host, max_length=64) or "unknown"
    return "unknown"


class RateLimitMiddleware(BaseHTTPMiddleware):
    """Applies sliding-window rate limiting to /api/* requests (excluding OPTIONS)."""

    def __init__(
        self,
        app,
        limiter: SlidingWindowRateLimiter,
        trust_proxy_headers: bool = True,
    ) -> None:
        super().__init__(app)
        self.limiter = limiter
        self.trust_proxy_headers = trust_proxy_headers

    async def dispatch(self, request: Request, call_next) -> Response:
        path = request.url.path
        if not path.startswith("/api/") or request.method == "OPTIONS":
            return await call_next(request)

        client_ip = _extract_client_ip(request, self.trust_proxy_headers)
        allowed, remaining, reset_or_retry = self.limiter.check(client_ip)

        if not allowed:
            return JSONResponse(
                status_code=429,
                content={"detail": "Zu viele Anfragen. Bitte warte kurz und versuche es erneut."},
                headers={
                    "Retry-After": str(reset_or_retry),
                    "X-RateLimit-Limit": str(self.limiter.max_requests),
                    "X-RateLimit-Remaining": "0",
                    "X-RateLimit-Reset": str(reset_or_retry),
                },
            )

        response = await call_next(request)
        response.headers["X-RateLimit-Limit"] = str(self.limiter.max_requests)
        response.headers["X-RateLimit-Remaining"] = str(remaining)
        response.headers["X-RateLimit-Reset"] = str(reset_or_retry)
        return response


class SecurityHeadersMiddleware(BaseHTTPMiddleware):
    """Adds defensive HTTP security headers and endpoint-appropriate Cache-Control."""

    async def dispatch(self, request: Request, call_next) -> Response:
        response = await call_next(request)
        path = request.url.path

        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = (
            "camera=(), microphone=(), geolocation=(), payment=(), usb=()"
        )
        response.headers["Cross-Origin-Resource-Policy"] = "cross-origin"

        # Keep Swagger/ReDoc functional when explicitly enabled in development.
        if path not in ("/docs", "/redoc"):
            response.headers["Content-Security-Policy"] = "default-src 'none'; frame-ancestors 'none'"

        if path.startswith("/api/") and response.status_code == 200:
            response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=240"
        else:
            response.headers["Cache-Control"] = "no-store"

        return response
