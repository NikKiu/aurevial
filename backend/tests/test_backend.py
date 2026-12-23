from unittest.mock import patch

import pandas as pd
from fastapi.testclient import TestClient

from core.security import (
    SecuritySettings,
    SlidingWindowRateLimiter,
    load_security_settings,
    sanitize_external_url,
    sanitize_image_url,
)
from main import app, create_app
from models.schemas import (
    AnalystTargets,
    DailyMarketReport,
    DailyReportSection,
    IndexQuote,
    MarketReportResponse,
    MoverItem,
    NewsArticleItem,
    NewsHubResponse,
    PricePoint,
    RatingDistribution,
    RecommendationItem,
    RecommendationsResponse,
    ScoreBreakdown,
    ScoreComponent,
    StockDetailResponse,
    StockMetrics,
)
from services.analyzer import (
    calculate_stock_score,
    classify_signal,
    enrich_news_with_sentiment,
    score_headline_sentiment,
)
from services.cache import TTLCache, market_cache
from services.market_data import (
    InvalidTickerError,
    NewsNotFoundError,
    RECOMMENDATIONS_CACHE_TTL_SECONDS,
    REPORT_CACHE_TTL_SECONDS,
    TickerNotFoundError,
    WATCHLIST_FETCH_PAUSE_SECONDS,
    _build_all_recommendations,
    get_stock_detail,
    normalize_signal_filter,
    parse_news_items,
    validate_ticker,
)
from services.news_editorial import build_news_detail
from services.report_generator import generate_daily_report


def _sample_market_report() -> MarketReportResponse:
    return MarketReportResponse(
        indices=[
            IndexQuote(
                symbol="^GDAXI",
                name="DAX",
                region="DE",
                price=20100.0,
                change=50.0,
                change_percent=0.25,
                currency="EUR",
            )
        ],
        top_gainers=[
            MoverItem(
                ticker="AAPL",
                name="Apple Inc.",
                price=225.0,
                change=3.0,
                change_percent=1.35,
                currency="USD",
            )
        ],
        top_losers=[
            MoverItem(
                ticker="IFX.DE",
                name="Infineon",
                price=33.0,
                change=-0.4,
                change_percent=-1.2,
                currency="EUR",
            )
        ],
        news=[],
        report=DailyMarketReport(
            headline="Test-Report",
            market_mood="neutral",
            mood_label="Abwartend",
            summary="Zusammenfassung",
            highlights=["Punkt 1"],
            sections=[DailyReportSection(heading="Leitindizes", content="Inhalt")],
            generated_at="2026-12-20T12:00:00+00:00",
        ),
        updated_at="2026-12-20T12:00:00+00:00",
    )


def test_signal_thresholds() -> None:
    assert classify_signal(100) == "Strong Buy"
    assert classify_signal(75) == "Strong Buy"
    assert classify_signal(74) == "Watch"
    assert classify_signal(60) == "Watch"
    assert classify_signal(59) == "Hold"
    assert classify_signal(40) == "Hold"
    assert classify_signal(39) == "Avoid"
    assert classify_signal(0) == "Avoid"


def test_headline_sentiment_en_and_de() -> None:
    pos_score, pos_label, pos_kw = score_headline_sentiment(
        "NVIDIA beats estimates with record revenue and raises guidance"
    )
    assert pos_label == "positive"
    assert pos_score > 75
    assert pos_kw

    de_neg_score, de_neg_label, de_neg_kw = score_headline_sentiment(
        "Gewinnwarnung belastet Aktie nach deutlichem Einbruch und Klage"
    )
    assert de_neg_label == "negative"
    assert de_neg_score < 35
    assert de_neg_kw

    neu_score, neu_label, _ = score_headline_sentiment(
        "Unternehmen veröffentlicht Termin für Hauptversammlung"
    )
    assert neu_label == "neutral"
    assert 42 < neu_score < 58


def test_scoring_full_weights_and_strong_buy() -> None:
    news = enrich_news_with_sentiment(
        [
            {
                "title": "Company beats estimates and raises guidance",
                "publisher": "Reuters",
                "link": "https://a.example",
            },
            {
                "title": "Strong growth and buyback optimism lift shares",
                "publisher": "Bloomberg",
                "link": "https://b.example",
            },
        ]
    )
    score = calculate_stock_score(
        analyst_targets=AnalystTargets(
            current_price=100.0,
            low=110.0,
            mean=130.0,
            median=128.0,
            high=150.0,
            upside_percent=30.0,
        ),
        rating_distribution=RatingDistribution(
            strong_buy=15, buy=10, hold=2, sell=0, strong_sell=0, total=27
        ),
        news=news,
        return_30d_percent=12.0,
        distance_to_sma50_percent=8.0,
        current_price=100.0,
    )
    assert score.signal == "Strong Buy"
    assert score.total_score >= 75
    assert score.redistributed_weights is False
    assert score.data_completeness == 1.0
    weights = {c.key: c.base_weight for c in score.components}
    assert weights == {"analyst": 0.45, "sentiment": 0.30, "momentum": 0.25}


def test_scoring_redistributes_when_analyst_missing() -> None:
    news = enrich_news_with_sentiment(
        [{"title": "Solid growth and profit rally", "publisher": "CNBC", "link": "https://c.example"}]
    )
    score = calculate_stock_score(
        analyst_targets=AnalystTargets(current_price=50.0),
        rating_distribution=RatingDistribution(),
        news=news,
        return_30d_percent=10.0,
        distance_to_sma50_percent=5.0,
        current_price=50.0,
    )
    assert score.redistributed_weights is True
    assert score.data_completeness == 0.55
    comp_map = {c.key: c for c in score.components}
    assert comp_map["analyst"].available is False
    assert comp_map["analyst"].score is None
    assert comp_map["analyst"].effective_weight == 0.0
    assert abs(comp_map["sentiment"].effective_weight - (0.30 / 0.55)) < 0.001
    assert abs(comp_map["momentum"].effective_weight - (0.25 / 0.55)) < 0.001
    assert "umverteilt" in score.summary_reason.lower()


def test_scoring_handles_all_missing_data() -> None:
    score = calculate_stock_score(
        analyst_targets=AnalystTargets(),
        rating_distribution=RatingDistribution(),
        news=[],
        return_30d_percent=None,
        distance_to_sma50_percent=None,
    )
    assert score.total_score == 50
    assert score.signal == "Hold"
    assert score.data_completeness == 0.0
    assert score.redistributed_weights is True


def test_parse_news_items_supports_new_and_legacy_schemas_and_blocks_bad_urls() -> None:
    raw = [
        {
            "id": "1",
            "content": {
                "title": "SAP raises guidance after cloud surge",
                "provider": {"displayName": "Handelsblatt"},
                "canonicalUrl": {"url": "https://example.com/sap"},
                "pubDate": "2026-12-20T10:00:00Z",
            },
        },
        {
            "title": "Legacy headline gains momentum",
            "publisher": "Reuters",
            "link": "javascript:alert(1)",
            "providerPublishTime": 1766224800,
        },
        {
            "title": "Data URI attempt",
            "publisher": "Test",
            "link": "data:text/html,<script>alert(1)</script>",
            "providerPublishTime": 1766224800,
        },
        {"content": {"title": ""}},
    ]
    parsed = parse_news_items(raw, related_ticker="SAP.DE")
    assert len(parsed) == 3
    assert parsed[0]["link"] == "https://example.com/sap"
    assert parsed[1]["link"] == ""
    assert parsed[2]["link"] == ""


def test_sanitize_external_url_allowlist() -> None:
    assert sanitize_external_url("https://finance.yahoo.com/news/test") == "https://finance.yahoo.com/news/test"
    assert sanitize_external_url("http://example.com/article") == "http://example.com/article"
    assert sanitize_external_url("javascript:alert(1)") == ""
    assert sanitize_external_url("JavaScript:void(0)") == ""
    assert sanitize_external_url("data:text/html,<script>") == ""
    assert sanitize_external_url("vbscript:msgbox(1)") == ""
    assert sanitize_external_url("http:alert(1)") == ""
    assert sanitize_external_url("//evil.example/a") == ""
    assert sanitize_external_url("https://example.com/\r\nX-Injected: 1") == ""
    assert sanitize_external_url("https://user:pass@example.com/secret") == ""


def test_report_generator_with_data_and_empty() -> None:
    indices = [
        IndexQuote(symbol="^GDAXI", name="DAX", region="DE", price=20500.0, change=150.0, change_percent=0.74, currency="EUR"),
        IndexQuote(symbol="^GSPC", name="S&P 500", region="US", price=6100.0, change=45.0, change_percent=0.74, currency="USD"),
        IndexQuote(symbol="^IXIC", name="NASDAQ Composite", region="US", price=20200.0, change=210.0, change_percent=1.05, currency="USD"),
    ]
    gainers = [MoverItem(ticker="NVDA", name="NVIDIA Corp.", price=140.0, change=5.2, change_percent=3.86, currency="USD")]
    losers = [MoverItem(ticker="TSLA", name="Tesla Inc.", price=230.0, change=-4.0, change_percent=-1.71, currency="USD")]
    news = enrich_news_with_sentiment(
        [{"title": "Markets rally on strong growth and record revenue", "publisher": "FT", "link": "https://ft.example"}]
    )

    report = generate_daily_report(indices, gainers, losers, news)
    assert report.market_mood == "bullish"
    assert len(report.sections) == 3
    assert len(report.highlights) >= 3
    assert "DAX" in report.summary

    empty_report = generate_daily_report([], [], [], [])
    assert empty_report.market_mood == "neutral"
    assert len(empty_report.sections) == 3


def test_validate_ticker_and_signal_filter() -> None:
    assert validate_ticker("  sap.de ") == "SAP.DE"
    assert validate_ticker("^gdaxi") == "^GDAXI"
    assert normalize_signal_filter("strong_buy") == "Strong Buy"
    assert normalize_signal_filter("Strong Buy") == "Strong Buy"
    assert normalize_signal_filter("alle") is None
    assert normalize_signal_filter(None) is None

    for bad_ticker in ("", "../etc/passwd", "..", ".AAPL", "AAPL;rm", "BAD$$$", "A" * 16):
        try:
            validate_ticker(bad_ticker)
            raise AssertionError(f"Expected InvalidTickerError for {bad_ticker!r}")
        except InvalidTickerError:
            pass


def test_cache_bounds_and_max_stale_age() -> None:
    cache = TTLCache(default_ttl=10, max_entries=16, max_stale_age=0)
    for idx in range(25):
        cache.set(f"k-{idx}", idx, ttl=10)
    assert cache.size() <= 16


