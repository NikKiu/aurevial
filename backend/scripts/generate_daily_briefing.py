from __future__ import annotations

import argparse
import asyncio
import base64
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from email.utils import parsedate_to_datetime
import io
import json
import logging
import math
import os
from pathlib import Path
import re
import shutil
import sys
import time
from typing import Any, Literal
from urllib.parse import quote
import wave
from zoneinfo import ZoneInfo

from dotenv import load_dotenv
import edge_tts
import httpx

REPO_ROOT = Path(__file__).resolve().parents[2]
BACKEND_DIR = REPO_ROOT / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from core.security import sanitize_external_url, sanitize_image_url  # noqa: E402
from models.schemas import (  # noqa: E402
    NewsArticleItem,
    NewsLanguage,
    NewsTopic,
    SentimentLabel,
)
from services.news_aggregator import (  # noqa: E402
    ALLOWED_LANGUAGES,
    dedupe_articles,
    fetch_aggregated_news_async,
)

logging.basicConfig(
    level=os.getenv("LOG_LEVEL", "INFO"),
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("daily_briefing")


def _short_http_error(response: httpx.Response) -> str:
    body = " ".join(response.text.split())
    return body[:500] or "<empty response body>"


DEFAULT_GEMINI_CALL_DELAY_SEC = 15.0
GEMINI_429_BACKOFF_SECONDS: tuple[float, ...] = (20.0, 40.0)
GEMINI_RETRY_AFTER_MIN_SEC = 1.0
GEMINI_RETRY_AFTER_MAX_SEC = 120.0

VOICE_MAP: dict[NewsLanguage, str] = {
    "de": "de-DE-FlorianMultilingualNeural",
    "en": "en-US-AndrewMultilingualNeural",
    "ru": "ru-RU-SvetlanaNeural",
}

VOICE_CANDIDATES: dict[NewsLanguage, tuple[str, ...]] = {
    "de": (
        "de-DE-FlorianMultilingualNeural",
        "de-DE-SeraphinaMultilingualNeural",
        "de-DE-ChristophNeural",
        "de-DE-ConradNeural",
    ),
    "en": (
        "en-US-AndrewMultilingualNeural",
        "en-US-AvaMultilingualNeural",
        "en-US-AndrewNeural",
    ),
    "ru": (
        "ru-RU-SvetlanaNeural",
        "ru-RU-DmitryNeural",
        "en-US-AvaMultilingualNeural",
    ),
}

VOICE_PROSODY: dict[NewsLanguage, tuple[str, str]] = {
    "de": ("+4%", "+0Hz"),
    "en": ("+4%", "+0Hz"),
    "ru": ("+4%", "+0Hz"),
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

BriefingRegion = Literal["global", "germany", "local"]
BRIEFING_REGIONS: tuple[BriefingRegion, ...] = ("global", "germany", "local")
SHARED_REGIONS: tuple[BriefingRegion, ...] = ("global", "germany")
# German "local" (DACH) reuses the germany edition to avoid duplicate Gemini/TTS calls.
REGION_ALIASES: dict[tuple[str, BriefingRegion], BriefingRegion] = {("de", "local"): "germany"}

REGION_TOPIC_ORDER: dict[BriefingRegion, tuple[NewsTopic, ...]] = {
    "global": (
        "macro",
        "us_markets",
        "geopolitics",
        "tech_ai",
        "energy_commodities",
        "equities",
        "crypto",
        "dach_eu",
    ),
    "germany": (
        "dach_eu",
        "macro",
        "equities",
        "tech_ai",
        "energy_commodities",
        "geopolitics",
        "us_markets",
        "crypto",
    ),
    "local": TOPIC_PRIORITY_ORDER,
}
EN_LOCAL_TOPIC_ORDER: tuple[NewsTopic, ...] = (
    "us_markets",
    "macro",
    "equities",
    "tech_ai",
    "energy_commodities",
    "geopolitics",
    "crypto",
    "dach_eu",
)
_UK_SOURCES = frozenset({"bbc business", "the guardian business"})

REGION_FOCUS_SENTENCE: dict[NewsLanguage, dict[BriefingRegion, str]] = {
    "de": {
        "global": "Im Fokus stehen heute die globalen Märkte.",
        "germany": "Im Fokus stehen heute Deutschland und der DACH-Raum.",
        "local": "Im Fokus steht heute der deutschsprachige Raum.",
    },
    "en": {
        "global": "Today's focus is on global markets.",
        "germany": "Today's focus is on Germany and the wider DACH region.",
        "local": "Today's focus is on the US and UK markets.",
    },
    "ru": {
        "global": "Сегодня в фокусе мировые рынки.",
        "germany": "Сегодня в фокусе Германия и немецкий рынок.",
        "local": "Сегодня в фокусе Россия и страны СНГ.",
    },
}

# Spoken stand-in when a shared-region story comes from a feed in another language (no Gemini translation).
FOREIGN_SOURCE_LEAD: dict[NewsLanguage, str] = {
    "de": "Darüber berichtet {source}, die Einzelheiten finden Sie im verlinkten Artikel.",
    "en": "{source} is reporting on this story, with full details in the linked article.",
    "ru": "Об этом сообщает {source}, подробности доступны в статье по ссылке.",
}


def briefing_manifest_filename(lang: str, region: BriefingRegion | None = None) -> str:
    """Region manifests are `briefing-{lang}-{region}.json`; `None` yields the legacy name."""
    return f"briefing-{lang}-{region}.json" if region else f"briefing-{lang}.json"


def briefing_audio_filename(lang: str, region: BriefingRegion, now: datetime, ext: str) -> str:
    stamp = now.astimezone(timezone.utc).strftime("%Y%m%dT%H%M%S%fZ")
    return f"briefing-{lang}-{region}-{stamp}.{ext}"


def parse_regions(raw: str) -> list[BriefingRegion] | None:
    """Parse `--regions`; returns canonical order or None when invalid."""
    requested = {part.strip().lower() for part in raw.split(",") if part.strip()}
    if not requested or not requested.issubset(BRIEFING_REGIONS):
        return None
    return [region for region in BRIEFING_REGIONS if region in requested]


TOPIC_LABELS: dict[NewsLanguage, dict[str, str]] = {
    "de": {
        "macro": "Makroökonomie",
        "equities": "Aktien und Unternehmenszahlen",
        "tech_ai": "Technologie und KI",
        "energy_commodities": "Energie und Rohstoffe",
        "geopolitics": "Geopolitik",
        "dach_eu": "DACH und Europa",
        "us_markets": "US-Märkte",
        "crypto": "Kryptomärkte",
        "overview": "Marktüberblick",
        "summary": "Einordnung",
    },
    "en": {
        "macro": "macroeconomics",
        "equities": "equities and earnings",
        "tech_ai": "tech and AI",
        "energy_commodities": "energy and commodities",
        "geopolitics": "geopolitics",
        "dach_eu": "European markets",
        "us_markets": "US markets",
        "crypto": "digital assets",
        "overview": "market overview",
        "summary": "takeaway",
    },
    "ru": {
        "macro": "макроэкономики",
        "equities": "акций и отчётности",
        "tech_ai": "технологий и искусственного интеллекта",
        "energy_commodities": "энергетики и сырья",
        "geopolitics": "геополитики",
        "dach_eu": "европейских рынков",
        "us_markets": "рынков США",
        "crypto": "криптовалют",
        "overview": "обзора рынка",
        "summary": "итогов",
    },
}

MOOD_LABELS: dict[NewsLanguage, dict[SentimentLabel, str]] = {
    "de": {
        "positive": "überwiegend konstruktiv",
        "neutral": "überwiegend ausgewogen",
        "negative": "eher vorsichtig",
    },
    "en": {
        "positive": "broadly constructive",
        "neutral": "largely balanced",
        "negative": "rather cautious",
    },
    "ru": {
        "positive": "преимущественно позитивным",
        "neutral": "в целом сбалансированным",
        "negative": "скорее осторожным",
    },
}

SENTIMENT_NOTE: dict[NewsLanguage, dict[SentimentLabel, str]] = {
    "de": {
        "positive": "Das sorgt am Markt für spürbaren Rückenwind.",
        "neutral": "Die Marktreaktion fällt bislang abwartend aus.",
        "negative": "Anleger reagieren darauf eher vorsichtig.",
    },
    "en": {
        "positive": "That is giving markets a noticeable tailwind.",
        "neutral": "Investors are taking a wait-and-see stance so far.",
        "negative": "Market sentiment around this remains cautious.",
    },
    "ru": {
        "positive": "Эта новость добавляет рынку заметный позитивный импульс.",
        "neutral": "Реакция инвесторов пока остаётся сдержанной и выжидательной.",
        "negative": "Участники рынка воспринимают это скорее осторожно.",
    },
}

COUNT_WORDS: dict[NewsLanguage, dict[int, str]] = {
    "de": {1: "ein wichtiges Thema", 2: "zwei wichtige Themen", 3: "drei wichtige Themen"},
    "en": {1: "one key story", 2: "two key stories", 3: "three key stories"},
    "ru": {1: "одну ключевую тему", 2: "две ключевые темы", 3: "три ключевые темы"},
}

BOILERPLATE_PREFIXES = (
    "aktueller bericht von",
    "latest report from",
    "актуальный материал",
)

_URL_RE = re.compile(r"https?://\S+", re.IGNORECASE)
_SOURCE_SUFFIX_RE = re.compile(r"\b(?:source|quelle|источник)\s*[:\-—–].*$", re.IGNORECASE)
_WHITESPACE_RE = re.compile(r"\s+")
_INNER_APOSTROPHE_RE = re.compile(r"(?<=\w)[’‘'](?=\w)")
_QUOTES_RE = re.compile(r"[«»„“”\"‚‘’']+")
_SENTENCE_SPLIT_RE = re.compile(r"(?<=[.!?])\s+")
_EDITORIAL_PREFIX_RE = re.compile(
    r"^(?:liveblog|analyse|analysis|kommentar|commentary|exklusiv|exclusive|"
    r"update|eilmeldung|breaking|opinion|watch|video|podcast|ticker|newsflash|"
    r"видео|главное|срочно|колонка|разбор|мнение|обновление)\s*[:\-–—]\s*",
    re.IGNORECASE,
)
_BRACKET_TAG_RE = re.compile(r"\[[^\]]{1,28}\]")
_PARENS_NOISE_RE = re.compile(
    r"\(\s*(?:[A-Z]{1,6}(?:\.[A-Z]{1,3})?|dpa|afp|reuters|bloomberg|rtr|afx|dow jones|wsj|ft|cnbc|live|video|update|bild|foto|anzeige|werbung)\s*\)",
    re.IGNORECASE,
)
_COLON_RE = re.compile(r"\s*:\s*")
_SPACED_AMP_RE = re.compile(r"\s+&\s+")
_DUAL_SEP_RE = re.compile(r"\s*(?://+|\|)\s*")
_STRAY_SYMBOLS_RE = re.compile(r"[#*_~`^]+")
_MARKDOWN_LINK_RE = re.compile(r"\[([^\]]+)\]\((?:https?://[^)\s]+)\)")
_ANY_BRACKET_RE = re.compile(r"\[[^\]]*\]")
_BULLET_PREFIX_RE = re.compile(r"(?m)^\s*(?:[-*•>]+|#{1,6})\s+")
_TRAILING_PUNCT_RE = re.compile(r"[,;:\-–—]+$")
_SPACE_BEFORE_PUNCT_RE = re.compile(r"\s+([,.;!?])")
_LATIN_WORD_RE = re.compile(r"[A-Za-z][A-Za-z0-9&.\-]*")
_META_PREAMBLE_RE = re.compile(
    r"^\s*(?:here\s+(?:is|comes)\s+(?:the\s+)?(?:script|briefing)|"
    r"here['’]s\s+(?:the\s+)?(?:script|briefing)|here\s+you\s+go|"
    r"this\s+is\s+(?:the\s+)?(?:script|briefing)|"
    r"hier\s+(?:ist|kommt|folgt)\s+(?:das\s+)?(?:skript|briefing)|"
    r"das\s+(?:folgende\s+)?skript|вот\s+(?:сценарий|текст)(?:\s+брифинга)?|"
    r"(?:sure|certainly|of course|natürlich|gerne|конечно))\b",
    re.IGNORECASE,
)
_SPEAKER_LABEL_RE = re.compile(
    r"\b(?:moderator(?:in)?|presenter|host|speaker|sprecher(?:in)?|"
    r"ведущий|ведущая|диктор|модератор)\s*[:：]",
    re.IGNORECASE,
)
_META_INSTRUCTION_RE = re.compile(
    r"\b(?:read\s+the\s+following|speak\s+like|lies\s+den\s+folgenden|"
    r"sprich\s+wie|прочитай\s+следующий|говори\s+как)\b",
    re.IGNORECASE,
)
_STAGE_DIRECTION_RE = re.compile(
    r"\[[^\]]{0,80}\]|\(\s*(?:pause|beat|laughs?|sighs?|пауза|смех)\s*\)|"
    r"[*_`]{1,3}[^*_`\n]+[*_`]{1,3}",
    re.IGNORECASE,
)
_TTS_PARENTHESES_RE = re.compile(r"\([^()\n]{1,160}\)")
_TTS_MARKED_DIRECTION_RE = re.compile(
    r"(?i)\*(?:\s*(?:pause|beat|laughs?|sighs?|speak\s+slowly|whisper|"
    r"read\s+aloud|sprich\s+(?:langsam|leise)|lies\s+(?:langsam|leise)|"
    r"lächelt|lacht|seufzt|пауза|смех|шёпотом|шепотом|говори\s+(?:медленно|тихо))[^*]*)\*"
)
_TTS_PROMPT_LINE_RE = re.compile(
    r"(?im)^\s*(?:moderator(?:in)?|presenter|host|speaker|sprecher(?:in)?|"
    r"ведущий|ведущая|диктор|модератор|skript|script)\s*[:：].*$"
)
_TTS_PROMPT_PREFIX_RE = re.compile(
    r"(?i)^\s*(?:here\s+(?:is|comes)\s+(?:the\s+)?(?:script|briefing)|"
    r"here['’]s\s+(?:the\s+)?(?:script|briefing)|hier\s+(?:ist|kommt|folgt)\s+"
    r"(?:das\s+)?(?:skript|briefing)|lies\s+(?:den\s+)?folgenden\s+text|"
    r"sprich\s+wie|read\s+the\s+following|speak\s+like|"
    r"прочитай\s+следующий|говори\s+как)\s*[:：—–-]?\s*"
)
_TTS_PROMPT_KEYWORDS_RE = re.compile(
    r"(?i)(?:\b(?:read\s+the\s+following|speak\s+like|lies\s+(?:den\s+)?folgenden|"
    r"sprich\s+wie|прочитай\s+следующий|говори\s+как|"
    r"(?:hier\s+ist|here\s+is)\s+(?:das\s+|the\s+)?(?:skript|script|briefing))\b|"
    r"\b(?:moderator(?:in)?|presenter|host|speaker|sprecher(?:in)?|ведущий|"
    r"ведущая|диктор|модератор|skript|script)\s*[:：])"
)

_RU_TERM_TRANSLIT: tuple[tuple[str, str], ...] = (
    ("Aurevial", "Ауревиаль"),
    ("S&P", "Эс энд Пи"),
    ("EBITDA", "эбитда"),
    ("Microsoft", "Майкрософт"),
    ("Apple", "Эппл"),
    ("Nvidia", "Энвидиа"),
    ("NVIDIA", "Энвидиа"),
    ("Google", "Гугл"),
    ("Tesla", "Тесла"),
    ("Anthropic", "Антропик"),
    ("OpenAI", "Оупен Эй Ай"),
    ("AI", "ИИ"),
    ("IT", "Ай Ти"),
    ("IPO", "Ай Пи О"),
    ("ETF", "И Ти Эф"),
    ("LNG", "СПГ"),
    ("CEO", "глава"),
    ("GDP", "ВВП"),
    ("FED", "ФРС"),
    ("Fed", "ФРС"),
    ("ECB", "ЕЦБ"),
)
_RU_TERM_MAP: dict[str, str] = {k.lower(): v for k, v in _RU_TERM_TRANSLIT}
_ASCII_TO_CYRILLIC: dict[str, str] = {
    "a": "а", "b": "б", "c": "к", "d": "д", "e": "е", "f": "ф", "g": "г",
    "h": "х", "i": "и", "j": "дж", "k": "к", "l": "л", "m": "м", "n": "н",
    "o": "о", "p": "п", "q": "к", "r": "р", "s": "с", "t": "т", "u": "у",
    "v": "в", "w": "в", "x": "кс", "y": "и", "z": "з",
}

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
    image_url: str | None
    lead: str
    related_tickers: list[str] = field(default_factory=list)


_MANIFEST_TICKER_RE = re.compile(r"^[A-Z0-9^][A-Z0-9.\-^=]{0,14}$")


def normalize_related_tickers(raw: list[str] | None, limit: int = 6) -> list[str]:
    seen: list[str] = []
    for item in raw or []:
        ticker = str(item).strip().upper()
        if ticker and ticker not in seen and _MANIFEST_TICKER_RE.match(ticker):
            seen.append(ticker)
        if len(seen) >= limit:
            break
    return seen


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


BERLIN_TZ = ZoneInfo("Europe/Berlin")
BriefingEdition = Literal["morning", "noon", "evening"]
TIME_GREETINGS: dict[NewsLanguage, dict[BriefingEdition, str]] = {
    "de": {"morning": "Guten Morgen", "noon": "Guten Mittag", "evening": "Guten Abend"},
    "en": {"morning": "Good morning", "noon": "Good afternoon", "evening": "Good evening"},
    "ru": {"morning": "Доброе утро", "noon": "Добрый день", "evening": "Добрый вечер"},
}


def get_briefing_edition(now: datetime) -> BriefingEdition:
    aware = now if now.tzinfo is not None else now.replace(tzinfo=timezone.utc)
    berlin_hour = aware.astimezone(BERLIN_TZ).hour
    if berlin_hour < 10:
        return "morning"
    if berlin_hour < 17:
        return "noon"
    return "evening"


def _get_time_greeting(now: datetime, lang: NewsLanguage) -> str:
    edition = get_briefing_edition(now)
    return TIME_GREETINGS[lang][edition]


def _strip_noise_for_speech(text: str, lang: NewsLanguage) -> str:
    amp_word = " und " if lang == "de" else " и " if lang == "ru" else " and "
    cleaned = _URL_RE.sub("", text)
    cleaned = _SOURCE_SUFFIX_RE.sub("", cleaned)
    cleaned = _BRACKET_TAG_RE.sub(" ", cleaned)
    cleaned = _PARENS_NOISE_RE.sub(" ", cleaned)
    cleaned = _STRAY_SYMBOLS_RE.sub("", cleaned)
    cleaned = _INNER_APOSTROPHE_RE.sub("\x00", cleaned)
    cleaned = _QUOTES_RE.sub("", cleaned)
    cleaned = cleaned.replace("\x00", "'")
    cleaned = _SPACED_AMP_RE.sub(amp_word, cleaned)
    cleaned = _COLON_RE.sub(" — ", cleaned)
    cleaned = _WHITESPACE_RE.sub(" ", cleaned).strip()
    return cleaned


def _sanitize_spoken_tts_text(text: str) -> str:
    """Return pure spoken prose without markdown, brackets, or surrounding quotes."""
    cleaned = _MARKDOWN_LINK_RE.sub(r"\1", text)
    cleaned = _BULLET_PREFIX_RE.sub("", cleaned)
    cleaned = _ANY_BRACKET_RE.sub(" ", cleaned)
    cleaned = _STRAY_SYMBOLS_RE.sub("", cleaned)
    cleaned = _INNER_APOSTROPHE_RE.sub("\x00", cleaned)
    cleaned = _QUOTES_RE.sub("", cleaned)
    cleaned = cleaned.replace("\x00", "'")
    cleaned = _COLON_RE.sub(" — ", cleaned)
    cleaned = _WHITESPACE_RE.sub(" ", cleaned).strip()
    return cleaned


def _contains_generated_meta(text: str) -> bool:
    return any(
        pattern.search(text)
        for pattern in (
            _META_PREAMBLE_RE,
            _SPEAKER_LABEL_RE,
            _META_INSTRUCTION_RE,
            _STAGE_DIRECTION_RE,
        )
    )


def sanitize_for_tts(text: str) -> str:
    """Keep only spoken prose and reject any remaining prompt or stage direction."""
    lines = [
        line
        for line in text.splitlines()
        if not any(
            pattern.search(line)
            for pattern in (_SPEAKER_LABEL_RE, _META_INSTRUCTION_RE)
        )
        and not _TTS_PROMPT_LINE_RE.match(line)
    ]
    cleaned = "\n".join(lines)
    cleaned = _TTS_PROMPT_PREFIX_RE.sub("", cleaned)
    cleaned = re.sub(r"\[[^\]\n]*\]", " ", cleaned)
    cleaned = _TTS_PARENTHESES_RE.sub(" ", cleaned)
    cleaned = _TTS_MARKED_DIRECTION_RE.sub(" ", cleaned)
    cleaned = _sanitize_spoken_tts_text(cleaned)
    cleaned = _SPACE_BEFORE_PUNCT_RE.sub(r"\1", cleaned)
    assert not _contains_generated_meta(cleaned), "TTS text contains meta instructions or stage directions"
    assert not _TTS_PROMPT_KEYWORDS_RE.search(cleaned), "TTS text contains prompt keywords"
    if not cleaned:
        raise ValueError("Cannot synthesize empty or instruction-only TTS text")
    return cleaned


def _first_spoken_sentence(text: str) -> str:
    for match in re.finditer(r"[.!?](?=\s|$)", text):
        if match.group() == "." and match.start() > 0 and text[match.start() - 1].isdigit():
            next_word = re.match(r"\s*([^\s,.!?]+)", text[match.end() :])
            month_names = {
                month.casefold()
                for names in MONTH_NAMES.values()
                for month in names
            }
            if next_word and next_word.group(1).casefold() in month_names:
                continue
        return text[: match.end()].strip()
    return text.strip()


def build_full_briefing_tts_text(segments: list[DraftSegment]) -> str:
    """Join all sanitized briefing segments into a single pure spoken TTS payload."""
    parts: list[str] = []
    for seg in segments:
        cleaned = _sanitize_spoken_tts_text(seg.text)
        if not cleaned:
            continue
        if cleaned[-1] not in ".!?":
            cleaned += "."
        parts.append(cleaned)
    return "\n\n".join(parts)


def _transliterate_latin_token(token: str) -> str:
    lower = token.lower()
    if lower in _RU_TERM_MAP:
        return _RU_TERM_MAP[lower]
    stripped = lower.rstrip(".,-")
    if stripped in _RU_TERM_MAP:
        return _RU_TERM_MAP[stripped] + token[len(stripped):]
    out: list[str] = []
    for ch in lower:
        if ch in _ASCII_TO_CYRILLIC:
            out.append(_ASCII_TO_CYRILLIC[ch])
        elif ch == "&":
            out.append(" энд ")
        else:
            out.append(ch)
    return "".join(out)


def _prepare_tts_text(text: str, lang: NewsLanguage, voice: str) -> str:
    if lang != "ru" or "Multilingual" in voice:
        return text
    return _WHITESPACE_RE.sub(
        " ",
        _LATIN_WORD_RE.sub(lambda m: _transliterate_latin_token(m.group(0)), text),
    ).strip()


def _clean_for_speech(raw: str | None, max_words: int = 20, lang: NewsLanguage = "de") -> str:
    if not raw:
        return ""
    text = _DUAL_SEP_RE.sub(" — ", str(raw))
    text = _strip_noise_for_speech(text, lang=lang)
    if not text:
        return ""
    words = text.split()
    if len(words) > max_words:
        text = " ".join(words[:max_words])
    text = _TRAILING_PUNCT_RE.sub("", text).strip()
    if not text:
        return ""
    if text[-1] not in ".!?":
        text += "."
    return text


def _clean_headline_for_speech(raw: str | None, lang: NewsLanguage, max_words: int = 18) -> str:
    if not raw:
        return ""
    text = str(raw).strip()
    # Keep concise lead clause when feed concatenates dual headlines with // or |.
    clauses = [c.strip() for c in _DUAL_SEP_RE.split(text) if c.strip()]
    if clauses:
        text = clauses[0] if len(clauses[0].split()) >= 4 or len(clauses) == 1 else f"{clauses[0]} — {clauses[1]}"
    # Drop editorial tags such as "Liveblog:", "Analyse:", "Breaking:", "Главное:".
    prev = None
    while prev != text:
        prev = text
        text = _EDITORIAL_PREFIX_RE.sub("", text).strip()
    return _clean_for_speech(text, max_words=max_words, lang=lang)


def _is_boilerplate_summary(summary: str | None) -> bool:
    norm = (summary or "").strip().lower()
    if len(norm) < 40:
        return True
    return any(norm.startswith(prefix) for prefix in BOILERPLATE_PREFIXES)


def _extract_lead_sentence(
    summary: str | None,
    max_words: int = 14,
    lang: NewsLanguage = "de",
) -> str:
    if _is_boilerplate_summary(summary):
        return ""
    cleaned = _strip_noise_for_speech(str(summary or ""), lang=lang)
    if not cleaned:
        return ""
    first_sentence = _SENTENCE_SPLIT_RE.split(cleaned, maxsplit=1)[0].strip()
    return _clean_for_speech(first_sentence, max_words=max_words, lang=lang)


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
    topic_order: tuple[NewsTopic, ...] = TOPIC_PRIORITY_ORDER,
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

    for topic in topic_order:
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


def _region_candidates(
    articles: list[NewsArticleItem],
    region: BriefingRegion,
    lang: NewsLanguage | None,
) -> list[NewsArticleItem]:
    if region == "global":
        # Russian domestic feeds default to geopolitics tags and would skew a world-market view.
        return [
            a for a in articles
            if a.language == "en" or (a.language == "de" and "dach_eu" not in a.topics)
        ]
    if region == "germany":
        return [a for a in articles if a.language == "de" or "dach_eu" in a.topics]
    if lang == "en":
        return [
            a for a in articles
            if a.language == "en"
            and ("us_markets" in a.topics or a.source.strip().lower() in _UK_SOURCES)
        ]
    return [a for a in articles if a.language == lang]


def build_region_pool(
    articles: list[NewsArticleItem],
    region: BriefingRegion,
    lang: NewsLanguage | None,
    now: datetime,
) -> list[NewsArticleItem]:
    """Deduplicated, recency-filtered article pool for one market focus.

    `global` and `germany` ignore `lang`, so every language shares the same pool and top stories.
    """
    candidates = _region_candidates(articles, region, lang)
    if len(candidates) < 3:
        candidates = [a for a in articles if a.language == lang] or list(articles)
    deduped = [article for article, _ in dedupe_articles([(a, []) for a in candidates])]

    cutoff = now - timedelta(hours=24)
    recent = [
        a for a in deduped
        if (dt := _parse_iso(a.published_at)) is not None and dt >= cutoff
    ]
    return recent if len(recent) >= 6 else deduped


def region_topic_order(region: BriefingRegion, lang: NewsLanguage) -> tuple[NewsTopic, ...]:
    if region == "local" and lang == "en":
        return EN_LOCAL_TOPIC_ORDER
    return REGION_TOPIC_ORDER[region]


def build_briefing_draft(
    articles: list[NewsArticleItem],
    lang: NewsLanguage,
    now: datetime,
    region: BriefingRegion = "local",
    pool: list[NewsArticleItem] | None = None,
) -> tuple[SentimentPulse, list[DraftSegment]]:
    if pool is None:
        pool = build_region_pool(articles, region, lang, now)
    pulse = compute_sentiment_pulse(pool)
    selected = select_top_articles(
        pool, now=now, count=3, topic_order=region_topic_order(region, lang)
    )
    now_berlin = now.astimezone(BERLIN_TZ)
    date_spoken = _format_spoken_date(now_berlin, lang)
    greeting = _get_time_greeting(now, lang)
    focus_sentence = REGION_FOCUS_SENTENCE[lang][region]
    labels = TOPIC_LABELS[lang]
    mood_phrase = MOOD_LABELS[lang][pulse.mood]
    count_phrase = COUNT_WORDS[lang].get(len(selected), str(len(selected)))
    segments: list[DraftSegment] = []

    if lang == "de":
        intro_text = (
            f"{greeting} und willkommen zum Aurevial Markt-Briefing vom {date_spoken}. "
            f"{focus_sentence} "
            + (
                f"Heute blicken wir auf {count_phrase} aus {pulse.total} aktuellen Meldungen."
                if selected
                else "Aktuell liegen noch keine neuen Meldungen für diesen Durchlauf vor."
            )
        )
        intro_headline = f"Markt-Briefing · {date_spoken}"
        outro_headline = "Einordnung & Ausblick"
    elif lang == "ru":
        intro_text = (
            f"{greeting} и добро пожаловать на рыночный брифинг Aurevial за {date_spoken}. "
            f"{focus_sentence} "
            + (
                f"Сегодня разберём {count_phrase} из {pulse.total} свежих публикаций."
                if selected
                else "Пока новых публикаций для этого выпуска нет."
            )
        )
        intro_headline = f"Рыночный брифинг · {date_spoken}"
        outro_headline = "Итоги и фокус дня"
    else:
        intro_text = (
            f"{greeting}, and welcome to your Aurevial market brief for {date_spoken}. "
            f"{focus_sentence} "
            + (
                f"Today we are looking at {count_phrase} drawn from {pulse.total} recent reports."
                if selected
                else "There are no new market stories available for this edition yet."
            )
        )
        intro_headline = f"Market Brief · {date_spoken}"
        outro_headline = "Key Takeaway"

    segments.append(
        DraftSegment(
            text=intro_text.replace(":", ""),
            headline=intro_headline,
            topic="overview",
            sentiment=pulse.mood,
            source="Aurevial Briefing",
            url="",
            image_url=None,
            lead="",
        )
    )

    topic_names_used: list[str] = []
    for idx, (topic, article) in enumerate(selected, start=1):
        topic_label = labels.get(topic, topic)
        topic_names_used.append(topic_label)
        if article.language == lang:
            lead_spoken = _clean_for_speech(article.summary, max_words=42, lang=lang)
            if not lead_spoken:
                lead_spoken = _clean_headline_for_speech(article.title, lang=lang, max_words=30)
        else:
            lead_spoken = FOREIGN_SOURCE_LEAD[lang].format(
                source=article.source.strip() or "Aurevial"
            )
        tone_note = SENTIMENT_NOTE[lang][article.sentiment_label]

        if lang == "de":
            if idx == 1:
                transition = f"Blicken wir zunächst auf {topic_label}."
            elif idx == 2:
                transition = f"Auf Unternehmensseite sorgt {topic_label} heute für Bewegung."
            else:
                transition = f"Daneben bleibt auch {topic_label} im Fokus."
        elif lang == "ru":
            if idx == 1:
                transition = f"Сначала обратим внимание на тему {topic_label}."
            elif idx == 2:
                transition = f"На корпоративном направлении движение сегодня задаёт тема {topic_label}."
            else:
                transition = f"Кроме того, в центре внимания остаётся тема {topic_label}."
        else:
            if idx == 1:
                transition = f"Let's begin with {topic_label}."
            elif idx == 2:
                transition = f"On the corporate side, {topic_label} is driving today's focus."
            else:
                transition = f"Meanwhile, {topic_label} remains in focus."

        parts = [transition, lead_spoken, tone_note]
        spoken_text = _WHITESPACE_RE.sub(" ", " ".join(p for p in parts if p)).strip().replace(":", "")

        segments.append(
            DraftSegment(
            text=spoken_text,
                headline=article.title.strip(),
                topic=topic,
                sentiment=article.sentiment_label,
                source=article.source.strip() or "Aurevial",
                url=sanitize_external_url(article.original_url),
                image_url=sanitize_image_url(article.image_url),
                lead=_clean_for_speech(article.summary, max_words=60, lang=article.language),
                related_tickers=normalize_related_tickers(article.related_tickers),
            )
        )

    if len(topic_names_used) >= 2:
        sep_last = " sowie " if lang == "de" else " и " if lang == "ru" else " and "
        topics_joined = ", ".join(topic_names_used[:-1]) + sep_last + topic_names_used[-1]
    else:
        topics_joined = topic_names_used[0] if topic_names_used else labels["macro"]

    if lang == "de":
        outro_text = (
            f"Zum Abschluss noch ein kurzer Blick auf die Gesamtstimmung — "
            f"der Markt zeigt sich heute {mood_phrase}, bei einem Stimmungs-Index von {pulse.avg_score} aus 100. "
            f"Im Fokus stehen {topics_joined}. Alle Artikel finden Sie direkt unterhalb."
        )
    elif lang == "ru":
        outro_text = (
            f"В завершение коротко об общем настроении — рынок сегодня остаётся {mood_phrase}, "
            f"а индекс сентимента держится на отметке {pulse.avg_score} из 100. "
            f"Главная повестка дня связана с темами {topics_joined}. Подробности ждут вас ниже в дневном брифинге."
        )
    else:
        outro_text = (
            f"Wrapping up with the broader market mood — overall sentiment feels {mood_phrase} today, "
            f"holding at {pulse.avg_score} out of 100, with {topics_joined} setting the pace. "
            "You can explore the full stories right below."
        )

    segments.append(
        DraftSegment(
            text=outro_text.replace(":", ""),
            headline=outro_headline,
            topic="summary",
            sentiment=pulse.mood,
            source="Aurevial Briefing",
            url="",
            image_url=None,
            lead="",
        )
    )
    return pulse, segments


def _get_gemini_call_delay_sec() -> float:
    raw = os.getenv("GEMINI_CALL_DELAY_SEC")
    if raw is None or not raw.strip():
        return DEFAULT_GEMINI_CALL_DELAY_SEC
    try:
        value = float(raw.strip())
    except ValueError:
        logger.warning(
            "Invalid GEMINI_CALL_DELAY_SEC=%r; using default %.1fs.",
            raw,
            DEFAULT_GEMINI_CALL_DELAY_SEC,
        )
        return DEFAULT_GEMINI_CALL_DELAY_SEC
    if not math.isfinite(value) or value < 0:
        logger.warning(
            "Invalid GEMINI_CALL_DELAY_SEC=%r; using default %.1fs.",
            raw,
            DEFAULT_GEMINI_CALL_DELAY_SEC,
        )
        return DEFAULT_GEMINI_CALL_DELAY_SEC
    return min(300.0, value)


class GeminiCallPacer:
    """Enforces a minimum pause between Gemini API calls to protect free-tier RPM limits."""

    def __init__(self, delay_sec: float | None = None) -> None:
        self.delay_sec = _get_gemini_call_delay_sec() if delay_sec is None else max(0.0, delay_sec)
        self._last_call_finished: float | None = None

    async def wait_before_call(self, *, purpose: str, lang: NewsLanguage) -> None:
        if self._last_call_finished is None or self.delay_sec <= 0:
            return
        elapsed = time.monotonic() - self._last_call_finished
        remaining = self.delay_sec - elapsed
        if remaining > 0:
            logger.info(
                "Pacing Gemini %s request for %s: waiting %.1fs (GEMINI_CALL_DELAY_SEC=%.1fs).",
                purpose,
                lang.upper(),
                remaining,
                self.delay_sec,
            )
            await asyncio.sleep(remaining)

    def mark_call_finished(self) -> None:
        self._last_call_finished = time.monotonic()


def _parse_retry_after_seconds(response: httpx.Response, fallback: float) -> tuple[float, str]:
    header = response.headers.get("Retry-After")
    if header is not None and header.strip():
        raw = header.strip()
        try:
            seconds = float(raw)
            if math.isfinite(seconds) and seconds > 0:
                clamped = max(GEMINI_RETRY_AFTER_MIN_SEC, min(GEMINI_RETRY_AFTER_MAX_SEC, seconds))
                return clamped, "Retry-After header"
        except ValueError:
            try:
                retry_dt = parsedate_to_datetime(raw)
                if retry_dt.tzinfo is None:
                    retry_dt = retry_dt.replace(tzinfo=timezone.utc)
                delta = (retry_dt - datetime.now(timezone.utc)).total_seconds()
                if math.isfinite(delta) and delta > 0:
                    clamped = max(GEMINI_RETRY_AFTER_MIN_SEC, min(GEMINI_RETRY_AFTER_MAX_SEC, delta))
                    return clamped, "Retry-After HTTP-date"
            except (TypeError, ValueError, OverflowError):
                pass
    return fallback, "exponential backoff"


async def _post_gemini_with_retry(
    *,
    url: str,
    api_key: str,
    payload: dict[str, Any],
    purpose: str,
    lang: NewsLanguage,
    timeout: float,
    pacer: GeminiCallPacer | None = None,
    backoff_seconds: tuple[float, ...] = GEMINI_429_BACKOFF_SECONDS,
) -> httpx.Response:
    if pacer is not None:
        await pacer.wait_before_call(purpose=purpose, lang=lang)

    max_retries = len(backoff_seconds)
    headers = {"x-goog-api-key": api_key, "Content-Type": "application/json"}
    for attempt in range(max_retries + 1):
        try:
            async with httpx.AsyncClient(timeout=timeout) as client:
                response = await client.post(url, headers=headers, json=payload)
        finally:
            if pacer is not None:
                pacer.mark_call_finished()

        if response.status_code != 429:
            return response

        if attempt < max_retries:
            wait_sec, wait_source = _parse_retry_after_seconds(
                response,
                fallback=backoff_seconds[attempt],
            )
            logger.warning(
                "Gemini %s request for %s hit HTTP 429 (attempt %d/%d); retrying in %.1fs (%s).",
                purpose,
                lang.upper(),
                attempt + 1,
                max_retries + 1,
                wait_sec,
                wait_source,
            )
            await asyncio.sleep(wait_sec)
            continue

        logger.warning(
            "Gemini %s request for %s still returned HTTP 429 after %d retries.",
            purpose,
            lang.upper(),
            max_retries,
        )
        return response

    raise RuntimeError("Unreachable Gemini retry state")


async def smooth_segments_with_gemini(
    segments: list[DraftSegment],
    lang: NewsLanguage,
    edition: BriefingEdition,
    pulse: SentimentPulse,
    pacer: GeminiCallPacer | None = None,
) -> list[DraftSegment]:
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not segments:
        return segments
    if not api_key:
        logger.info("GEMINI_API_KEY is not configured; using deterministic briefing copy for %s", lang.upper())
        return segments

    lang_name = {"de": "German", "en": "English", "ru": "Russian"}[lang]
    model = (
        os.getenv("GEMINI_TEXT_MODEL")
        or os.getenv("GEMINI_MODEL")
        or "gemini-3.8-flash"
    ).strip()
    segment_context = [
        {
            "headline": seg.headline,
            "articleLead": seg.lead,
            "topic": seg.topic,
            "sentiment": seg.sentiment,
            "source": seg.source,
            "draft": seg.text,
        }
        for seg in segments
    ]
    prompt = (
        f"You are a warm, calm financial radio anchor writing in {lang_name}. "
        f"Write a fluent, idiomatic {edition} radio briefing from the supplied {len(segments)} segments "
        f"in their existing order. Overall market mood is {pulse.mood}, with an average sentiment score "
        f"of {pulse.avg_score} out of 100. For each story segment, write 2–3 fluid spoken sentences and "
        "35–55 words. Explain what happened, use the concrete background in articleLead, then interpret "
        "the market sentiment without inventing facts. Do not read the headline verbatim or make a dry list. "
        "Use a natural transition in the requested language between stories. Keep the intro and closing concise. "
        "Start the first segment directly with the greeting. Output pure spoken prose only with no stage "
        "directions, speaker labels, brackets, quotation marks, colons, markdown, bullet prefixes, or ordinal framing. "
        "Keep all supplied facts and numbers accurate. "
        f"Some headlines and articleLead texts may be in another language; translate their facts faithfully "
        f"into {lang_name} and never quote foreign-language wording. "
        f"Return only a JSON array of exactly {len(segments)} spoken strings, one per input segment.\n\n"
        + json.dumps(segment_context, ensure_ascii=False)
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.45,
            "responseMimeType": "application/json",
            "responseJsonSchema": {
                "type": "array",
                "items": {"type": "string"},
                "minItems": len(segments),
                "maxItems": len(segments),
            },
        },
    }
    try:
        resp = await _post_gemini_with_retry(
            url=url,
            api_key=api_key,
            payload=payload,
            purpose="text",
            lang=lang,
            timeout=60.0,
            pacer=pacer,
        )
        if resp.status_code != 200:
            logger.warning(
                "Gemini text request failed for %s with HTTP %s: %s; using deterministic copy.",
                lang.upper(),
                resp.status_code,
                _short_http_error(resp),
            )
            return segments
        logger.info("Gemini text request succeeded for %s (HTTP 200; model=%s)", lang.upper(), model)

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
            if re.search(r"(?m)^\s*(?:[-*#>] |\d+[.)] )|```", candidate):
                return segments
            if _contains_generated_meta(candidate):
                logger.warning("Gemini smoothing returned meta text for %s; using deterministic copy.", lang)
                return segments
            cleaned = _sanitize_spoken_tts_text(candidate)
            orig_words = max(1, len(seg.text.split()))
            new_words = len(cleaned.split())
            if not cleaned:
                return segments
            if seg.topic == "overview" and not cleaned.casefold().startswith(
                TIME_GREETINGS[lang][edition].casefold()
            ):
                logger.warning("Gemini intro omitted the expected greeting for %s; using deterministic copy.", lang)
                return segments
            if seg.topic not in ("overview", "summary"):
                sentence_count = len(re.findall(r"[.!?](?:\s|$)", cleaned))
                if not 35 <= new_words <= 55 or not 2 <= sentence_count <= 3:
                    logger.warning("Gemini story segment failed editorial length checks for %s", lang)
                    return segments
            elif new_words < max(5, int(orig_words * 0.5)) or new_words > int(orig_words * 1.6) + 10:
                return segments
            updated.append(
                DraftSegment(
                    text=cleaned,
                    headline=seg.headline,
                    topic=seg.topic,
                    sentiment=seg.sentiment,
                    source=seg.source,
                    url=seg.url,
                    image_url=seg.image_url,
                    lead=seg.lead,
                    related_tickers=seg.related_tickers,
                )
            )
        logger.info("Gemini smoothing applied for %s via %s", lang, model)
        return updated
    except Exception as exc:
        logger.warning("Gemini smoothing fallback for %s (%s)", lang, exc.__class__.__name__)
        return segments


AudioFormat = Literal["mp3", "wav"]
AUDIO_CONTENT_TYPES: dict[str, str] = {".mp3": "audio/mpeg", ".wav": "audio/wav"}


def detect_audio_format(data: bytes) -> str:
    """Classify audio bytes by magic header: 'mp3', 'wav' or 'unknown' (e.g. raw PCM)."""
    if data[:3] == b"ID3" or (len(data) >= 2 and data[0] == 0xFF and (data[1] & 0xE0) == 0xE0):
        return "mp3"
    if len(data) >= 12 and data[:4] == b"RIFF" and data[8:12] == b"WAVE":
        return "wav"
    return "unknown"


def pcm_to_wav(pcm: bytes, sample_rate: int, channels: int = 1, sample_width: int = 2) -> bytes:
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wav_out:
        wav_out.setnchannels(channels)
        wav_out.setsampwidth(sample_width)
        wav_out.setframerate(sample_rate)
        wav_out.writeframes(pcm)
    return buf.getvalue()


def wav_duration_seconds(data: bytes) -> float:
    with wave.open(io.BytesIO(data), "rb") as wav_in:
        rate = wav_in.getframerate()
        return wav_in.getnframes() / rate if rate > 0 else 0.0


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


async def synthesize_segment_mp3(
    text: str,
    voice: str,
    rate: str = "+4%",
    pitch: str = "+0Hz",
    lang: NewsLanguage | None = None,
    segment_index: int | None = None,
) -> bytes:
    text = sanitize_for_tts(text)
    logger.info(
        "edge-tts first sentence for %s segment %s: %s",
        lang.upper() if lang else "UNKNOWN",
        segment_index if segment_index is not None else "?",
        _first_spoken_sentence(text),
    )
    last_exc: Exception | None = None
    backoffs = (1.0, 2.0)
    for attempt in range(3):
        try:
            communicate = edge_tts.Communicate(
                text=text,
                voice=voice,
                rate=rate,
                pitch=pitch,
            )
            buf = bytearray()

            async def _stream_all() -> None:
                async for chunk in communicate.stream():
                    if chunk.get("type") == "audio":
                        buf.extend(chunk["data"])

            await asyncio.wait_for(_stream_all(), timeout=60.0)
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


def _segment_speech_weight(text: str) -> float:
    cleaned = _sanitize_spoken_tts_text(text)
    if not cleaned:
        return 1.0
    char_count = len(_WHITESPACE_RE.sub("", cleaned))
    word_count = len(cleaned.split())
    sentence_breaks = len(re.findall(r"[.!?]+", cleaned))
    return max(1.0, float(char_count) + 1.5 * float(word_count) + 3.0 * float(sentence_breaks))


def compute_proportional_segment_timings(
    segments: list[DraftSegment],
    total_duration: float,
) -> list[tuple[float, float]]:
    """Compute contiguous segment (startSec, endSec) bounds proportional to spoken length."""
    if not segments:
        return []
    duration_rounded = round(max(0.0, float(total_duration)), 2)
    weights = [_segment_speech_weight(seg.text) for seg in segments]
    total_weight = sum(weights) or float(len(segments))

    timings: list[tuple[float, float]] = []
    cumulative_weight = 0.0
    prev_end = 0.0
    last_idx = len(segments) - 1
    for idx, weight in enumerate(weights):
        start_sec = prev_end
        if idx == last_idx:
            end_sec = duration_rounded
        else:
            cumulative_weight += weight
            projected = round(duration_rounded * (cumulative_weight / total_weight), 2)
            end_sec = max(start_sec, min(duration_rounded, projected))
        timings.append((start_sec, end_sec))
        prev_end = end_sec
    return timings


async def synthesize_gemini_briefing_audio(
    text: str,
    lang: NewsLanguage,
    pacer: GeminiCallPacer | None = None,
) -> tuple[bytes, AudioFormat]:
    """Return real MP3 bytes (via ffmpeg) or, if ffmpeg is missing, a valid RIFF/WAV file."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    ffmpeg = shutil.which("ffmpeg")
    if not api_key:
        raise RuntimeError("GEMINI_API_KEY is not configured")

    spoken_text = sanitize_for_tts(text)
    assert not _TTS_PROMPT_KEYWORDS_RE.search(spoken_text)

    model = os.getenv("GEMINI_TTS_MODEL", "gemini-3.8-flash-tts").strip() or "gemini-3.8-flash-tts"
    voice_name = os.getenv("GEMINI_TTS_VOICE", "Charon").strip() or "Charon"
    payload = {
        "contents": [{"parts": [{"text": spoken_text}]}],
        "generationConfig": {
            "responseModalities": ["AUDIO"],
            "speechConfig": {
                "voiceConfig": {"prebuiltVoiceConfig": {"voiceName": voice_name}}
            },
        },
    }
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
    logger.info(
        "Sending single Gemini TTS request for %s (model=%s, voice=%s, chars=%d)",
        lang.upper(),
        model,
        voice_name,
        len(spoken_text),
    )
    logger.info("Gemini TTS first sentence for %s: %s", lang.upper(), _first_spoken_sentence(spoken_text))
    response = await _post_gemini_with_retry(
        url=url,
        api_key=api_key,
        payload=payload,
        purpose="TTS",
        lang=lang,
        timeout=120.0,
        pacer=pacer,
    )
    if response.status_code != 200:
        logger.warning(
            "Gemini TTS request failed for %s with HTTP %s: %s; falling back to edge-tts.",
            lang.upper(),
            response.status_code,
            _short_http_error(response),
        )
        raise RuntimeError(f"Gemini TTS returned HTTP {response.status_code}")
    logger.info("Gemini TTS request succeeded for %s (HTTP 200; model=%s)", lang.upper(), model)

    data = response.json()
    parts = data["candidates"][0]["content"]["parts"]
    audio_part = next(
        (part.get("inlineData") or part.get("inline_data") for part in parts
         if part.get("inlineData") or part.get("inline_data")),
        None,
    )
    if not audio_part or not isinstance(audio_part.get("data"), str):
        raise RuntimeError("Gemini TTS response did not contain inline audio")
    audio_bytes = base64.b64decode(audio_part["data"], validate=True)
    if not audio_bytes:
        raise RuntimeError("Gemini TTS returned empty audio")

    mime_type = str(audio_part.get("mimeType") or audio_part.get("mime_type") or "")
    mime_lower = mime_type.lower()
    detected = detect_audio_format(audio_bytes)
    logger.info(
        "Gemini TTS audio for %s: mimeType=%r, magic=%s, %d bytes",
        lang.upper(),
        mime_type,
        detected,
        len(audio_bytes),
    )
    if detected == "mp3":
        return audio_bytes, "mp3"
    if detected != "wav" and ("mpeg" in mime_lower or "mp3" in mime_lower):
        raise RuntimeError(f"Gemini TTS declared {mime_type} but returned non-MP3 bytes")

    if detected == "wav":
        wav_bytes = audio_bytes
    else:
        # Gemini native TTS delivers headerless 16-bit little-endian mono PCM.
        rate_match = re.search(r"rate=(\d+)", mime_type)
        sample_rate = int(rate_match.group(1)) if rate_match else 24000
        wav_bytes = pcm_to_wav(audio_bytes, sample_rate)

    if not ffmpeg:
        logger.warning(
            "ffmpeg not found; storing Gemini %s briefing as WAV instead of MP3.", lang.upper()
        )
        return wav_bytes, "wav"

    process = await asyncio.create_subprocess_exec(
        ffmpeg,
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "wav",
        "-i",
        "pipe:0",
        "-codec:a",
        "libmp3lame",
        "-b:a",
        "128k",
        "-f",
        "mp3",
        "pipe:1",
        stdin=asyncio.subprocess.PIPE,
        stdout=asyncio.subprocess.PIPE,
        stderr=asyncio.subprocess.PIPE,
    )
    try:
        mp3_bytes, stderr = await asyncio.wait_for(process.communicate(wav_bytes), timeout=60.0)
    except asyncio.TimeoutError:
        process.kill()
        await process.wait()
        raise RuntimeError("ffmpeg conversion timed out")
    if process.returncode != 0 or not mp3_bytes:
        detail = stderr.decode("utf-8", errors="replace")[-300:]
        raise RuntimeError(f"ffmpeg could not convert Gemini audio: {detail}")
    if detect_audio_format(mp3_bytes) != "mp3":
        raise RuntimeError("ffmpeg output is not a valid MP3 stream")
    return mp3_bytes, "mp3"


async def upload_to_supabase_storage(
    client: httpx.AsyncClient,
    supabase_url: str,
    service_role_key: str,
    bucket: str,
    object_name: str,
    content: bytes,
    content_type: str,
    cache_control: str = "31536000",
) -> tuple[str, int]:
    endpoint = f"{supabase_url.rstrip('/')}/storage/v1/object/{bucket}/{object_name}"
    headers = {
        "Authorization": f"Bearer {service_role_key}",
        "apikey": service_role_key,
        "x-upsert": "true",
        "Content-Type": content_type,
        "cache-control": cache_control,
    }
    resp = await client.post(endpoint, headers=headers, content=content)
    if resp.status_code not in (200, 201):
        raise RuntimeError(
            f"Supabase upload failed for {bucket}/{object_name} (HTTP {resp.status_code})"
        )
    public_url = (
        f"{supabase_url.rstrip('/')}/storage/v1/object/public/"
        f"{quote(bucket, safe='')}/{quote(object_name, safe='/')}"
    )
    return public_url, resp.status_code


MANIFEST_CONTENT_TYPE = "application/json; charset=utf-8"
MANIFEST_CACHE_CONTROL = "no-cache, no-store, max-age=0"
AUDIO_CACHE_CONTROL = "31536000"
DEFAULT_BRIEFING_RETENTION_DAYS = 7
_VERSIONED_AUDIO_RE = re.compile(
    r"^briefing-(?P<lang>de|en|ru)(?:-(?P<region>global|germany|local))?-"
    r"(?P<stamp>\d{8}T\d{12}Z)\.(?:mp3|wav)$"
)


def get_briefing_retention_days() -> int:
    raw = os.getenv("BRIEFING_RETENTION_DAYS", "").strip()
    try:
        value = int(raw) if raw else DEFAULT_BRIEFING_RETENTION_DAYS
    except ValueError:
        logger.warning("Invalid BRIEFING_RETENTION_DAYS=%r; using %d.", raw, DEFAULT_BRIEFING_RETENTION_DAYS)
        return DEFAULT_BRIEFING_RETENTION_DAYS
    return max(1, value)


async def upload_variant_files(
    client: httpx.AsyncClient,
    supabase_url: str,
    service_role_key: str,
    bucket: str,
    audio_path: Path | None,
    manifest_paths: list[Path],
) -> None:
    """Upload audio first so no manifest ever references a missing object."""
    uploads: list[tuple[Path, str, str]] = []
    if audio_path is not None:
        uploads.append(
            (audio_path, AUDIO_CONTENT_TYPES[audio_path.suffix.lower()], AUDIO_CACHE_CONTROL)
        )
    uploads.extend((path, MANIFEST_CONTENT_TYPE, MANIFEST_CACHE_CONTROL) for path in manifest_paths)
    for file_path, content_type, cache_control in uploads:
        public_url, status_code = await upload_to_supabase_storage(
            client=client,
            supabase_url=supabase_url,
            service_role_key=service_role_key,
            bucket=bucket,
            object_name=file_path.name,
            content=file_path.read_bytes(),
            content_type=content_type,
            cache_control=cache_control,
        )
        logger.info("Uploaded %s: %s (HTTP %d)", file_path.name, public_url, status_code)


async def _fetch_remote_manifest_audio_file(
    client: httpx.AsyncClient,
    supabase_url: str,
    headers: dict[str, str],
    bucket: str,
    manifest_name: str,
) -> str | None:
    endpoint = f"{supabase_url.rstrip('/')}/storage/v1/object/{bucket}/{manifest_name}"
    resp = await client.get(endpoint, headers=headers)
    if resp.status_code == 404 or (
        resp.status_code == 400 and "not found" in resp.text.lower()
    ):
        return None
    if resp.status_code != 200:
        raise RuntimeError(f"Could not read {manifest_name} (HTTP {resp.status_code})")
    audio_file = resp.json().get("audioFile")
    return audio_file if isinstance(audio_file, str) else None


async def cleanup_old_briefing_audio(
    client: httpx.AsyncClient,
    supabase_url: str,
    service_role_key: str,
    bucket: str,
    now: datetime,
    retention_days: int,
    protected_files: set[str] | None = None,
) -> list[str]:
    """Delete versioned briefing audio older than the retention window; never manifests or referenced audio."""
    base = supabase_url.rstrip("/")
    headers = {"Authorization": f"Bearer {service_role_key}", "apikey": service_role_key}

    protected = set(protected_files or ())
    manifest_names = [
        briefing_manifest_filename(lang, region)
        for lang in ALLOWED_LANGUAGES
        for region in (None, *BRIEFING_REGIONS)
    ]
    for manifest_name in manifest_names:
        referenced = await _fetch_remote_manifest_audio_file(
            client, supabase_url, headers, bucket, manifest_name
        )
        if referenced:
            protected.add(referenced)

    cutoff = now.astimezone(timezone.utc) - timedelta(days=retention_days)
    candidates: list[str] = []
    page_size = 1000
    offset = 0
    while True:
        resp = await client.post(
            f"{base}/storage/v1/object/list/{bucket}",
            headers=headers,
            json={
                "prefix": "",
                "search": "briefing-",
                "limit": page_size,
                "offset": offset,
                "sortBy": {"column": "name", "order": "asc"},
            },
        )
        if resp.status_code != 200:
            raise RuntimeError(f"Supabase list failed for bucket {bucket} (HTTP {resp.status_code})")
        entries = resp.json()
        for entry in entries:
            name = entry.get("name") if isinstance(entry, dict) else None
            match = _VERSIONED_AUDIO_RE.match(name or "")
            if not match or name in protected:
                continue
            created = datetime.strptime(match.group("stamp"), "%Y%m%dT%H%M%S%fZ").replace(
                tzinfo=timezone.utc
            )
            if created < cutoff:
                candidates.append(name)
        if len(entries) < page_size:
            break
        offset += page_size

    for start in range(0, len(candidates), 100):
        batch = candidates[start : start + 100]
        resp = await client.request(
            "DELETE",
            f"{base}/storage/v1/object/{bucket}",
            headers=headers,
            json={"prefixes": batch},
        )
        if resp.status_code not in (200, 204):
            raise RuntimeError(f"Supabase remove failed for bucket {bucket} (HTTP {resp.status_code})")
    return candidates


async def generate_for_language(
    articles: list[NewsArticleItem],
    lang: NewsLanguage,
    now: datetime,
    output_dir: Path,
    pacer: GeminiCallPacer | None = None,
    region: BriefingRegion = "local",
    pool: list[NewsArticleItem] | None = None,
) -> tuple[Path, Path, dict[str, Any]]:
    active_pacer = pacer if pacer is not None else GeminiCallPacer()
    pulse, draft_segments = build_briefing_draft(
        articles, lang=lang, now=now, region=region, pool=pool
    )
    edition = get_briefing_edition(now)
    polished_segments = await smooth_segments_with_gemini(
        draft_segments, lang=lang, edition=edition, pulse=pulse, pacer=active_pacer
    )
    rate, base_pitch = VOICE_PROSODY[lang]

    chosen_voice = ""
    chosen_pitch = base_pitch
    effective_rate = rate
    audio_bytes = b""
    audio_ext: AudioFormat = "mp3"
    manifest_segments: list[dict[str, Any]] = []
    duration_sec = 0.0
    last_voice_exc: Exception | None = None

    gemini_audio_ready = bool(os.getenv("GEMINI_API_KEY", "").strip())
    if gemini_audio_ready and not shutil.which("ffmpeg"):
        logger.warning("ffmpeg not found; Gemini TTS output will be stored as WAV.")

    full_briefing_text = build_full_briefing_tts_text(polished_segments)
    if gemini_audio_ready and full_briefing_text:
        try:
            raw_audio, gemini_ext = await synthesize_gemini_briefing_audio(
                full_briefing_text,
                lang=lang,
                pacer=active_pacer,
            )
            if gemini_ext == "mp3":
                clean_audio, total_duration = extract_mp3_frames_and_duration(raw_audio)
            else:
                clean_audio, total_duration = raw_audio, wav_duration_seconds(raw_audio)
            if not clean_audio or total_duration <= 0:
                raise RuntimeError(
                    f"Invalid {gemini_ext.upper()} audio generated for {lang} Gemini briefing"
                )
            timings = compute_proportional_segment_timings(polished_segments, total_duration)
            manifest_segments = [
                {
                    "startSec": start_sec,
                    "endSec": end_sec,
                    "text": seg.text,
                    "headline": seg.headline,
                    "topic": seg.topic,
                    "sentiment": seg.sentiment,
                    "source": seg.source,
                    "url": seg.url,
                    "imageUrl": seg.image_url,
                    "relatedTickers": list(seg.related_tickers),
                }
                for seg, (start_sec, end_sec) in zip(polished_segments, timings)
            ]
            audio_bytes = clean_audio
            audio_ext = gemini_ext
            duration_sec = round(total_duration, 2)
            voice_name = os.getenv("GEMINI_TTS_VOICE", "Charon").strip() or "Charon"
            chosen_voice = f"Gemini {voice_name}"
            chosen_pitch = "+0Hz"
            effective_rate = "native"
            logger.info(
                "Gemini TTS synthesized full %s briefing in 1 request (%.2fs, %d segments).",
                lang.upper(),
                duration_sec,
                len(manifest_segments),
            )
        except Exception as exc:
            last_voice_exc = exc
            logger.warning(
                "Gemini TTS fallback for %s (%s: %s); synthesizing full briefing with edge-tts.",
                lang.upper(),
                exc.__class__.__name__,
                exc,
            )

    if not chosen_voice:
        candidates = VOICE_CANDIDATES[lang]
        for candidate_voice in candidates:
            voice_pitch = "+0Hz" if "Multilingual" in candidate_voice else base_pitch
            attempt_parts: list[bytes] = []
            attempt_segments: list[dict[str, Any]] = []
            attempt_cursor = 0.0
            try:
                for seg_idx, seg in enumerate(polished_segments):
                    if seg_idx > 0:
                        await asyncio.sleep(0.5)
                    tts_text = _prepare_tts_text(
                        sanitize_for_tts(seg.text),
                        lang=lang,
                        voice=candidate_voice,
                    )
                    raw_mp3 = await synthesize_segment_mp3(
                        tts_text,
                        voice=candidate_voice,
                        rate=rate,
                        pitch=voice_pitch,
                        lang=lang,
                        segment_index=seg_idx + 1,
                    )
                    clean_frames, seg_duration = extract_mp3_frames_and_duration(raw_mp3)
                    if not clean_frames or seg_duration <= 0:
                        raise RuntimeError(
                            f"Invalid MP3 frames generated for {lang} segment '{seg.topic}'"
                        )
                    start_sec = round(attempt_cursor, 2)
                    attempt_cursor += seg_duration
                    end_sec = round(attempt_cursor, 2)
                    attempt_parts.append(clean_frames)
                    attempt_segments.append(
                        {
                            "startSec": start_sec,
                            "endSec": end_sec,
                            "text": seg.text,
                            "headline": seg.headline,
                            "topic": seg.topic,
                            "sentiment": seg.sentiment,
                            "source": seg.source,
                            "url": seg.url,
                            "imageUrl": seg.image_url,
                            "relatedTickers": list(seg.related_tickers),
                        }
                    )
                chosen_voice = candidate_voice
                chosen_pitch = voice_pitch
                effective_rate = rate
                audio_bytes = b"".join(attempt_parts)
                audio_ext = "mp3"
                manifest_segments = attempt_segments
                duration_sec = round(attempt_cursor, 2)
                break
            except Exception as exc:
                last_voice_exc = exc
                logger.warning(
                    "Voice %s failed for %s (%s); trying next fallback voice.",
                    candidate_voice,
                    lang.upper(),
                    exc.__class__.__name__,
                )

    if not chosen_voice:
        raise RuntimeError(
            f"All candidate voices failed for {lang.upper()}: {last_voice_exc}"
        ) from last_voice_exc

    if manifest_segments:
        manifest_segments[-1]["endSec"] = duration_sec

    now_utc = now.astimezone(timezone.utc)
    now_berlin = now_utc.astimezone(BERLIN_TZ)
    generated_at = now_utc.replace(microsecond=0).isoformat().replace("+00:00", "Z")
    actual_format = detect_audio_format(audio_bytes)
    if actual_format != audio_ext:
        raise RuntimeError(
            f"Refusing to write {lang} briefing: bytes are '{actual_format}' but extension is .{audio_ext}"
        )
    audio_file = briefing_audio_filename(lang, region, now_utc, audio_ext)
    edition = get_briefing_edition(now_utc)

    manifest: dict[str, Any] = {
        "date": now_berlin.strftime("%Y-%m-%d"),
        "generatedAt": generated_at,
        "edition": edition,
        "lang": lang,
        "region": region,
        "audioFile": audio_file,
        "durationSec": duration_sec,
        "mood": pulse.mood,
        "segments": manifest_segments,
    }

    output_dir.mkdir(parents=True, exist_ok=True)
    audio_path = output_dir / audio_file
    json_path = output_dir / briefing_manifest_filename(lang, region)
    json_bytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8")

    audio_path.write_bytes(audio_bytes)
    json_path.write_bytes(json_bytes)
    if region == "local":
        # Legacy language-only files keep older clients (briefing-{lang}.json) working.
        (output_dir / f"briefing-{lang}.{audio_ext}").write_bytes(audio_bytes)
        (output_dir / briefing_manifest_filename(lang)).write_bytes(json_bytes)

    opening_preview = manifest_segments[0]["text"][:100] if manifest_segments else ""
    logger.info(
        "Generated %s/%s briefing: voice=%s, rate=%s, pitch=%s, %.2fs (%d bytes %s, %d segments, mood=%s, opening=%r)",
        lang.upper(),
        region,
        chosen_voice,
        effective_rate,
        chosen_pitch,
        duration_sec,
        len(audio_bytes),
        audio_ext,
        len(manifest_segments),
        pulse.mood,
        opening_preview,
    )
    return audio_path, json_path, manifest


def write_manifest_files(
    manifest: dict[str, Any],
    lang: NewsLanguage,
    region: BriefingRegion,
    output_dir: Path,
) -> list[Path]:
    """Write a region manifest (plus the legacy language manifest for `local`) and return the paths."""
    output_dir.mkdir(parents=True, exist_ok=True)
    json_bytes = json.dumps(manifest, ensure_ascii=False, indent=2).encode("utf-8")
    paths = [output_dir / briefing_manifest_filename(lang, region)]
    if region == "local":
        paths.append(output_dir / briefing_manifest_filename(lang))
    for path in paths:
        path.write_bytes(json_bytes)
    return paths


async def run_pipeline(
    langs: list[NewsLanguage],
    output_dir: Path,
    bucket: str,
    skip_upload: bool,
    regions: list[BriefingRegion] | None = None,
) -> int:
    load_dotenv(REPO_ROOT / ".env")
    load_dotenv(BACKEND_DIR / ".env")
    github_actions = os.getenv("GITHUB_ACTIONS", "").lower() == "true"
    supabase_url = os.getenv("SUPABASE_URL", "").strip()
    service_role_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "").strip()
    if github_actions and skip_upload:
        logger.error("Refusing to skip Supabase upload inside GitHub Actions.")
        return 1
    if github_actions and (not supabase_url or not service_role_key):
        logger.error("GitHub Actions requires SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.")
        return 1

    now = datetime.now(timezone.utc)
    pacer = GeminiCallPacer()

    logger.info("Fetching aggregated news for languages: %s", ",".join(langs))
    records = await fetch_aggregated_news_async()
    articles = [article for article, _keywords in records]
    logger.info("Loaded %d deduplicated articles across feeds", len(articles))

    if not articles:
        logger.error("No news articles fetched; aborting briefing generation.")
        return 1

    upload_enabled = not skip_upload and bool(supabase_url and service_role_key)
    if skip_upload:
        logger.info("Skipping Supabase upload (--skip-upload).")
    elif not upload_enabled:
        logger.info("SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY not set; keeping local files only.")

    succeeded: list[str] = []
    failed: list[str] = []
    uploaded_audio: set[str] = set()
    active_regions = [r for r in BRIEFING_REGIONS if r in (regions or BRIEFING_REGIONS)]
    shared_pools: dict[BriefingRegion, list[NewsArticleItem]] = {}
    for region in active_regions:
        if region in SHARED_REGIONS:
            shared_pools[region] = build_region_pool(articles, region, None, now)
            logger.info(
                "Shared %s pool: %d articles for languages %s",
                region,
                len(shared_pools[region]),
                ",".join(langs),
            )
    generated: dict[tuple[str, BriefingRegion], dict[str, Any]] = {}

    async with httpx.AsyncClient(timeout=20.0) as client:
        for region in active_regions:
            for lang in langs:
                variant = f"{lang}-{region}"
                try:
                    alias_target = REGION_ALIASES.get((lang, region))
                    source_manifest = generated.get((lang, alias_target)) if alias_target else None
                    if source_manifest is not None:
                        manifest = {**source_manifest, "region": region, "aliasOf": alias_target}
                        manifest_paths = write_manifest_files(manifest, lang, region, output_dir)
                        audio_path: Path | None = None
                        logger.info("%s reuses %s-%s audio (alias).", variant, lang, alias_target)
                    else:
                        audio_path, json_path, manifest = await generate_for_language(
                            articles=articles,
                            lang=lang,
                            now=now,
                            output_dir=output_dir,
                            pacer=pacer,
                            region=region,
                            pool=shared_pools.get(region),
                        )
                        manifest_paths = [json_path]
                        if region == "local":
                            manifest_paths.append(output_dir / briefing_manifest_filename(lang))
                    generated[(lang, region)] = manifest
                    if upload_enabled:
                        await upload_variant_files(
                            client=client,
                            supabase_url=supabase_url,
                            service_role_key=service_role_key,
                            bucket=bucket,
                            audio_path=audio_path,
                            manifest_paths=manifest_paths,
                        )
                        if audio_path is not None:
                            uploaded_audio.add(audio_path.name)
                except Exception:
                    logger.exception(
                        "Briefing %s failed; continuing with remaining variants.", variant
                    )
                    failed.append(variant)
                    continue
                succeeded.append(variant)

        if upload_enabled and uploaded_audio:
            retention_days = get_briefing_retention_days()
            try:
                deleted = await cleanup_old_briefing_audio(
                    client=client,
                    supabase_url=supabase_url,
                    service_role_key=service_role_key,
                    bucket=bucket,
                    now=now,
                    retention_days=retention_days,
                    protected_files=uploaded_audio,
                )
                logger.info(
                    "Storage cleanup removed %d audio files older than %d days.",
                    len(deleted),
                    retention_days,
                )
            except Exception as exc:
                logger.warning(
                    "Storage cleanup skipped (%s: %s).", exc.__class__.__name__, exc
                )

    if failed:
        logger.error(
            "Briefing failed for %s; succeeded for %s.",
            ",".join(failed),
            ",".join(succeeded) or "none",
        )
    if not succeeded:
        return 1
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
        "--regions",
        default=",".join(BRIEFING_REGIONS),
        help="Comma-separated market focus regions (subset of global,germany,local).",
    )
    parser.add_argument(
        "--output-dir",
        type=Path,
        default=REPO_ROOT / "frontend" / "public" / "briefing",
        help="Local target directory for briefing-{lang}-{region}.{mp3|wav,json}.",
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
    regions = parse_regions(args.regions)
    if regions is None:
        logger.error("Invalid --regions argument: %s", args.regions)
        return 2
    return asyncio.run(
        run_pipeline(
            langs=langs,
            output_dir=args.output_dir,
            bucket=args.bucket,
            skip_upload=args.skip_upload,
            regions=regions,
        )
    )


if __name__ == "__main__":
    raise SystemExit(main())
