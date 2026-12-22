from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timedelta, timezone
import hashlib
import logging
import math
import os
import re
import threading
import time
from typing import Any
from urllib.parse import quote
import warnings
try:
    from zoneinfo import ZoneInfo
except ImportError:  # pragma: no cover
    ZoneInfo = None  # type: ignore[assignment]

import pandas as pd
import requests
import yfinance as yf

from core.security import (
    sanitize_external_url,
    sanitize_image_url,
    sanitize_text,
    validate_ticker_symbol,
)
from models.schemas import (
    AnalystTargets,
    ChartRange,
    IndexQuote,
    MarketReportResponse,
    MarketStatus,
    MarketWarningKey,
    MoverItem,
    NewsArticleCategory,
    NewsArticleItem,
    NewsCategory,
    NewsDetailResponse,
    NewsHubResponse,
    NewsItem,
    NewsLanguage,
    NewsTopic,
    PricePoint,
    RatingDistribution,
    RecommendationItem,
    RecommendationsResponse,
    SignalCategory,
    StockDetailResponse,
    StockMetrics,
)
from services import finnhub_client
from services.analyzer import (
    calculate_stock_score,
    enrich_news_with_sentiment,
    score_headline_sentiment,
)
from services.cache import market_cache, news_article_cache
from services.news_aggregator import (
    ALLOWED_LANGUAGES,
    ALLOWED_TOPICS,
    classify_topics,
    load_aggregated_news,
)
from services.news_editorial import CATEGORY_LABELS_DE, build_news_detail
from services.report_generator import generate_daily_report

logger = logging.getLogger(__name__)

_EU_SUFFIXES: tuple[str, ...] = (".DE", ".F", ".PA", ".AS", ".MI", ".MC", ".SW")
_EU_INDICES: tuple[str, ...] = ("^GDAXI", "^STOXX50E")
_EU_EXCHANGES: tuple[str, ...] = ("GER", "XETRA", "FRA", "PAR", "AMS", "EBS")


def _last_sunday(year: int, month: int) -> int:
    if month == 12:
        next_month = datetime(year + 1, 1, 1, tzinfo=timezone.utc)
    else:
        next_month = datetime(year, month + 1, 1, tzinfo=timezone.utc)
    last_day = next_month - timedelta(days=1)
    offset = (last_day.weekday() + 1) % 7
    return (last_day - timedelta(days=offset)).day


def _nth_sunday(year: int, month: int, n: int) -> int:
    first = datetime(year, month, 1, tzinfo=timezone.utc)
    days_to_sunday = (6 - first.weekday()) % 7
    return 1 + days_to_sunday + (n - 1) * 7


def _convert_utc_to_market_local(now_utc: datetime, tz_name: str) -> datetime:
    if ZoneInfo is not None:
        try:
            return now_utc.astimezone(ZoneInfo(tz_name))
        except Exception:
            pass
    # Pure-Python DST fallback for slim containers without OS tzdata.
    year = now_utc.year
    if tz_name == "Europe/Berlin":
        dst_start = datetime(year, 3, _last_sunday(year, 3), 1, 0, tzinfo=timezone.utc)
        dst_end = datetime(year, 10, _last_sunday(year, 10), 1, 0, tzinfo=timezone.utc)
        offset_hours = 2 if dst_start <= now_utc < dst_end else 1
        return now_utc.astimezone(timezone(timedelta(hours=offset_hours)))
    # America/New_York
    dst_start = datetime(year, 3, _nth_sunday(year, 3, 2), 7, 0, tzinfo=timezone.utc)
    dst_end = datetime(year, 11, _nth_sunday(year, 11, 1), 6, 0, tzinfo=timezone.utc)
    offset_hours = -4 if dst_start <= now_utc < dst_end else -5
    return now_utc.astimezone(timezone(timedelta(hours=offset_hours)))


def compute_market_status(
    symbol: str,
    exchange: str | None = None,
    region: str | None = None,
    now_utc: datetime | None = None,
) -> tuple[MarketStatus, str]:
    """Compute EU/Xetra or US regular market status (open/closed) in local exchange time."""
    sym = (symbol or "").strip().upper()
    ex = (exchange or "").strip().upper()
    reg = (region or "").strip().upper()
    current_utc = now_utc if now_utc is not None else datetime.now(timezone.utc)
    if current_utc.tzinfo is None:
        current_utc = current_utc.replace(tzinfo=timezone.utc)

    is_eu = (
        reg in ("DE", "EU")
        or sym in _EU_INDICES
        or any(sym.endswith(suffix) for suffix in _EU_SUFFIXES)
        or ex in _EU_EXCHANGES
    )
    tz_name = "Europe/Berlin" if is_eu else "America/New_York"
    local_dt = _convert_utc_to_market_local(current_utc, tz_name)

    if local_dt.weekday() >= 5:
        return "closed", "Geschlossen"

    minutes = local_dt.hour * 60 + local_dt.minute
    if is_eu:
        is_open = (9 * 60) <= minutes < (17 * 60 + 30)
    else:
        is_open = (9 * 60 + 30) <= minutes < (16 * 60)

    return ("open", "Markt offen") if is_open else ("closed", "Geschlossen")


def _read_bounded_int(name: str, default: int, minimum: int, maximum: int) -> int:
    raw = os.getenv(name, str(default))
    try:
        return max(minimum, min(maximum, int(raw)))
    except ValueError:
        return default


def _read_bounded_float(name: str, default: float, minimum: float, maximum: float) -> float:
    raw = os.getenv(name, str(default))
    try:
        return max(minimum, min(maximum, float(raw)))
    except ValueError:
        return default


# 15-minute TTLs reduce Yahoo Finance 401/429 pressure on shared cloud IPs (e.g. Render).
REPORT_CACHE_TTL_SECONDS: int = _read_bounded_int("REPORT_CACHE_TTL_SECONDS", 900, 60, 3600)
RECOMMENDATIONS_CACHE_TTL_SECONDS: int = _read_bounded_int(
    "RECOMMENDATIONS_CACHE_TTL_SECONDS", 900, 60, 3600
)
STOCK_CORE_CACHE_TTL_SECONDS: int = _read_bounded_int("STOCK_CORE_CACHE_TTL_SECONDS", 900, 60, 3600)
WATCHLIST_FETCH_PAUSE_SECONDS: float = _read_bounded_float(
    "WATCHLIST_FETCH_PAUSE_SECONDS", 0.3, 0.0, 2.0
)

_REPORT_BUILD_LOCK = threading.Lock()
_WATCHLIST_BUILD_LOCK = threading.Lock()

# Configure writable tz cache for read-only container filesystems (e.g. Hugging Face Spaces).
_YF_CACHE_DIR = os.getenv("YFINANCE_CACHE_DIR", "/tmp/yfinance_cache")
_YF_INIT_LOCK = threading.Lock()
try:
    os.makedirs(_YF_CACHE_DIR, exist_ok=True)
    if hasattr(yf, "set_tz_cache_location"):
        yf.set_tz_cache_location(_YF_CACHE_DIR)
except Exception as exc:
    logger.warning("Konnte yfinance Cache-Verzeichnis nicht setzen: %s", exc)

try:
    if hasattr(yf, "config") and hasattr(yf.config, "network"):
        yf.config.network.retries = 2
except Exception as exc:
    logger.debug("Konnte yfinance Retry-Konfiguration nicht setzen: %s", exc)

try:
    if hasattr(yf, "config") and hasattr(yf.config, "debug"):
        yf.config.debug.hide_exceptions = True
        yf.config.debug.logging = False
except Exception as exc:
    logger.debug("Konnte yfinance Debug-Konfiguration nicht setzen: %s", exc)