def test_api_endpoints_headers_and_cors() -> None:
    client = TestClient(app)

    res_health = client.get("/health", headers={"Origin": "http://localhost:3000"})
    assert res_health.status_code == 200
    assert res_health.json()["status"] == "ok"
    assert res_health.headers.get("access-control-allow-origin") == "http://localhost:3000"
    assert res_health.headers.get("access-control-allow-credentials") is None
    assert res_health.headers.get("x-content-type-options") == "nosniff"
    assert res_health.headers.get("x-frame-options") == "DENY"
    assert res_health.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
    assert res_health.headers.get("cache-control") == "no-store"

    # Foreign origin must not receive Access-Control-Allow-Origin.
    res_evil = client.get("/health", headers={"Origin": "https://evil.example"})
    assert res_evil.headers.get("access-control-allow-origin") is None

    sample_market = _sample_market_report()
    sample_stock = StockDetailResponse(
        ticker="AAPL",
        name="Apple Inc.",
        exchange="NMS",
        currency="USD",
        sector="Technology",
        industry="Consumer Electronics",
        price=225.0,
        previous_close=222.0,
        change=3.0,
        change_percent=1.35,
        range="1M",
        history=[PricePoint(date="2026-12-19", close=225.0)],
        metrics=StockMetrics(return_30d_percent=4.2),
        analyst_targets=AnalystTargets(
            current_price=225.0, low=190.0, mean=250.0, high=280.0, upside_percent=11.11
        ),
        rating_distribution=RatingDistribution(
            strong_buy=10, buy=15, hold=5, sell=1, strong_sell=0, total=31
        ),
        news=[],
        score=ScoreBreakdown(
            total_score=76,
            signal="Strong Buy",
            components=[
                ScoreComponent(
                    key="analyst",
                    name="Analysten-Upside & Konsens",
                    score=76.0,
                    base_weight=0.45,
                    effective_weight=1.0,
                    available=True,
                    detail="Test",
                )
            ],
            summary_reason="Testgrund.",
            data_completeness=0.45,
            redistributed_weights=True,
        ),
        updated_at="2026-12-20T12:00:00+00:00",
    )
    sample_recs = RecommendationsResponse(
        items=[
            RecommendationItem(
                ticker="AAPL",
                name="Apple Inc.",
                currency="USD",
                price=225.0,
                score=78,
                signal="Strong Buy",
                analyst_upside_percent=11.1,
                reason="Test",
            )
        ],
        total_count=1,
        applied_filter="Strong Buy",
        counts_by_signal={"Strong Buy": 1, "Watch": 0, "Hold": 0, "Avoid": 0},
        updated_at="2026-12-20T12:00:00+00:00",
    )

    with patch("main.get_market_report", return_value=sample_market):
        r = client.get("/api/market-report")
        assert r.status_code == 200
        assert r.json()["indices"][0]["symbol"] == "^GDAXI"
        assert r.headers.get("cache-control") == "public, max-age=60, stale-while-revalidate=240"
        assert r.headers.get("x-ratelimit-limit") is not None

    with patch("main.get_stock_detail", return_value=sample_stock) as mock_stock:
        r = client.get("/api/stock/AAPL?range=1M")
        assert r.status_code == 200
        assert r.json()["ticker"] == "AAPL"
        mock_stock.assert_called_once_with("AAPL", "1M")

    # Strict FastAPI Path & Query validation rejects malicious/invalid inputs.
    assert client.get("/api/stock/BAD$$$").status_code == 422
    assert client.get("/api/stock/AAPL;rm").status_code == 422
    assert client.get("/api/stock/..").status_code in (404, 422)
    assert client.get("/api/stock/../etc/passwd").status_code in (404, 422)
    assert client.get(f"/api/stock/{'A' * 20}").status_code == 422
    assert client.get("/api/stock/AAPL?range=5Y").status_code == 422
    assert client.get("/api/stock/AAPL?period=5Y").status_code == 422

    # Ticker not found
    with patch("main.get_stock_detail", side_effect=TickerNotFoundError("Nicht gefunden")):
        r_404 = client.get("/api/stock/UNKNOWN")
        assert r_404.status_code == 404

    with patch("main.get_recommendations", return_value=sample_recs) as mock_rec:
        r_rec = client.get("/api/recommendations?signal=Strong%20Buy")
        assert r_rec.status_code == 200
        assert r_rec.json()["items"][0]["signal"] == "Strong Buy"
        mock_rec.assert_called_once_with("Strong Buy")

    r_rec_bad = client.get("/api/recommendations?signal=DROP%20TABLE")
    assert r_rec_bad.status_code == 422


def test_rate_limiter_enforces_429_and_exempts_health() -> None:
    settings = SecuritySettings(
        environment="development",
        is_production=False,
        allowed_origins=["http://localhost:3000"],
        allow_all_origins=False,
        rate_limit_requests=3,
        rate_limit_window_seconds=60,
        trust_proxy_headers=True,
        api_request_timeout_seconds=10.0,
    )
    limited_app = create_app(
        security_settings=settings,
        rate_limiter=SlidingWindowRateLimiter(max_requests=3, window_seconds=60),
    )
    client = TestClient(limited_app)

    with patch("main.get_market_report", return_value=_sample_market_report()):
        for _ in range(3):
            res = client.get("/api/market-report", headers={"Origin": "http://localhost:3000"})
            assert res.status_code == 200

        blocked = client.get("/api/market-report", headers={"Origin": "http://localhost:3000"})
        assert blocked.status_code == 429
        assert blocked.headers.get("retry-after") is not None
        assert blocked.headers.get("access-control-allow-origin") == "http://localhost:3000"
        assert blocked.headers.get("cache-control") == "no-store"

    # /health stays available even when /api/* limit is exhausted.
    assert client.get("/health").status_code == 200


def test_rate_limiter_ignores_spoofed_leading_forwarded_for_hops() -> None:
    settings = SecuritySettings(
        environment="development",
        is_production=False,
        allowed_origins=["http://localhost:3000"],
        allow_all_origins=False,
        rate_limit_requests=2,
        rate_limit_window_seconds=60,
        trust_proxy_headers=True,
        api_request_timeout_seconds=10.0,
    )
    limited_app = create_app(
        security_settings=settings,
        rate_limiter=SlidingWindowRateLimiter(max_requests=2, window_seconds=60),
    )
    client = TestClient(limited_app)

    with patch("main.get_market_report", return_value=_sample_market_report()):
        statuses = [
            client.get(
                "/api/market-report",
                headers={"X-Forwarded-For": f"10.0.0.{i}, 203.0.113.7"},
            ).status_code
            for i in range(4)
        ]

    # Rotating the spoofed first hop must not reset the bucket of the proxy-appended client IP.
    assert statuses == [200, 200, 429, 429]


def test_production_mode_disables_docs_and_ignores_wildcard_cors(monkeypatch) -> None:
    monkeypatch.setenv("ENVIRONMENT", "production")
    monkeypatch.setenv("ALLOWED_ORIGINS", "*,https://app.example.com/")
    settings = load_security_settings()
    assert settings.is_production is True
    assert settings.allow_all_origins is False
    assert settings.allowed_origins == ["https://app.example.com"]

    prod_app = create_app(security_settings=settings)
    client = TestClient(prod_app, raise_server_exceptions=False)

    assert client.get("/docs").status_code == 404
    assert client.get("/redoc").status_code == 404
    assert client.get("/openapi.json").status_code == 404
    assert "docs" not in client.get("/").json()

    # Production 422 must not leak internal Pydantic error location details.
    r_val = client.get("/api/stock/BAD$$$")
    assert r_val.status_code == 422
    assert r_val.json() == {"detail": "Ungültige Eingabeparameter."}

    # Production 500 must not leak exception strings or stack traces.
    with patch("main.get_market_report", side_effect=RuntimeError("secret internal db password")):
        r_500 = client.get("/api/market-report")
        assert r_500.status_code == 500
        assert "secret" not in r_500.text
        assert r_500.json() == {"detail": "Interner Serverfehler beim Verarbeiten der Anfrage."}

    # Default production CORS origin (when ALLOWED_ORIGINS is unset) points to Vercel without slash.
    monkeypatch.delenv("ALLOWED_ORIGINS", raising=False)
    default_prod_settings = load_security_settings()
    assert default_prod_settings.allowed_origins == ["https://full-stack-stocks-and-news.vercel.app"]

    # Trailing slash on ALLOWED_ORIGINS is normalized away.
    monkeypatch.setenv("ALLOWED_ORIGINS", "https://full-stack-stocks-and-news.vercel.app/")
    normalized_settings = load_security_settings()
    assert normalized_settings.allowed_origins == ["https://full-stack-stocks-and-news.vercel.app"]


def test_sanitize_image_url_https_only() -> None:
    assert sanitize_image_url("https://s.yimg.com/image.jpg") == "https://s.yimg.com/image.jpg"
    assert sanitize_image_url("http://insecure.example/image.jpg") is None
    assert sanitize_image_url("javascript:alert(1)") is None
    assert sanitize_image_url("data:image/svg+xml,<svg></svg>") is None
    assert sanitize_image_url("https://user:pass@example.com/a.png") is None
    assert sanitize_image_url(None) is None


def test_news_hub_and_detail_endpoints() -> None:
    client = TestClient(app)

    article = NewsArticleItem(
        id="ecb-rate-decision-12ab34cd",
        title="ECB signals steady rates amid cooling inflation",
        summary="The European Central Bank kept rates unchanged and pointed to lower inflation risks.",
        source="Reuters",
        published_at="2026-12-20T12:00:00+00:00",
        category="politics",
        category_label="Politik & Wirtschaft",
        image_url="https://s.yimg.com/sample.jpg",
        original_url="https://finance.yahoo.com/news/ecb-sample",
        related_tickers=["SAP.DE", "ALV.DE"],
        sentiment_score=61.0,
        sentiment_label="positive",
    )
    sample_hub = NewsHubResponse(
        items=[article],
        total_count=1,
        applied_category="politics",
        counts_by_category={"all": 1, "markets": 0, "companies": 0, "politics": 1},
        updated_at="2026-12-20T12:00:00+00:00",
    )
    sample_detail = build_news_detail(article, ["steady", "cooling"])

    with patch("main.get_news_hub", return_value=sample_hub) as mock_hub:
        r = client.get("/api/news?category=politics")
        assert r.status_code == 200
        assert r.json()["items"][0]["id"] == article.id
        mock_hub.assert_called_once_with("politics")

    # Invalid category must return 422.
    assert client.get("/api/news?category=invalid").status_code == 422

    with patch("main.get_news_detail", return_value=sample_detail) as mock_detail:
        r_det = client.get(f"/api/news/{article.id}")
        assert r_det.status_code == 200
        assert len(r_det.json()["sections"]) == 4
        assert r_det.json()["related_tickers"] == ["SAP.DE", "ALV.DE"]
        mock_detail.assert_called_once_with(article.id)

    # Unknown article returns 404.
    with patch("main.get_news_detail", side_effect=NewsNotFoundError("not found")):
        assert client.get("/api/news/missing-article-1234").status_code == 404

    # Invalid / malicious article IDs rejected.
    assert client.get("/api/news/BAD_ID!").status_code == 422
    assert client.get("/api/news/../../etc/passwd").status_code in (404, 422)


def test_stock_detail_survives_yfinance_401_crumb_errors() -> None:
    err_401 = RuntimeError(
        'HTTP Error 401: {"finance":{"error":{"code":"Unauthorized","description":"Invalid Crumb"}}}'
    )
    dates = pd.date_range("2026-11-01", periods=35, freq="D", tz="UTC")
    closes = [190.0 + (20.0 * i / 34.0) for i in range(35)]
    fake_hist = pd.DataFrame(
        {
            "Open": closes,
            "High": [c + 1.0 for c in closes],
            "Low": [c - 1.0 for c in closes],
            "Close": closes,
            "Volume": [40_000_000] * 35,
        },
        index=dates,
    )

    class FakeTicker:
        def history(self, **_kwargs):
            return fake_hist

        @property
        def fast_info(self):
            return {
                "last_price": 212.5,
                "previous_close": 208.0,
                "currency": "USD",
                "exchange": "NMS",
                "market_cap": 3_100_000_000_000,
                "year_high": 225.0,
                "year_low": 165.0,
                "last_volume": 45_000_000,
                "three_month_average_volume": 50_000_000,
            }

        @property
        def info(self):
            raise err_401

        @property
        def analyst_price_targets(self):
            raise err_401

        @property
        def recommendations_summary(self):
            raise err_401

        @property
        def recommendations(self):
            raise err_401

        @property
        def news(self):
            raise err_401

    market_cache.clear()
    try:
        with patch("services.market_data.yf.Ticker", return_value=FakeTicker()):
            detail = get_stock_detail("AAPL", chart_range="6M")
    finally:
        market_cache.clear()

    assert detail.price == 212.5
    assert detail.previous_close == 208.0
    assert detail.currency == "USD"
    assert detail.exchange == "NMS"
    assert detail.metrics.market_cap == 3_100_000_000_000
    assert detail.metrics.fifty_two_week_high == 225.0
    assert detail.metrics.fifty_two_week_low == 165.0
    assert detail.metrics.average_volume == 50_000_000
    assert detail.analyst_targets.mean is None
    assert detail.score.redistributed_weights is True
    assert detail.score.total_score > 0
    assert detail.name == "Apple Inc."


