import math
import re
from typing import Any

from models.schemas import (
    AnalystTargets,
    NewsItem,
    RatingDistribution,
    ScoreBreakdown,
    ScoreComponent,
    ScoreComponentKey,
    SentimentLabel,
    SignalCategory,
)

BASE_WEIGHTS: dict[str, float] = {
    "analyst": 0.45,
    "sentiment": 0.30,
    "momentum": 0.25,
}

# Order matters only within regex compilation: multi-word phrases are compiled before single tokens.
_STRONG_POSITIVE_KEYWORDS: tuple[str, ...] = (
    "beat estimates",
    "record high",
    "record revenue",
    "strong buy",
    "raises guidance",
    "guidance raised",
    "beats",
    "upgrades",
    "upgraded",
    "outperform",
    "surges",
    "soars",
    "breakthrough",
    "rekord",
    "übertrifft",
    "angehoben",
    "kaufempfehlung",
    "рекорд",
    "рекордный",
    "превысил",
    "превысили",
    "взлетел",
    "взлетели",
    "повысил прогноз",
    "прорыв",
)

_MODERATE_POSITIVE_KEYWORDS: tuple[str, ...] = (
    "dividend hike",
    "growth",
    "rally",
    "rallies",
    "gains",
    "profit",
    "bullish",
    "buy",
    "expansion",
    "partnership",
    "approval",
    "buyback",
    "momentum",
    "optimism",
    "rebound",
    "strong",
    "jump",
    "jumps",
    "wachstum",
    "gewinn",
    "steigt",
    "positiv",
    "stark",
    "erholt",
    "zulassung",
    "рост",
    "растет",
    "растут",
    "прибыль",
    "вырос",
    "выросли",
    "укрепляется",
    "укрепился",
    "дивиденды",
    "восстановление",
    "подорожал",
    "оптимизм",
)

_STRONG_NEGATIVE_KEYWORDS: tuple[str, ...] = (
    "missed estimates",
    "cuts guidance",
    "guidance cut",
    "profit warning",
    "misses",
    "downgrades",
    "downgraded",
    "plunges",
    "crashes",
    "lawsuit",
    "investigation",
    "fraud",
    "bankruptcy",
    "recall",
    "gewinnwarnung",
    "stürzt",
    "einbruch",
    "skandal",
    "herabgestuft",
    "insolvenz",
    "обвал",
    "рухнул",
    "рухнули",
    "банкротство",
    "дефолт",
    "мошенничество",
    "кризис",
    "рецессия",
    "снизил прогноз",
)

_MODERATE_NEGATIVE_KEYWORDS: tuple[str, ...] = (
    "falls",
    "drops",
    "slumps",
    "decline",
    "loss",
    "bearish",
    "sell",
    "risk",
    "weak",
    "slowdown",
    "layoffs",
    "tariff",
    "fine",
    "pressure",
    "headwind",
    "concern",
    "warning",
    "fällt",
    "verlust",
    "risiko",
    "schwach",
    "druck",
    "rückgang",
    "klage",
    "belastet",
    "падение",
    "снижение",
    "снизился",
    "снизились",
    "упал",
    "упали",
    "убыток",
    "риск",
    "санкции",
    "пошлины",
    "давление",
    "инфляция",
    "замедление",
)

_WEIGHTED_PATTERNS: list[tuple[str, float, re.Pattern[str]]] = []


def _compile_patterns() -> None:
    entries: list[tuple[str, float]] = [
        *[(kw, 2.0) for kw in _STRONG_POSITIVE_KEYWORDS],
        *[(kw, 1.0) for kw in _MODERATE_POSITIVE_KEYWORDS],
        *[(kw, -2.0) for kw in _STRONG_NEGATIVE_KEYWORDS],
        *[(kw, -1.0) for kw in _MODERATE_NEGATIVE_KEYWORDS],
    ]
    # Match longer phrases first so their spans prevent double-counting overlapping sub-words.
    entries.sort(key=lambda item: len(item[0]), reverse=True)
    for keyword, weight in entries:
        pattern = re.compile(rf"(?<!\w){re.escape(keyword)}(?!\w)", re.IGNORECASE)
        _WEIGHTED_PATTERNS.append((keyword, weight, pattern))


_compile_patterns()

_RECOMMENDATION_KEY_SCORES: dict[str, float] = {
    "strong_buy": 92.0,
    "buy": 76.0,
    "outperform": 74.0,
    "hold": 50.0,
    "underperform": 28.0,
    "sell": 18.0,
    "strong_sell": 8.0,
}


