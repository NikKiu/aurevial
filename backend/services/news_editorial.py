from datetime import datetime, timezone
import math

from models.schemas import (
    NewsArticleItem,
    NewsDetailResponse,
    NewsDetailSection,
)

CATEGORY_LABELS_DE: dict[str, str] = {
    "markets": "Märkte",
    "companies": "Unternehmen",
    "politics": "Politik & Wirtschaft",
}

_MARKET_CONTEXT_BY_CATEGORY: dict[str, str] = {
    "markets": (
        "Bewegungen auf Ebene der Leitindizes, Anleiherenditen oder breiter Sektortrends "
        "beeinflussen häufig die Risikobereitschaft institutioneller Investoren. "
        "Kursschwankungen einzelner Aktien sind in solchen Phasen stark mit dem Gesamtmarkt korreliert."
    ),
    "companies": (
        "Unternehmensmeldungen zu Quartalszahlen, Prognosen, Produktstarts oder Analysten-Einschätzungen "
        "steuern kurzfristig die Bewertung einzelner Titel und liefern oft Rückschlüsse auf die Dynamik "
        "der gesamten Branche — etwa bei Margen, Nachfrage oder Investitionszyklen."
    ),
    "politics": (
        "Geldpolitik, Zinsentscheidungen, Fiskalprogramme, Handelszölle und geopolitische Spannungen "
        "verändern die Diskontierungsfaktoren und Gewinnmargen über Ländergrenzen hinweg. "
        "Besonders zinssensitive Wachstumswerte, Exportkonzerne sowie Rohstoff- und Devisenmärkte "
        "reagieren empfindlich auf neue Impulse."
    ),
}


def build_news_detail(
    article: NewsArticleItem,
    matched_keywords: list[str],
) -> NewsDetailResponse:
    """Create a structured German editorial blogpost view from a curated NewsArticleItem."""
    sentiment_desc = (
        "positiv"
        if article.sentiment_label == "positive"
        else "negativ"
        if article.sentiment_label == "negative"
        else "neutral / abwartend"
    )

    tickers_text = (
        ", ".join(article.related_tickers)
        if article.related_tickers
        else "keine eindeutigen Einzeltitel verknüpft (eher breiter Marktimpuls)"
    )

    intro_content = (
        f"Der Artikel von {article.source} wird dem Bereich „{article.category_label}“ zugeordnet. "
        f"{article.summary}"
    )

    market_why_content = _MARKET_CONTEXT_BY_CATEGORY.get(
        article.category,
        _MARKET_CONTEXT_BY_CATEGORY["markets"],
    )

    if article.related_tickers:
        affected_content = (
            f"Im direkten Zusammenhang mit dieser Meldung stehen folgende Symbole: {tickers_text}. "
            "Ein Klick auf ein Ticker-Badge führt direkt zur aktuellen Kursanalyse, Analysten-Kurszielspanne "
            "und automatisierten Score-Aufschlüsselung."
        )
    else:
        affected_content = (
            "Diese Nachricht betrifft in erster Linie den Gesamtmarkt, Währungen oder konjunkturelle "
            "Rahmenbedingungen und wirkt daher indirekt über Indizes wie DAX, S&P 500 oder NASDAQ Composite."
        )

    if matched_keywords:
        kw_list = ", ".join(f"„{kw}“" for kw in matched_keywords[:6])
        sentiment_content = (
            f"Die automatisierte Keyword-Heuristik bewertet die Schlagzeile mit "
            f"{article.sentiment_score:.0f}/100 Punkten ({sentiment_desc}). "
            f"Ausschlaggebend waren unter anderem die Signalbegriffe {kw_list}. "
            "Hinweis: Das Sentiment basiert ausschließlich auf Überschrift und Kurztext und ersetzt "
            "keine vollständige Lektüre der Originalquelle."
        )
    else:
        sentiment_content = (
            f"Die automatisierte Keyword-Heuristik stuft den Ton dieser Meldung mit "
            f"{article.sentiment_score:.0f}/100 Punkten als {sentiment_desc} ein, "
            "da keine stark polarisierenden Signalbegriffe in der Schlagzeile erkannt wurden. "
            "Für eine fundierte Einordnung empfiehlt sich der Blick in den Originalbericht."
        )

    sections = [
        NewsDetailSection(heading="Einordnung", content=intro_content),
        NewsDetailSection(heading="Warum das für den Markt wichtig ist", content=market_why_content),
        NewsDetailSection(heading="Betroffene Aktien & Sektoren", content=affected_content),
        NewsDetailSection(heading="Sentiment-Einschätzung", content=sentiment_content),
    ]

    lang_labels = {"de": "Deutsch", "en": "Englisch", "ru": "Russisch"}
    topic_labels = {
        "macro": "Makroökonomie",
        "equities": "Aktien & Earnings",
        "tech_ai": "Tech & KI",
        "crypto": "Krypto",
        "energy_commodities": "Energie & Rohstoffe",
        "dach_eu": "DACH & Europa",
        "us_markets": "US-Märkte",
        "geopolitics": "Geopolitik",
    }
    lang_label = lang_labels.get(article.language, article.language.upper())
    topics_text = ", ".join(topic_labels.get(t, t) for t in article.topics) if article.topics else article.category_label

    takeaways = [
        f"Sprache: {lang_label} · Themen: {topics_text} · Quelle: {article.source}.",
        f"Automatisiertes Sentiment: {article.sentiment_score:.0f}/100 ({sentiment_desc}).",
        (
            f"Direkt verknüpfte Symbole: {', '.join(article.related_tickers[:4])}."
            if article.related_tickers
            else "Fokus liegt auf dem breiten Marktumfeld bzw. Makro-Trends."
        ),
    ]

    total_words = sum(len(s.content.split()) for s in sections) + len(article.summary.split())
    reading_time = max(2, math.ceil(total_words / 180))

    return NewsDetailResponse(
        id=article.id,
        title=article.title,
        summary=article.summary,
        source=article.source,
        published_at=article.published_at,
        category=article.category,
        category_label=article.category_label,
        image_url=article.image_url,
        original_url=article.original_url,
        language=article.language,
        topics=article.topics,
        related_tickers=article.related_tickers,
        sentiment_score=article.sentiment_score,
        sentiment_label=article.sentiment_label,
        matched_keywords=matched_keywords[:8],
        reading_time_minutes=reading_time,
        key_takeaways=takeaways,
        sections=sections,
        updated_at=datetime.now(timezone.utc).isoformat(),
    )