def test_market_report_and_recommendations_use_15min_ttl_and_pacing() -> None:
    assert REPORT_CACHE_TTL_SECONDS == 900
    assert RECOMMENDATIONS_CACHE_TTL_SECONDS == 900

    def fake_detail(ticker: str, chart_range: str = "6M") -> StockDetailResponse:
        return StockDetailResponse(
            ticker=ticker,
            name=f"{ticker} Corp",
            exchange="NMS",
            currency="USD",
            sector="Technology",
            industry=None,
            price=100.0,
            previous_close=98.0,
            change=2.0,
            change_percent=2.04,
            range=chart_range,  # type: ignore[arg-type]
            history=[PricePoint(date="2026-12-19", close=100.0)],
            metrics=StockMetrics(return_30d_percent=5.0),
            analyst_targets=AnalystTargets(current_price=100.0),
            rating_distribution=RatingDistribution(),
            news=[],
            score=ScoreBreakdown(
                total_score=65,
                signal="Watch",
                components=[
                    ScoreComponent(
                        key="momentum",
                        name="Kurs-Momentum",
                        score=65.0,
                        base_weight=0.25,
                        effective_weight=1.0,
                        available=True,
                        detail="Test",
                    )
                ],
                summary_reason="Test",
                data_completeness=0.25,
                redistributed_weights=True,
            ),
            updated_at="2026-12-20T12:00:00+00:00",
        )

    market_cache.clear()
    try:
        with (
            patch(
                "services.market_data.DEFAULT_WATCHLIST",
                {
                    "AAPL": {"name": "Apple Inc.", "sector": "Technology", "currency": "USD"},
                    "MSFT": {"name": "Microsoft Corp.", "sector": "Technology", "currency": "USD"},
                },
            ),
            patch("services.market_data.get_stock_detail", side_effect=fake_detail),
            patch("services.market_data.time.sleep") as mock_sleep,
            patch.object(market_cache, "set", wraps=market_cache.set) as mock_set,
        ):
            items, _updated_at = _build_all_recommendations()
    finally:
        market_cache.clear()

    assert len(items) == 2
    mock_sleep.assert_called_once_with(WATCHLIST_FETCH_PAUSE_SECONDS)
    mock_set.assert_any_call(
        "recommendations_all",
        (items, _updated_at),
        ttl=900,
    )


def test_finnhub_fallback_supplies_quote_targets_ratings_and_news_when_yfinance_fails(
    monkeypatch,
) -> None:
    monkeypatch.setenv("FINNHUB_API_KEY", "test-secret-key")
    err_401 = RuntimeError(
        'HTTP Error 401: {"finance":{"error":{"code":"Unauthorized","description":"Invalid Crumb"}}}'
    )

    class BrokenTicker:
        def history(self, **_kwargs):
            return pd.DataFrame()

        @property
        def fast_info(self):
            raise err_401

        @property
        def info(self):
            raise err_401

        @property
        def analyst_price_targets(self):
            raise err_401

        @property
        def recommendations_summary(self):
            raise err_401

        @property
        def recommendations(self):
            raise err_401

        @property
        def news(self):
            raise err_401

    market_cache.clear()
    try:
        with (
            patch("services.market_data.yf.Ticker", return_value=BrokenTicker()),
            patch("services.market_data._fetch_chart_fallback", return_value=pd.DataFrame()),
            patch(
                "services.finnhub_client.fetch_quote",
                return_value={
                    "current_price": 235.5,
                    "previous_close": 230.0,
                    "change": 5.5,
                    "change_percent": 2.39,
                    "high": 236.0,
                    "low": 229.5,
                    "open": 231.0,
                    "timestamp": "2026-12-19T20:00:00+00:00",
                },
            ),
            patch(
                "services.finnhub_client.fetch_price_target",
                return_value={"low": 210.0, "mean": 265.0, "median": 262.0, "high": 300.0},
            ),
            patch(
                "services.finnhub_client.fetch_recommendation_trends",
                return_value={
                    "strong_buy": 12,
                    "buy": 10,
                    "hold": 6,
                    "sell": 2,
                    "strong_sell": 0,
                    "total": 30,
                },
            ),
            patch(
                "services.finnhub_client.fetch_company_news",
                return_value=[
                    {
                        "title": "Apple beats estimates with strong services growth",
                        "publisher": "Reuters",
                        "link": "https://example.com/apple-news",
                        "published_at": "2026-12-20T12:00:00+00:00",
                        "related_ticker": "AAPL",
                    }
                ],
            ),
        ):
            detail = get_stock_detail("AAPL", chart_range="6M")
    finally:
        market_cache.clear()

    assert detail.price == 235.5
    assert detail.previous_close == 230.0
    assert detail.analyst_targets.mean == 265.0
    assert detail.rating_distribution.total == 30
    assert len(detail.news) == 1
    assert detail.score.redistributed_weights is True
    assert detail.market_status in ("open", "closed")
    assert detail.market_status_label in ("Markt offen", "Geschlossen")
    assert "test-secret-key" not in detail.model_dump_json()


def test_finnhub_uses_header_and_skips_when_unset(monkeypatch) -> None:
    from services import finnhub_client

    monkeypatch.delenv("FINNHUB_API_KEY", raising=False)
    assert finnhub_client.is_finnhub_configured() is False
    with patch("services.finnhub_client.requests.get") as mock_get:
        assert finnhub_client.fetch_quote("AAPL") is None
        mock_get.assert_not_called()

    monkeypatch.setenv("FINNHUB_API_KEY", "header-only-token")
    assert finnhub_client.is_finnhub_configured() is True

    class DummyResp:
        status_code = 200

        def json(self):
            return {"c": 150.0, "pc": 148.0, "d": 2.0, "dp": 1.35, "t": 1766224800}

    with patch("services.finnhub_client.requests.get", return_value=DummyResp()) as mock_get:
        quote = finnhub_client.fetch_quote("AAPL")
        assert quote is not None
        assert quote["current_price"] == 150.0
        args, kwargs = mock_get.call_args
        assert "header-only-token" not in args[0]
        assert "token" not in kwargs.get("params", {})
        assert kwargs["headers"]["X-Finnhub-Token"] == "header-only-token"


def test_russian_headline_sentiment() -> None:
    pos_score, pos_label, pos_kw = score_headline_sentiment(
        "Прибыль Сбербанка достигла рекорда, акции выросли"
    )
    assert pos_label == "positive"
    assert pos_score > 65
    assert pos_kw

    neg_score, neg_label, neg_kw = score_headline_sentiment(
        "Обвал рынка на фоне новых санкций и риска рецессии"
    )
    assert neg_label == "negative"
    assert neg_score < 35
    assert neg_kw


def test_rss_and_atom_parsing_multilang_and_safety() -> None:
    import re
    from core.security import NEWS_ID_PATTERN
    from services.news_aggregator import RssFeedSource, parse_rss_or_atom

    id_re = re.compile(NEWS_ID_PATTERN)

    ru_rss = """<?xml version="1.0" encoding="UTF-8"?>
    <!DOCTYPE rss [<!ENTITY xxe "bad">]>
    <rss version="2.0" xmlns:media="http://search.yahoo.com/mrss/">
      <channel>
        <item>
          <title>ЦБ РФ сохранил ключевую ставку &amp; прогноз инфляции</title>
          <description><![CDATA[<p>Решение регулятора поддержало рубль и облигации.</p>]]></description>
          <link>https://www.rbc.ru/economics/test-article?utm_source=rss</link>
          <pubDate>Sun, 20 Dec 2026 10:00:00 GMT</pubDate>
          <media:thumbnail url="https://s.rbc.ru/thumb.jpg" />
        </item>
        <item>
          <title>Evil link test</title>
          <link>javascript:alert(1)</link>
          <pubDate>Sun, 20 Dec 2026 09:00:00 GMT</pubDate>
        </item>
      </channel>
    </rss>""".encode("utf-8")

    ru_source = RssFeedSource(
        key="test_ru",
        name="РБК",
        url="https://example.com/rss",
        language="ru",
        default_topics=("macro",),
        default_category="politics",
    )
    ru_items = parse_rss_or_atom(ru_rss, ru_source)
    assert len(ru_items) == 2
    first, _ = ru_items[0]
    assert first.language == "ru"
    assert id_re.match(first.id)
    assert "<p>" not in first.summary
    assert first.image_url == "https://s.rbc.ru/thumb.jpg"
    assert "macro" in first.topics
    assert ru_items[1][0].original_url == ""

    en_atom = """<?xml version="1.0" encoding="UTF-8"?>
    <feed xmlns="http://www.w3.org/2005/Atom">
      <entry>
        <title>NVIDIA AI chip demand beats Wall Street estimates</title>
        <summary>Semiconductor growth lifts Nasdaq tech shares higher.</summary>
        <link rel="alternate" href="https://example.com/nvda-ai" />
        <published>2026-12-20T11:30:00Z</published>
      </entry>
    </feed>""".encode("utf-8")
    en_source = RssFeedSource(
        key="test_en",
        name="Test EN",
        url="https://example.com/atom",
        language="en",
        default_topics=("us_markets",),
        default_category="markets",
    )
    en_items = parse_rss_or_atom(en_atom, en_source)
    assert len(en_items) == 1
    assert "tech_ai" in en_items[0][0].topics
    assert "NVDA" in en_items[0][0].related_tickers
    assert en_items[0][0].sentiment_label == "positive"


def test_news_deduplication_and_error_isolation(monkeypatch) -> None:
    import asyncio
    from services import news_aggregator
    from services.cache import news_article_cache

    a1 = news_aggregator.build_article_record(
        title="ECB holds interest rates steady in Frankfurt meeting",
        summary="Inflation stays muted across the eurozone.",
        source="FAZ",
        url="https://example.com/ecb?utm_source=rss&utm_medium=feed",
        published_at="2026-12-20T12:00:00+00:00",
        language="de",
        default_topics=("macro", "dach_eu"),
    )
    a2 = news_aggregator.build_article_record(
        title="ECB holds rates steady in Frankfurt",
        summary="Duplicate coverage from another feed.",
        source="Handelsblatt",
        url="https://example.com/ecb?ref=home",
        published_at="2026-12-20T11:55:00+00:00",
        language="de",
        default_topics=("macro",),
    )
    a3 = news_aggregator.build_article_record(
        title="Bitcoin surges past key resistance level amid ETF inflows",
        summary="Crypto markets rally sharply.",
        source="CoinDesk",
        url="https://example.com/btc",
        published_at="2026-12-20T11:50:00+00:00",
        language="en",
        default_topics=("crypto",),
    )
    assert a1 is not None and a2 is not None and a3 is not None
    deduped = news_aggregator.dedupe_articles([a1, a2, a3])
    assert len(deduped) == 2

    # Ensure error isolation when some feeds raise exceptions and optional API keys are unset.
    monkeypatch.delenv("FINNHUB_API_KEY", raising=False)
    monkeypatch.delenv("GNEWS_API_KEY", raising=False)
    monkeypatch.delenv("NEWSDATA_API_KEY", raising=False)
    news_article_cache.clear()

    async def fake_fetch_rss(_client, source):
        if source.language == "en":
            raise RuntimeError("Simulated feed timeout")
        if source.language == "ru":
            return [a3]
        return [a1]

    with (
        patch.object(news_aggregator, "_fetch_rss_source", side_effect=fake_fetch_rss),
        patch.object(news_aggregator, "RSS_FEED_SOURCES", news_aggregator.RSS_FEED_SOURCES[:3]),
    ):
        results = asyncio.run(news_aggregator.fetch_aggregated_news_async())

    assert len(results) >= 1
    news_article_cache.clear()


