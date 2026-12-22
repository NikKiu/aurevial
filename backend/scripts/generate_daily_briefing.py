from __future__ import annotations

import argparse
import asyncio
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
import json
import logging
import math
import os
from pathlib import Path
import re
import sys
from typing import Any

from dotenv import load_dotenv
import edge_tts
import httpx

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from core.security import sanitize_external_url  # noqa: E402
from models.schemas import (  # noqa: E402
    NewsArticleItem,
    NewsLanguage,
    NewsTopic,
    SentimentLabel,
)
from services.news_aggregator import (  # noqa: E402
    ALLOWED_LANGUAGES,
    fetch_aggregated_news_async,
)

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("daily_briefing")

VOICE_MAP: dict[NewsLanguage, str] = {
    "de": "de-DE-ConradNeural",
    "en": "en-US-AndrewNeural",
    "ru": "ru-RU-DmitryNeural",
}

TOPIC_PRIORITY_ORDER: tuple[NewsTopic, ...] = (
    "macro",
    "equities",
    "tech_ai",
    "energy_commodities",
    "geopolitics",
    "dach_eu",
    "us_markets",
    "crypto",
)

TOPIC_LABELS: dict[NewsLanguage, dict[str, str]] = {
    "de": {
        "macro": "Makroökonomie",
        "equities": "Aktien und Ergebnisse",
        "tech_ai": "Tech und KI",
        "energy_commodities": "Energie und Rohstoffe",
        "geopolitics": "Geopolitik",
        "dach_eu": "DACH und Europa",
        "us_markets": "US-Märkte",
        "crypto": "Krypto",
        "overview": "Marktüberblick",
        "summary": "Fazit",
    },
    "en": {
        "macro": "Macroeconomics",
        "equities": "Equities and Earnings",
        "tech_ai": "Tech and AI",
        "energy_commodities": "Energy and Commodities",
        "geopolitics": "Geopolitics",
        "dach_eu": "Europe",
        "us_markets": "US Markets",
        "crypto": "Crypto",
        "overview": "Market Overview",
        "summary": "Takeaway",
    },
    "ru": {
        "macro": "Макроэкономика",
        "equities": "Акции и отчёты",
        "tech_ai": "Технологии и ИИ",
        "energy_commodities": "Энергетика и сырьё",
        "geopolitics": "Геополитика",
        "dach_eu": "Европа",
        "us_markets": "Рынки США",
        "crypto": "Криптовалюты",
        "overview": "Обзор рынка",
        "summary": "Итог",
    },
}

MOOD_LABELS: dict[NewsLanguage, dict[SentimentLabel, str]] = {
    "de": {
        "positive": "konstruktiv und überwiegend positiv",
        "neutral": "ausgewogen und abwartend",
        "negative": "vorsichtig und eher belastet",
    },
    "en": {
        "positive": "constructive and broadly positive",
        "neutral": "balanced and wait-and-see",
        "negative": "cautious and tilted lower",
    },
    "ru": {
        "positive": "конструктивным и преимущественно позитивным",
        "neutral": "сбалансированным и выжидательным",
        "negative": "осторожным и сдержанным",
    },
}

SENTIMENT_NOTE: dict[NewsLanguage, dict[SentimentLabel, str]] = {
    "de": {
        "positive": "Die Tendenz ist positiv.",
        "neutral": "Die Stimmung bleibt neutral.",
        "negative": "Der Ton ist eher verhalten.",
    },
    "en": {
        "positive": "The tone is positive.",
        "neutral": "Sentiment remains neutral.",
        "negative": "The tone leans cautious.",
    },
    "ru": {
        "positive": "Тон новости позитивный.",
        "neutral": "Оценка остаётся нейтральной.",
        "negative": "Тон новости скорее сдержанный.",
    },
}

BOILERPLATE_PREFIXES = (
    "aktueller bericht von",
    "latest report from",
    "актуальный материал",
)

