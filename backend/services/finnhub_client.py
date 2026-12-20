from datetime import datetime, timedelta, timezone
import logging
import math
import os
from typing import Any

import requests

from core.security import sanitize_external_url, sanitize_text

logger = logging.getLogger(__name__)

FINNHUB_BASE_URL = "https://finnhub.io/api/v1"
FINNHUB_TIMEOUT_SECONDS = 10.0


def get_finnhub_api_key() -> str | None:
    """Return configured server-side Finnhub API key or None."""
    key = os.getenv("FINNHUB_API_KEY", "").strip()
    return key or None


def is_finnhub_configured() -> bool:
    """Return True when FINNHUB_API_KEY is present in the backend environment."""
    return get_finnhub_api_key() is not None


def _is_supported_symbol(symbol: str) -> bool:
    cleaned = (symbol or "").strip().upper()
    if not cleaned:
        return False
    # Finnhub free stock endpoints do not support Yahoo index (^...) or FX/futures (=...) notation.
    if cleaned.startswith("^") or "=" in cleaned:
        return False
    return True


def _safe_float(value: Any, decimals: int | None = None) -> float | None:
    if value is None:
        return None
    try:
        num = float(value)
    except (TypeError, ValueError):
        return None
    if math.isnan(num) or math.isinf(num):
        return None
    return round(num, decimals) if decimals is not None else num


def _safe_int(value: Any) -> int | None:
    num = _safe_float(value)
    if num is None:
        return None
    return int(round(num))


def _unix_to_iso(raw_ts: Any) -> str | None:
    num = _safe_float(raw_ts)
    if num is None or num <= 0:
        return None
    try:
        return datetime.fromtimestamp(num, tz=timezone.utc).isoformat()
    except (OSError, OverflowError, ValueError):
        return None


def _finnhub_get(path: str, params: dict[str, Any]) -> Any | None:
    """Execute a server-side GET against Finnhub using header auth without leaking secrets."""
    api_key = get_finnhub_api_key()
    if not api_key:
        return None

    url = f"{FINNHUB_BASE_URL}{path}"
    headers = {
        "X-Finnhub-Token": api_key,
        "Accept": "application/json",
    }
    try:
        response = requests.get(
            url,
            params=params,
            headers=headers,
            timeout=FINNHUB_TIMEOUT_SECONDS,
        )
        if response.status_code != 200:
            logger.debug("Finnhub %s HTTP %s", path, response.status_code)
            return None
        return response.json()
    except Exception as exc:
        logger.debug("Finnhub %s Fehler (%s)", path, exc.__class__.__name__)
        return None


def fetch_quote(symbol: str) -> dict[str, Any] | None:
    """Fetch near-real-time quote via Finnhub /quote."""
    if not _is_supported_symbol(symbol):
        return None

    data = _finnhub_get("/quote", {"symbol": symbol.strip().upper()})
    if not isinstance(data, dict):
        return None

    current_price = _safe_float(data.get("c"), 2)
    if current_price is None or current_price <= 0:
        return None

    previous_close = _safe_float(data.get("pc"), 2)
    if previous_close is not None and previous_close <= 0:
        previous_close = None

    return {
        "current_price": current_price,
        "previous_close": previous_close,
        "change": _safe_float(data.get("d"), 2),
        "change_percent": _safe_float(data.get("dp"), 2),
        "high": _safe_float(data.get("h"), 2),
        "low": _safe_float(data.get("l"), 2),
        "open": _safe_float(data.get("o"), 2),
        "timestamp": _unix_to_iso(data.get("t")),
    }


def fetch_company_news(
    symbol: str,
    days_back: int = 14,
    limit: int = 12,
) -> list[dict[str, Any]]:
    """Fetch company headlines via Finnhub /company-news in normalized backend format."""
    if not _is_supported_symbol(symbol):
        return []

    cleaned_symbol = symbol.strip().upper()
    today = datetime.now(timezone.utc).date()
    from_date = (today - timedelta(days=max(1, days_back))).isoformat()
    to_date = today.isoformat()

    data = _finnhub_get(
        "/company-news",
        {"symbol": cleaned_symbol, "from": from_date, "to": to_date},
    )
    if not isinstance(data, list):
        return []

    parsed: list[dict[str, Any]] = []
    for entry in data:
        if not isinstance(entry, dict):
            continue
        title = sanitize_text(entry.get("headline"), max_length=300)
        if not title:
            continue
        publisher = sanitize_text(entry.get("source"), max_length=120) or "Finnhub"
        link = sanitize_external_url(str(entry.get("url") or ""))
        published_at = _unix_to_iso(entry.get("datetime"))
        parsed.append(
            {
                "title": title,
                "publisher": publisher,
                "link": link,
                "published_at": published_at,
                "related_ticker": cleaned_symbol,
            }
        )
        if len(parsed) >= limit:
            break
    return parsed


def fetch_recommendation_trends(symbol: str) -> dict[str, int] | None:
    """Fetch latest analyst rating counts via Finnhub /stock/recommendation."""
    if not _is_supported_symbol(symbol):
        return None

    data = _finnhub_get("/stock/recommendation", {"symbol": symbol.strip().upper()})
    if not isinstance(data, list) or not data:
        return None

    latest = data[0]
    if not isinstance(latest, dict):
        return None

    strong_buy = _safe_int(latest.get("strongBuy")) or 0
    buy = _safe_int(latest.get("buy")) or 0
    hold = _safe_int(latest.get("hold")) or 0
    sell = _safe_int(latest.get("sell")) or 0
    strong_sell = _safe_int(latest.get("strongSell")) or 0
    total = strong_buy + buy + hold + sell + strong_sell
    if total <= 0:
        return None

    return {
        "strong_buy": strong_buy,
        "buy": buy,
        "hold": hold,
        "sell": sell,
        "strong_sell": strong_sell,
        "total": total,
    }


def fetch_price_target(symbol: str) -> dict[str, float | None] | None:
    """Fetch analyst price targets via Finnhub /stock/price-target."""
    if not _is_supported_symbol(symbol):
        return None

    data = _finnhub_get("/stock/price-target", {"symbol": symbol.strip().upper()})
    if not isinstance(data, dict):
        return None

    def positive_or_none(raw: Any) -> float | None:
        val = _safe_float(raw, 2)
        return val if val is not None and val > 0 else None

    result = {
        "low": positive_or_none(data.get("targetLow")),
        "mean": positive_or_none(data.get("targetMean")),
        "median": positive_or_none(data.get("targetMedian")),
        "high": positive_or_none(data.get("targetHigh")),
    }
    if all(v is None for v in result.values()):
        return None
    return result