def _clamp(value: float, low: float = 0.0, high: float = 100.0) -> float:
    return max(low, min(high, value))


def _format_de_num(value: float, decimals: int = 1, signed: bool = False) -> str:
    formatted = f"{value:+.{decimals}f}" if signed else f"{value:.{decimals}f}"
    return formatted.replace(".", ",")


def classify_signal(score: int) -> SignalCategory:
    if score >= 75:
        return "Strong Buy"
    if score >= 60:
        return "Watch"
    if score >= 40:
        return "Hold"
    return "Avoid"


def score_headline_sentiment(title: str) -> tuple[float, SentimentLabel, list[str]]:
    """Score a news headline from 0 (very negative) to 100 (very positive)."""
    if not title:
        return 50.0, "neutral", []
    title = title.strip()[:500]
    if not title:
        return 50.0, "neutral", []

    occupied_spans: list[tuple[int, int]] = []
    matched_keywords: list[str] = []
    raw_score = 0.0

    for keyword, weight, pattern in _WEIGHTED_PATTERNS:
        for match in pattern.finditer(title):
            start, end = match.span()
            if any(not (end <= s or start >= e) for s, e in occupied_spans):
                continue
            occupied_spans.append((start, end))
            matched_keywords.append(keyword)
            raw_score += weight
            break

    normalized = round(50.0 + 50.0 * math.tanh(raw_score / 2.5), 1)
    if normalized >= 58.0:
        label: SentimentLabel = "positive"
    elif normalized <= 42.0:
        label = "negative"
    else:
        label = "neutral"

    return normalized, label, matched_keywords


def enrich_news_with_sentiment(raw_items: list[dict[str, Any]]) -> list[NewsItem]:
    """Convert normalized raw news dicts into sentiment-annotated NewsItem objects."""
    enriched: list[NewsItem] = []
    for item in raw_items:
        title = str(item.get("title") or "").strip()
        if not title:
            continue
        sentiment_score, sentiment_label, keywords = score_headline_sentiment(title)
        enriched.append(
            NewsItem(
                title=title,
                publisher=str(item.get("publisher") or "Unbekannt").strip() or "Unbekannt",
                link=str(item.get("link") or "").strip(),
                published_at=item.get("published_at"),
                related_ticker=item.get("related_ticker"),
                sentiment_score=sentiment_score,
                sentiment_label=sentiment_label,
                matched_keywords=keywords,
            )
        )
    return enriched


def _evaluate_analyst_component(
    analyst_targets: AnalystTargets,
    rating_distribution: RatingDistribution,
    current_price: float | None,
) -> tuple[float | None, str, dict[str, float | int | str | None]]:
    upside_pct = analyst_targets.upside_percent
    if upside_pct is None and current_price and current_price > 0 and analyst_targets.mean and analyst_targets.mean > 0:
        upside_pct = ((analyst_targets.mean - current_price) / current_price) * 100.0

    upside_score: float | None = None
    if upside_pct is not None:
        if upside_pct >= 0:
            upside_score = min(100.0, 50.0 + (upside_pct / 30.0) * 50.0)
        else:
            upside_score = max(0.0, 50.0 + (upside_pct / 20.0) * 50.0)

    consensus_score: float | None = None
    consensus_label: str | None = None
    bullish_count_data: int | None = None
    rating_total_data: int | None = None
    matched_rec_key: str | None = None
    if rating_distribution.total > 0:
        weighted_sum = (
            rating_distribution.strong_buy * 100.0
            + rating_distribution.buy * 78.0
            + rating_distribution.hold * 50.0
            + rating_distribution.sell * 22.0
            + rating_distribution.strong_sell * 0.0
        )
        consensus_score = weighted_sum / rating_distribution.total
        bullish_count = rating_distribution.strong_buy + rating_distribution.buy
        bullish_count_data = bullish_count
        rating_total_data = rating_distribution.total
        consensus_label = f"{bullish_count}/{rating_distribution.total} Buy/Strong Buy"
    elif analyst_targets.recommendation_key:
        rec_key = analyst_targets.recommendation_key.lower().replace(" ", "_")
        if rec_key in _RECOMMENDATION_KEY_SCORES:
            consensus_score = _RECOMMENDATION_KEY_SCORES[rec_key]
            matched_rec_key = analyst_targets.recommendation_key
            consensus_label = f"Konsens: {analyst_targets.recommendation_key.replace('_', ' ').title()}"

    detail_data: dict[str, float | int | str | None] = {
        "upside_percent": round(upside_pct, 2) if upside_pct is not None else None,
        "bullish_count": bullish_count_data,
        "rating_total": rating_total_data,
        "recommendation_key": matched_rec_key,
    }

    if upside_score is None and consensus_score is None:
        return None, "Keine Analysten-Kursziele oder Ratings verfügbar.", detail_data

    if upside_score is not None and consensus_score is not None:
        combined = round(0.65 * upside_score + 0.35 * consensus_score, 1)
        detail = f"Upside {_format_de_num(upside_pct, 1, signed=True)} % zum Kursziel-Ø"
        if consensus_label:
            detail = f"{detail} · {consensus_label}"
        return combined, detail, detail_data

    if upside_score is not None and upside_pct is not None:
        return (
            round(upside_score, 1),
            f"Upside {_format_de_num(upside_pct, 1, signed=True)} % (ohne Rating-Verteilung)",
            detail_data,
        )

    assert consensus_score is not None
    return (
        round(consensus_score, 1),
        f"{consensus_label or 'Analysten-Konsens'} (ohne Kursziel)",
        detail_data,
    )


