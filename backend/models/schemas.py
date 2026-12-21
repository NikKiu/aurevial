from enum import Enum
from typing import Literal

from pydantic import BaseModel, Field

SignalCategory = Literal["Strong Buy", "Watch", "Hold", "Avoid"]
SentimentLabel = Literal["positive", "neutral", "negative"]
ChartRange = Literal["1M", "6M", "1Y"]
MarketMood = Literal["bullish", "neutral", "bearish"]
MarketStatus = Literal["open", "closed"]
MarketWarningKey = Literal["indices_unavailable", "movers_unavailable", "news_unavailable"]
ScoreComponentKey = Literal["analyst", "sentiment", "momentum"]
NewsCategory = Literal["all", "markets", "companies", "politics"]
NewsArticleCategory = Literal["markets", "companies", "politics"]
NewsLanguage = Literal["de", "en", "ru"]
NewsTopic = Literal[
    "macro",
    "equities",
    "tech_ai",
    "crypto",
    "energy_commodities",
    "dach_eu",
    "us_markets",
    "geopolitics",
]


class SignalFilterEnum(str, Enum):
    STRONG_BUY = "Strong Buy"
    WATCH = "Watch"
    HOLD = "Hold"
    AVOID = "Avoid"


class NewsCategoryFilterEnum(str, Enum):
    ALL = "all"
    MARKETS = "markets"
    COMPANIES = "companies"
    POLITICS = "politics"


class HealthResponse(BaseModel):
    status: Literal["ok"] = "ok"
    service: str = "stocks-and-news-api"
    timestamp: str
    cache_ttl_seconds: int
    cache_entries: int


class IndexQuote(BaseModel):
    symbol: str
    name: str
    region: str
    price: float | None = None
    change: float | None = None
    change_percent: float | None = None
    currency: str
    sparkline: list[float] = Field(default_factory=list)
    market_status: MarketStatus | None = None
    market_status_label: str | None = None


class MoverItem(BaseModel):
    ticker: str
    name: str
    price: float
    change: float
    change_percent: float
    currency: str
    volume: int | None = None
    sector: str | None = None
    market_status: MarketStatus | None = None


class NewsItem(BaseModel):
    title: str
    publisher: str
    link: str
    published_at: str | None = None
    related_ticker: str | None = None
    sentiment_score: float
    sentiment_label: SentimentLabel
    matched_keywords: list[str] = Field(default_factory=list)


class DailyReportSection(BaseModel):
    heading: str
    content: str


class DailyMarketReport(BaseModel):
    headline: str
    market_mood: MarketMood
    mood_label: str
    summary: str
    highlights: list[str]
    sections: list[DailyReportSection]
    generated_at: str


class MarketReportResponse(BaseModel):
    indices: list[IndexQuote]
    top_gainers: list[MoverItem]
    top_losers: list[MoverItem]
    news: list[NewsItem]
    report: DailyMarketReport
    updated_at: str
    warnings: list[str] = Field(default_factory=list)
    warning_keys: list[MarketWarningKey] = Field(default_factory=list)


class PricePoint(BaseModel):
    date: str
    open: float | None = None
    high: float | None = None
    low: float | None = None
    close: float
    volume: int | None = None
    sma_30: float | None = None


class AnalystTargets(BaseModel):
    current_price: float | None = None
    low: float | None = None
    mean: float | None = None
    median: float | None = None
    high: float | None = None
    upside_percent: float | None = None
    analyst_count: int | None = None
    recommendation_key: str | None = None


class RatingDistribution(BaseModel):
    strong_buy: int = 0
    buy: int = 0
    hold: int = 0
    sell: int = 0
    strong_sell: int = 0
    total: int = 0


class ScoreComponent(BaseModel):
    key: ScoreComponentKey
    name: str
    score: float | None = None
    base_weight: float
    effective_weight: float
    available: bool
    detail: str
    detail_data: dict[str, float | int | str | None] = Field(default_factory=dict)