# Suppress noisy internal yfinance HTTP 401 / Invalid Crumb error logs on cloud IPs.
_yf_log_level_name = os.getenv("YFINANCE_LOG_LEVEL", "CRITICAL").upper()
_yf_log_level = getattr(logging, _yf_log_level_name, logging.CRITICAL)
logging.getLogger("yfinance").setLevel(_yf_log_level)


def _fetch_chart_fallback(symbol: str, period: str, interval: str = "1d") -> pd.DataFrame:
    """Fallback directly to Yahoo Finance v8 chart JSON via requests when curl_cffi times out."""
    url = (
        f"https://query1.finance.yahoo.com/v8/finance/chart/{quote(symbol, safe='')}"
        f"?range={quote(period, safe='')}&interval={quote(interval, safe='')}"
    )
    try:
        resp = requests.get(
            url,
            headers={"User-Agent": "Mozilla/5.0"},
            timeout=15,
        )
        if resp.status_code == 404:
            return pd.DataFrame()
        resp.raise_for_status()
        payload = resp.json()
        chart = payload.get("chart") or {}
        if chart.get("error"):
            return pd.DataFrame()
        results = chart.get("result") or []
        if not results:
            return pd.DataFrame()

        first = results[0] or {}
        timestamps = first.get("timestamp") or []
        quote_list = ((first.get("indicators") or {}).get("quote")) or []
        if not timestamps or not quote_list:
            return pd.DataFrame()

        quotes = quote_list[0] or {}
        index = pd.to_datetime(timestamps, unit="s", utc=True)
        df = pd.DataFrame(
            {
                "Open": quotes.get("open"),
                "High": quotes.get("high"),
                "Low": quotes.get("low"),
                "Close": quotes.get("close"),
                "Volume": quotes.get("volume"),
            },
            index=index,
        )
        return df.dropna(subset=["Close"])
    except Exception as exc:
        logger.debug("Chart-Fallback für %s fehlgeschlagen: %s", symbol, exc)
        return pd.DataFrame()


def _history_with_retry(
    ticker_obj: Any,
    symbol: str,
    period: str,
    interval: str = "1d",
    retries: int = 1,
) -> pd.DataFrame:
    """Fetch history with timeout=25, short retry, and direct requests chart fallback."""
    last_exc: Exception | None = None
    for attempt in range(retries + 1):
        try:
            df = ticker_obj.history(
                period=period,
                interval=interval,
                auto_adjust=False,
                timeout=25,
            )
            if df is not None and not df.empty:
                return df
            if attempt < retries:
                time.sleep(0.4)
        except Exception as exc:
            last_exc = exc
            if attempt < retries:
                time.sleep(0.5)

    fallback_df = _fetch_chart_fallback(symbol=symbol, period=period, interval=interval)
    if not fallback_df.empty:
        logger.info("Chart-Fallback erfolgreich für %s (%s)", symbol, period)
        return fallback_df

    if last_exc is not None:
        raise last_exc
    return pd.DataFrame()


class InvalidTickerError(ValueError):
    """Raised when a ticker symbol fails syntax validation."""


class TickerNotFoundError(LookupError):
    """Raised when no quote or historical data exists for a ticker."""


class NewsNotFoundError(LookupError):
    """Raised when a requested news article ID cannot be found."""


class UpstreamDataError(RuntimeError):
    """Raised when Yahoo Finance cannot be reached and no cached data exists."""


INDICES: tuple[dict[str, str], ...] = (
    {"symbol": "^GDAXI", "name": "DAX", "region": "DE", "currency": "EUR"},
    {"symbol": "^GSPC", "name": "S&P 500", "region": "US", "currency": "USD"},
    {"symbol": "^IXIC", "name": "NASDAQ Composite", "region": "US", "currency": "USD"},
    {"symbol": "^DJI", "name": "Dow Jones", "region": "US", "currency": "USD"},
    {"symbol": "^STOXX50E", "name": "EURO STOXX 50", "region": "EU", "currency": "EUR"},
)

DEFAULT_WATCHLIST: dict[str, dict[str, str]] = {
    "AAPL": {"name": "Apple Inc.", "sector": "Technology", "currency": "USD"},
    "MSFT": {"name": "Microsoft Corp.", "sector": "Technology", "currency": "USD"},
    "NVDA": {"name": "NVIDIA Corp.", "sector": "Semiconductors", "currency": "USD"},
    "AMZN": {"name": "Amazon.com Inc.", "sector": "Consumer Cyclical", "currency": "USD"},
    "GOOGL": {"name": "Alphabet Inc.", "sector": "Communication", "currency": "USD"},
    "META": {"name": "Meta Platforms Inc.", "sector": "Communication", "currency": "USD"},
    "TSLA": {"name": "Tesla Inc.", "sector": "Automotive", "currency": "USD"},
    "LLY": {"name": "Eli Lilly and Co.", "sector": "Healthcare", "currency": "USD"},
    "SAP.DE": {"name": "SAP SE", "sector": "Technology", "currency": "EUR"},
    "SIE.DE": {"name": "Siemens AG", "sector": "Industrials", "currency": "EUR"},
    "ALV.DE": {"name": "Allianz SE", "sector": "Financial Services", "currency": "EUR"},
    "DTE.DE": {"name": "Deutsche Telekom AG", "sector": "Communication", "currency": "EUR"},
    "IFX.DE": {"name": "Infineon Technologies AG", "sector": "Semiconductors", "currency": "EUR"},
    "RHM.DE": {"name": "Rheinmetall AG", "sector": "Defense & Industrials", "currency": "EUR"},
}

MARKET_NEWS_PROXIES: tuple[str, ...] = ("^GSPC", "^GDAXI", "^IXIC", "AAPL", "NVDA", "SAP.DE")

_SIGNAL_LOOKUP: dict[str, SignalCategory] = {
    "strong buy": "Strong Buy",
    "strong_buy": "Strong Buy",
    "strong-buy": "Strong Buy",
    "watch": "Watch",
    "hold": "Hold",
    "avoid": "Avoid",
}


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


def validate_ticker(raw_ticker: str) -> str:
    try:
        return validate_ticker_symbol(raw_ticker)
    except ValueError as exc:
        raise InvalidTickerError(str(exc)) from exc


def normalize_signal_filter(signal: str | None) -> SignalCategory | None:
    if signal is None or not signal.strip():
        return None
    key = signal.strip().lower()
    if key in ("all", "alle"):
        return None
    normalized = _SIGNAL_LOOKUP.get(key)
    if normalized is None:
        raise ValueError(
            "Ungültiger Signal-Filter. Erlaubt sind: Strong Buy, Watch, Hold, Avoid."
        )
    return normalized


def _parse_iso_timestamp(raw_ts: Any) -> str | None:
    if raw_ts is None:
        return None
    if isinstance(raw_ts, (int, float)) and not math.isnan(float(raw_ts)):
        try:
            return datetime.fromtimestamp(float(raw_ts), tz=timezone.utc).isoformat()
        except (OSError, OverflowError, ValueError):
            return None
    if isinstance(raw_ts, str):
        stripped = sanitize_text(raw_ts, max_length=64)
        if not stripped:
            return None
        try:
            normalized = stripped.replace("Z", "+00:00")
            parsed = datetime.fromisoformat(normalized)
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            return parsed.astimezone(timezone.utc).isoformat()
        except ValueError:
            return stripped
    return None