def _evaluate_sentiment_component(
    news: list[NewsItem],
) -> tuple[float | None, str, dict[str, float | int | str | None]]:
    sample = news[:10]
    if not sample:
        return (
            None,
            "Keine aktuellen Schlagzeilen für eine Sentiment-Bewertung gefunden.",
            {
                "sample_count": 0,
                "positive_count": 0,
                "neutral_count": 0,
                "negative_count": 0,
            },
        )

    avg_score = round(sum(item.sentiment_score for item in sample) / len(sample), 1)
    pos_count = sum(1 for item in sample if item.sentiment_label == "positive")
    neu_count = sum(1 for item in sample if item.sentiment_label == "neutral")
    neg_count = sum(1 for item in sample if item.sentiment_label == "negative")
    detail = f"{len(sample)} Schlagzeilen: {pos_count} positiv, {neu_count} neutral, {neg_count} negativ"
    detail_data: dict[str, float | int | str | None] = {
        "sample_count": len(sample),
        "positive_count": pos_count,
        "neutral_count": neu_count,
        "negative_count": neg_count,
    }
    return avg_score, detail, detail_data


def _evaluate_momentum_component(
    return_30d_percent: float | None,
    distance_to_sma50_percent: float | None,
    distance_to_sma30_percent: float | None,
) -> tuple[float | None, str, dict[str, float | int | str | None]]:
    return_score: float | None = None
    if return_30d_percent is not None:
        return_score = _clamp(50.0 + return_30d_percent * 2.5)

    sma_distance = distance_to_sma50_percent
    sma_label = "SMA-50"
    if sma_distance is None and distance_to_sma30_percent is not None:
        sma_distance = distance_to_sma30_percent
        sma_label = "SMA-30"

    sma_score: float | None = None
    if sma_distance is not None:
        sma_score = _clamp(50.0 + sma_distance * (50.0 / 15.0))

    detail_data: dict[str, float | int | str | None] = {
        "return_30d_percent": round(return_30d_percent, 2) if return_30d_percent is not None else None,
        "sma_distance_percent": round(sma_distance, 2) if sma_distance is not None else None,
        "sma_label": sma_label if sma_distance is not None else None,
    }

    if return_score is None and sma_score is None:
        return None, "Zu wenige historische Kursdaten für Momentum-Berechnung.", detail_data

    if return_score is not None and sma_score is not None and return_30d_percent is not None and sma_distance is not None:
        combined = round(0.55 * return_score + 0.45 * sma_score, 1)
        detail = (
            f"30T-Rendite {_format_de_num(return_30d_percent, 1, signed=True)} % · "
            f"Abstand {sma_label}: {_format_de_num(sma_distance, 1, signed=True)} %"
        )
        return combined, detail, detail_data

    if return_score is not None and return_30d_percent is not None:
        return (
            round(return_score, 1),
            f"30T-Rendite {_format_de_num(return_30d_percent, 1, signed=True)} %",
            detail_data,
        )

    assert sma_score is not None and sma_distance is not None
    return (
        round(sma_score, 1),
        f"Abstand {sma_label}: {_format_de_num(sma_distance, 1, signed=True)} %",
        detail_data,
    )