def test_news_hub_filters_topics_languages_and_limit() -> None:
    from services import market_data

    de_item = NewsArticleItem(
        id="dax-macro-12345678",
        title="EZB senkt Zinsen und stützt DAX",
        summary="Makro-Impuls für Europa.",
        source="Handelsblatt",
        published_at="2026-12-20T12:00:00+00:00",
        category="politics",
        category_label="Politik & Wirtschaft",
        original_url="https://example.com/de",
        url="https://example.com/de",
        language="de",
        topics=["macro", "dach_eu"],
        sentiment_score=65.0,
        sentiment_label="positive",
        sentiment="positive",
    )
    en_item = NewsArticleItem(
        id="nvda-ai-12345678",
        title="NVIDIA AI chips drive record revenue",
        summary="Tech surge continues.",
        source="CNBC",
        published_at="2026-12-20T11:30:00+00:00",
        category="companies",
        category_label="Unternehmen",
        original_url="https://example.com/en",
        url="https://example.com/en",
        language="en",
        topics=["tech_ai", "us_markets"],
        sentiment_score=80.0,
        sentiment_label="positive",
        sentiment="positive",
    )
    ru_item = NewsArticleItem(
        id="cb-rf-12345678",
        title="ЦБ РФ обновил прогноз по инфляции",
        summary="Макроэкономика России.",
        source="РБК",
        published_at="2026-12-20T11:00:00+00:00",
        category="politics",
        category_label="Politik & Wirtschaft",
        original_url="https://example.com/ru",
        url="https://example.com/ru",
        language="ru",
        topics=["macro"],
        sentiment_score=50.0,
        sentiment_label="neutral",
        sentiment="neutral",
    )

    with patch(
        "services.market_data._load_news_hub_articles",
        return_value=([de_item, en_item, ru_item], "2026-12-20T12:00:00+00:00"),
    ):
        res_ru = market_data.get_news_hub(languages=["ru"])
        assert len(res_ru.items) == 1
        assert res_ru.items[0].language == "ru"
        assert res_ru.counts_by_language == {"de": 1, "en": 1, "ru": 1}

        res_combo = market_data.get_news_hub(topics=["tech_ai", "macro"], languages=["de", "en", "ru"], limit=2)
        assert res_combo.total_count == 3
        assert res_combo.filtered_count == 3
        assert len(res_combo.items) == 2

    client = TestClient(app)
    assert client.get("/api/news?languages=fr").status_code == 400
    assert client.get("/api/news?topics=invalid_topic").status_code == 400
    assert client.get("/api/news?limit=500").status_code == 422

    with patch(
        "services.market_data._load_news_hub_articles",
        return_value=([de_item, en_item, ru_item], "2026-12-20T12:00:00+00:00"),
    ):
        r = client.get("/api/news?topics=tech_ai,macro&languages=de,en,ru&limit=2")
        assert r.status_code == 200
        body = r.json()
        assert body["filtered_count"] == 3
        assert len(body["items"]) == 2
        assert body["counts_by_language"] == {"de": 1, "en": 1, "ru": 1}


def test_structured_localization_metadata_in_score_and_recommendations() -> None:
    from models.schemas import (
        DailyMarketReport,
        IndexQuote,
        MarketReportResponse,
        MoverItem,
        NewsItem,
        RecommendationItem,
    )
    from services import market_data

    # 1. Partial score (missing analyst component) populates detail_data and missing_components.
    news = [
        NewsItem(
            title="Company reports strong profit growth",
            publisher="Reuters",
            link="https://example.com/1",
            sentiment_score=76.0,
            sentiment_label="positive",
        ),
        NewsItem(
            title="Stock holds steady after update",
            publisher="Bloomberg",
            link="https://example.com/2",
            sentiment_score=50.0,
            sentiment_label="neutral",
        ),
    ]
    partial_score = calculate_stock_score(
        analyst_targets=AnalystTargets(),
        rating_distribution=RatingDistribution(),
        news=news,
        return_30d_percent=12.4,
        distance_to_sma50_percent=5.2,
    )
    assert partial_score.missing_components == ["analyst"]
    assert partial_score.return_30d_percent == 12.4
    comp_map = {c.key: c for c in partial_score.components}
    assert comp_map["analyst"].detail_data["upside_percent"] is None
    assert comp_map["sentiment"].detail_data == {
        "sample_count": 2,
        "positive_count": 1,
        "neutral_count": 1,
        "negative_count": 0,
    }
    assert comp_map["momentum"].detail_data == {
        "return_30d_percent": 12.4,
        "sma_distance_percent": 5.2,
        "sma_label": "SMA-50",
    }

    # 2. Full score populates analyst detail_data and analyst_upside_percent.
    full_score = calculate_stock_score(
        analyst_targets=AnalystTargets(current_price=100.0, mean=120.0, upside_percent=20.0),
        rating_distribution=RatingDistribution(strong_buy=4, buy=2, hold=1, total=7),
        news=news,
        return_30d_percent=8.0,
        distance_to_sma50_percent=3.0,
        current_price=100.0,
    )
    assert full_score.missing_components == []
    assert full_score.analyst_upside_percent == 20.0
    full_comp_map = {c.key: c for c in full_score.components}
    assert full_comp_map["analyst"].detail_data == {
        "upside_percent": 20.0,
        "bullish_count": 6,
        "rating_total": 7,
        "recommendation_key": None,
    }

    # 3. RecommendationItem exposes analyst_score and missing_components.
    rec = RecommendationItem(
        ticker="META",
        name="Meta Platforms Inc.",
        currency="USD",
        price=600.0,
        score=72,
        signal="Watch",
        analyst_score=81.0,
        sentiment_score=48.0,
        momentum_score=77.0,
        return_30d_percent=15.6,
        reason="Analysten-Konsens bei 81/100, News-Stimmung gemischt (48/100), 30T-Momentum +15,6 %.",
        missing_components=["analyst"],
    )
    assert rec.analyst_score == 81.0
    assert rec.missing_components == ["analyst"]

    # 4. MarketReportResponse warning_keys mirrors missing data warnings.
    market_cache.clear()
    try:
        with (
            patch(
                "services.market_data._fetch_single_index",
                side_effect=lambda cfg: IndexQuote(
                    symbol=cfg["symbol"],
                    name=cfg["name"],
                    region=cfg["region"],
                    currency=cfg["currency"],
                    price=None,
                ),
            ),
            patch("services.market_data._fetch_proxy_news", return_value=[]),
            patch(
                "services.market_data._fetch_watchlist_movers",
                return_value=(
                    [
                        MoverItem(
                            ticker="AAPL",
                            name="Apple Inc.",
                            price=200.0,
                            change=2.0,
                            change_percent=1.0,
                            currency="USD",
                        )
                    ],
                    [],
                ),
            ),
            patch("services.market_data.time.sleep"),
        ):
            report_resp: MarketReportResponse = market_data.get_market_report()
            assert "indices_unavailable" in report_resp.warning_keys
            assert "news_unavailable" in report_resp.warning_keys
            assert isinstance(report_resp.report, DailyMarketReport)
    finally:
        market_cache.clear()


def test_symbol_search_endpoint_and_fallback(monkeypatch) -> None:
    from models.schemas import SymbolSearchResult
    from services import symbol_search

    client = TestClient(app)

    # Queries shorter than 2 chars return [] immediately.
    assert client.get("/api/search?q=").json() == []
    assert client.get("/api/search?q=a").json() == []

    # Simulate Yahoo Search failure/timeout -> local catalog fallback must still resolve German/US names cleanly (no 500s).
    async def fail_yahoo(_query: str) -> list[SymbolSearchResult]:
        raise RuntimeError("Upstream timeout")

    symbol_search._SEARCH_CACHE.clear()
    monkeypatch.setattr(symbol_search, "_fetch_yahoo_search", fail_yahoo)

    for query, expected_symbol in (
        ("Zeiss Meditec", "AFX.DE"),
        ("Zeiss", "AFX.DE"),
        ("AAPL", "AAPL"),
        ("Rheinmetall", "RHM.DE"),
    ):
        resp = client.get("/api/search", params={"q": query})
        assert resp.status_code == 200
        hits = resp.json()
        assert len(hits) >= 1
        assert hits[0]["symbol"] == expected_symbol
        assert "name" in hits[0] and "exchange" in hits[0] and "type" in hits[0]

    # Unknown term under upstream outage returns [] with HTTP 200.
    empty_resp = client.get("/api/search", params={"q": "zzqqxxunknown"})
    assert empty_resp.status_code == 200
    assert empty_resp.json() == []

    # Verify Yahoo quote parser filters out unsupported types and maps exchanges.
    parsed = symbol_search._parse_yahoo_quotes(
        {
            "quotes": [
                {"symbol": "AFX.DE", "longname": "Carl Zeiss Meditec AG", "exchange": "GER", "quoteType": "EQUITY"},
                {"symbol": "BAD-OPT", "shortname": "Option", "exchange": "OPR", "quoteType": "OPTION"},
                {"symbol": "EUNL.DE", "shortname": "iShares Core MSCI World", "exchange": "GER", "quoteType": "ETF"},
            ]
        }
    )
    assert [p.symbol for p in parsed] == ["AFX.DE", "EUNL.DE"]
    assert parsed[0].exchange == "XETRA"
    assert parsed[1].type == "ETF"
    symbol_search._SEARCH_CACHE.clear()


def test_expanded_rss_portfolio_and_cache_limits() -> None:
    from collections import Counter
    from services import news_aggregator
    from services.cache import news_article_cache

    sources = news_aggregator.RSS_FEED_SOURCES
    assert len(sources) == 30
    assert len(sources) >= 28

    lang_counts = Counter(s.language for s in sources)
    assert lang_counts["de"] == 10
    assert lang_counts["en"] == 10
    assert lang_counts["ru"] == 10

    assert len({s.key for s in sources}) == len(sources)
    assert len({s.name for s in sources}) == len(sources)
    assert len({s.url for s in sources}) == len(sources)

    for src in sources:
        assert src.url.startswith("https://")
        assert src.language in news_aggregator.ALLOWED_LANGUAGES
        assert src.default_topics
        for topic in src.default_topics:
            assert topic in news_aggregator.ALLOWED_TOPICS

    assert 250 <= news_aggregator.MAX_CURATED_ARTICLES <= 300
    assert news_aggregator.MAX_PER_LANGUAGE >= 90
    assert news_article_cache.max_entries >= 1024

    client = TestClient(app)
    with patch(
        "services.market_data._load_news_hub_articles",
        return_value=([], "2026-12-22T12:00:00+00:00"),
    ):
        assert client.get("/api/news?limit=280").status_code == 200
    assert client.get("/api/news?limit=500").status_code == 422