def parse_news_items(raw_news: Any, related_ticker: str | None = None) -> list[dict[str, Any]]:
    """Parse both yfinance >=0.2.52/1.x nested `content` schema and legacy flat schema."""
    if not isinstance(raw_news, list):
        return []

    parsed: list[dict[str, Any]] = []
    for entry in raw_news:
        if not isinstance(entry, dict):
            continue

        content = entry.get("content")
        if isinstance(content, dict):
            title = sanitize_text(content.get("title"), max_length=300)
            provider = content.get("provider")
            raw_publisher = (
                provider.get("displayName") if isinstance(provider, dict) else provider
            )
            publisher = sanitize_text(raw_publisher, max_length=120)
            canonical = content.get("canonicalUrl")
            click_through = content.get("clickThroughUrl")
            raw_link = ""
            if isinstance(canonical, dict) and canonical.get("url"):
                raw_link = str(canonical["url"])
            elif isinstance(click_through, dict) and click_through.get("url"):
                raw_link = str(click_through["url"])
            elif content.get("url"):
                raw_link = str(content["url"])
            link = sanitize_external_url(raw_link)
            published_at = _parse_iso_timestamp(
                content.get("pubDate") or content.get("displayTime")
            )
        else:
            title = sanitize_text(entry.get("title"), max_length=300)
            publisher = sanitize_text(entry.get("publisher"), max_length=120)
            link = sanitize_external_url(str(entry.get("link") or ""))
            published_at = _parse_iso_timestamp(entry.get("providerPublishTime"))

        if not title:
            continue

        parsed.append(
            {
                "title": title,
                "publisher": publisher or "Yahoo Finance",
                "link": link,
                "published_at": published_at,
                "related_ticker": related_ticker,
            }
        )
    return parsed


def _dedupe_and_sort_news(items: list[NewsItem], limit: int = 14) -> list[NewsItem]:
    seen_titles: set[str] = set()
    seen_links: set[str] = set()
    deduped: list[NewsItem] = []

    def sort_key(item: NewsItem) -> str:
        return item.published_at or ""

    for item in sorted(items, key=sort_key, reverse=True):
        norm_title = re.sub(r"\s+", " ", item.title.lower()).strip()
        norm_link = item.link.strip().lower()
        if norm_title in seen_titles:
            continue
        if norm_link and norm_link in seen_links:
            continue
        seen_titles.add(norm_title)
        if norm_link:
            seen_links.add(norm_link)
        deduped.append(item)
        if len(deduped) >= limit:
            break

    return deduped


def _extract_rating_distribution(ticker_obj: Any, ticker: str | None = None) -> RatingDistribution:
    if ticker and finnhub_client.is_finnhub_configured():
        fh_rec = finnhub_client.fetch_recommendation_trends(ticker)
        if fh_rec is not None:
            return RatingDistribution(**fh_rec)

    for attr in ("recommendations_summary", "recommendations"):
        try:
            df = getattr(ticker_obj, attr, None)
        except Exception:
            continue
        if df is None or not isinstance(df, pd.DataFrame) or df.empty:
            continue

        try:
            row: pd.Series
            if "period" in df.columns:
                matches = df[df["period"].astype(str).str.lower() == "0m"]
                row = matches.iloc[0] if not matches.empty else df.iloc[0]
            else:
                row = df.iloc[0]

            strong_buy = _safe_int(row.get("strongBuy")) or 0
            buy = _safe_int(row.get("buy")) or 0
            hold = _safe_int(row.get("hold")) or 0
            sell = _safe_int(row.get("sell")) or 0
            strong_sell = _safe_int(row.get("strongSell")) or 0
            total = strong_buy + buy + hold + sell + strong_sell
            if total > 0:
                return RatingDistribution(
                    strong_buy=strong_buy,
                    buy=buy,
                    hold=hold,
                    sell=sell,
                    strong_sell=strong_sell,
                    total=total,
                )
        except Exception as exc:
            logger.debug("Konnte %s nicht auslesen: %s", attr, exc)

    return RatingDistribution()


def _extract_analyst_targets(
    ticker_obj: Any,
    info: dict[str, Any],
    current_price: float | None,
    ticker: str | None = None,
) -> AnalystTargets:
    fh_targets: dict[str, float | None] = {}
    if ticker and finnhub_client.is_finnhub_configured():
        fetched = finnhub_client.fetch_price_target(ticker)
        if fetched is not None:
            fh_targets = fetched

    raw_targets: dict[str, Any] = {}
    if not fh_targets or any(fh_targets.get(k) is None for k in ("low", "mean", "median", "high")):
        try:
            targets_attr = ticker_obj.analyst_price_targets
            if isinstance(targets_attr, dict):
                raw_targets = targets_attr
            elif hasattr(targets_attr, "to_dict"):
                raw_targets = targets_attr.to_dict()
        except Exception as exc:
            logger.debug("analyst_price_targets nicht verfügbar: %s", exc)

    low = _safe_float(fh_targets.get("low") or raw_targets.get("low") or info.get("targetLowPrice"), 2)
    mean = _safe_float(fh_targets.get("mean") or raw_targets.get("mean") or info.get("targetMeanPrice"), 2)
    median = _safe_float(
        fh_targets.get("median") or raw_targets.get("median") or info.get("targetMedianPrice"), 2
    )
    high = _safe_float(fh_targets.get("high") or raw_targets.get("high") or info.get("targetHighPrice"), 2)
    analyst_count = _safe_int(info.get("numberOfAnalystOpinions"))
    recommendation_key = info.get("recommendationKey")
    rec_key_str = str(recommendation_key).strip() if recommendation_key else None

    upside_percent: float | None = None
    if current_price is not None and current_price > 0 and mean is not None and mean > 0:
        upside_percent = round(((mean - current_price) / current_price) * 100.0, 2)

    return AnalystTargets(
        current_price=_safe_float(current_price, 2),
        low=low,
        mean=mean,
        median=median,
        high=high,
        upside_percent=upside_percent,
        analyst_count=analyst_count,
        recommendation_key=rec_key_str,
    )


_FAST_INFO_KEYS: tuple[str, ...] = (
    "last_price",
    "previous_close",
    "regular_market_previous_close",
    "currency",
    "exchange",
    "market_cap",
    "year_high",
    "year_low",
    "last_volume",
    "three_month_average_volume",
    "ten_day_average_volume",
)


def _safe_extract_fast_info(ticker_obj: Any, symbol: str) -> dict[str, Any]:
    """Read yfinance fast_info fields defensively without triggering deprecation or 401 floods."""
    extracted: dict[str, Any] = {}
    try:
        with warnings.catch_warnings():
            warnings.simplefilter("ignore", DeprecationWarning)
            fast_info = ticker_obj.fast_info
    except Exception as exc:
        logger.debug("fast_info für %s nicht verfügbar: %s", symbol, exc)
        return extracted

    if fast_info is None:
        return extracted

    for key in _FAST_INFO_KEYS:
        try:
            with warnings.catch_warnings():
                warnings.simplefilter("ignore", DeprecationWarning)
                if isinstance(fast_info, dict):
                    val = fast_info.get(key)
                elif hasattr(fast_info, "get"):
                    val = fast_info.get(key)
                else:
                    val = getattr(fast_info, key, None)
            if val is not None:
                extracted[key] = val
        except Exception as exc:
            logger.debug("fast_info[%s] für %s fehlgeschlagen: %s", key, symbol, exc)
    return extracted


def _safe_extract_info(ticker_obj: Any, symbol: str) -> dict[str, Any]:
    """Read optional yfinance info dict defensively (401/Invalid Crumb returns empty dict)."""
    try:
        raw_info = ticker_obj.info
        if isinstance(raw_info, dict):
            return raw_info
    except Exception as exc:
        logger.debug("info für %s fehlgeschlagen: %s", symbol, exc)
    return {}