_URL_RE = re.compile(r"https?://\S+", re.IGNORECASE)
_WHITESPACE_RE = re.compile(r"\s+")
_QUOTES_RE = re.compile(r"[«»„“”\"]+")
_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")

# MPEG Layer III bitrate & sample-rate tables (kbps / Hz).
_BITRATE_MPEG1_L3 = (0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 0)
_BITRATE_MPEG2_L3 = (0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160, 0)
_SAMPLE_RATES = {
    3: (44100, 48000, 32000),  # MPEG-1
    2: (22050, 24000, 16000),  # MPEG-2
    0: (11025, 12000, 8000),   # MPEG-2.5
}

MONTH_NAMES: dict[NewsLanguage, tuple[str, ...]] = {
    "de": (
        "Januar", "Februar", "März", "April", "Mai", "Juni",
        "Juli", "August", "September", "Oktober", "November", "Dezember",
    ),
    "en": (
        "January", "February", "March", "April", "May", "June",
        "July", "August", "September", "October", "November", "December",
    ),
    "ru": (
        "января", "февраля", "марта", "апреля", "мая", "июня",
        "июля", "августа", "сентября", "октября", "ноября", "декабря",
    ),
}


@dataclass(frozen=True)
class SentimentPulse:
    positive_count: int
    neutral_count: int
    negative_count: int
    positive_pct: int
    neutral_pct: int
    negative_pct: int
    total: int
    unique_sources: int
    avg_score: int
    mood: SentimentLabel


@dataclass
class DraftSegment:
    text: str
    headline: str
    topic: str
    sentiment: SentimentLabel
    source: str
    url: str


def _parse_iso(raw: str | None) -> datetime | None:
    if not raw:
        return None
    try:
        dt = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)
    except ValueError:
        return None


def _format_spoken_date(now: datetime, lang: NewsLanguage) -> str:
    month_name = MONTH_NAMES[lang][now.month - 1]
    if lang == "de":
        return f"{now.day}. {month_name}"
    if lang == "ru":
        return f"{now.day} {month_name}"
    return f"{month_name} {now.day}"


def _clean_for_speech(raw: str | None, max_words: int = 20) -> str:
    if not raw:
        return ""
    text = _URL_RE.sub("", str(raw))
    text = text.replace("//", " — ").replace("|", " ")
    text = _QUOTES_RE.sub("", text)
    text = _WHITESPACE_RE.sub(" ", text).strip()
    if not text:
        return ""
    words = text.split()
    if len(words) > max_words:
        text = " ".join(words[:max_words]).rstrip(",;:-") + "."
    elif text[-1] not in ".!?":
        text += "."
    return text


def _is_boilerplate_summary(summary: str | None) -> bool:
    norm = (summary or "").strip().lower()
    if len(norm) < 40:
        return True
    return any(norm.startswith(prefix) for prefix in BOILERPLATE_PREFIXES)


def _extract_lead_sentence(summary: str | None, max_words: int = 16) -> str:
    if _is_boilerplate_summary(summary):
        return ""
    cleaned = _URL_RE.sub("", str(summary or ""))
    cleaned = _QUOTES_RE.sub("", cleaned)
    cleaned = _WHITESPACE_RE.sub(" ", cleaned).strip()
    if not cleaned:
        return ""
    first_sentence = _SENTENCE_SPLIT_RE.split(cleaned, maxsplit=1)[0].strip()
    return _clean_for_speech(first_sentence, max_words=max_words)