def test_daily_briefing_script_generation_and_schema() -> None:
    from datetime import datetime, timezone
    from scripts.generate_daily_briefing import (
        VOICE_MAP,
        build_briefing_draft,
    )

    assert VOICE_MAP == {
        "de": "de-DE-FlorianMultilingualNeural",
        "en": "en-US-AndrewMultilingualNeural",
        "ru": "ru-RU-SvetlanaNeural",
    }

    now = datetime(2026, 12, 22, 18, 30, tzinfo=timezone.utc)
    sample_articles = [
        NewsArticleItem(
            id="de-macro-1",
            title="Liveblog: EZB belässt Leitzins unverändert (dpa)",
            summary="Die Europäische Zentralbank sieht nachlassenden Inflationsdruck im Euroraum und bleibt abwartend.",
            source="Tagesschau Wirtschaft",
            published_at="2026-12-22T17:30:00+00:00",
            category="politics",
            category_label="Politik & Wirtschaft",
            original_url="https://example.com/ezb",
            url="https://example.com/ezb",
            language="de",
            topics=["macro", "dach_eu"],
            related_tickers=["SAP.DE"],
            sentiment_score=58.0,
            sentiment_label="positive",
        ),
        NewsArticleItem(
            id="de-tech-2",
            title="KI-Chips treiben Cloud-Investitionen weiter an [Update]",
            summary="Halbleiterhersteller melden starkes Wachstum bei Rechenzentren und Unternehmenssoftware.",
            source="Handelsblatt Tech",
            published_at="2026-12-22T16:00:00+00:00",
            category="companies",
            category_label="Unternehmen",
            original_url="https://example.com/ai-chips",
            url="https://example.com/ai-chips",
            language="de",
            topics=["tech_ai", "equities"],
            related_tickers=["NVDA"],
            sentiment_score=74.0,
            sentiment_label="positive",
        ),
        NewsArticleItem(
            id="de-energy-3",
            title="Energie & Rohstoffe: Gaspreise stabilisieren sich",
            summary="Volle Speicher und stabile LNG-Lieferungen entspannen den europäischen Energiemarkt.",
            source="Süddeutsche Wirtschaft",
            published_at="2026-12-22T15:30:00+00:00",
            category="markets",
            category_label="Märkte",
            original_url="https://example.com/gas",
            url="https://example.com/gas",
            language="de",
            topics=["energy_commodities"],
            related_tickers=[],
            sentiment_score=55.0,
            sentiment_label="positive",
        ),
        NewsArticleItem(
            id="en-energy-3",
            title="Breaking: Oil prices edge higher amid tight LNG supply (Reuters)",
            summary="Global crude benchmarks firmed as winter demand tightened European natural gas balances.",
            source="OilPrice.com",
            published_at="2026-12-22T15:00:00+00:00",
            category="markets",
            category_label="Märkte",
            original_url="https://example.com/oil",
            url="https://example.com/oil",
            language="en",
            topics=["energy_commodities", "geopolitics"],
            related_tickers=[],
            sentiment_score=44.0,
            sentiment_label="negative",
        ),
        NewsArticleItem(
            id="en-macro-4",
            title="Fed signals patience on interest rate cuts",
            summary="Policymakers emphasized incoming inflation data before making further rate adjustments.",
            source="CNBC Economy",
            published_at="2026-12-22T14:30:00+00:00",
            category="politics",
            category_label="Politik & Wirtschaft",
            original_url="https://example.com/fed",
            url="https://example.com/fed",
            language="en",
            topics=["macro", "us_markets"],
            related_tickers=[],
            sentiment_score=50.0,
            sentiment_label="neutral",
        ),
        NewsArticleItem(
            id="en-tech-5",
            title="Cloud AI spending accelerates across enterprise teams (NVDA)",
            summary="New infrastructure deals pushed semiconductor demand to fresh quarterly highs.",
            source="TechCrunch",
            published_at="2026-12-22T14:15:00+00:00",
            category="companies",
            category_label="Unternehmen",
            original_url="https://example.com/cloud-ai",
            url="https://example.com/cloud-ai",
            language="en",
            topics=["tech_ai", "equities"],
            related_tickers=["NVDA"],
            sentiment_score=76.0,
            sentiment_label="positive",
        ),
        NewsArticleItem(
            id="ru-equities-4",
            title="Главное: Мосбиржа обновила правила торгов // Детали для инвесторов",
            summary="Новый регламент повысит ликвидность долгового рынка и упростит доступ частных инвесторов.",
            source="Коммерсантъ Финансы",
            published_at="2026-12-22T14:00:00+00:00",
            category="markets",
            category_label="Märkte",
            original_url="https://example.com/moex",
            url="https://example.com/moex",
            language="ru",
            topics=["equities", "macro"],
            related_tickers=[],
            sentiment_score=62.0,
            sentiment_label="positive",
        ),
        NewsArticleItem(
            id="ru-tech-5",
            title="ИТ-компании увеличивают инвестиции в облачные решения",
            summary="Корпоративный спрос на инфраструктуру искусственного интеллекта продолжает расти.",
            source="CNews",
            published_at="2026-12-22T13:30:00+00:00",
            category="companies",
            category_label="Unternehmen",
            original_url="https://example.com/ru-ai",
            url="https://example.com/ru-ai",
            language="ru",
            topics=["tech_ai"],
            related_tickers=[],
            sentiment_score=68.0,
            sentiment_label="positive",
        ),
        NewsArticleItem(
            id="ru-crypto-6",
            title="Регуляторы обсуждают новые стандарты для цифровых активов",
            summary="Новые требования безопасности должны снизить риски на рынке криптовалют.",
            source="ForkLog",
            published_at="2026-12-22T13:00:00+00:00",
            category="markets",
            category_label="Märkte",
            original_url="https://example.com/ru-crypto",
            url="https://example.com/ru-crypto",
            language="ru",
            topics=["crypto"],
            related_tickers=[],
            sentiment_score=50.0,
            sentiment_label="neutral",
        ),
    ]

    forbidden_prefixes = ("Erstens,", "Zweitens,", "Drittens,", "First,", "Second,", "Third,", "Во-первых,", "Во-вторых,", "В-третьих,")
    for lang in ("de", "en", "ru"):
        pulse, segments = build_briefing_draft(sample_articles, lang=lang, now=now)  # type: ignore[arg-type]
        assert pulse.total == 3
        assert pulse.mood in ("positive", "neutral", "negative")
        assert len(segments) == 5
        assert segments[0].topic == "overview"
        assert segments[-1].topic == "summary"
        for seg in segments:
            assert seg.text.strip()
            assert ":" not in seg.text
            assert not any(seg.text.startswith(prefix) for prefix in forbidden_prefixes)
            assert seg.headline.strip()
            assert seg.sentiment in ("positive", "neutral", "negative")
            assert seg.source.strip()

    # Empty input must degrade gracefully without raising.
    empty_pulse, empty_segments = build_briefing_draft([], lang="de", now=now)
    assert empty_pulse.total == 0
    assert empty_pulse.mood == "neutral"
    assert len(empty_segments) == 2

    # Europe/Berlin DST-safe edition and greeting checks (winter CET & summer CEST).
    from scripts.generate_daily_briefing import _get_time_greeting, get_briefing_edition

    assert get_briefing_edition(datetime(2026, 12, 22, 4, 50, tzinfo=timezone.utc)) == "morning"
    assert get_briefing_edition(datetime(2026, 7, 15, 3, 50, tzinfo=timezone.utc)) == "morning"
    assert get_briefing_edition(datetime(2026, 12, 22, 10, 50, tzinfo=timezone.utc)) == "noon"
    assert get_briefing_edition(datetime(2026, 7, 15, 9, 50, tzinfo=timezone.utc)) == "noon"
    assert get_briefing_edition(datetime(2026, 12, 22, 17, 50, tzinfo=timezone.utc)) == "evening"
    assert get_briefing_edition(datetime(2026, 7, 15, 16, 50, tzinfo=timezone.utc)) == "evening"

    morning_utc = datetime(2026, 12, 22, 4, 50, tzinfo=timezone.utc)
    noon_utc = datetime(2026, 12, 22, 10, 50, tzinfo=timezone.utc)
    evening_utc = datetime(2026, 12, 22, 17, 50, tzinfo=timezone.utc)
    assert _get_time_greeting(morning_utc, "de") == "Guten Morgen"
    assert _get_time_greeting(noon_utc, "de") == "Guten Mittag"
    assert _get_time_greeting(evening_utc, "de") == "Guten Abend"
    assert _get_time_greeting(morning_utc, "en") == "Good morning"
    assert _get_time_greeting(noon_utc, "en") == "Good afternoon"
    assert _get_time_greeting(evening_utc, "en") == "Good evening"
    assert _get_time_greeting(morning_utc, "ru") == "Доброе утро"
    assert _get_time_greeting(noon_utc, "ru") == "Добрый день"
    assert _get_time_greeting(evening_utc, "ru") == "Добрый вечер"


def test_mp3_frame_parser_and_supabase_upload() -> None:
    import asyncio
    from scripts.generate_daily_briefing import (
        extract_mp3_frames_and_duration,
        upload_to_supabase_storage,
    )

    # MPEG-2 Layer III, 48 kbps (idx=6), 24000 Hz (sr_idx=1 -> 0x64), no padding:
    # frame_len = (72000 * 48) // 24000 = 144 bytes, 576 samples / 24000 Hz = 0.024 s/frame.
    header = bytes([0xFF, 0xF3, 0x64, 0xC4])
    audio_frame = header + b"\xAA" * (144 - 4)
    # VBR Info header frame (must be skipped so concatenated duration stays accurate).
    info_frame = header + b"\x00" * 17 + b"Info" + b"\x00" * (144 - 25)
    # Fake ID3v2.3 tag with 10-byte payload (syncsafe size 10).
    id3v2 = b"ID3\x03\x00\x00\x00\x00\x00\x0a" + (b"\x00" * 10)
    # Fake ID3v1 tag at EOF.
    id3v1 = b"TAG" + b"\x00" * 125

    raw = id3v2 + info_frame + (audio_frame * 10) + id3v1
    cleaned, duration = extract_mp3_frames_and_duration(raw)
    assert len(cleaned) == 144 * 10
    assert abs(duration - 0.24) < 1e-6

    captured: dict[str, object] = {}

    class FakeResponse:
        status_code = 200

    class FakeClient:
        async def post(self, url, headers=None, content=None):
            captured["url"] = url
            captured["headers"] = headers
            captured["content"] = content
            return FakeResponse()

    public_url, status_code = asyncio.run(
        upload_to_supabase_storage(
            client=FakeClient(),  # type: ignore[arg-type]
            supabase_url="https://demo.supabase.co/",
            service_role_key="fake-service-role-key",
            bucket="briefings",
            object_name="briefing-de-20261223T060000000000Z.mp3",
            content=b"mp3data",
            content_type="audio/mpeg",
            cache_control="no-cache, no-store, max-age=0",
        )
    )
    assert captured["url"] == "https://demo.supabase.co/storage/v1/object/briefings/briefing-de-20261223T060000000000Z.mp3"
    assert public_url == "https://demo.supabase.co/storage/v1/object/public/briefings/briefing-de-20261223T060000000000Z.mp3"
    assert status_code == 200
    hdrs = captured["headers"]
    assert isinstance(hdrs, dict)
    assert hdrs["x-upsert"] == "true"
    assert hdrs["Authorization"] == "Bearer fake-service-role-key"
    assert hdrs["apikey"] == "fake-service-role-key"
    assert hdrs["Content-Type"] == "audio/mpeg"
    assert hdrs["cache-control"] == "no-cache, no-store, max-age=0"
    assert captured["content"] == b"mp3data"