def _safe_extract_news(ticker_obj: Any, symbol: str) -> list[Any]:
    """Read optional yfinance news list defensively (401/rate-limit returns empty list)."""
    try:
        raw_news = ticker_obj.news
        if isinstance(raw_news, list):
            return raw_news
    except Exception as exc:
        logger.debug("news für %s fehlgeschlagen: %s", symbol, exc)
    return []


def _fetch_stock_core(ticker: str) -> dict[str, Any]:
    """Fetch and normalize full 1Y stock snapshot, cached under stock_core:{ticker}."""
    cache_key = f"stock_core:{ticker}"
    cached = market_cache.get(cache_key)
    if cached is not None:
        return cached

    try:
        finnhub_active = finnhub_client.is_finnhub_configured()
        ticker_obj = yf.Ticker(ticker)

        try:
            hist = _history_with_retry(ticker_obj, ticker, period="1y", interval="1d", retries=1)
        except Exception as exc:
            if not finnhub_active:
                raise
            logger.debug("history für %s fehlgeschlagen, prüfe Finnhub-Fallback: %s", ticker, exc)
            hist = pd.DataFrame()

        fast_info = _safe_extract_fast_info(ticker_obj, ticker)
        # Optional enrichment only: cloud IPs may hit HTTP 401 Invalid Crumb on quoteSummary/info.
        info = _safe_extract_info(ticker_obj, ticker)
        fh_quote = finnhub_client.fetch_quote(ticker) if finnhub_active else None
        fh_price = _safe_float(fh_quote.get("current_price"), 2) if fh_quote else None
        fh_prev = _safe_float(fh_quote.get("previous_close"), 2) if fh_quote else None

        fallback_market_cap = _safe_float(fast_info.get("market_cap")) or _safe_float(
            info.get("marketCap")
        )

        if hist is None or hist.empty:
            fallback_price = fh_price or _safe_float(
                fast_info.get("last_price")
                or info.get("currentPrice")
                or info.get("regularMarketPrice")
            )
            if fallback_price is None or fallback_price <= 0:
                raise TickerNotFoundError(
                    f"Für das Symbol '{ticker}' wurden keine Kursdaten gefunden."
                )
            close_series = pd.Series(dtype=float)
            history_points: list[PricePoint] = []
            last_close = fallback_price
            previous_close = fh_prev or _safe_float(
                fast_info.get("regular_market_previous_close")
                or fast_info.get("previous_close")
                or info.get("previousClose")
                or info.get("regularMarketPreviousClose"),
                2,
            )
            latest_volume = _safe_int(
                fast_info.get("last_volume")
                or info.get("volume")
                or info.get("regularMarketVolume")
            )
            current_price = round(fallback_price, 2)
        else:
            hist = hist.dropna(subset=["Close"]).copy()
            if hist.empty and (fh_price is None or fh_price <= 0):
                raise TickerNotFoundError(
                    f"Für das Symbol '{ticker}' wurden keine gültigen Schlusskurse gefunden."
                )
            if hist.empty:
                close_series = pd.Series(dtype=float)
                history_points = []
                last_close = fh_price  # type: ignore[assignment]
                current_price = round(float(fh_price), 2)  # type: ignore[arg-type]
                previous_close = fh_prev
                latest_volume = _safe_int(
                    fast_info.get("last_volume")
                    or info.get("volume")
                    or info.get("regularMarketVolume")
                )
            else:
                close_series = hist["Close"].astype(float)
                sma_30_series = close_series.rolling(window=30, min_periods=10).mean()

                history_points = []
                for idx, row in hist.iterrows():
                    close_val = _safe_float(row.get("Close"), 2)
                    if close_val is None:
                        continue
                    date_str = idx.strftime("%Y-%m-%d") if hasattr(idx, "strftime") else str(idx)[:10]
                    sma_val = _safe_float(sma_30_series.loc[idx], 2) if idx in sma_30_series.index else None
                    history_points.append(
                        PricePoint(
                            date=date_str,
                            open=_safe_float(row.get("Open"), 2),
                            high=_safe_float(row.get("High"), 2),
                            low=_safe_float(row.get("Low"), 2),
                            close=close_val,
                            volume=_safe_int(row.get("Volume")),
                            sma_30=sma_val,
                        )
                    )

                last_close = history_points[-1].close
                fast_price = _safe_float(fast_info.get("last_price"), 2)
                current_price = (
                    fh_price
                    or fast_price
                    or round(last_close, 2)
                    or _safe_float(info.get("currentPrice") or info.get("regularMarketPrice"), 2)
                )

                fast_prev_close = _safe_float(
                    fast_info.get("regular_market_previous_close") or fast_info.get("previous_close"),
                    2,
                )
                hist_prev_close = history_points[-2].close if len(history_points) >= 2 else None
                info_prev_close = _safe_float(
                    info.get("previousClose") or info.get("regularMarketPreviousClose"),
                    2,
                )
                if fh_price is not None and fh_prev is not None:
                    previous_close = fh_prev
                elif fast_price is not None and fast_prev_close is not None:
                    previous_close = fast_prev_close
                else:
                    previous_close = hist_prev_close or fast_prev_close or info_prev_close

                latest_volume = (
                    _safe_int(fast_info.get("last_volume"))
                    or history_points[-1].volume
                    or _safe_int(info.get("volume") or info.get("regularMarketVolume"))
                )

        change: float | None = None
        change_percent: float | None = None
        if previous_close is not None and previous_close > 0:
            change = round(current_price - previous_close, 2)
            change_percent = round((change / previous_close) * 100.0, 2)

        # Momentum metrics derived from the full 1Y close series.
        return_30d_percent: float | None = None
        distance_to_sma30_percent: float | None = None
        distance_to_sma50_percent: float | None = None
        distance_to_sma200_percent: float | None = None
        if len(close_series) >= 2:
            latest_hist_close = float(close_series.iloc[-1])
            if len(close_series) >= 22:
                base_30d = float(close_series.iloc[-22])
                if base_30d > 0:
                    return_30d_percent = round(((latest_hist_close - base_30d) / base_30d) * 100.0, 2)
            elif len(close_series) >= 10:
                base_start = float(close_series.iloc[0])
                if base_start > 0:
                    return_30d_percent = round(((latest_hist_close - base_start) / base_start) * 100.0, 2)

            if len(close_series) >= 30:
                sma30 = float(close_series.rolling(window=30).mean().iloc[-1])
                if sma30 > 0:
                    distance_to_sma30_percent = round(((latest_hist_close - sma30) / sma30) * 100.0, 2)
            if len(close_series) >= 50:
                sma50 = float(close_series.rolling(window=50).mean().iloc[-1])
                if sma50 > 0:
                    distance_to_sma50_percent = round(((latest_hist_close - sma50) / sma50) * 100.0, 2)
            if len(close_series) >= 200:
                sma200 = float(close_series.rolling(window=200).mean().iloc[-1])
                if sma200 > 0:
                    distance_to_sma200_percent = round(((latest_hist_close - sma200) / sma200) * 100.0, 2)

        raw_news = _safe_extract_news(ticker_obj, ticker)
        parsed_news = parse_news_items(raw_news, related_ticker=ticker)
        fh_news = finnhub_client.fetch_company_news(ticker) if finnhub_active else []
        combined_news = fh_news + parsed_news
        news_items = _dedupe_and_sort_news(enrich_news_with_sentiment(combined_news), limit=12)

        analyst_targets = _extract_analyst_targets(ticker_obj, info, current_price, ticker=ticker)
        rating_distribution = _extract_rating_distribution(ticker_obj, ticker=ticker)
        score = calculate_stock_score(
            analyst_targets=analyst_targets,
            rating_distribution=rating_distribution,
            news=news_items,
            return_30d_percent=return_30d_percent,
            distance_to_sma50_percent=distance_to_sma50_percent,
            distance_to_sma30_percent=distance_to_sma30_percent,
            current_price=current_price,
        )

        watchlist_meta = DEFAULT_WATCHLIST.get(ticker, {})
        name = str(
            info.get("shortName")
            or info.get("longName")
            or watchlist_meta.get("name")
            or ticker
        ).strip()
        currency = str(
            fast_info.get("currency")
            or info.get("currency")
            or watchlist_meta.get("currency")
            or ("EUR" if ticker.endswith(".DE") else "USD")
        ).upper()
        sector = info.get("sector") or watchlist_meta.get("sector")
        industry = info.get("industry")
        exchange = (
            fast_info.get("exchange")
            or info.get("exchange")
            or info.get("fullExchangeName")
        )
        market_status, market_status_label = compute_market_status(ticker, exchange=exchange)

        fifty_two_high = _safe_float(fast_info.get("year_high"), 2) or _safe_float(
            info.get("fiftyTwoWeekHigh"), 2
        )
        fifty_two_low = _safe_float(fast_info.get("year_low"), 2) or _safe_float(
            info.get("fiftyTwoWeekLow"), 2
        )
        if not close_series.empty:
            if fifty_two_high is None:
                fifty_two_high = _safe_float(close_series.max(), 2)
            if fifty_two_low is None:
                fifty_two_low = _safe_float(close_series.min(), 2)

        metrics = StockMetrics(
            market_cap=fallback_market_cap,
            pe_ratio=_safe_float(info.get("trailingPE"), 2),
            forward_pe=_safe_float(info.get("forwardPE"), 2),
            fifty_two_week_high=fifty_two_high,
            fifty_two_week_low=fifty_two_low,
            volume=latest_volume,
            average_volume=_safe_int(
                fast_info.get("three_month_average_volume")
                or fast_info.get("ten_day_average_volume")
                or info.get("averageVolume")
            ),
            return_30d_percent=return_30d_percent,
            distance_to_sma50_percent=distance_to_sma50_percent,
            distance_to_sma200_percent=distance_to_sma200_percent,
        )

        core_payload: dict[str, Any] = {
            "ticker": ticker,
            "name": name,
            "exchange": exchange,
            "currency": currency,
            "sector": sector,
            "industry": industry,
            "price": round(current_price, 2),
            "previous_close": previous_close,
            "change": change,
            "change_percent": change_percent,
            "history_1y": history_points,
            "metrics": metrics,
            "analyst_targets": analyst_targets,
            "rating_distribution": rating_distribution,
            "news": news_items,
            "score": score,
            "updated_at": datetime.now(timezone.utc).isoformat(),
            "market_status": market_status,
            "market_status_label": market_status_label,
        }
        # Cache 15 minutes when history is present; short TTL if history was temporarily empty.
        market_cache.set(
            cache_key,
            core_payload,
            ttl=STOCK_CORE_CACHE_TTL_SECONDS if history_points else 30,
        )
        return core_payload

    except (TickerNotFoundError, InvalidTickerError):
        raise
    except Exception as exc:
        stale = market_cache.get_stale(cache_key)
        if stale is not None:
            logger.warning("Nutze abgelaufenen Cache für %s nach Upstream-Fehler: %s", ticker, exc)
            return stale
        logger.exception("Fehler beim Abrufen von %s", ticker)
        raise UpstreamDataError(
            f"Marktdaten für '{ticker}' konnten vorübergehend nicht abgerufen werden."
        ) from exc


