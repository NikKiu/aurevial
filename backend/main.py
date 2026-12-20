from datetime import datetime, timezone
import logging
import os

from dotenv import load_dotenv
from fastapi import FastAPI, Query, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from models.schemas import (
    ChartRange,
    HealthResponse,
    MarketReportResponse,
    RecommendationsResponse,
    StockDetailResponse,
)
from services.cache import market_cache
from services.market_data import (
    InvalidTickerError,
    TickerNotFoundError,
    UpstreamDataError,
    get_market_report,
    get_recommendations,
    get_stock_detail,
)

load_dotenv()

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("stocks_api")


def _parse_allowed_origins() -> list[str]:
    raw = os.getenv("ALLOWED_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000")
    origins = [item.strip().rstrip("/") for item in raw.split(",") if item.strip()]
    return origins or ["http://localhost:3000"]


ALLOWED_ORIGINS = _parse_allowed_origins()
ALLOW_ALL_ORIGINS = "*" in ALLOWED_ORIGINS

app = FastAPI(
    title="MarketPulse Aktien- & Marktanalyse API",
    description="REST-API für Live-Marktdaten, Tages-Reports, Sentiment-Analysen und automatisierte Aktien-Scores.",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"] if ALLOW_ALL_ORIGINS else ALLOWED_ORIGINS,
    allow_credentials=not ALLOW_ALL_ORIGINS,
    allow_methods=["GET", "OPTIONS"],
    allow_headers=["*"],
)


@app.exception_handler(InvalidTickerError)
async def invalid_ticker_handler(_request: Request, exc: InvalidTickerError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.exception_handler(TickerNotFoundError)
async def ticker_not_found_handler(_request: Request, exc: TickerNotFoundError) -> JSONResponse:
    return JSONResponse(status_code=404, content={"detail": str(exc)})


@app.exception_handler(ValueError)
async def value_error_handler(_request: Request, exc: ValueError) -> JSONResponse:
    return JSONResponse(status_code=400, content={"detail": str(exc)})


@app.exception_handler(UpstreamDataError)
async def upstream_error_handler(_request: Request, exc: UpstreamDataError) -> JSONResponse:
    return JSONResponse(status_code=503, content={"detail": str(exc)})


@app.exception_handler(Exception)
async def generic_exception_handler(_request: Request, exc: Exception) -> JSONResponse:
    logger.exception("Unerwarteter Serverfehler: %s", exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "Interner Serverfehler beim Verarbeiten der Anfrage."},
    )


@app.get("/", tags=["System"])
async def root() -> dict[str, str]:
    return {
        "service": "MarketPulse Aktien- & Marktanalyse API",
        "docs": "/docs",
        "health": "/health",
    }


@app.get("/health", response_model=HealthResponse, tags=["System"])
async def health() -> HealthResponse:
    return HealthResponse(
        status="ok",
        service="stocks-and-news-api",
        timestamp=datetime.now(timezone.utc).isoformat(),
        cache_ttl_seconds=market_cache.default_ttl,
        cache_entries=market_cache.size(),
    )


@app.get("/api/market-report", response_model=MarketReportResponse, tags=["Market"])
async def market_report_endpoint() -> MarketReportResponse:
    return await run_in_threadpool(get_market_report)


@app.get("/api/stock/{ticker}", response_model=StockDetailResponse, tags=["Stocks"])
async def stock_detail_endpoint(
    ticker: str,
    range: ChartRange = Query(default="6M", description="Chart-Zeitraum: 1M, 6M oder 1Y"),
) -> StockDetailResponse:
    return await run_in_threadpool(get_stock_detail, ticker, range)


@app.get("/api/recommendations", response_model=RecommendationsResponse, tags=["Recommendations"])
async def recommendations_endpoint(
    signal: str | None = Query(
        default=None,
        description="Optionaler Filter: Strong Buy, Watch, Hold oder Avoid",
    ),
) -> RecommendationsResponse:
    return await run_in_threadpool(get_recommendations, signal)