def compute_sentiment_pulse(articles: list[NewsArticleItem]) -> SentimentPulse:
    total = len(articles)
    if total == 0:
        return SentimentPulse(0, 0, 0, 0, 100, 0, 0, 0, 50, "neutral")

    pos = sum(1 for a in articles if a.sentiment_label == "positive")
    neg = sum(1 for a in articles if a.sentiment_label == "negative")
    neu = total - pos - neg
    pos_pct = round((pos / total) * 100)
    neg_pct = round((neg / total) * 100)
    neu_pct = max(0, 100 - pos_pct - neg_pct)
    avg_score = round(sum(a.sentiment_score for a in articles) / total)
    unique_sources = len({a.source.strip().lower() for a in articles if a.source})

    mood: SentimentLabel = "neutral"
    if avg_score >= 54 and pos > neg:
        mood = "positive"
    elif avg_score <= 46 and neg > pos:
        mood = "negative"

    return SentimentPulse(
        positive_count=pos,
        neutral_count=neu,
        negative_count=neg,
        positive_pct=pos_pct,
        neutral_pct=neu_pct,
        negative_pct=neg_pct,
        total=total,
        unique_sources=unique_sources,
        avg_score=avg_score,
        mood=mood,
    )


def select_top_articles(
    articles: list[NewsArticleItem],
    now: datetime,
    count: int = 3,
) -> list[tuple[NewsTopic, NewsArticleItem]]:
    if not articles:
        return []

    def score_article(item: NewsArticleItem) -> tuple[float, str, str]:
        pub = _parse_iso(item.published_at)
        if pub is not None:
            age_hours = max(0.0, (now - pub).total_seconds() / 3600.0)
            recency = 40.0 * math.exp(-age_hours / 18.0)
        else:
            recency = 10.0
        signal = min(15.0, abs(float(item.sentiment_score) - 50.0) * 0.45)
        quality = 6.0 if not _is_boilerplate_summary(item.summary) else 0.0
        tickers = 4.0 if item.related_tickers else 0.0
        return (recency + signal + quality + tickers, item.published_at or "", item.id)

    ranked = sorted(articles, key=score_article, reverse=True)
    selected: list[tuple[NewsTopic, NewsArticleItem]] = []
    used_ids: set[str] = set()

    for topic in TOPIC_PRIORITY_ORDER:
        if len(selected) >= count:
            break
        match = next(
            (a for a in ranked if a.id not in used_ids and a.topics and a.topics[0] == topic),
            None,
        )
        if match is None:
            match = next(
                (a for a in ranked if a.id not in used_ids and topic in (a.topics or [])),
                None,
            )
        if match is not None:
            used_ids.add(match.id)
            selected.append((topic, match))

    if len(selected) < count:
        for item in ranked:
            if len(selected) >= count:
                break
            if item.id in used_ids:
                continue
            topic = item.topics[0] if item.topics else "macro"
            used_ids.add(item.id)
            selected.append((topic, item))

    return selected