def _slice_history(history_1y: list[PricePoint], chart_range: ChartRange) -> list[PricePoint]:
    if chart_range == "1Y" or len(history_1y) <= 22:
        return history_1y

    days_back = 31 if chart_range == "1M" else 183
    cutoff = (datetime.now(timezone.utc) - timedelta(days=days_back)).strftime("%Y-%m-%d")
    sliced = [pt for pt in history_1y if pt.date >= cutoff]
    if len(sliced) >= 2:
        return sliced

    fallback_len = 22 if chart_range == "1M" else 126
    return history_1y[-fallback_len:]


def get_stock_detail(raw_ticker: str, chart_range: ChartRange = "6M") -> StockDetailResponse:
    ticker = validate_ticker(raw_ticker)
    core = _fetch_stock_core(ticker)
    status, status_label = compute_market_status(ticker, exchange=core.get("exchange"))
    return StockDetailResponse(
        ticker=core["ticker"],
        name=core["name"],
        exchange=core["exchange"],
        currency=core["currency"],
        sector=core["sector"],
        industry=core["industry"],
        price=core["price"],
        previous_close=core["previous_close"],
        change=core["change"],
        change_percent=core["change_percent"],
        range=chart_range,
        history=_slice_history(core["history_1y"], chart_range),
        metrics=core["metrics"],
        analyst_targets=core["analyst_targets"],
        rating_distribution=core["rating_distribution"],
        news=core["news"],
        score=core["score"],
        updated_at=core["updated_at"],
        market_status=core.get("market_status") or status,
        market_status_label=core.get("market_status_label") or status_label,
    )


def _fetch_single_index(cfg: dict[str, str]) -> IndexQuote:
    symbol = cfg["symbol"]
    status, status_label = compute_market_status(symbol, region=cfg["region"])
    try:
        ticker_obj = yf.Ticker(symbol)
        with _YF_INIT_LOCK:
            hist = _history_with_retry(ticker_obj, symbol, period="1mo", interval="1d", retries=1)
        fast_info = _safe_extract_fast_info(ticker_obj, symbol)
        fast_price = _safe_float(fast_info.get("last_price"))
        fast_prev = _safe_float(
            fast_info.get("regular_market_previous_close") or fast_info.get("previous_close")
        )

        closes = (
            hist["Close"].dropna().astype(float)
            if hist is not None and not hist.empty and "Close" in hist.columns
            else pd.Series(dtype=float)
        )
        if closes.empty:
            if fast_price is not None and fast_price > 0:
                prev = fast_prev if (fast_prev is not None and fast_prev > 0) else fast_price
                change = fast_price - prev
                change_pct = (change / prev * 100.0) if prev > 0 else 0.0
                return IndexQuote(
                    symbol=symbol,
                    name=cfg["name"],
                    region=cfg["region"],
                    price=round(fast_price, 2),
                    change=round(change, 2),
                    change_percent=round(change_pct, 2),
                    currency=cfg["currency"],
                    market_status=status,
                    market_status_label=status_label,
                )
            return IndexQuote(
                symbol=symbol,
                name=cfg["name"],
                region=cfg["region"],
                currency=cfg["currency"],
                market_status=status,
                market_status_label=status_label,
            )

        latest = fast_price if (fast_price is not None and fast_price > 0) else float(closes.iloc[-1])
        if fast_price is not None and fast_price > 0 and fast_prev is not None and fast_prev > 0:
            prev = fast_prev
        else:
            prev = float(closes.iloc[-2]) if len(closes) >= 2 else latest
        change = latest - prev
        change_pct = (change / prev * 100.0) if prev > 0 else 0.0
        sparkline = [round(float(val), 2) for val in closes.tail(15).tolist()]
        return IndexQuote(
            symbol=symbol,
            name=cfg["name"],
            region=cfg["region"],
            price=round(latest, 2),
            change=round(change, 2),
            change_percent=round(change_pct, 2),
            currency=cfg["currency"],
            sparkline=sparkline,
            market_status=status,
            market_status_label=status_label,
        )
    except Exception as exc:
        logger.warning("Index %s konnte nicht geladen werden: %s", symbol, exc)
        return IndexQuote(
            symbol=symbol,
            name=cfg["name"],
            region=cfg["region"],
            currency=cfg["currency"],
            market_status=status,
            market_status_label=status_label,
        )