def test_github_actions_fails_when_supabase_credentials_are_missing(monkeypatch, tmp_path) -> None:
    import asyncio
    from scripts import generate_daily_briefing as gdb

    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    monkeypatch.setenv("SUPABASE_URL", "")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "")

    async def fail_if_news_fetch_runs():
        raise AssertionError("news fetching must not run without CI upload credentials")

    monkeypatch.setattr(gdb, "fetch_aggregated_news_async", fail_if_news_fetch_runs)
    result = asyncio.run(
        gdb.run_pipeline(
            langs=["de"],
            output_dir=tmp_path,
            bucket="briefings",
            skip_upload=False,
        )
    )

    assert result != 0


def test_github_actions_fails_when_supabase_upload_throws(monkeypatch, tmp_path) -> None:
    import asyncio
    from scripts import generate_daily_briefing as gdb

    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    monkeypatch.setenv("SUPABASE_URL", "https://demo.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "test-role-key")

    async def fake_fetch_news():
        return [(object(), [])]

    async def fake_generate_for_language(**kwargs):
        lang = kwargs["lang"]
        audio_path = tmp_path / f"briefing-{lang}-test.mp3"
        json_path = tmp_path / f"briefing-{lang}.json"
        audio_path.write_bytes(b"audio")
        json_path.write_text("{}", encoding="utf-8")
        return audio_path, json_path, {}

    async def fail_upload(**kwargs):
        raise RuntimeError("Supabase unavailable")

    monkeypatch.setattr(gdb, "fetch_aggregated_news_async", fake_fetch_news)
    monkeypatch.setattr(gdb, "build_region_pool", lambda *args, **kwargs: [])
    monkeypatch.setattr(gdb, "generate_for_language", fake_generate_for_language)
    monkeypatch.setattr(gdb, "upload_to_supabase_storage", fail_upload)
    result = asyncio.run(
        gdb.run_pipeline(
            langs=["de"],
            output_dir=tmp_path,
            bucket="briefings",
            skip_upload=False,
        )
    )

    assert result != 0


def test_pipeline_uploads_each_language_and_survives_single_failure(monkeypatch, tmp_path) -> None:
    import asyncio
    import json
    from scripts import generate_daily_briefing as gdb

    monkeypatch.setenv("GITHUB_ACTIONS", "true")
    monkeypatch.setenv("SUPABASE_URL", "https://demo.supabase.co")
    monkeypatch.setenv("SUPABASE_SERVICE_ROLE_KEY", "test-role-key")

    async def fake_fetch_news():
        return [(object(), [])]

    async def fake_generate_for_language(**kwargs):
        lang = kwargs["lang"]
        region = kwargs["region"]
        if lang == "en":
            raise RuntimeError("all voices failed")
        out = kwargs["output_dir"]
        audio_path = out / f"briefing-{lang}-{region}-20261223T060000000000Z.mp3"
        json_path = out / f"briefing-{lang}-{region}.json"
        audio_path.write_bytes(b"audio")
        manifest = {"lang": lang, "region": region, "audioFile": audio_path.name}
        json_path.write_text(json.dumps(manifest), encoding="utf-8")
        if region == "local":
            (out / f"briefing-{lang}.json").write_text(json.dumps(manifest), encoding="utf-8")
        generate_calls.append(f"{lang}-{region}")
        return audio_path, json_path, manifest

    generate_calls: list[str] = []
    uploaded: list[str] = []

    async def fake_upload(**kwargs):
        uploaded.append(kwargs["object_name"])
        return f"https://demo/{kwargs['object_name']}", 200

    cleanup_calls: list[set[str]] = []

    async def fake_cleanup(**kwargs):
        cleanup_calls.append(set(kwargs["protected_files"]))
        return []

    monkeypatch.setattr(gdb, "fetch_aggregated_news_async", fake_fetch_news)
    monkeypatch.setattr(gdb, "build_region_pool", lambda *args, **kwargs: [])
    monkeypatch.setattr(gdb, "generate_for_language", fake_generate_for_language)
    monkeypatch.setattr(gdb, "upload_to_supabase_storage", fake_upload)
    monkeypatch.setattr(gdb, "cleanup_old_briefing_audio", fake_cleanup)
    result = asyncio.run(
        gdb.run_pipeline(
            langs=["de", "en", "ru"],
            output_dir=tmp_path,
            bucket="briefings",
            skip_upload=False,
        )
    )

    assert result == 0
    # de-local is an alias of de-germany: no extra generation, only manifests are uploaded.
    assert generate_calls == ["de-global", "ru-global", "de-germany", "ru-germany", "ru-local"]
    assert uploaded == [
        "briefing-de-global-20261223T060000000000Z.mp3",
        "briefing-de-global.json",
        "briefing-ru-global-20261223T060000000000Z.mp3",
        "briefing-ru-global.json",
        "briefing-de-germany-20261223T060000000000Z.mp3",
        "briefing-de-germany.json",
        "briefing-ru-germany-20261223T060000000000Z.mp3",
        "briefing-ru-germany.json",
        "briefing-de-local.json",
        "briefing-de.json",
        "briefing-ru-local-20261223T060000000000Z.mp3",
        "briefing-ru-local.json",
        "briefing-ru.json",
    ]
    alias_manifest = json.loads((tmp_path / "briefing-de-local.json").read_text(encoding="utf-8"))
    assert alias_manifest["region"] == "local"
    assert alias_manifest["aliasOf"] == "germany"
    assert alias_manifest["audioFile"] == "briefing-de-germany-20261223T060000000000Z.mp3"
    assert json.loads((tmp_path / "briefing-de.json").read_text(encoding="utf-8")) == alias_manifest
    assert cleanup_calls == [
        {
            "briefing-de-global-20261223T060000000000Z.mp3",
            "briefing-ru-global-20261223T060000000000Z.mp3",
            "briefing-de-germany-20261223T060000000000Z.mp3",
            "briefing-ru-germany-20261223T060000000000Z.mp3",
            "briefing-ru-local-20261223T060000000000Z.mp3",
        }
    ]


def test_briefing_region_filenames_manifest_field_and_shared_selection(monkeypatch, tmp_path) -> None:
    import asyncio
    import json
    from datetime import datetime, timezone
    from scripts import generate_daily_briefing as gdb

    now = datetime(2026, 12, 23, 6, 0, tzinfo=timezone.utc)
    assert gdb.briefing_manifest_filename("ru", "global") == "briefing-ru-global.json"
    assert gdb.briefing_manifest_filename("de") == "briefing-de.json"
    assert (
        gdb.briefing_audio_filename("en", "germany", now, "mp3")
        == "briefing-en-germany-20261223T060000000000Z.mp3"
    )
    assert gdb.parse_regions("local, global") == ["global", "local"]
    assert gdb.parse_regions("global,mars") is None
    assert gdb._VERSIONED_AUDIO_RE.match("briefing-ru-local-20261223T060000000000Z.wav")
    assert gdb._VERSIONED_AUDIO_RE.match("briefing-de-20261223T060000000000Z.mp3")
    assert not gdb._VERSIONED_AUDIO_RE.match("briefing-de-local.json")

    def article(idx: int, language: str, topics: list[str], source: str) -> NewsArticleItem:
        return NewsArticleItem(
            id=f"{language}-{idx}",
            title=f"Distinct headline number {idx} about {topics[0]} {language}",
            summary="A sufficiently long summary sentence that describes the market development in detail.",
            source=source,
            published_at=f"2026-12-23T0{idx % 6}:00:00+00:00",
            category="markets",
            category_label="Märkte",
            original_url=f"https://example.com/{language}/{idx}",
            url=f"https://example.com/{language}/{idx}",
            language=language,  # type: ignore[arg-type]
            topics=topics,  # type: ignore[arg-type]
            related_tickers=[],
            sentiment_score=50.0 + idx,
            sentiment_label="positive" if idx % 2 else "neutral",
        )

    articles = [
        article(1, "en", ["macro", "us_markets"], "CNBC Economy"),
        article(2, "en", ["geopolitics"], "BBC Business"),
        article(3, "en", ["tech_ai", "equities"], "TechCrunch"),
        article(4, "de", ["dach_eu", "macro"], "Handelsblatt"),
        article(5, "de", ["equities", "dach_eu"], "WirtschaftsWoche"),
        article(6, "en", ["dach_eu", "equities"], "MarketWatch"),
        article(7, "ru", ["macro", "geopolitics"], "РБК"),
        article(8, "ru", ["equities"], "Интерфакс"),
        article(9, "ru", ["energy_commodities"], "Коммерсантъ"),
    ]

    for region in ("global", "germany"):
        pool = gdb.build_region_pool(articles, region, None, now)  # type: ignore[arg-type]
        headlines = set()
        for lang in ("de", "en", "ru"):
            _pulse, segments = gdb.build_briefing_draft(
                articles, lang=lang, now=now, region=region, pool=pool  # type: ignore[arg-type]
            )
            headlines.add(tuple(seg.headline for seg in segments[1:-1]))
            assert all(":" not in seg.text for seg in segments)
        assert len(headlines) == 1, f"{region} must share the same top stories across languages"
        if region == "global":
            assert all(a.language != "ru" for a in pool)
        else:
            assert all(a.language == "de" or "dach_eu" in a.topics for a in pool)

    ru_local = gdb.build_region_pool(articles, "local", "ru", now)
    assert {a.language for a in ru_local} == {"ru"}

    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    synthetic = _make_synthetic_mp3(50)

    async def fake_edge_synth(text: str, voice: str, **_kwargs) -> bytes:
        return synthetic

    monkeypatch.setattr(gdb, "synthesize_segment_mp3", fake_edge_synth)
    audio_path, json_path, manifest = asyncio.run(
        gdb.generate_for_language(
            articles=[], lang="en", now=now, output_dir=tmp_path, region="global"
        )
    )
    assert audio_path.name == "briefing-en-global-20261223T060000000000Z.mp3"
    assert json_path.name == "briefing-en-global.json"
    assert manifest["region"] == "global"
    assert manifest["audioFile"] == audio_path.name
    assert json.loads(json_path.read_text(encoding="utf-8"))["region"] == "global"
    assert not (tmp_path / "briefing-en.json").exists()


def test_cleanup_old_briefing_audio_keeps_manifests_referenced_and_recent_files() -> None:
    import asyncio
    import json
    from datetime import datetime, timezone
    import httpx
    from scripts import generate_daily_briefing as gdb

    listing = [
        {"name": "briefing-de-20261201T060000000000Z.mp3"},  # old, unreferenced -> delete
        {"name": "briefing-en-20261202T060000000000Z.wav"},  # old, unreferenced -> delete
        {"name": "briefing-ru-20261201T060000000000Z.mp3"},  # old but referenced by manifest
        {"name": "briefing-de-20261222T060000000000Z.mp3"},  # recent -> keep
        {"name": "briefing-en-global-20261201T060000000000Z.mp3"},  # old region audio -> delete
        {"name": "briefing-de-germany-20261201T060000000000Z.mp3"},  # referenced by de-local alias
        {"name": "briefing-de.json"},
        {"name": "briefing-de-local.json"},
        {"name": "briefing-de.mp3"},
    ]
    manifests = {
        "ru": {"audioFile": "briefing-ru-20261201T060000000000Z.mp3"},
        "de-local": {"audioFile": "briefing-de-germany-20261201T060000000000Z.mp3"},
    }
    deleted_batches: list[list[str]] = []

    def handler(request: httpx.Request) -> httpx.Response:
        path = request.url.path
        if request.method == "GET" and path.endswith(".json"):
            lang = path.rsplit("briefing-", 1)[1].split(".")[0]
            if lang in manifests:
                return httpx.Response(200, json=manifests[lang])
            return httpx.Response(400, json={"error": "not_found", "message": "Object not found"})
        if request.method == "POST" and "/object/list/" in path:
            return httpx.Response(200, json=listing)
        if request.method == "DELETE":
            deleted_batches.append(json.loads(request.content)["prefixes"])
            return httpx.Response(200, json=[])
        return httpx.Response(500)

    async def run() -> list[str]:
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await gdb.cleanup_old_briefing_audio(
                client=client,
                supabase_url="https://demo.supabase.co",
                service_role_key="key",
                bucket="briefings",
                now=datetime(2026, 12, 23, 12, 0, tzinfo=timezone.utc),
                retention_days=7,
                protected_files=set(),
            )

    deleted = asyncio.run(run())
    expected = [
        "briefing-de-20261201T060000000000Z.mp3",
        "briefing-en-20261202T060000000000Z.wav",
        "briefing-en-global-20261201T060000000000Z.mp3",
    ]
    assert deleted == expected
    assert deleted_batches == [expected]


def test_cleanup_aborts_when_manifest_cannot_be_read() -> None:
    import asyncio
    from datetime import datetime, timezone
    import httpx
    import pytest
    from scripts import generate_daily_briefing as gdb

    def handler(request: httpx.Request) -> httpx.Response:
        if request.method == "DELETE":
            raise AssertionError("must not delete when referenced files are unknown")
        return httpx.Response(503)

    async def run() -> None:
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            await gdb.cleanup_old_briefing_audio(
                client=client,
                supabase_url="https://demo.supabase.co",
                service_role_key="key",
                bucket="briefings",
                now=datetime(2026, 12, 23, tzinfo=timezone.utc),
                retention_days=7,
            )

    with pytest.raises(RuntimeError):
        asyncio.run(run())


def _make_synthetic_mp3(frame_count: int) -> bytes:
    # MPEG-2 Layer III, 48 kbps, 24000 Hz: 144 bytes/frame, 0.024 s/frame.
    header = bytes([0xFF, 0xF3, 0x64, 0xC4])
    return (header + b"\xAA" * (144 - 4)) * frame_count


def test_gemini_tts_single_request_no_meta_instructions_and_proportional_timings(
    monkeypatch,
    tmp_path,
    caplog,
) -> None:
    import asyncio
    import base64
    from datetime import datetime, timezone
    import json
    import shutil
    import httpx
    from scripts import generate_daily_briefing as gdb

    caplog.set_level("INFO", logger="daily_briefing")
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_CALL_DELAY_SEC", "0")
    monkeypatch.delenv("GEMINI_TTS_MODEL", raising=False)
    monkeypatch.delenv("GEMINI_TEXT_MODEL", raising=False)
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    monkeypatch.delenv("GEMINI_TTS_VOICE", raising=False)
    monkeypatch.setattr(shutil, "which", lambda cmd: "/usr/bin/ffmpeg" if cmd == "ffmpeg" else None)

    synthetic_mp3 = _make_synthetic_mp3(1000)  # 24.00 s

    class FakeProcess:
        returncode = 0

        async def communicate(self, input_bytes: bytes):
            return synthetic_mp3, b""

        def kill(self) -> None:
            pass

        async def wait(self) -> int:
            return 0

    async def fake_subprocess(*args, **kwargs):
        return FakeProcess()

    monkeypatch.setattr(asyncio, "create_subprocess_exec", fake_subprocess)

    # Confirm sanitization strips quotes, markdown, bullets, and stage-direction brackets
    # while keeping inner apostrophes and German dates intact.
    sanitized_sample = gdb._sanitize_spoken_tts_text(
        '- [Pause] "Let\'s review" **22. Dezember** `updates` [links](https://example.com)!'
    )
    assert sanitized_sample == "Let's review 22. Dezember updates links!"
    assert gdb.sanitize_for_tts(
        "Moderator: Regieanweisung.\nHier ist das Skript: Guten **Morgen** [Pause] (ruhig)."
    ) == "Guten Morgen."

    now = datetime(2026, 12, 22, 18, 30, tzinfo=timezone.utc)
    expected_greetings = {
        "de": "Guten Abend",
        "en": "Good evening",
        "ru": "Добрый вечер",
    }
    forbidden_substrings = (
        "Lies den folgenden",
        "Read the following",
        "Прочитай следующий",
        "Moderator",
        "presenter",
        "ведущий",
    )

    polished_map = {
        "de": [
            "Guten Abend und willkommen zum Markt-Briefing.",
            (
                "Blicken wir zunächst auf Makroökonomie. Die Europäische Zentralbank hält ihren "
                "Leitzins heute unverändert und verweist auf spürbar nachlassenden Inflationsdruck "
                "im gesamten Euroraum sowie robuste Beschäftigungszahlen. Marktteilnehmer nehmen "
                "diese ruhige Einordnung insgesamt gelassen auf und bleiben vor weiteren Konjunkturdaten "
                "weiterhin leicht konstruktiv positioniert."
            ),
            (
                "Auf Unternehmensseite treibt ein deutliches Plus bei Cloud-Investitionen den "
                "Technologiebereich weiter kräftig an, nachdem führende Halbleiterkonzerne über "
                "stark steigende Nachfrage nach Rechenzentrumskapazitäten und spezialisierter "
                "Unternehmenssoftware für das kommende Quartal berichteten. Das verleiht den "
                "Aktienmärkten heute einen spürbaren Rückenwind."
            ),
            (
                "Daneben stabilisieren sich die europäischen Gaspreise dank gut gefüllter Speicher "
                "und verlässlicher Flüssiggaslieferungen weiter, was energieintensive Betriebe "
                "entlastet und die Stimmung am Rohstoffmarkt aufhellt. Viele Anleger werten diese "
                "Entwicklung als willkommenes Signal für geringere Preisrisiken im Winter."
            ),
            "Zum Abschluss bleibt die Marktlage heute ausgewogen. Alle Details finden Sie unterhalb.",
        ],
        "en": [
            "Good evening, and welcome to your market brief.",
            (
                "Let's begin with macroeconomics. Central bank policymakers kept benchmark interest "
                "rates steady today while highlighting moderating inflation trends across major "
                "service categories and resilient household demand across regional economies. "
                "Investors are taking a measured, wait-and-see stance ahead of next week's labor "
                "and manufacturing releases."
            ),
            (
                "On the corporate side, cloud infrastructure spending continues to climb briskly "
                "as enterprise teams expand deployments of artificial intelligence tools and "
                "specialized semiconductor clusters heading into the new fiscal year. Analysts "
                "note that strong order backlogs are giving equity markets a clear tailwind today."
            ),
            (
                "Meanwhile, European natural gas prices eased slightly on healthy storage levels "
                "and steady liquefied natural gas arrivals, helping calm inflation concerns across "
                "industrial sectors and transport networks. Market sentiment around energy supply "
                "balances remains broadly constructive as winter progresses."
            ),
            "Wrapping up, overall sentiment feels balanced today. Full stories appear right below.",
        ],
        "ru": [
            "Добрый вечер и добро пожаловать на рыночный брифинг.",
            (
                "Сначала обратим внимание на макроэкономику. Регуляторы сохранили ключевые ставки "
                "на прежнем уровне, отметив постепенное замедление инфляционного давления в секторе "
                "услуг и устойчивую динамику потребительского спроса в основных регионах мира. "
                "Инвесторы пока сохраняют взвешенную и выжидательную позицию перед новыми публикациями "
                "деловой статистики."
            ),
            (
                "На корпоративном направлении заметный рост показывают инвестиции в облачную "
                "инфраструктуру и решения на базе искусственного интеллекта, поскольку крупные "
                "компании расширяют закупки вычислительных мощностей и специализированных процессоров "
                "на следующий год. Эта тенденция формирует для фондового рынка устойчивый позитивный "
                "импульс."
            ),
            (
                "Кроме того, на энергетическом рынке цены на газ в Европе стабилизируются на фоне "
                "высокой заполненности хранилищ и стабильных поставок сжиженного природного газа, "
                "что заметно снижает опасения по поводу зимних перебоев. Участники рынка оценивают "
                "такой баланс предложения как вполне комфортный."
            ),
            "В завершение общий настрой рынка остаётся сбалансированным. Подробности ждут вас ниже.",
        ],
    }

    for lang in ("de", "en", "ru"):
        sample_articles = [
            NewsArticleItem(
                id=f"{lang}-macro-1",
                title=f"{lang} Macro headline",
                summary="Central bank policymakers left rates unchanged amid cooling inflation and stable employment data.",
                source="Source A",
                published_at="2026-12-22T17:30:00+00:00",
                category="politics",
                category_label="Macro",
                original_url="https://example.com/macro",
                url="https://example.com/macro",
                language=lang,  # type: ignore[arg-type]
                topics=["macro"],
                related_tickers=[],
                sentiment_score=52.0,
                sentiment_label="neutral",
            ),
            NewsArticleItem(
                id=f"{lang}-tech-2",
                title=f"{lang} Tech headline",
                summary="Enterprise demand for cloud infrastructure and AI semiconductors expanded rapidly this quarter.",
                source="Source B",
                published_at="2026-12-22T16:30:00+00:00",
                category="companies",
                category_label="Tech",
                original_url="https://example.com/tech",
                url="https://example.com/tech",
                language=lang,  # type: ignore[arg-type]
                topics=["tech_ai"],
                related_tickers=["NVDA"],
                sentiment_score=74.0,
                sentiment_label="positive",
            ),
            NewsArticleItem(
                id=f"{lang}-energy-3",
                title=f"{lang} Energy headline",
                summary="European gas storage remains well supplied as liquefied natural gas shipments arrive steadily.",
                source="Source C",
                published_at="2026-12-22T15:30:00+00:00",
                category="markets",
                category_label="Energy",
                original_url="https://example.com/energy",
                url="https://example.com/energy",
                language=lang,  # type: ignore[arg-type]
                topics=["energy_commodities"],
                related_tickers=[],
                sentiment_score=60.0,
                sentiment_label="positive",
            ),
        ]

        recorded_calls: list[tuple[str, dict]] = []

        async def fake_post(self, url, headers=None, json=None):  # noqa: A002
            recorded_calls.append((url, json))
            req = httpx.Request("POST", url)
            if "tts" in url.lower():
                pcm_b64 = base64.b64encode(b"\x00\x00" * 100).decode("ascii")
                return httpx.Response(
                    200,
                    json={
                        "candidates": [
                            {
                                "content": {
                                    "parts": [
                                        {
                                            "inlineData": {
                                                "mimeType": "audio/L16;rate=24000",
                                                "data": pcm_b64,
                                            }
                                        }
                                    ]
                                }
                            }
                        ]
                    },
                    request=req,
                )
            return httpx.Response(
                200,
                json={
                    "candidates": [
                        {
                            "content": {
                                "parts": [{"text": __import__("json").dumps(polished_map[lang], ensure_ascii=False)}]
                            }
                        }
                    ]
                },
                request=req,
            )

        monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)

        mp3_path, json_path, manifest = asyncio.run(
            gdb.generate_for_language(
                articles=sample_articles,
                lang=lang,  # type: ignore[arg-type]
                now=now,
                output_dir=tmp_path / lang,
            )
        )
        assert mp3_path.exists() and mp3_path.read_bytes() == synthetic_mp3
        assert (tmp_path / lang / f"briefing-{lang}.mp3").read_bytes() == synthetic_mp3
        assert json_path.exists()

        text_calls = [(u, p) for u, p in recorded_calls if "tts" not in u.lower()]
        tts_calls = [(u, p) for u, p in recorded_calls if "tts" in u.lower()]
        assert len(text_calls) == 1
        assert len(tts_calls) == 1
        text_schema = text_calls[0][1]["generationConfig"]["responseJsonSchema"]
        assert text_schema == {
            "type": "array",
            "items": {"type": "string"},
            "minItems": 5,
            "maxItems": 5,
        }

        tts_payload = tts_calls[0][1]
        assert "systemInstruction" not in tts_payload
        tts_text = tts_payload["contents"][0]["parts"][0]["text"]
        assert tts_payload["contents"] == [{"parts": [{"text": tts_text}]}]
        assert f"Gemini TTS first sentence for {lang.upper()}: {gdb._first_spoken_sentence(tts_text)}" in caplog.text
        assert manifest["audioFile"] == mp3_path.name
        assert mp3_path.name.startswith(f"briefing-{lang}-")
        assert mp3_path.name.endswith(".mp3")
        assert tts_text.startswith(expected_greetings[lang])
        for forbidden in forbidden_substrings:
            assert forbidden not in tts_text
        for ch in ('"', "«", "»", "„", "“", "”", "#", "*", "_", "~", "`", "^", "[", "]"):
            assert ch not in tts_text

        assert manifest["durationSec"] == 24.0
        segs = manifest["segments"]
        assert len(segs) == 5
        assert segs[0]["startSec"] == 0.0
        for i in range(1, len(segs)):
            assert segs[i]["startSec"] == segs[i - 1]["endSec"]
        assert segs[-1]["endSec"] == 24.0

        intro_dur = segs[0]["endSec"] - segs[0]["startSec"]
        story_dur = segs[1]["endSec"] - segs[1]["startSec"]
        assert story_dur > intro_dur