def build_briefing_draft(
    articles: list[NewsArticleItem],
    lang: NewsLanguage,
    now: datetime,
) -> tuple[SentimentPulse, list[DraftSegment]]:
    lang_articles = [a for a in articles if a.language == lang]
    if not lang_articles:
        lang_articles = list(articles)

    cutoff = now - timedelta(hours=24)
    recent = [
        a for a in lang_articles
        if (dt := _parse_iso(a.published_at)) is not None and dt >= cutoff
    ]
    pool = recent if len(recent) >= 6 else lang_articles
    pulse = compute_sentiment_pulse(pool)
    selected = select_top_articles(pool, now=now, count=3)
    date_spoken = _format_spoken_date(now, lang)
    labels = TOPIC_LABELS[lang]
    mood_phrase = MOOD_LABELS[lang][pulse.mood]
    segments: list[DraftSegment] = []

    if lang == "de":
        intro_text = (
            f"Guten Morgen zum Aurevial Tages-Briefing vom {date_spoken}. "
            f"Aus {pulse.total} Meldungen wirkt der Markt heute {mood_phrase}."
        )
        intro_headline = f"Tages-Briefing · {date_spoken}"
        outro_headline = "Einordnung & Ausblick"
    elif lang == "ru":
        intro_text = (
            f"Доброе утро, дневной брифинг Aurevial на {date_spoken}. "
            f"По {pulse.total} материалам фон рынка сегодня остаётся {mood_phrase}."
        )
        intro_headline = f"Дневной брифинг · {date_spoken}"
        outro_headline = "Итоги и фокус дня"
    else:
        intro_text = (
            f"Good morning, this is the Aurevial Daily Brief for {date_spoken}. "
            f"Across {pulse.total} stories, market sentiment looks {mood_phrase}."
        )
        intro_headline = f"Daily Brief · {date_spoken}"
        outro_headline = "Key Takeaway"

    segments.append(
        DraftSegment(
            text=intro_text,
            headline=intro_headline,
            topic="overview",
            sentiment=pulse.mood,
            source="Aurevial Briefing",
            url="",
        )
    )

    topic_names_used: list[str] = []
    for idx, (topic, article) in enumerate(selected, start=1):
        topic_label = labels.get(topic, topic)
        topic_names_used.append(topic_label)
        headline_spoken = _clean_for_speech(article.title, max_words=22)
        lead_spoken = (
            _extract_lead_sentence(article.summary, max_words=7)
            if len(headline_spoken.split()) < 7
            else ""
        )
        tone_note = SENTIMENT_NOTE[lang][article.sentiment_label]

        if lang == "de":
            lead_in = "Erstens" if idx == 1 else "Zweitens" if idx == 2 else "Drittens"
            parts = [f"{lead_in}, {topic_label}: {headline_spoken}"]
        elif lang == "ru":
            lead_in = "Во-первых" if idx == 1 else "Во-вторых" if idx == 2 else "В-третьих"
            parts = [f"{lead_in}, {topic_label}: {headline_spoken}"]
        else:
            lead_in = "First" if idx == 1 else "Second" if idx == 2 else "Third"
            parts = [f"{lead_in}, {topic_label}: {headline_spoken}"]

        if lead_spoken and lead_spoken.lower() != headline_spoken.lower():
            parts.append(lead_spoken)
        parts.append(tone_note)

        segments.append(
            DraftSegment(
                text=" ".join(parts),
                headline=article.title.strip(),
                topic=topic,
                sentiment=article.sentiment_label,
                source=article.source.strip() or "Aurevial",
                url=sanitize_external_url(article.original_url),
            )
        )

    topics_joined = ", ".join(topic_names_used) if topic_names_used else labels["macro"]
    if lang == "de":
        outro_text = (
            f"Fazit: {topics_joined} prägen den Tag, Stimmungs-Index {pulse.avg_score} von 100. "
            "Mehr dazu im Aurevial News-Hub."
        )
    elif lang == "ru":
        outro_text = (
            f"Итог: в фокусе {topics_joined}, индекс настроений {pulse.avg_score} из 100. "
            "Подробности в центре новостей Aurevial."
        )
    else:
        outro_text = (
            f"Bottom line: {topics_joined} lead today, with sentiment at {pulse.avg_score} out of 100. "
            "Read more in the Aurevial News Hub."
        )

    segments.append(
        DraftSegment(
            text=outro_text,
            headline=outro_headline,
            topic="summary",
            sentiment=pulse.mood,
            source="Aurevial Briefing",
            url="",
        )
    )
    return pulse, segments