def _extract_ticker_df(batch_df: pd.DataFrame, ticker: str, total_tickers: int) -> pd.DataFrame | None:
    if batch_df is None or batch_df.empty:
        return None
    if isinstance(batch_df.columns, pd.MultiIndex):
        lvl0 = set(batch_df.columns.get_level_values(0))
        lvl1 = set(batch_df.columns.get_level_values(1))
        if ticker in lvl0:
            return batch_df[ticker]
        if ticker in lvl1:
            return batch_df.xs(ticker, axis=1, level=1)
        return None
    if total_tickers == 1:
        return batch_df
    return None


def _fetch_watchlist_movers() -> tuple[list[MoverItem], list[MoverItem]]:
    symbols = list(DEFAULT_WATCHLIST.keys())
    try:
        batch_df = yf.download(
            tickers=symbols,
            period="5d",
            interval="1d",
            group_by="ticker",
            threads=False,
            progress=False,
            auto_adjust=False,
            timeout=25,
        )
    except Exception as exc:
        logger.warning("Batch-Download für Top Mover fehlgeschlagen: %s", exc)
        return [], []

    movers: list[MoverItem] = []
    for symbol in symbols:
        sub_df = _extract_ticker_df(batch_df, symbol, len(symbols))
        if sub_df is None or sub_df.empty or "Close" not in sub_df.columns:
            continue
        clean = sub_df.dropna(subset=["Close"])
        if len(clean) < 2:
            continue
        last_close = _safe_float(clean["Close"].iloc[-1])
        prev_close = _safe_float(clean["Close"].iloc[-2])
        if last_close is None or prev_close is None or prev_close <= 0:
            continue
        change = last_close - prev_close
        change_pct = (change / prev_close) * 100.0
        vol = _safe_int(clean["Volume"].iloc[-1]) if "Volume" in clean.columns else None
        meta = DEFAULT_WATCHLIST[symbol]
        status, _ = compute_market_status(symbol)
        movers.append(
            MoverItem(
                ticker=symbol,
                name=meta["name"],
                price=round(last_close, 2),
                change=round(change, 2),
                change_percent=round(change_pct, 2),
                currency=meta["currency"],
                volume=vol,
                sector=meta["sector"],
                market_status=status,
            )
        )

    if not movers:
        return [], []

    sorted_desc = sorted(movers, key=lambda m: m.change_percent, reverse=True)
    gainers_pool = [m for m in sorted_desc if m.change_percent >= 0]
    gainers = gainers_pool[:5] if gainers_pool else sorted_desc[:3]
    gainer_tickers = {m.ticker for m in gainers}

    sorted_asc = sorted(movers, key=lambda m: m.change_percent)
    losers = [m for m in sorted_asc if m.ticker not in gainer_tickers][:5]
    return gainers, losers


def _fetch_proxy_news(symbol: str) -> list[dict[str, Any]]:
    try:
        raw = _safe_extract_news(yf.Ticker(symbol), symbol)
        return parse_news_items(raw, related_ticker=None if symbol.startswith("^") else symbol)
    except Exception as exc:
        logger.debug("Markt-News für %s fehlgeschlagen: %s", symbol, exc)
        return []


def get_market_report() -> MarketReportResponse:
    cache_key = "market_report"
    cached = market_cache.get(cache_key)
    if cached is not None:
        return cached

    with _REPORT_BUILD_LOCK:
        cached = market_cache.get(cache_key)
        if cached is not None:
            return cached

        warnings_list: list[str] = []
        warning_keys: list[MarketWarningKey] = []
        try:
            index_results: dict[str, IndexQuote] = {}
            raw_news_collected: list[dict[str, Any]] = []

            # Fetch indices sequentially with a short pause to avoid Yahoo rate-limits and SQLite contention.
            for idx, cfg in enumerate(INDICES):
                index_results[cfg["symbol"]] = _fetch_single_index(cfg)
                if idx < len(INDICES) - 1:
                    time.sleep(0.1)

            with ThreadPoolExecutor(max_workers=2) as executor:
                news_futures = {
                    executor.submit(_fetch_proxy_news, sym): sym for sym in MARKET_NEWS_PROXIES
                }
                movers_future = executor.submit(_fetch_watchlist_movers)

                for future in as_completed(news_futures):
                    try:
                        raw_news_collected.extend(future.result())
                    except Exception as exc:
                        logger.debug("News-Future fehlgeschlagen: %s", exc)

                top_gainers, top_losers = movers_future.result()

            indices = []
            for cfg in INDICES:
                fallback_status, fallback_label = compute_market_status(
                    cfg["symbol"], region=cfg["region"]
                )
                indices.append(
                    index_results.get(
                        cfg["symbol"],
                        IndexQuote(
                            symbol=cfg["symbol"],
                            name=cfg["name"],
                            region=cfg["region"],
                            currency=cfg["currency"],
                            market_status=fallback_status,
                            market_status_label=fallback_label,
                        ),
                    )
                )

            if all(idx.price is None for idx in indices):
                warnings_list.append("Leitindizes konnten aktuell nicht abgerufen werden.")
                warning_keys.append("indices_unavailable")
            if not top_gainers and not top_losers:
                warnings_list.append("Watchlist-Bewegungen stehen vorübergehend nicht zur Verfügung.")
                warning_keys.append("movers_unavailable")

            news_items = _dedupe_and_sort_news(enrich_news_with_sentiment(raw_news_collected), limit=14)
            if not news_items:
                warnings_list.append("Aktuelle Markt-Schlagzeilen konnten nicht geladen werden.")
                warning_keys.append("news_unavailable")

            if all(idx.price is None for idx in indices) and not top_gainers and not news_items:
                stale = market_cache.get_stale(cache_key)
                if stale is not None:
                    return stale
                raise UpstreamDataError("Der Marktdaten-Anbieter liefert aktuell keine Daten.")

            report = generate_daily_report(
                indices=indices,
                top_gainers=top_gainers,
                top_losers=top_losers,
                news=news_items,
            )
            now_iso = datetime.now(timezone.utc).isoformat()
            response = MarketReportResponse(
                indices=indices,
                top_gainers=top_gainers,
                top_losers=top_losers,
                news=news_items,
                report=report,
                updated_at=now_iso,
                warnings=warnings_list,
                warning_keys=warning_keys,
            )
            market_cache.set(cache_key, response, ttl=REPORT_CACHE_TTL_SECONDS)
            return response

        except UpstreamDataError:
            raise
        except Exception as exc:
            stale = market_cache.get_stale(cache_key)
            if stale is not None:
                logger.warning("Nutze abgelaufenen Markt-Report nach Fehler: %s", exc)
                return stale
            logger.exception("Fehler beim Erstellen des Markt-Reports")
            raise UpstreamDataError("Markt-Report konnte vorübergehend nicht erstellt werden.") from exc