def calculate_stock_score(
    analyst_targets: AnalystTargets,
    rating_distribution: RatingDistribution,
    news: list[NewsItem],
    return_30d_percent: float | None,
    distance_to_sma50_percent: float | None,
    distance_to_sma30_percent: float | None = None,
    current_price: float | None = None,
) -> ScoreBreakdown:
    """Compute transparent 0–100 score with dynamic weight redistribution for missing signals."""
    effective_price = current_price if current_price is not None else analyst_targets.current_price

    analyst_score, analyst_detail, analyst_detail_data = _evaluate_analyst_component(
        analyst_targets=analyst_targets,
        rating_distribution=rating_distribution,
        current_price=effective_price,
    )
    sentiment_score, sentiment_detail, sentiment_detail_data = _evaluate_sentiment_component(news)
    momentum_score, momentum_detail, momentum_detail_data = _evaluate_momentum_component(
        return_30d_percent=return_30d_percent,
        distance_to_sma50_percent=distance_to_sma50_percent,
        distance_to_sma30_percent=distance_to_sma30_percent,
    )

    raw_components: list[
        tuple[ScoreComponentKey, str, float | None, str, dict[str, float | int | str | None]]
    ] = [
        ("analyst", "Analysten-Upside & Konsens", analyst_score, analyst_detail, analyst_detail_data),
        ("sentiment", "News-Sentiment", sentiment_score, sentiment_detail, sentiment_detail_data),
        ("momentum", "Kurs-Momentum", momentum_score, momentum_detail, momentum_detail_data),
    ]

    total_available_weight = sum(
        BASE_WEIGHTS[key] for key, _, score, _, _ in raw_components if score is not None
    )
    redistributed = total_available_weight < 0.999

    components: list[ScoreComponent] = []
    weighted_sum = 0.0
    missing_names: list[str] = []
    missing_keys: list[ScoreComponentKey] = []

    for key, name, score, detail, detail_data in raw_components:
        base_weight = BASE_WEIGHTS[key]
        available = score is not None
        if available and total_available_weight > 0:
            ratio = base_weight / total_available_weight
            effective_weight = round(ratio, 4)
            weighted_sum += score * ratio
        else:
            effective_weight = 0.0
            missing_names.append(name)
            missing_keys.append(key)

        components.append(
            ScoreComponent(
                key=key,
                name=name,
                score=score,
                base_weight=base_weight,
                effective_weight=effective_weight,
                available=available,
                detail=detail,
                detail_data=detail_data,
            )
        )

    if total_available_weight <= 0:
        return ScoreBreakdown(
            total_score=50,
            signal="Hold",
            components=components,
            summary_reason="Keine ausreichenden Daten für eine automatisierte Bewertung vorhanden (neutraler Basiswert 50).",
            data_completeness=0.0,
            redistributed_weights=True,
            missing_components=missing_keys,
            analyst_upside_percent=analyst_targets.upside_percent,
            return_30d_percent=return_30d_percent,
        )

    total_score = int(round(_clamp(weighted_sum)))
    signal = classify_signal(total_score)
    completeness = round(total_available_weight, 2)

    reason_parts: list[str] = []
    if analyst_score is not None:
        upside = analyst_targets.upside_percent
        if upside is not None:
            reason_parts.append(f"Analysten sehen {_format_de_num(upside, 1, signed=True)} % Potenzial")
        else:
            reason_parts.append(f"Analysten-Konsens bei {_format_de_num(analyst_score, 0)}/100")

    if sentiment_score is not None:
        tone = "positiv" if sentiment_score >= 58 else "negativ" if sentiment_score <= 42 else "gemischt"
        reason_parts.append(f"News-Stimmung {tone} ({_format_de_num(sentiment_score, 0)}/100)")

    if momentum_score is not None:
        if return_30d_percent is not None:
            reason_parts.append(f"30T-Momentum {_format_de_num(return_30d_percent, 1, signed=True)} %")
        else:
            reason_parts.append(f"Momentum {_format_de_num(momentum_score, 0)}/100")

    summary_reason = ", ".join(reason_parts) + "."
    if redistributed and missing_names:
        joined_missing = " und ".join(missing_names)
        summary_reason = f"{summary_reason} Gewichte umverteilt (ohne {joined_missing})."

    return ScoreBreakdown(
        total_score=total_score,
        signal=signal,
        components=components,
        summary_reason=summary_reason,
        data_completeness=completeness,
        redistributed_weights=redistributed,
        missing_components=missing_keys,
        analyst_upside_percent=analyst_targets.upside_percent,
        return_30d_percent=return_30d_percent,
    )