async def smooth_segments_with_gemini(
    segments: list[DraftSegment],
    lang: NewsLanguage,
) -> list[DraftSegment]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key or not segments:
        return segments

    lang_name = {"de": "German", "en": "English", "ru": "Russian"}[lang]
    original_texts = [seg.text for seg in segments]
    prompt = (
        f"You are a concise financial radio anchor writing in {lang_name}. "
        f"Lightly polish the following {len(original_texts)} spoken briefing segments "
        "so they sound natural aloud, keep every fact/number accurate, preserve total pacing "
        "for a 45 to 60 second broadcast, and return ONLY a JSON array of exactly "
        f"{len(original_texts)} strings.\n\n"
        + json.dumps(original_texts, ensure_ascii=False)
    )

    url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {"temperature": 0.3, "responseMimeType": "application/json"},
    }
    try:
        async with httpx.AsyncClient(timeout=12.0) as client:
            resp = await client.post(
                url,
                headers={"x-goog-api-key": api_key, "Content-Type": "application/json"},
                json=payload,
            )
        if resp.status_code != 200:
            logger.warning("Gemini smoothing skipped for %s (HTTP %s)", lang, resp.status_code)
            return segments

        data = resp.json()
        raw_text = data["candidates"][0]["content"]["parts"][0]["text"]
        polished = json.loads(raw_text)
        if not isinstance(polished, list) or len(polished) != len(segments):
            logger.warning("Gemini smoothing returned invalid segment count for %s", lang)
            return segments

        updated: list[DraftSegment] = []
        for seg, candidate in zip(segments, polished):
            if not isinstance(candidate, str):
                return segments
            cleaned = _WHITESPACE_RE.sub(" ", candidate).strip()
            orig_words = max(1, len(seg.text.split()))
            new_words = len(cleaned.split())
            if not cleaned or new_words < max(5, int(orig_words * 0.5)) or new_words > int(orig_words * 1.6) + 8:
                return segments
            updated.append(
                DraftSegment(
                    text=cleaned,
                    headline=seg.headline,
                    topic=seg.topic,
                    sentiment=seg.sentiment,
                    source=seg.source,
                    url=seg.url,
                )
            )
        logger.info("Gemini smoothing applied for %s", lang)
        return updated
    except Exception as exc:
        logger.warning("Gemini smoothing fallback for %s (%s)", lang, exc.__class__.__name__)
        return segments


def _strip_id3_tags(raw: bytes) -> bytes:
    start = 0
    if len(raw) >= 10 and raw[:3] == b"ID3":
        flags = raw[5]
        syncsafe = (
            ((raw[6] & 0x7F) << 21)
            | ((raw[7] & 0x7F) << 14)
            | ((raw[8] & 0x7F) << 7)
            | (raw[9] & 0x7F)
        )
        start = 10 + syncsafe + (10 if (flags & 0x10) else 0)
    end = len(raw)
    if end - start >= 128 and raw[end - 128 : end - 125] == b"TAG":
        end -= 128
    return raw[start:end] if start < end else b""


def extract_mp3_frames_and_duration(raw_bytes: bytes) -> tuple[bytes, float]:
    """Strip ID3/Xing/VBRI metadata frames and compute exact MPEG Layer III duration in seconds."""
    data = _strip_id3_tags(raw_bytes)
    n = len(data)
    pos = 0
    chunks: list[bytes] = []
    duration = 0.0

    while pos + 4 <= n:
        if data[pos] != 0xFF or (data[pos + 1] & 0xE0) != 0xE0:
            pos += 1
            continue

        b1 = data[pos + 1]
        b2 = data[pos + 2]
        version_bits = (b1 >> 3) & 0x03
        layer_bits = (b1 >> 1) & 0x03
        bitrate_idx = (b2 >> 4) & 0x0F
        sr_idx = (b2 >> 2) & 0x03
        padding = (b2 >> 1) & 0x01

        if version_bits == 1 or layer_bits != 1 or bitrate_idx in (0, 15) or sr_idx == 3:
            pos += 1
            continue

        sample_rate = _SAMPLE_RATES[version_bits][sr_idx]
        if version_bits == 3:
            bitrate_kbps = _BITRATE_MPEG1_L3[bitrate_idx]
            samples_per_frame = 1152
            frame_len = (144000 * bitrate_kbps) // sample_rate + padding
        else:
            bitrate_kbps = _BITRATE_MPEG2_L3[bitrate_idx]
            samples_per_frame = 576
            frame_len = (72000 * bitrate_kbps) // sample_rate + padding

        if frame_len < 4 or pos + frame_len > n:
            break

        frame = data[pos : pos + frame_len]
        # Skip Xing/Info/VBRI header frames before concatenating so browsers report full length.
        is_vbr_header = (
            b"Xing" in frame[:64]
            or b"Info" in frame[:64]
            or (len(frame) >= 40 and frame[36:40] == b"VBRI")
        )
        if not is_vbr_header:
            chunks.append(frame)
            duration += samples_per_frame / sample_rate
        pos += frame_len

    return b"".join(chunks), duration