def _build_all_recommendations() -> tuple[list[RecommendationItem], str]:
    cache_key = "recommendations_all"
    cached = market_cache.get(cache_key)
    if cached is not None:
        return cached

    with _WATCHLIST_BUILD_LOCK:
        cached = market_cache.get(cache_key)
        if cached is not None:
            return cached

        tickers = list(DEFAULT_WATCHLIST.keys())
        items: list[RecommendationItem] = []

        def analyze_one(symbol: str) -> RecommendationItem | None:
            try:
                detail = get_stock_detail(symbol, chart_range="6M")
            except Exception as exc:
                logger.warning("Watchlist-Analyse für %s übersprungen: %s", symbol, exc)
                return None

            comp_map = {comp.key: comp.score for comp in detail.score.components}
            return RecommendationItem(
                ticker=detail.ticker,
                name=detail.name,
                sector=detail.sector,
                currency=detail.currency,
                price=detail.price,
                change_percent=detail.change_percent,
                score=detail.score.total_score,
                signal=detail.score.signal,
                analyst_score=comp_map.get("analyst"),
                analyst_upside_percent=detail.analyst_targets.upside_percent,
                target_mean=detail.analyst_targets.mean,
                sentiment_score=comp_map.get("sentiment"),
                momentum_score=comp_map.get("momentum"),
                return_30d_percent=detail.metrics.return_30d_percent,
                reason=detail.score.summary_reason,
                redistributed_weights=detail.score.redistributed_weights,
                missing_components=[comp.key for comp in detail.score.components if not comp.available],
                market_status=detail.market_status,
            )

        # Fetch watchlist sequentially with pacing to avoid Yahoo 401/429 bursts on cloud IPs.
        for idx, symbol in enumerate(tickers):
            was_cached = market_cache.get(f"stock_core:{symbol}") is not None
            result = analyze_one(symbol)
            if result is not None:
                items.append(result)
            if not was_cached and idx < len(tickers) - 1 and WATCHLIST_FETCH_PAUSE_SECONDS > 0:
                time.sleep(WATCHLIST_FETCH_PAUSE_SECONDS)

        if not items:
            stale = market_cache.get_stale(cache_key)
            if stale is not None:
                return stale
            raise UpstreamDataError("Die Watchlist-Empfehlungen konnten vorübergehend nicht berechnet werden.")

        items.sort(
            key=lambda item: (
                item.score,
                item.analyst_upside_percent if item.analyst_upside_percent is not None else -9999.0,
                item.ticker,
            ),
            reverse=True,
        )
        updated_at = datetime.now(timezone.utc).isoformat()
        payload = (items, updated_at)
        market_cache.set(cache_key, payload, ttl=RECOMMENDATIONS_CACHE_TTL_SECONDS)
        return payload


def get_recommendations(signal_filter: str | None = None) -> RecommendationsResponse:
    normalized_filter = normalize_signal_filter(signal_filter)
    all_items, updated_at = _build_all_recommendations()

    counts: dict[str, int] = {
        "Strong Buy": 0,
        "Watch": 0,
        "Hold": 0,
        "Avoid": 0,
    }
    for item in all_items:
        counts[item.signal] = counts.get(item.signal, 0) + 1

    filtered = (
        [item for item in all_items if item.signal == normalized_filter]
        if normalized_filter is not None
        else all_items
    )

    return RecommendationsResponse(
        items=filtered,
        total_count=len(all_items),
        applied_filter=normalized_filter,
        counts_by_signal=counts,
        updated_at=updated_at,
    )


# ---------------------------------------------------------------------------
# Google-News-Style News Hub & Detail Blogpost Service
# ---------------------------------------------------------------------------

_NEWS_HUB_PROXIES: dict[NewsArticleCategory, tuple[str, ...]] = {
    "markets": ("^GSPC", "^GDAXI", "^IXIC", "^STOXX50E"),
    "companies": ("AAPL", "NVDA", "MSFT", "SAP.DE", "TSLA", "RHM.DE"),
    "politics": ("EURUSD=X", "TLT", "GC=F", "CL=F"),
}

_POLITICS_KEYWORDS: tuple[str, ...] = (
    "fed",
    "ecb",
    "ezb",
    "boj",
    "central bank",
    "notenbank",
    "interest rate",
    "rate hike",
    "rate cut",
    "zins",
    "inflation",
    "cpi",
    "tariff",
    "zoll",
    "zölle",
    "trade war",
    "sanction",
    "government",
    "regierung",
    "congress",
    "senate",
    "white house",
    "trump",
    "election",
    "wahl",
    "policy",
    "fiscal",
    "debt",
    "treasury",
    "bond yield",
    "anleihe",
    "geopolit",
    "war",
    "oil",
    "opec",
    "gdp",
    "bip",
    "unemployment",
    "jobs report",
    "economy",
    "wirtschaft",
    "recession",
    "rezession",
    "currency",
    "dollar",
    "euro",
)

_MARKET_KEYWORDS: tuple[str, ...] = (
    "s&p 500",
    "nasdaq",
    "dow jones",
    "dax",
    "stoxx",
    "wall street",
    "stock market",
    "stocks",
    "markets",
    "indices",
    "index",
    "futures",
    "rally",
    "selloff",
    "volatility",
    "vix",
    "etf",
    "retirement",
    "investors",
    "börse",
    "aktienmarkt",
    "leitindex",
)


def _extract_thumbnail_url(entry: dict[str, Any], content: dict[str, Any] | None) -> str | None:
    thumb = content.get("thumbnail") if isinstance(content, dict) else entry.get("thumbnail")
    if not isinstance(thumb, dict):
        return None

    resolutions = thumb.get("resolutions")
    if isinstance(resolutions, list):
        candidates: list[tuple[int, str]] = []
        for res in resolutions:
            if not isinstance(res, dict):
                continue
            safe_url = sanitize_image_url(res.get("url"))
            if not safe_url:
                continue
            width = _safe_int(res.get("width")) or 0
            # Prefer crisp mid-to-large editorial thumbnails (400–1400 px wide).
            score = abs(width - 960) if 400 <= width <= 1600 else 10_000 + abs(width - 960)
            candidates.append((score, safe_url))
        if candidates:
            candidates.sort(key=lambda pair: pair[0])
            return candidates[0][1]

    original = thumb.get("originalUrl")
    return sanitize_image_url(original) if isinstance(original, str) else None


def _extract_related_tickers(
    entry: dict[str, Any],
    content: dict[str, Any] | None,
    fallback_ticker: str | None = None,
) -> list[str]:
    raw_symbols: list[str] = []
    if isinstance(content, dict):
        finance = content.get("finance")
        if isinstance(finance, dict):
            stock_tickers = finance.get("stockTickers")
            if isinstance(stock_tickers, list):
                for obj in stock_tickers:
                    if isinstance(obj, dict) and obj.get("symbol"):
                        raw_symbols.append(str(obj["symbol"]))
    legacy_tickers = entry.get("relatedTickers")
    if isinstance(legacy_tickers, list):
        raw_symbols.extend(str(sym) for sym in legacy_tickers if sym)

    if fallback_ticker and not fallback_ticker.startswith("^") and "=" not in fallback_ticker:
        raw_symbols.append(fallback_ticker)

    valid: list[str] = []
    for sym in raw_symbols:
        try:
            cleaned = validate_ticker_symbol(sym)
        except ValueError:
            continue
        if cleaned.startswith("^") or "=" in cleaned:
            continue
        if cleaned not in valid:
            valid.append(cleaned)
        if len(valid) >= 5:
            break
    return valid


def _make_article_id(title: str, original_url: str) -> str:
    ascii_slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")[:44].strip("-")
    if len(ascii_slug) < 3:
        ascii_slug = "news"
    digest = hashlib.sha256(f"{title.strip().lower()}|{original_url.strip()}".encode("utf-8")).hexdigest()[:8]
    return f"{ascii_slug}-{digest}"


