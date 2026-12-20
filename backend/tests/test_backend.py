from unittest.mock import patch

from fastapi.testclient import TestClient

from main import app
from models.schemas import (
    AnalystTargets,
    DailyMarketReport,
    DailyReportSection,
    IndexQuote,
    MarketReportResponse,
    MoverItem,
    NewsItem,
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
from services.market_data import (
    TickerNotFoundError,
    normalize_signal_filter,
    parse_news_items,
    validate_ticker,
)
from services.report_generator import generate_daily_report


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

    neu_score, neu_label, _ = score_headline_sentiment("Unternehmen veröffentlicht Termin für Hauptversammlung")
    assert neu_label == "neutral"
    assert 42 < neu_score < 58


def test_scoring_full_weights_and_strong_buy() -> None:
    news = enrich_news_with_sentiment(
        [
            {"title": "Company beats estimates and raises guidance", "publisher": "Reuters", "link": "https://a.example"},
            {"title": "Strong growth and buyback optimism lift shares", "publisher": "Bloomberg", "link": "https://b.example"},
        ]
    )
    score = calculate_stock_score(
        analyst_targets=AnalystTargets(
            current_price=100.0, low=110.0, mean=130.0, median=128.0, high=150.0, upside_percent=30.0
        ),
        rating_distribution=RatingDistribution(strong_buy=15, buy=10, hold=2, sell=0, strong_sell=0, total=27),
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


def test_parse_news_items_supports_new_and_legacy_schemas() -> None:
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
            "link": "https://example.com/legacy",
            "providerPublishTime": 1766224800,
        },
        {"content": {"title": ""}},
    ]
    parsed = parse_news_items(raw, related_ticker="SAP.DE")
    assert len(parsed) == 2
    assert parsed[0]["title"] == "SAP raises guidance after cloud surge"
    assert parsed[0]["publisher"] == "Handelsblatt"
    assert parsed[0]["link"] == "https://example.com/sap"
    assert parsed[1]["title"] == "Legacy headline gains momentum"
    assert parsed[1]["publisher"] == "Reuters"
    assert parsed[1]["link"] == "https://example.com/legacy"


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


def test_api_endpoints_and_cors() -> None:
    client = TestClient(app)

    res_health = client.get("/health", headers={"Origin": "http://localhost:3000"})
    assert res_health.status_code == 200
    assert res_health.json()["status"] == "ok"
    assert res_health.headers.get("access-control-allow-origin") == "http://localhost:3000"

    sample_market = MarketReportResponse(
        indices=[IndexQuote(symbol="^GDAXI", name="DAX", region="DE", price=20100.0, change=50.0, change_percent=0.25, currency="EUR")],
        top_gainers=[MoverItem(ticker="AAPL", name="Apple Inc.", price=225.0, change=3.0, change_percent=1.35, currency="USD")],
        top_losers=[MoverItem(ticker="IFX.DE", name="Infineon", price=33.0, change=-0.4, change_percent=-1.2, currency="EUR")],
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
        analyst_targets=AnalystTargets(current_price=225.0, low=190.0, mean=250.0, high=280.0, upside_percent=11.11),
        rating_distribution=RatingDistribution(strong_buy=10, buy=15, hold=5, sell=1, strong_sell=0, total=31),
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

    with patch("main.get_stock_detail", return_value=sample_stock) as mock_stock:
        r = client.get("/api/stock/AAPL?range=1M")
        assert r.status_code == 200
        assert r.json()["ticker"] == "AAPL"
        mock_stock.assert_called_once_with("AAPL", "1M")

    # Invalid ticker syntax (real validation)
    r_bad = client.get("/api/stock/BAD$$$")
    assert r_bad.status_code == 400

    # Ticker not found
    with patch("main.get_stock_detail", side_effect=TickerNotFoundError("Nicht gefunden")):
        r_404 = client.get("/api/stock/UNKNOWN")
        assert r_404.status_code == 404

    with patch("main.get_recommendations", return_value=sample_recs) as mock_rec:
        r_rec = client.get("/api/recommendations?signal=Strong%20Buy")
        assert r_rec.status_code == 200
        assert r_rec.json()["items"][0]["signal"] == "Strong Buy"
        mock_rec.assert_called_once_with("Strong Buy")

    r_rec_bad = client.get("/api/recommendations?signal=Invalid")
    assert r_rec_bad.status_code == 400