def test_gemini_smoothing_rejects_meta_preface_and_enforces_json_schema(monkeypatch) -> None:
    import asyncio
    import json as json_module
    import httpx
    from scripts import generate_daily_briefing as gdb

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_CALL_DELAY_SEC", "0")
    segment = gdb.DraftSegment(
        text="Guten Morgen und willkommen zum Markt-Briefing.",
        headline="Markt-Briefing",
        topic="overview",
        sentiment="neutral",
        source="Aurevial Briefing",
        url="",
        image_url=None,
        lead="",
    )
    pulse = gdb.SentimentPulse(
        positive_count=0,
        neutral_count=1,
        negative_count=0,
        positive_pct=0,
        neutral_pct=100,
        negative_pct=0,
        total=1,
        unique_sources=1,
        avg_score=50,
        mood="neutral",
    )
    captured_payloads: list[dict] = []

    async def fake_post(self, url, headers=None, json=None):  # noqa: A002
        captured_payloads.append(json)
        request = httpx.Request("POST", url)
        return httpx.Response(
            200,
            json={
                "candidates": [
                    {
                        "content": {
                            "parts": [
                                {
                                    "text": json_module.dumps(
                                        ["Guten Morgen. Moderator: Hier ist das Skript: Guten Morgen."]
                                    )
                                }
                            ]
                        }
                    }
                ]
            },
            request=request,
        )

    monkeypatch.setattr(httpx.AsyncClient, "post", fake_post)
    result = asyncio.run(
        gdb.smooth_segments_with_gemini(
            [segment],
            lang="de",
            edition="morning",
            pulse=pulse,
        )
    )

    assert result == [segment]
    assert captured_payloads[0]["generationConfig"]["responseJsonSchema"] == {
        "type": "array",
        "items": {"type": "string"},
        "minItems": 1,
        "maxItems": 1,
    }


