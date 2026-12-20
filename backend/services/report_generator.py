from datetime import datetime, timezone

from models.schemas import (
    DailyMarketReport,
    DailyReportSection,
    IndexQuote,
    MarketMood,
    MoverItem,
    NewsItem,
)


def _fmt_pct(value: float | None) -> str:
    if value is None:
        return "n. v."
    return f"{value:+.2f} %".replace(".", ",")


def generate_daily_report(
    indices: list[IndexQuote],
    top_gainers: list[MoverItem],
    top_losers: list[MoverItem],
    news: list[NewsItem],
) -> DailyMarketReport:
    """Build a structured German daily market summary from live indices, movers, and news."""
    now_iso = datetime.now(timezone.utc).isoformat()

    valid_index_changes = [idx.change_percent for idx in indices if idx.change_percent is not None]
    avg_index_change = (
        sum(valid_index_changes) / len(valid_index_changes) if valid_index_changes else 0.0
    )

    if news:
        avg_sentiment = sum(item.sentiment_score for item in news) / len(news)
        pos_news = sum(1 for item in news if item.sentiment_label == "positive")
        neu_news = sum(1 for item in news if item.sentiment_label == "neutral")
        neg_news = sum(1 for item in news if item.sentiment_label == "negative")
    else:
        avg_sentiment = 50.0
        pos_news = neu_news = neg_news = 0

    # Combine index breadth and headline sentiment for overall mood classification.
    sentiment_bias = (avg_sentiment - 50.0) * 0.04
    mood_signal = avg_index_change + sentiment_bias

    if mood_signal >= 0.45:
        market_mood: MarketMood = "bullish"
        mood_label = "Freundlich"
    elif mood_signal <= -0.45:
        market_mood = "bearish"
        mood_label = "Belastet"
    else:
        market_mood = "neutral"
        mood_label = "Abwartend"

    index_map = {idx.symbol: idx for idx in indices}
    dax = index_map.get("^GDAXI")
    sp500 = index_map.get("^GSPC")
    nasdaq = index_map.get("^IXIC")

    if market_mood == "bullish":
        headline = "Konstruktives Marktumfeld: Leitindizes tendieren überwiegend freundlich"
    elif market_mood == "bearish":
        headline = "Zurückhaltung an den Börsen: Druck auf zentrale Aktienindizes"
    else:
        headline = "Gemischtes Bild: Märkte suchen nach klarer Richtung"

    summary_parts: list[str] = []
    tracked_core = [
        (name, idx.change_percent)
        for name, idx in (("DAX", dax), ("S&P 500", sp500), ("NASDAQ", nasdaq))
        if idx is not None and idx.change_percent is not None
    ]
    if tracked_core:
        formatted_core = ", ".join(f"{name} ({_fmt_pct(pct)})" for name, pct in tracked_core)
        summary_parts.append(f"Im Fokus stehen heute {formatted_core}.")
    else:
        summary_parts.append("Für die zentralen Leitindizes liegen aktuell nur eingeschränkte Kursdaten vor.")

    if top_gainers:
        lead_gainer = top_gainers[0]
        summary_parts.append(
            f"Auf Einzeltitelebene führt {lead_gainer.name} ({lead_gainer.ticker}) mit {_fmt_pct(lead_gainer.change_percent)} die Gewinnerliste an"
            + (
                f", während {top_losers[0].name} ({top_losers[0].ticker}) mit {_fmt_pct(top_losers[0].change_percent)} am stärksten nachgibt."
                if top_losers
                else "."
            )
        )
    elif top_losers:
        lead_loser = top_losers[0]
        summary_parts.append(
            f"Den größten Rücksetzer verzeichnet {lead_loser.name} ({lead_loser.ticker}) mit {_fmt_pct(lead_loser.change_percent)}."
        )

    if news:
        summary_parts.append(
            f"Die automatisierte Auswertung von {len(news)} Schlagzeilen zeigt ein durchschnittliches Sentiment von "
            f"{avg_sentiment:.0f}/100 ({pos_news} positiv, {neu_news} neutral, {neg_news} negativ)."
        )

    highlights: list[str] = []
    positive_indices = sum(1 for pct in valid_index_changes if pct > 0)
    if valid_index_changes:
        highlights.append(
            f"Marktbreite: {positive_indices} von {len(valid_index_changes)} beobachteten Indizes im Plus (Ø {_fmt_pct(avg_index_change)})."
        )
    if top_gainers:
        highlights.append(
            f"Stärkster Gewinner: {top_gainers[0].name} ({top_gainers[0].ticker}) mit {_fmt_pct(top_gainers[0].change_percent)}."
        )
    if top_losers:
        highlights.append(
            f"Schwächster Wert: {top_losers[0].name} ({top_losers[0].ticker}) mit {_fmt_pct(top_losers[0].change_percent)}."
        )
    if news:
        top_story = max(news, key=lambda n: abs(n.sentiment_score - 50.0))
        highlights.append(
            f"Impulsgebende Meldung ({top_story.publisher}): „{top_story.title}“."
        )
    if not highlights:
        highlights.append("Aktuell stehen nur begrenzte Echtzeit-Marktdaten zur Verfügung.")

    # Section 1: Indices
    if valid_index_changes:
        best_idx = max(
            (idx for idx in indices if idx.change_percent is not None),
            key=lambda i: i.change_percent or 0.0,
        )
        worst_idx = min(
            (idx for idx in indices if idx.change_percent is not None),
            key=lambda i: i.change_percent or 0.0,
        )
        indices_content = (
            f"Über alle {len(valid_index_changes)} erfassten Leitindizes liegt die durchschnittliche Tagesveränderung bei "
            f"{_fmt_pct(avg_index_change)}. Relative Stärke zeigt {best_idx.name} ({_fmt_pct(best_idx.change_percent)}), "
            f"während {worst_idx.name} ({_fmt_pct(worst_idx.change_percent)}) das untere Ende bildet."
        )
    else:
        indices_content = "Die Indexdaten konnten vorübergehend nicht vollständig abgerufen werden. Bitte später erneut aktualisieren."

    # Section 2: Movers
    mover_sentences: list[str] = []
    if top_gainers:
        gainers_str = ", ".join(
            f"{m.ticker} ({_fmt_pct(m.change_percent)})" for m in top_gainers[:3]
        )
        mover_sentences.append(f"Auf der Gewinnerseite überzeugen in der Watchlist vor allem {gainers_str}.")
    if top_losers:
        losers_str = ", ".join(
            f"{m.ticker} ({_fmt_pct(m.change_percent)})" for m in top_losers[:3]
        )
        mover_sentences.append(f"Abgabedruck verzeichnen hingegen {losers_str}.")
    movers_content = (
        " ".join(mover_sentences)
        if mover_sentences
        else "Aktuell konnten keine auffälligen Tagesbewegungen innerhalb der Watchlist ermittelt werden."
    )

    # Section 3: News & Sentiment
    if news:
        tone_desc = (
            "überwiegend optimistisch"
            if avg_sentiment >= 58
            else "merklich vorsichtig"
            if avg_sentiment <= 42
            else "weitgehend ausgeglichen"
        )
        news_content = (
            f"Die Schlagzeilenlage fällt heute {tone_desc} aus (Ø Score {avg_sentiment:.0f}/100). "
            f"Von {len(news)} ausgewerteten Artikeln wurden {pos_news} positiv, {neu_news} neutral und {neg_news} negativ eingestuft."
        )
    else:
        news_content = "Derzeit liegen keine aktuellen Markt-Schlagzeilen für eine Sentiment-Auswertung vor."

    sections = [
        DailyReportSection(heading="Leitindizes & Marktbreite", content=indices_content),
        DailyReportSection(heading="Top Mover im Fokus", content=movers_content),
        DailyReportSection(heading="Nachrichtenlage & Sentiment", content=news_content),
    ]

    return DailyMarketReport(
        headline=headline,
        market_mood=market_mood,
        mood_label=mood_label,
        summary=" ".join(summary_parts),
        highlights=highlights,
        sections=sections,
        generated_at=now_iso,
    )