async def synthesize_segment_mp3(text: str, voice: str) -> bytes:
    last_exc: Exception | None = None
    backoffs = (1.5, 3.0, 5.0)
    for attempt in range(4):
        try:
            communicate = edge_tts.Communicate(text=text, voice=voice)
            buf = bytearray()
            async for chunk in communicate.stream():
                if chunk.get("type") == "audio":
                    buf.extend(chunk["data"])
            if buf:
                return bytes(buf)
            last_exc = RuntimeError("Empty audio stream from edge-tts")
        except Exception as exc:
            last_exc = exc
            if attempt < len(backoffs):
                delay = backoffs[attempt]
                logger.warning(
                    "edge-tts attempt %d failed for %s (%s); retrying in %.1fs",
                    attempt + 1,
                    voice,
                    exc.__class__.__name__,
                    delay,
                )
                await asyncio.sleep(delay)
    raise RuntimeError(f"edge-tts failed for voice {voice}: {last_exc}") from last_exc


async def upload_to_supabase_storage(
    client: httpx.AsyncClient,
    supabase_url: str,
    service_role_key: str,
    bucket: str,
    object_name: str,
    content: bytes,
    content_type: str,
) -> None:
    endpoint = f"{supabase_url.rstrip('/')}/storage/v1/object/{bucket}/{object_name}"
    headers = {
        "Authorization": f"Bearer {service_role_key}",
        "apikey": service_role_key,
        "x-upsert": "true",
        "Content-Type": content_type,
        "Cache-Control": "max-age=3600",
    }
    resp = await client.post(endpoint, headers=headers, content=content)
    if resp.status_code not in (200, 201):
        raise RuntimeError(
            f"Supabase upload failed for {bucket}/{object_name} (HTTP {resp.status_code})"
        )