class ScoreBreakdown(BaseModel):
    total_score: int
    signal: SignalCategory
    components: list[ScoreComponent]
    summary_reason: str
    data_completeness: float
    redistributed_weights: bool
    missing_components: list[ScoreComponentKey] = Field(default_factory=list)
    analyst_upside_percent: float | None = None
    return_30d_percent: float | None = None


class StockMetrics(BaseModel):
    market_cap: float | None = None
    pe_ratio: float | None = None
    forward_pe: float | None = None
    fifty_two_week_high: float | None = None
    fifty_two_week_low: float | None = None
    volume: int | None = None
    average_volume: int | None = None
    return_30d_percent: float | None = None
    distance_to_sma50_percent: float | None = None
    distance_to_sma200_percent: float | None = None


class SymbolSearchResult(BaseModel):
    symbol: str
    name: str
    exchange: str
    type: str


class StockDetailResponse(BaseModel):
    ticker: str
    name: str
    exchange: str | None = None
    currency: str
    sector: str | None = None
    industry: str | None = None
    price: float
    previous_close: float | None = None
    change: float | None = None
    change_percent: float | None = None
    range: ChartRange
    history: list[PricePoint]
    metrics: StockMetrics
    analyst_targets: AnalystTargets
    rating_distribution: RatingDistribution
    news: list[NewsItem]
    score: ScoreBreakdown
    updated_at: str
    market_status: MarketStatus | None = None
    market_status_label: str | None = None


class RecommendationItem(BaseModel):
    ticker: str
    name: str
    sector: str | None = None
    currency: str
    price: float
    change_percent: float | None = None
    score: int
    signal: SignalCategory
    analyst_score: float | None = None
    analyst_upside_percent: float | None = None
    target_mean: float | None = None
    sentiment_score: float | None = None
    momentum_score: float | None = None
    return_30d_percent: float | None = None
    reason: str
    redistributed_weights: bool = False
    missing_components: list[ScoreComponentKey] = Field(default_factory=list)
    market_status: MarketStatus | None = None


class RecommendationsResponse(BaseModel):
    items: list[RecommendationItem]
    total_count: int
    applied_filter: str | None = None
    counts_by_signal: dict[str, int]
    updated_at: str


class NewsArticleItem(BaseModel):
    id: str
    title: str
    summary: str
    source: str
    published_at: str | None = None
    category: NewsArticleCategory
    category_label: str
    image_url: str | None = None
    original_url: str
    url: str = ""
    language: NewsLanguage = "en"
    topics: list[NewsTopic] = Field(default_factory=list)
    related_tickers: list[str] = Field(default_factory=list)
    sentiment_score: float
    sentiment_label: SentimentLabel
    sentiment: SentimentLabel | None = None


class NewsHubResponse(BaseModel):
    items: list[NewsArticleItem]
    total_count: int
    filtered_count: int = 0
    applied_category: NewsCategory
    applied_topics: list[NewsTopic] = Field(default_factory=list)
    applied_languages: list[NewsLanguage] = Field(default_factory=list)
    counts_by_category: dict[str, int]
    counts_by_language: dict[str, int] = Field(default_factory=dict)
    counts_by_topic: dict[str, int] = Field(default_factory=dict)
    active_sources: list[str] = Field(default_factory=list)
    updated_at: str


class NewsDetailSection(BaseModel):
    heading: str
    content: str


class NewsDetailResponse(BaseModel):
    id: str
    title: str
    summary: str
    source: str
    published_at: str | None = None
    category: NewsArticleCategory
    category_label: str
    image_url: str | None = None
    original_url: str
    language: NewsLanguage = "en"
    topics: list[NewsTopic] = Field(default_factory=list)
    related_tickers: list[str] = Field(default_factory=list)
    sentiment_score: float
    sentiment_label: SentimentLabel
    matched_keywords: list[str] = Field(default_factory=list)
    reading_time_minutes: int
    key_takeaways: list[str]
    sections: list[NewsDetailSection]
    updated_at: str