def _classify_news_category(
    title: str,
    summary: str,
    default_bucket: NewsArticleCategory,
    related_tickers: list[str],
) -> NewsArticleCategory:
    haystack = f"{title} {summary}".lower()
    if any(kw in haystack for kw in _POLITICS_KEYWORDS):
        return "politics"
    if default_bucket == "companies" and related_tickers:
        return "companies"
    if any(kw in haystack for kw in _MARKET_KEYWORDS):
        return "markets"
    if related_tickers and default_bucket != "politics":
        return "companies"
    return default_bucket


def _fetch_hub_proxy(symbol: str, default_bucket: NewsArticleCategory) -> list[tuple[NewsArticleItem, list[str]]]:
    raw_news = _safe_extract_news(yf.Ticker(symbol), symbol)
    if not raw_news:
        return []

    items: list[tuple[NewsArticleItem, list[str]]] = []
    for entry in raw_news:
        if not isinstance(entry, dict):
            continue
        content = entry.get("content") if isinstance(entry.get("content"), dict) else None

        if content is not None:
            title = sanitize_text(content.get("title"), max_length=240)
            raw_summary = content.get("summary") or content.get("description") or ""
            summary = sanitize_text(raw_summary, max_length=420)
            provider = content.get("provider")
            raw_source = provider.get("displayName") if isinstance(provider, dict) else provider
            source = sanitize_text(raw_source, max_length=120) or "Yahoo Finance"
            canonical = content.get("canonicalUrl")
            click_through = content.get("clickThroughUrl")
            raw_link = ""
            if isinstance(canonical, dict) and canonical.get("url"):
                raw_link = str(canonical["url"])
            elif isinstance(click_through, dict) and click_through.get("url"):
                raw_link = str(click_through["url"])
            elif content.get("url"):
                raw_link = str(content["url"])
            original_url = sanitize_external_url(raw_link)
            published_at = _parse_iso_timestamp(content.get("pubDate") or content.get("displayTime"))
        else:
            title = sanitize_text(entry.get("title"), max_length=240)
            summary = sanitize_text(entry.get("summary") or "", max_length=420)
            source = sanitize_text(entry.get("publisher"), max_length=120) or "Yahoo Finance"
            original_url = sanitize_external_url(str(entry.get("link") or ""))
            published_at = _parse_iso_timestamp(entry.get("providerPublishTime"))

        if not title:
            continue
        if not summary:
            summary = f"Aktueller Bericht von {source}: {title}"

        image_url = _extract_thumbnail_url(entry, content)
        related_tickers = _extract_related_tickers(entry, content, fallback_ticker=symbol)
        category = _classify_news_category(title, summary, default_bucket, related_tickers)
        sentiment_score, sentiment_label, keywords = score_headline_sentiment(f"{title} {summary}")
        article_id = _make_article_id(title, original_url)
        topics = classify_topics(title, summary)

        article = NewsArticleItem(
            id=article_id,
            title=title,
            summary=summary,
            source=source,
            published_at=published_at,
            category=category,
            category_label=CATEGORY_LABELS_DE.get(category, "Märkte"),
            image_url=image_url,
            original_url=original_url,
            url=original_url,
            language="en",
            topics=topics,
            related_tickers=related_tickers,
            sentiment_score=sentiment_score,
            sentiment_label=sentiment_label,
            sentiment=sentiment_label,
        )
        items.append((article, keywords))
    return items


def _fetch_yfinance_hub_supplement() -> list[tuple[NewsArticleItem, list[str]]]:
    tasks: list[tuple[str, NewsArticleCategory]] = []
    for bucket, symbols in _NEWS_HUB_PROXIES.items():
        for sym in symbols:
            tasks.append((sym, bucket))

    collected: list[tuple[NewsArticleItem, list[str]]] = []
    with ThreadPoolExecutor(max_workers=4) as executor:
        futures = [
            executor.submit(_fetch_hub_proxy, sym, bucket)
            for sym, bucket in tasks
        ]
        for future in as_completed(futures):
            try:
                collected.extend(future.result())
            except Exception as exc:
                logger.debug("News-Hub-Future fehlgeschlagen: %s", exc)
    return collected


def _load_news_hub_articles() -> tuple[list[NewsArticleItem], str]:
    cache_key = "news_hub_articles"
    cached = market_cache.get(cache_key)
    if cached is not None:
        return cached

    curated, updated_at = load_aggregated_news()
    if len(curated) >= 12:
        return curated, updated_at

    # Fallback supplement from yfinance proxy tickers if RSS feeds returned very few items.
    try:
        supplement = _fetch_yfinance_hub_supplement()
        if supplement:
            market_cache.set(cache_key, ([], updated_at), ttl=0)
            curated, updated_at = load_aggregated_news(extra_items=supplement)
    except Exception as exc:
        logger.debug("yfinance News-Supplement übersprungen: %s", exc)

    if not curated:
        stale = market_cache.get_stale(cache_key)
        if stale is not None:
            return stale
    return curated, updated_at


def get_news_hub(
    category: NewsCategory = "all",
    topics: list[NewsTopic] | None = None,
    languages: list[NewsLanguage] | None = None,
    limit: int = 60,
) -> NewsHubResponse:
    all_articles, updated_at = _load_news_hub_articles()

    counts_by_category: dict[str, int] = {
        "all": len(all_articles),
        "markets": 0,
        "companies": 0,
        "politics": 0,
    }
    counts_by_language: dict[str, int] = {lang: 0 for lang in ALLOWED_LANGUAGES}
    counts_by_topic: dict[str, int] = {topic: 0 for topic in ALLOWED_TOPICS}
    sources_set: set[str] = set()

    for article in all_articles:
        counts_by_category[article.category] = counts_by_category.get(article.category, 0) + 1
        counts_by_language[article.language] = counts_by_language.get(article.language, 0) + 1
        for topic in article.topics:
            counts_by_topic[topic] = counts_by_topic.get(topic, 0) + 1
        if article.source:
            sources_set.add(article.source)

    filtered = all_articles
    if category != "all":
        filtered = [article for article in filtered if article.category == category]
    if languages:
        lang_set = set(languages)
        filtered = [article for article in filtered if article.language in lang_set]
    if topics:
        topic_set = set(topics)
        filtered = [
            article
            for article in filtered
            if any(topic in topic_set for topic in article.topics)
        ]

    filtered_count = len(filtered)
    safe_limit = max(1, min(300, limit))
    applied_languages: list[NewsLanguage] = list(languages) if languages else list(ALLOWED_LANGUAGES)
    applied_topics: list[NewsTopic] = list(topics) if topics else []

    return NewsHubResponse(
        items=filtered[:safe_limit],
        total_count=len(all_articles),
        filtered_count=filtered_count,
        applied_category=category,
        applied_topics=applied_topics,
        applied_languages=applied_languages,
        counts_by_category=counts_by_category,
        counts_by_language=counts_by_language,
        counts_by_topic=counts_by_topic,
        active_sources=sorted(sources_set),
        updated_at=updated_at,
    )


def get_news_detail(article_id: str) -> NewsDetailResponse:
    detail_key = f"news_detail:{article_id}"
    cached_detail = news_article_cache.get(detail_key)
    if cached_detail is not None:
        return cached_detail

    article_entry = news_article_cache.get(f"news_article:{article_id}")
    if article_entry is None:
        # Warm cache once in case the backend started cold and user opened a deep link.
        _load_news_hub_articles()
        article_entry = news_article_cache.get(f"news_article:{article_id}")

    if article_entry is None:
        raise NewsNotFoundError(f"Nachrichtenartikel '{article_id}' nicht gefunden.")

    article, keywords = article_entry
    detail = build_news_detail(article, keywords)
    news_article_cache.set(detail_key, detail, ttl=1800)
    return detail