def test_briefing_draft_carries_normalized_related_tickers() -> None:
    from datetime import datetime, timezone
    from scripts import generate_daily_briefing as gdb

    assert gdb.normalize_related_tickers([" nvda", "NVDA", "sap.de", "bad ticker", "", "AAPL"]) == [
        "NVDA",
        "SAP.DE",
        "AAPL",
    ]

    article = NewsArticleItem(
        id="de-tech-1",
        title="Chipnachfrage zieht an",
        summary="Halbleiterkonzerne melden steigende Nachfrage nach Rechenzentrumskapazitäten.",
        source="Quelle",
        published_at="2026-12-23T05:00:00+00:00",
        category="companies",
        category_label="Tech",
        original_url="https://example.com/tech",
        url="https://example.com/tech",
        language="de",
        topics=["tech_ai"],
        related_tickers=["nvda", "NVDA", "amd"],
        sentiment_score=70.0,
        sentiment_label="positive",
    )
    _pulse, segments = gdb.build_briefing_draft(
        [article], lang="de", now=datetime(2026, 12, 23, 6, 0, tzinfo=timezone.utc)
    )

    assert segments[0].related_tickers == []
    assert segments[-1].related_tickers == []
    story_tickers = [seg.related_tickers for seg in segments[1:-1]]
    assert ["NVDA", "AMD"] in story_tickers


def test_first_tts_sentence_respects_localized_date_punctuation() -> None:
    from scripts.generate_daily_briefing import _first_spoken_sentence

    assert _first_spoken_sentence("Guten Morgen zum 23. Dezember. Heute starten wir.") == (
        "Guten Morgen zum 23. Dezember."
    )
    assert _first_spoken_sentence("Good morning for December 23. Today we begin.") == (
        "Good morning for December 23."
    )
    assert _first_spoken_sentence("Доброе утро, выпуск за 23 декабря. Сегодня обзор.") == (
        "Доброе утро, выпуск за 23 декабря."
    )


def test_gemini_pacing_and_429_retry_backoff_and_edge_fallback(
    monkeypatch,
    tmp_path,
) -> None:
    import asyncio
    from datetime import datetime, timezone
    import shutil
    import time
    import httpx
    from scripts import generate_daily_briefing as gdb

    # Env var parsing checks.
    monkeypatch.delenv("GEMINI_CALL_DELAY_SEC", raising=False)
    assert gdb._get_gemini_call_delay_sec() == 15.0
    monkeypatch.setenv("GEMINI_CALL_DELAY_SEC", "0")
    assert gdb._get_gemini_call_delay_sec() == 0.0
    monkeypatch.setenv("GEMINI_CALL_DELAY_SEC", "not-a-number")
    assert gdb._get_gemini_call_delay_sec() == 15.0
    monkeypatch.setenv("GEMINI_CALL_DELAY_SEC", "-5")
    assert gdb._get_gemini_call_delay_sec() == 15.0

    # GeminiCallPacer sleep behavior.
    clock = [100.0]
    pacer_sleeps: list[float] = []
    monkeypatch.setattr(time, "monotonic", lambda: clock[0])

    async def fake_sleep(seconds: float) -> None:
        pacer_sleeps.append(seconds)
        clock[0] += seconds

    monkeypatch.setattr(asyncio, "sleep", fake_sleep)

    pacer = gdb.GeminiCallPacer(delay_sec=15.0)
    asyncio.run(pacer.wait_before_call(purpose="text", lang="de"))
    assert pacer_sleeps == []
    pacer.mark_call_finished()
    clock[0] += 2.5
    asyncio.run(pacer.wait_before_call(purpose="TTS", lang="de"))
    assert pacer_sleeps == [12.5]

    # _post_gemini_with_retry: Retry-After header followed by HTTP 200.
    retry_sleeps: list[float] = []

    async def capture_sleep(seconds: float) -> None:
        retry_sleeps.append(seconds)

    monkeypatch.setattr(asyncio, "sleep", capture_sleep)

    attempts_with_header = [0]

    async def post_retry_after(self, url, headers=None, json=None):  # noqa: A002
        attempts_with_header[0] += 1
        req = httpx.Request("POST", url)
        if attempts_with_header[0] == 1:
            return httpx.Response(429, headers={"Retry-After": "25"}, text="rate limited", request=req)
        return httpx.Response(200, json={"ok": True}, request=req)

    monkeypatch.setattr(httpx.AsyncClient, "post", post_retry_after)
    resp = asyncio.run(
        gdb._post_gemini_with_retry(
            url="https://generativelanguage.googleapis.com/v1beta/models/test:generateContent",
            api_key="test-key",
            payload={"contents": []},
            purpose="TTS",
            lang="de",
            timeout=10.0,
        )
    )
    assert resp.status_code == 200
    assert attempts_with_header[0] == 2
    assert retry_sleeps == [25.0]

    # _post_gemini_with_retry: persistent 429 without Retry-After -> 20s, 40s (max 2 retries).
    retry_sleeps.clear()
    attempts_persistent = [0]

    async def post_always_429(self, url, headers=None, json=None):  # noqa: A002
        attempts_persistent[0] += 1
        req = httpx.Request("POST", url)
        return httpx.Response(429, text="quota exceeded", request=req)

    monkeypatch.setattr(httpx.AsyncClient, "post", post_always_429)
    resp_429 = asyncio.run(
        gdb._post_gemini_with_retry(
            url="https://generativelanguage.googleapis.com/v1beta/models/test:generateContent",
            api_key="test-key",
            payload={"contents": []},
            purpose="TTS",
            lang="en",
            timeout=10.0,
        )
    )
    assert resp_429.status_code == 429
    assert attempts_persistent[0] == 3
    assert retry_sleeps == [20.0, 40.0]

    # generate_for_language falls back cleanly to edge-tts after Gemini TTS exhausts 429 retries.
    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setenv("GEMINI_CALL_DELAY_SEC", "0")
    monkeypatch.setattr(shutil, "which", lambda cmd: "/usr/bin/ffmpeg" if cmd == "ffmpeg" else None)

    tts_attempts = [0]

    async def post_text_ok_tts_429(self, url, headers=None, json=None):  # noqa: A002
        req = httpx.Request("POST", url)
        if "tts" in url.lower():
            tts_attempts[0] += 1
            return httpx.Response(429, text="quota exceeded", request=req)
        return httpx.Response(500, text="skip smoothing", request=req)

    edge_calls: list[str] = []
    synthetic_seg_mp3 = _make_synthetic_mp3(100)  # 2.40 s per segment

    async def fake_edge_synth(
        text: str,
        voice: str,
        rate: str = "+4%",
        pitch: str = "+0Hz",
        **_kwargs,
    ) -> bytes:
        edge_calls.append(text)
        return synthetic_seg_mp3

    monkeypatch.setattr(httpx.AsyncClient, "post", post_text_ok_tts_429)
    monkeypatch.setattr(gdb, "synthesize_segment_mp3", fake_edge_synth)

    retry_sleeps.clear()
    now = datetime(2026, 12, 22, 18, 30, tzinfo=timezone.utc)
    mp3_path, json_path, manifest = asyncio.run(
        gdb.generate_for_language(
            articles=[],
            lang="de",
            now=now,
            output_dir=tmp_path / "fallback",
        )
    )
    assert tts_attempts[0] == 3
    assert 20.0 in retry_sleeps and 40.0 in retry_sleeps
    assert len(edge_calls) == len(manifest["segments"]) == 2
    assert mp3_path.exists() and mp3_path.read_bytes() == synthetic_seg_mp3 * 2
    assert json_path.exists()
    assert manifest["durationSec"] == 4.8
    assert manifest["segments"][0]["text"].startswith("Guten Abend")