async def generate_for_language(
    articles: list[NewsArticleItem],
    lang: NewsLanguage,
    now: datetime,
    output_dir: Path,
) -> tuple[Path, Path, dict[str, Any]]:
    pulse, draft_segments = build_briefing_draft(articles, lang=lang, now=now)
    polished_segments = await smooth_segments_with_gemini(draft_segments, lang=lang)
    voice = VOICE_MAP[lang]

    mp3_parts: list[bytes] = []
    manifest_segments: list[dict[str, Any]] = []
    cursor = 0.0

    for seg_idx, seg in enumerate(polished_segments):
        if seg_idx > 0:
            await asyncio.sleep(0.6)
        raw_mp3 = await synthesize_segment_mp3(seg.text, voice=voice)
        clean_frames, seg_duration = extract_mp3_frames_and_duration(raw_mp3)
        if not clean_frames or seg_duration <= 0:
            raise RuntimeError(f"Invalid MP3 frames generated for {lang} segment '{seg.topic}'")
        start_sec = round(cursor, 2)
        cursor += seg_duration
        end_sec = round(cursor, 2)
        mp3_parts.append(clean_frames)
        manifest_segments.append(
            {
                "startSec": start_sec,
                "endSec": end_sec,
                "text": seg.text,
                "headline": seg.headline,
                "topic": seg.topic,
                "sentiment": seg.sentiment,
                "source": seg.source,
                "url": seg.url,
            }
        )

    duration_sec = round(cursor, 2)
    if manifest_segments:
        manifest_segments[-1]["endSec"] = duration_sec

    manifest: dict[str, Any] = {
        "date": now.strftime("%Y-%m-%d"),
        "lang": lang,
        "durationSec": duration_sec,
        "mood": pulse.mood,
        "segments": manifest_segments,
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    mp3_path = output_dir / f"briefing-{lang}.mp3"
    json_path = output_dir / f"briefing-{lang}.json"
    mp3_bytes = b"".join(mp3_parts)
    json_bytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8")

    mp3_path.write_bytes(mp3_bytes)
    json_path.write_bytes(json_bytes)

    logger.info(
        "Generated %s briefing: %.2fs (%d bytes mp3, %d segments, mood=%s)",
        lang.upper(),
        duration_sec,
        len(mp3_bytes),
        len(manifest_segments),
        pulse.mood,
    )
    return mp3_path, json_path, manifest


async def run_pipeline(
    langs: list[NewsLanguage],
    output_dir: Path,
    bucket: str,
    skip_upload: bool,
) -> int:
    load_dotenv(BACKEND_DIR / ".env")
    now = datetime.now(timezone.utc)

    logger.info("Fetching aggregated news for languages: %s", ",".join(langs))
    records = await fetch_aggregated_news_async()
    articles = [article for article, _keywords in records]
    logger.info("Loaded %d deduplicated articles across feeds", len(articles))

    if not articles:
        logger.error("No news articles fetched; aborting briefing generation.")
        return 1

    generated_files: list[tuple[Path, str]] = []
    for lang in langs:
        mp3_path, json_path, _manifest = await generate_for_language(
            articles=articles,
            lang=lang,
            now=now,
            output_dir=output_dir,
        )
        generated_files.append((mp3_path, "audio/mpeg"))
        generated_files.append((json_path, "application/json; charset=utf-8"))

    supabase_url = os.getenv("SUPABASE_URL", "").strip()
    service_role_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()

    if skip_upload:
        logger.info("Skipping Supabase upload (--skip-upload).")
    elif supabase_url and service_role_key:
        logger.info("Uploading %d files to Supabase bucket '%s'", len(generated_files), bucket)
        async with httpx.AsyncClient(timeout=20.0) as client:
            for file_path, content_type in generated_files:
                await upload_to_supabase_storage(
                    client=client,
                    supabase_url=supabase_url,
                    service_role_key=service_role_key,
                    bucket=bucket,
                    object_name=file_path.name,
                    content=file_path.read_bytes(),
                    content_type=content_type,
                )
        logger.info("Supabase upload completed successfully.")
    else:
        logger.info("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set; keeping local files only.")

    return 0


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(
        description="Generate Aurevial daily audio briefings (MP3 + JSON manifest)."
    )
    parser.add_argument(
        "--langs",
        default="de,en,ru",
        help="Comma-separated language codes (subset of de,en,ru).",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=REPO_ROOT / "frontend" / "public" / "briefing",
        help="Local target directory for briefing-{lang}.{mp3,json}.",
    )
    parser.add_argument(
        "--bucket",
        default="briefings",
        help="Public Supabase Storage bucket name.",
    )
    parser.add_argument(
        "--skip-upload",
        action="store_true",
        help="Write local files only even if Supabase env vars are configured.",
    )
    return parser.parse_args()


def main() -> int:
    args = parse_args()
    requested = [part.strip().lower() for part in args.langs.split(",") if part.strip()]
    invalid = [code for code in requested if code not in ALLOWED_LANGUAGES]
    if not requested or invalid:
        logger.error("Invalid --langs argument: %s", args.langs)
        return 2
    langs: list[NewsLanguage] = list(dict.fromkeys(requested))  # type: ignore[arg-type]
    return asyncio.run(
        run_pipeline(
            langs=langs,
            output_dir=args.output_dir,
            bucket=args.bucket,
            skip_upload=args.skip_upload,
        )
    )


if __name__ == "__main__":
    raise SystemExit(main())
