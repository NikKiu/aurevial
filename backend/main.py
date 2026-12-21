import asyncio
from datetime import datetime, timezone
import logging
import os

from dotenv import load_dotenv
from fastapi import FastAPI, Path, Query, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from core.security import (
    NEWS_ID_PATTERN,
    RateLimitMiddleware,
    SecurityHeadersMiddleware,
    SecuritySettings,
    SlidingWindowRateLimiter,
    TICKER_PATTERN,
    load_security_settings,
)
from models.schemas import (
    ChartRange,
    HealthResponse,
    MarketReportResponse,
    NewsCategoryFilterEnum,
    NewsDetailResponse,
    NewsHubResponse,
    RecommendationsResponse,
    SignalFilterEnum,
    StockDetailResponse,
    SymbolSearchResult,
)
from services.cache import market_cache
from services.market_data import (
    InvalidTickerError,
    NewsNotFoundError,
    TickerNotFoundError,
    UpstreamDataError,
    get_market_report,
    get_news_detail,
    get_news_hub,
    get_recommendations,
    get_stock_detail,
)
from services.symbol_search import search_symbols

load_dotenv()

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("stocks_api")


def create_app(
    security_settings: SecuritySettings | None = None,
    rate_limiter: SlidingWindowRateLimiter | None = None,
) -> FastAPI:
    settings = security_settings or load_security_settings()
    limiter = rate_limiter or SlidingWindowRateLimiter(
        max_requests=settings.rate_limit_requests,
        window_seconds=settings.rate_limit_window_seconds,
    )

    api_app = FastAPI(
        title="MarketPulse Aktien- & Marktanalyse API",
        description="REST-API für Live-Marktdaten, Tages-Reports, Sentiment-Analysen und automatisierte Aktien-Scores.",
        version="1.0.0",
        docs_url=None if settings.is_production else "/docs",
        redoc_url=None if settings.is_production else "/redoc",
        openapi_url=None if settings.is_production else "/openapi.json",
    )

    api_app.state.security_settings = settings
    api_app.state.rate_limiter = limiter

    # Middleware order (LIFO): last added is outermost.
    # CORSMiddleware must be outermost so 429/error responses still carry CORS headers.
    api_app.add_middleware(
        RateLimitMiddleware,
        limiter=limiter,
        trust_proxy_headers=settings.trust_proxy_headers,
    )
    api_app.add_middleware(SecurityHeadersMiddleware)
    api_app.add_middleware(
        CORSMiddleware,
        allow_origins=["*"] if settings.allow_all_origins else settings.allowed_origins,
        allow_credentials=False,
        allow_methods=["GET", "OPTIONS"],
        allow_headers=["Accept", "Content-Type"],
        max_age=600,
    )

    async def _run_with_timeout(func, *args):
        try:
            return await asyncio.wait_for(
                run_in_threadpool(func, *args),
                timeout=settings.api_request_timeout_seconds,
            )
        except asyncio.TimeoutError as exc:
            logger.warning("Upstream-Zeitüberschreitung für %s", getattr(func, "__name__", "task"))
            raise UpstreamDataError("Zeitüberschreitung beim Abrufen der Marktdaten.") from exc

    @api_app.exception_handler(RequestValidationError)
    async def validation_error_handler(_request: Request, exc: RequestValidationError) -> JSONResponse:
        if settings.is_production:
            return JSONResponse(
                status_code=422,
                content={"detail": "Ungültige Eingabeparameter."},
            )
        fields = [
            ".".join(str(part) for part in err.get("loc", ()))
            for err in exc.errors()
        ]
        return JSONResponse(
            status_code=422,
            content={
                "detail": "Ungültige Eingabeparameter.",
                "fields": fields,
            },
        )

    @api_app.exception_handler(InvalidTickerError)
    async def invalid_ticker_handler(_request: Request, exc: InvalidTickerError) -> JSONResponse:
        return JSONResponse(status_code=400, content={"detail": str(exc)})

    @api_app.exception_handler(TickerNotFoundError)
    async def ticker_not_found_handler(_request: Request, _exc: TickerNotFoundError) -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content={"detail": "Für das angegebene Symbol wurden keine Kursdaten gefunden."},
        )

    @api_app.exception_handler(NewsNotFoundError)
    async def news_not_found_handler(_request: Request, _exc: NewsNotFoundError) -> JSONResponse:
        return JSONResponse(
            status_code=404,
            content={"detail": "Der angeforderte Nachrichtenartikel wurde nicht gefunden."},
        )

    @api_app.exception_handler(ValueError)
    async def value_error_handler(_request: Request, exc: ValueError) -> JSONResponse:
        logger.warning("Ungültiger Anfrageparameter: %s", exc)
        detail = (
            "Ungültige Anfrageparameter."
            if settings.is_production
            else str(exc)
        )
        return JSONResponse(status_code=400, content={"detail": detail})

    @api_app.exception_handler(UpstreamDataError)
    async def upstream_error_handler(_request: Request, exc: UpstreamDataError) -> JSONResponse:
        logger.warning("Upstream-Fehler: %s", exc)
        detail = (
            "Marktdaten konnten vorübergehend nicht abgerufen werden."
            if settings.is_production
            else str(exc)
        )
        return JSONResponse(status_code=503, content={"detail": detail})

    @api_app.exception_handler(Exception)
    async def generic_exception_handler(_request: Request, _exc: Exception) -> JSONResponse:
        logger.exception("Unerwarteter Serverfehler.")
        return JSONResponse(
            status_code=500,
            content={"detail": "Interner Serverfehler beim Verarbeiten der Anfrage."},
        )

    @api_app.get("/", tags=["System"])
    async def root() -> dict[str, str]:
        payload: dict[str, str] = {
            "service": "MarketPulse Aktien- & Marktanalyse API",
            "health": "/health",
        }
        if not settings.is_production:
            payload["docs"] = "/docs"
        return payload

    @api_app.get("/health", response_model=HealthResponse, tags=["System"])
    async def health() -> HealthResponse:
        return HealthResponse(
            status="ok",
            service="stocks-and-news-api",
            timestamp=datetime.now(timezone.utc).isoformat(),
            cache_ttl_seconds=market_cache.default_ttl,
            cache_entries=market_cache.size(),
        )

    @api_app.get("/api/market-report", response_model=MarketReportResponse, tags=["Market"])
    async def market_report_endpoint() -> MarketReportResponse:
        return await _run_with_timeout(get_market_report)

    @api_app.get("/api/stock/{ticker}", response_model=StockDetailResponse, tags=["Stocks"])
    async def stock_detail_endpoint(
        ticker: str = Path(
            ...,
            min_length=1,
            max_length=15,
            pattern=TICKER_PATTERN,
            description="Ticker-Symbol (z. B. AAPL, SAP.DE, ^GDAXI)",
        ),
        range: ChartRange = Query(default="6M", description="Chart-Zeitraum: 1M, 6M oder 1Y"),
        period: ChartRange | None = Query(
            default=None,
            description="Optionaler Alias für range (1M, 6M oder 1Y)",
        ),
    ) -> StockDetailResponse:
        effective_range: ChartRange = period or range
        return await _run_with_timeout(get_stock_detail, ticker, effective_range)

    @api_app.get("/api/recommendations", response_model=RecommendationsResponse, tags=["Recommendations"])
    async def recommendations_endpoint(
        signal: SignalFilterEnum | None = Query(
            default=None,
            description="Optionaler Filter: Strong Buy, Watch, Hold oder Avoid",
        ),
    ) -> RecommendationsResponse:
        filter_value = signal.value if signal is not None else None
        return await _run_with_timeout(get_recommendations, filter_value)

    @api_app.get("/api/news", response_model=NewsHubResponse, tags=["News"])
    async def news_hub_endpoint(
        category: NewsCategoryFilterEnum = Query(
            default=NewsCategoryFilterEnum.ALL,
            description="Kategorie-Filter: all, markets, companies oder politics",
        ),
        topics: str | None = Query(
            default=None,
            max_length=200,
            description="Kommagetrennte Themen-Slugs (z. B. macro,tech_ai,crypto)",
        ),
        languages: str | None = Query(
            default=None,
            max_length=40,
            description="Kommagetrennte Sprachen: de, en, ru",
        ),
        limit: int = Query(
            default=60,
            ge=1,
            le=120,
            description="Maximale Anzahl zurückgegebener Artikel (1–120)",
        ),
    ) -> NewsHubResponse:
        from services.news_aggregator import ALLOWED_LANGUAGES, ALLOWED_TOPICS

        parsed_topics: list[str] | None = None
        if topics is not None and topics.strip():
            raw_topics = [part.strip().lower() for part in topics.split(",") if part.strip()]
            invalid_topics = [t for t in raw_topics if t not in ALLOWED_TOPICS]
            if invalid_topics:
                raise ValueError(f"Ungültige Themen: {', '.join(invalid_topics)}")
            # Preserve order while deduplicating.
            parsed_topics = list(dict.fromkeys(raw_topics))

        parsed_languages: list[str] | None = None
        if languages is not None and languages.strip():
            raw_langs = [part.strip().lower() for part in languages.split(",") if part.strip()]
            invalid_langs = [lang for lang in raw_langs if lang not in ALLOWED_LANGUAGES]
            if invalid_langs:
                raise ValueError(f"Ungültige Sprachen: {', '.join(invalid_langs)}")
            parsed_languages = list(dict.fromkeys(raw_langs))

        if parsed_topics is None and parsed_languages is None and limit == 60:
            return await _run_with_timeout(get_news_hub, category.value)
        return await _run_with_timeout(
            get_news_hub,
            category.value,
            parsed_topics,
            parsed_languages,
            limit,
        )

    @api_app.get("/api/news/{article_id}", response_model=NewsDetailResponse, tags=["News"])
    async def news_detail_endpoint(
        article_id: str = Path(
            ...,
            min_length=3,
            max_length=96,
            pattern=NEWS_ID_PATTERN,
            description="Artikel-ID aus /api/news",
        ),
    ) -> NewsDetailResponse:
        return await _run_with_timeout(get_news_detail, article_id)

    @api_app.get("/api/search", response_model=list[SymbolSearchResult], tags=["Stocks"])
    async def symbol_search_endpoint(
        q: str = Query(default="", max_length=60, description="Firmenname oder Ticker-Symbol"),
    ) -> list[SymbolSearchResult]:
        return await search_symbols(q)

    return api_app


app = create_app()
