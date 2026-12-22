from __future__ import annotations

import asyncio
from dataclasses import dataclass
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
import hashlib
import html
import logging
import os
import re
import time
from typing import Any
from urllib.parse import parse_qsl, urlencode, urlparse, urlunparse
import xml.etree.ElementTree as ET

import httpx

from core.security import sanitize_external_url, sanitize_image_url, sanitize_text
from models.schemas import NewsArticleCategory, NewsArticleItem, NewsLanguage, NewsTopic
from services.analyzer import score_headline_sentiment
from services.cache import market_cache, news_article_cache
from services.news_editorial import CATEGORY_LABELS_DE

logger = logging.getLogger(__name__)

ALLOWED_LANGUAGES: tuple[NewsLanguage, ...] = ("de", "en", "ru")
ALLOWED_TOPICS: tuple[NewsTopic, ...] = (
    "macro",
    "equities",
    "tech_ai",
    "crypto",
    "energy_commodities",
    "dach_eu",
    "us_markets",
    "geopolitics",
)

TOPIC_LABELS_DE: dict[NewsTopic, str] = {
    "macro": "Makroökonomie",
    "equities": "Aktien & Earnings",
    "tech_ai": "Tech & KI",
    "crypto": "Krypto",
    "energy_commodities": "Energie & Rohstoffe",
    "dach_eu": "DACH & Europa",
    "us_markets": "US-Märkte",
    "geopolitics": "Geopolitik",
}

LANGUAGE_LABELS_DE: dict[NewsLanguage, str] = {
    "de": "Deutsch",
    "en": "Englisch",
    "ru": "Russisch",
}


def _read_news_ttl() -> int:
    raw = os.getenv("NEWS_CACHE_TTL_SECONDS", "720")
    try:
        return max(120, min(3600, int(raw)))
    except ValueError:
        return 720


NEWS_CACHE_TTL_SECONDS = _read_news_ttl()
FINNHUB_NEWS_TTL_SECONDS = 900
OPTIONAL_API_NEWS_TTL_SECONDS = 1800
ARTICLE_DETAIL_CACHE_TTL_SECONDS = 1800
MAX_CURATED_ARTICLES = 280
MAX_PER_LANGUAGE = 100
RSS_BLOCK_COOLDOWN_SECONDS = 30 * 60
_rss_blocked_until: dict[str, float] = {}


@dataclass(frozen=True)
class RssFeedSource:
    key: str
    name: str
    url: str
    language: NewsLanguage
    default_topics: tuple[NewsTopic, ...]
    default_category: NewsArticleCategory
    max_items: int = 16


RSS_FEED_SOURCES: tuple[RssFeedSource, ...] = (
    # Deutsch (DE)
    RssFeedSource(
        key="de_tagesschau_wirtschaft",
        name="Tagesschau Wirtschaft",
        url="https://www.tagesschau.de/wirtschaft/index~rss2.xml",
        language="de",
        default_topics=("macro", "dach_eu"),
        default_category="politics",
    ),
    RssFeedSource(
        key="de_handelsblatt_finanzen",
        name="Handelsblatt",
        url="https://feeds.cms.handelsblatt.com/finanzen",
        language="de",
        default_topics=("equities", "dach_eu"),
        default_category="markets",
    ),
    RssFeedSource(
        key="de_wiwo_finanzen",
        name="WirtschaftsWoche",
        url="https://feeds.cms.wiwo.de/rss/finanzen",
        language="de",
        default_topics=("equities", "dach_eu"),
        default_category="markets",
    ),
    RssFeedSource(
        key="de_faz_wirtschaft",
        name="FAZ Wirtschaft",
        url="https://www.faz.net/rss/aktuell/wirtschaft/",
        language="de",
        default_topics=("macro", "dach_eu"),
        default_category="politics",
    ),
    RssFeedSource(
        key="de_spiegel_wirtschaft",
        name="SPIEGEL Wirtschaft",
        url="https://www.spiegel.de/wirtschaft/index.rss",
        language="de",
        default_topics=("macro", "dach_eu"),
        default_category="politics",
    ),
    RssFeedSource(
        key="de_manager_magazin",
        name="manager magazin",
        url="https://www.manager-magazin.de/news/index.rss",
        language="de",
        default_topics=("equities", "dach_eu"),
        default_category="companies",
    ),
    RssFeedSource(
        key="de_sz_wirtschaft",
        name="Süddeutsche Wirtschaft",
        url="https://rss.sueddeutsche.de/rss/Wirtschaft",
        language="de",
        default_topics=("macro", "energy_commodities"),
        default_category="politics",
    ),
    RssFeedSource(
        key="de_nzz_wirtschaft",
        name="NZZ Wirtschaft",
        url="https://www.nzz.ch/wirtschaft.rss",
        language="de",
        default_topics=("dach_eu", "geopolitics"),
        default_category="politics",
    ),
    RssFeedSource(
        key="de_handelsblatt_tech",
        name="Handelsblatt Tech",
        url="https://feeds.cms.handelsblatt.com/technologie",
        language="de",
        default_topics=("tech_ai", "dach_eu"),
        default_category="companies",
    ),
    RssFeedSource(
        key="de_btc_echo",
        name="BTC-ECHO",
        url="https://www.btc-echo.de/feed/",
        language="de",
        default_topics=("crypto",),
        default_category="markets",
        max_items=12,
    ),
    # Englisch (EN)
    RssFeedSource(
        key="en_cnbc_business",
        name="CNBC Business",
        url="https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10001147",
        language="en",
        default_topics=("us_markets", "macro"),
        default_category="markets",
    ),
    RssFeedSource(
        key="en_cnbc_finance",
        name="CNBC Finance",
        url="https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=10000664",
        language="en",
        default_topics=("us_markets", "equities"),
        default_category="markets",
    ),
    RssFeedSource(
        key="en_marketwatch",
        name="MarketWatch",
        url="https://feeds.content.dowjones.io/public/rss/mw_topstories",
        language="en",
        default_topics=("us_markets", "equities"),
        default_category="markets",
    ),
    RssFeedSource(
        key="en_bbc_business",
        name="BBC Business",
        url="https://feeds.bbci.co.uk/news/business/rss.xml",
        language="en",
        default_topics=("macro", "geopolitics"),
        default_category="politics",
    ),
    RssFeedSource(
        key="en_cointelegraph",
        name="Cointelegraph",
        url="https://cointelegraph.com/rss",
        language="en",
        default_topics=("crypto",),
        default_category="markets",
        max_items=12,
    ),
    RssFeedSource(
        key="en_cnbc_tech",
        name="CNBC Tech",
        url="https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=19854910",
        language="en",
        default_topics=("tech_ai", "us_markets"),
        default_category="companies",
    ),
    RssFeedSource(
        key="en_cnbc_economy",
        name="CNBC Economy",
        url="https://search.cnbc.com/rs/search/combinedcms/view.xml?partnerId=wrss01&id=20910258",
        language="en",
        default_topics=("macro", "us_markets"),
        default_category="politics",
    ),
    RssFeedSource(
        key="en_guardian_business",
        name="The Guardian Business",
        url="https://www.theguardian.com/uk/business/rss",
        language="en",
        default_topics=("macro", "geopolitics"),
        default_category="politics",
    ),
    RssFeedSource(
        key="en_techcrunch",
        name="TechCrunch",
        url="https://techcrunch.com/feed/",
        language="en",
        default_topics=("tech_ai", "equities"),
        default_category="companies",
        max_items=14,
    ),
    RssFeedSource(
        key="en_oilprice",
        name="OilPrice.com",
        url="https://oilprice.com/rss/main",
        language="en",
        default_topics=("energy_commodities", "geopolitics"),
        default_category="markets",
        max_items=14,
    ),
    # Russisch (RU)
    RssFeedSource(
        key="ru_rbc",
        name="РБК",
        url="https://rssexport.rbc.ru/rbcnews/news/30/full.rss",
        language="ru",
        default_topics=("macro", "geopolitics"),
        default_category="politics",
    ),
    RssFeedSource(
        key="ru_kommersant_econ",
        name="Коммерсантъ Экономика",
        url="https://www.kommersant.ru/rss/section-economics.xml",
        language="ru",
        default_topics=("macro", "energy_commodities"),
        default_category="politics",
    ),
    RssFeedSource(
        key="ru_kommersant_business",
        name="Коммерсантъ Бизнес",
        url="https://www.kommersant.ru/rss/section-business.xml",
        language="ru",
        default_topics=("equities", "macro"),
        default_category="companies",
    ),
    RssFeedSource(
        key="ru_interfax",
        name="Интерфакс",
        url="https://www.interfax.ru/rss",
        language="ru",
        default_topics=("macro", "geopolitics"),
        default_category="politics",
    ),
    RssFeedSource(
        key="ru_investing",
        name="Investing.com RU",
        url="https://ru.investing.com/rss/news.rss",
        language="ru",
        default_topics=("equities", "macro"),
        default_category="markets",
    ),
    RssFeedSource(
        key="ru_kommersant_finance",
        name="Коммерсантъ Финансы",
        url="https://www.kommersant.ru/rss/section-finance.xml",
        language="ru",
        default_topics=("equities", "macro"),
        default_category="markets",
    ),
    RssFeedSource(
        key="ru_frankmedia",
        name="Frank Media",
        url="https://frankmedia.ru/feed",
        language="ru",
        default_topics=("equities", "macro"),
        default_category="markets",
    ),
    RssFeedSource(
        key="ru_cnews",
        name="CNews",
        url="https://www.cnews.ru/inc/rss/news.xml",
        language="ru",
        default_topics=("tech_ai", "equities"),
        default_category="companies",
        max_items=14,
    ),
    RssFeedSource(
        key="ru_forklog",
        name="ForkLog",
        url="https://forklog.com/feed",
        language="ru",
        default_topics=("crypto", "tech_ai"),
        default_category="markets",
        max_items=12,
    ),
    RssFeedSource(
        key="ru_euronews_business",
        name="Euronews Бизнес",
        url="https://ru.euronews.com/rss?format=mrss&level=theme&name=business",
        language="ru",
        default_topics=("macro", "energy_commodities"),
        default_category="markets",
    ),
)

_TOPIC_KEYWORDS: dict[NewsTopic, tuple[str, ...]] = {
    "crypto": (
        "bitcoin", "btc", "ethereum", "eth", "krypto", "crypto", "blockchain",
        "solana", "xrp", "stablecoin", "defi", "token", "binance", "coinbase",
        "криптовалют", "биткоин", "эфириум", "блокчейн",
    ),
    "tech_ai": (
        "nvidia", "apple", "microsoft", "google", "alphabet", "meta", "amazon",
        "semiconductor", "chip", "halbleiter", "software", "cloud", "openai",
        "chatgpt", "künstliche intel", " ki ", "ai ", "ai-", "artificial intelligence",
        "tesla", "robot", "sap", "tech", "нейросет", "искусственный интеллект",
        " полупроводник", "чип", "технолог", " ии ",
    ),
    "energy_commodities": (
        "ölpreis", "erdgas", "rohstoff", "gold", "silber", "kupfer", "opec",
        "crude", "oil", "brent", "wti", "natural gas", "energy", "energie",
        "commodity", "commodities", "uran", "renewable", "solar", "strom",
        "нефть", "газ", "золот", "сырь", "энергетик", "опек", "металл", "рубл",
    ),
    "geopolitics": (
        "zoll", "zölle", "tariff", "sanction", "sanktion", "krieg", "war",
        "geopolit", "china", "taiwan", "ukraine", "russland", "russia", "nato",
        "nahost", "middle east", "iran", "israel", "trump", "election", "wahl",
        "trade war", "handelsstreit", "санкци", "пошлин", "геополитик",
        "китай", "украин", "сша", "ближний восток", "торговая война", "переговор",
    ),
    "macro": (
        "ezb", "ecb", "fed", "federal reserve", "notenbank", "central bank",
        "zins", "interest rate", "rate cut", "rate hike", "inflation", "cpi",
        "konjunktur", "bip", "gdp", "rezession", "recession", "arbeitsmarkt",
        "jobs report", "anleihe", "bond", "treasury", "yield", "geldpolitik",
        "wirtschaft", "economy", "fiscal", "schulden", "debt", "dollar", "euro",
        "центробанк", "цб рф", "ставка", "инфляци", "ввп", "экономик",
        "облигаци", "рецесси", "бюджет", "дефицит", "фрс", "ецб", "ключевая ставка",
    ),
    "dach_eu": (
        "dax", "mdax", "tecdax", "stoxx", "europa", "europe", "deutschland",
        "germany", "österreich", "austria", "schweiz", "switzerland", "frankfurt",
        "xetra", "bundesbank", "eu ", "eu-", "brüssel", "siemens", "allianz",
        "rheinmetall", "bayer", "volkswagen", "bmw", "mercedes", "deutsche bank",
        "adidas", "infineon", "germany", "европ", "германи", "ес ",
    ),
    "us_markets": (
        "s&p 500", "s&p", "nasdaq", "dow jones", "wall street", "nyse", "russell",
        "us-börse", "us-markt", "us-aktien", "u.s. stocks", "u.s. market",
        "amerik", "washington", "white house", "sec ", "американск", "уолл-стрит",
    ),
    "equities": (
        "aktie", "aktien", "quartalszahl", "gewinn", "umsatz", "prognose",
        "dividende", "ipo", "übernahme", "kursziel", "analyst", "earnings",
        "revenue", "profit", "guidance", "shares", "stock", "stocks", "dividend",
        "buyback", "merger", "upgrade", "downgrade", "акци", "квартальн",
        "выручк", "прибыл", "дивиденд", "котировк", "прогноз", "инвестор",
        "бирж", "мосбирж", "сбер", "газпром", "лукойл", "яндекс",
    ),
}

_TICKER_ALIASES: tuple[tuple[tuple[str, ...], str], ...] = (
    (("apple", "aapl"), "AAPL"),
    (("nvidia", "nvda"), "NVDA"),
    (("microsoft", "msft"), "MSFT"),
    (("amazon", "amzn"), "AMZN"),
    (("alphabet", "google", "googl"), "GOOGL"),
    (("meta platforms", "facebook", "meta "), "META"),
    (("tesla", "tsla"), "TSLA"),
    (("sap ", "sap se", "sap.de"), "SAP.DE"),
    (("siemens", "sie.de"), "SIE.DE"),
    (("allianz", "alv.de"), "ALV.DE"),
    (("rheinmetall", "rhm.de"), "RHM.DE"),
    (("infineon", "ifx.de"), "IFX.DE"),
)

_CYRILLIC_TRANSLIT: dict[str, str] = {
    "а": "a", "б": "b", "в": "v", "г": "g", "д": "d", "е": "e", "ё": "e",
    "ж": "zh", "з": "z", "и": "i", "й": "y", "к": "k", "л": "l", "м": "m",
    "н": "n", "о": "o", "п": "p", "р": "r", "с": "s", "т": "t", "у": "u",
    "ф": "f", "х": "h", "ц": "ts", "ч": "ch", "ш": "sh", "щ": "sch",
    "ъ": "", "ы": "y", "ь": "", "э": "e", "ю": "yu", "я": "ya",
    "ä": "ae", "ö": "oe", "ü": "ue", "ß": "ss",
}

_HTML_TAG_RE = re.compile(r"<[^>]+>")
_WHITESPACE_RE = re.compile(r"\s+")
_DOCTYPE_RE = re.compile(r"<!DOCTYPE[^>]*\[.*?\]>|<!DOCTYPE[^>]*>|<!ENTITY[^>]*>", re.IGNORECASE | re.DOTALL)
_BARE_AMP_RE = re.compile(r"&(?!(?:[a-zA-Z]+|#\d+|#x[0-9a-fA-F]+);)")
_IMG_SRC_RE = re.compile(r'<img[^>]+src=["\']([^"\']+)["\']', re.IGNORECASE)
_TOKEN_RE = re.compile(r"[a-zа-яё0-9]{3,}", re.IGNORECASE)

_TRACKING_PARAMS = frozenset({
    "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
    "fbclid", "gclid", "ref", "source", "mc_cid", "mc_eid", "ocid", "rss",
})

_DEFAULT_HEADERS = {
    "User-Agent": "AurevialNewsBot/1.0 (+https://full-stack-stocks-and-news.vercel.app)",
    "Accept": "application/rss+xml, application/atom+xml, application/xml, text/xml, application/json;q=0.9, */*;q=0.5",
}


def _local_tag(tag: str) -> str:
    if "}" in tag:
        return tag.split("}", 1)[1].lower()
    return tag.lower()


def _clean_html_text(raw: str | None, max_length: int) -> str:
    if not raw:
        return ""
    unescaped = html.unescape(str(raw))
    stripped = _HTML_TAG_RE.sub(" ", unescaped)
    normalized = _WHITESPACE_RE.sub(" ", stripped).strip()
    return sanitize_text(normalized, max_length=max_length)


def _parse_pub_date(raw: str | None) -> str | None:
    if not raw:
        return None
    text = str(raw).strip()
    if not text:
        return None
    try:
        dt = parsedate_to_datetime(text)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except (TypeError, ValueError):
        pass
    try:
        iso_candidate = text.replace("Z", "+00:00")
        dt = datetime.fromisoformat(iso_candidate)
        if dt.tzinfo is None:
            dt = dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc).isoformat()
    except ValueError:
        return None


def _transliterate_to_ascii(text: str) -> str:
    chars: list[str] = []
    for ch in text.lower():
        if ch in _CYRILLIC_TRANSLIT:
            chars.append(_CYRILLIC_TRANSLIT[ch])
        elif ch.isascii():
            chars.append(ch)
        else:
            chars.append("-")
    return "".join(chars)


def make_article_id(title: str, original_url: str) -> str:
    """Create a deterministic NEWS_ID_PATTERN-safe slug across Latin and Cyrillic titles."""
    ascii_title = _transliterate_to_ascii(title)
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_title).strip("-")[:44].strip("-")
    if len(slug) < 3:
        slug = "news"
    digest = hashlib.sha256(
        f"{title.strip().lower()}|{original_url.strip()}".encode("utf-8")
    ).hexdigest()[:8]
    return f"{slug}-{digest}"


def canonicalize_url(raw_url: str) -> str:
    sanitized = sanitize_external_url(raw_url)
    if not sanitized:
        return ""
    try:
        parsed = urlparse(sanitized)
        query_items = [
            (k, v)
            for k, v in parse_qsl(parsed.query, keep_blank_values=False)
            if k.lower() not in _TRACKING_PARAMS
        ]
        cleaned_path = parsed.path.rstrip("/") or "/"
        rebuilt = urlunparse((
            parsed.scheme.lower(),
            parsed.netloc.lower(),
            cleaned_path,
            "",
            urlencode(sorted(query_items)),
            "",
        ))
        return rebuilt
    except ValueError:
        return sanitized


def classify_topics(
    title: str,
    summary: str,
    default_topics: tuple[NewsTopic, ...] = (),
) -> list[NewsTopic]:
    haystack = f" {title} {summary} ".lower()
    matched: list[NewsTopic] = []
    for topic in ALLOWED_TOPICS:
        keywords = _TOPIC_KEYWORDS[topic]
        if any(kw in haystack for kw in keywords):
            matched.append(topic)
    if not matched:
        matched.extend(default_topics)
    else:
        for fallback in default_topics:
            if fallback not in matched and len(matched) < 3:
                matched.append(fallback)
    if not matched:
        matched.append("macro")
    return matched[:3]


def classify_legacy_category(
    topics: list[NewsTopic],
    default_category: NewsArticleCategory = "markets",
) -> NewsArticleCategory:
    if "geopolitics" in topics or "macro" in topics:
        return "politics"
    if "tech_ai" in topics or "equities" in topics:
        if "us_markets" in topics or "dach_eu" in topics:
            return default_category
        return "companies"
    if "crypto" in topics or "energy_commodities" in topics:
        return "markets"
    return default_category


def extract_known_tickers(title: str, summary: str) -> list[str]:
    haystack = f" {title} {summary} ".lower()
    found: list[str] = []
    for aliases, symbol in _TICKER_ALIASES:
        if any(alias in haystack for alias in aliases):
            if symbol not in found:
                found.append(symbol)
        if len(found) >= 4:
            break
    return found


def build_article_record(
    *,
    title: str,
    summary: str,
    source: str,
    url: str,
    published_at: str | None,
    language: NewsLanguage,
    default_topics: tuple[NewsTopic, ...] = (),
    default_category: NewsArticleCategory = "markets",
    image_url: str | None = None,
    related_tickers: list[str] | None = None,
) -> tuple[NewsArticleItem, list[str]] | None:
    clean_title = _clean_html_text(title, max_length=240)
    if not clean_title:
        return None

    clean_source = sanitize_text(source, max_length=120) or "Aurevial"
    clean_summary = _clean_html_text(summary, max_length=420)
    if not clean_summary:
        fallback_prefix = (
            "Актуальный материал"
            if language == "ru"
            else "Latest report from"
            if language == "en"
            else "Aktueller Bericht von"
        )
        clean_summary = f"{fallback_prefix} {clean_source}: {clean_title}"

    safe_url = sanitize_external_url(url)
    safe_img = sanitize_image_url(image_url)
    topics = classify_topics(clean_title, clean_summary, default_topics=default_topics)
    category = classify_legacy_category(topics, default_category=default_category)
    tickers = related_tickers if related_tickers else extract_known_tickers(clean_title, clean_summary)
    sentiment_score, sentiment_label, keywords = score_headline_sentiment(f"{clean_title} {clean_summary}")
    article_id = make_article_id(clean_title, safe_url)

    article = NewsArticleItem(
        id=article_id,
        title=clean_title,
        summary=clean_summary,
        source=clean_source,
        published_at=published_at,
        category=category,
        category_label=CATEGORY_LABELS_DE.get(category, "Märkte"),
        image_url=safe_img,
        original_url=safe_url,
        url=safe_url,
        language=language,
        topics=topics,
        related_tickers=tickers[:5],
        sentiment_score=sentiment_score,
        sentiment_label=sentiment_label,
        sentiment=sentiment_label,
    )
    return article, keywords


def _extract_xml_image(item_el: ET.Element, raw_description: str) -> str | None:
    for child in item_el:
        tag = _local_tag(child.tag)
        if tag in ("content", "thumbnail"):
            url_attr = child.attrib.get("url")
            medium = (child.attrib.get("medium") or "").lower()
            mime = (child.attrib.get("type") or "").lower()
            if url_attr and (tag == "thumbnail" or medium == "image" or mime.startswith("image/") or not mime):
                safe = sanitize_image_url(url_attr)
                if safe:
                    return safe
        elif tag == "enclosure":
            mime = (child.attrib.get("type") or "").lower()
            url_attr = child.attrib.get("url")
            if url_attr and mime.startswith("image/"):
                safe = sanitize_image_url(url_attr)
                if safe:
                    return safe
    if raw_description:
        match = _IMG_SRC_RE.search(html.unescape(raw_description))
        if match:
            safe = sanitize_image_url(match.group(1))
            if safe:
                return safe
    return None


def parse_rss_or_atom(
    xml_bytes: bytes,
    source: RssFeedSource,
) -> list[tuple[NewsArticleItem, list[str]]]:
    """Parse RSS 2.0 or Atom XML safely using stdlib ElementTree without XXE risk."""
    if not xml_bytes:
        return []
    text = xml_bytes.decode("utf-8", errors="replace").lstrip("\ufeff \t\r\n")
    if not text:
        return []
    # Strip DTD / entity declarations before parsing to prevent entity expansion.
    text = _DOCTYPE_RE.sub("", text)
    text = _BARE_AMP_RE.sub("&amp;", text)

    try:
        root = ET.fromstring(text)
    except ET.ParseError as exc:
        logger.debug("XML-Parse-Fehler für Feed %s: %s", source.key, exc)
        return []

    records: list[tuple[NewsArticleItem, list[str]]] = []
    entries = [el for el in root.iter() if _local_tag(el.tag) in ("item", "entry")]

    for entry in entries:
        title = ""
        summary = ""
        raw_desc_for_img = ""
        link = ""
        pub_raw = ""

        for child in entry:
            tag = _local_tag(child.tag)
            if tag == "title" and not title:
                title = child.text or ""
            elif tag in ("description", "summary", "content") and not summary:
                val = "".join(child.itertext())
                if val:
                    summary = val
                    raw_desc_for_img = val
            elif tag == "link":
                href = child.attrib.get("href")
                rel = (child.attrib.get("rel") or "alternate").lower()
                if href and rel == "alternate":
                    link = href
                elif not link:
                    link = href or (child.text or "")
            elif tag in ("pubdate", "published", "updated", "date") and not pub_raw:
                pub_raw = child.text or ""

        if not title:
            continue

        image_url = _extract_xml_image(entry, raw_desc_for_img)
        record = build_article_record(
            title=title,
            summary=summary,
            source=source.name,
            url=link,
            published_at=_parse_pub_date(pub_raw),
            language=source.language,
            default_topics=source.default_topics,
            default_category=source.default_category,
            image_url=image_url,
        )
        if record is not None:
            records.append(record)
        if len(records) >= source.max_items:
            break

    return records


def _title_tokens(title: str) -> frozenset[str]:
    return frozenset(_TOKEN_RE.findall(title.lower()))


def dedupe_articles(
    collected: list[tuple[NewsArticleItem, list[str]]],
    similarity_threshold: float = 0.72,
) -> list[tuple[NewsArticleItem, list[str]]]:
    """Deduplicate by ID, canonical URL, normalized title, and same-language Jaccard similarity."""
    sorted_items = sorted(collected, key=lambda pair: pair[0].published_at or "", reverse=True)
    seen_ids: set[str] = set()
    seen_urls: set[str] = set()
    seen_titles: set[str] = set()
    seen_token_sets: dict[NewsLanguage, list[frozenset[str]]] = {"de": [], "en": [], "ru": []}
    result: list[tuple[NewsArticleItem, list[str]]] = []

    for article, keywords in sorted_items:
        norm_title = _WHITESPACE_RE.sub(" ", article.title.lower()).strip()
        canon_url = canonicalize_url(article.original_url).lower()

        if article.id in seen_ids or norm_title in seen_titles:
            continue
        if canon_url and canon_url in seen_urls:
            continue

        tokens = _title_tokens(article.title)
        if len(tokens) >= 4:
            lang_sets = seen_token_sets[article.language]
            is_near_dup = False
            for existing in lang_sets:
                union_len = len(tokens | existing)
                if union_len > 0 and (len(tokens & existing) / union_len) >= similarity_threshold:
                    is_near_dup = True
                    break
            if is_near_dup:
                continue
            lang_sets.append(tokens)

        seen_ids.add(article.id)
        seen_titles.add(norm_title)
        if canon_url:
            seen_urls.add(canon_url)
        result.append((article, keywords))

    return result


async def _fetch_rss_source(
    client: httpx.AsyncClient,
    source: RssFeedSource,
) -> list[tuple[NewsArticleItem, list[str]]]:
    cache_key = f"news_source:{source.key}"
    cached = news_article_cache.get(cache_key)
    if cached is not None:
        return cached

    now = time.monotonic()
    blocked_until = _rss_blocked_until.get(source.url, 0.0)
    if blocked_until > now:
        stale = news_article_cache.get_stale(cache_key)
        return stale if stale is not None else []
    if blocked_until:
        _rss_blocked_until.pop(source.url, None)

    try:
        response = await client.get(source.url, headers=_DEFAULT_HEADERS)
        if response.status_code != 200:
            if response.status_code in (403, 429):
                _rss_blocked_until[source.url] = time.monotonic() + RSS_BLOCK_COOLDOWN_SECONDS
                logger.info("RSS %s HTTP %s; pausiert für %s Minuten", source.key, response.status_code, RSS_BLOCK_COOLDOWN_SECONDS // 60)
            logger.debug("RSS %s HTTP %s", source.key, response.status_code)
            stale = news_article_cache.get_stale(cache_key)
            return stale if stale is not None else []
        parsed = parse_rss_or_atom(response.content, source)
        if parsed:
            news_article_cache.set(cache_key, parsed, ttl=NEWS_CACHE_TTL_SECONDS)
            return parsed
        stale = news_article_cache.get_stale(cache_key)
        return stale if stale is not None else []
    except Exception as exc:
        logger.debug("RSS %s fehlgeschlagen (%s)", source.key, exc.__class__.__name__)
        stale = news_article_cache.get_stale(cache_key)
        return stale if stale is not None else []


async def _fetch_finnhub_general_news(
    client: httpx.AsyncClient,
) -> list[tuple[NewsArticleItem, list[str]]]:
    api_key = os.getenv("FINNHUB_API_KEY", "").strip()
    if not api_key:
        return []

    cache_key = "news_source:api_finnhub_general"
    cached = news_article_cache.get(cache_key)
    if cached is not None:
        return cached

    collected: list[tuple[NewsArticleItem, list[str]]] = []
    headers = {"X-Finnhub-Token": api_key, "Accept": "application/json"}
    try:
        for cat, default_topics in (
            ("general", ("us_markets", "macro")),
            ("crypto", ("crypto",)),
        ):
            resp = await client.get(
                "https://finnhub.io/api/v1/news",
                params={"category": cat},
                headers=headers,
            )
            if resp.status_code != 200:
                continue
            payload = resp.json()
            if not isinstance(payload, list):
                continue
            for entry in payload[:14]:
                if not isinstance(entry, dict):
                    continue
                pub_iso = None
                raw_ts = entry.get("datetime")
                if isinstance(raw_ts, (int, float)) and raw_ts > 0:
                    try:
                        pub_iso = datetime.fromtimestamp(raw_ts, tz=timezone.utc).isoformat()
                    except (OSError, OverflowError, ValueError):
                        pub_iso = None
                record = build_article_record(
                    title=str(entry.get("headline") or ""),
                    summary=str(entry.get("summary") or ""),
                    source=str(entry.get("source") or "Finnhub"),
                    url=str(entry.get("url") or ""),
                    published_at=pub_iso,
                    language="en",
                    default_topics=default_topics,  # type: ignore[arg-type]
                    default_category="markets",
                    image_url=entry.get("image") if isinstance(entry.get("image"), str) else None,
                )
                if record is not None:
                    collected.append(record)
        if collected:
            news_article_cache.set(cache_key, collected, ttl=FINNHUB_NEWS_TTL_SECONDS)
            return collected
    except Exception as exc:
        logger.debug("Finnhub general news fehlgeschlagen (%s)", exc.__class__.__name__)

    stale = news_article_cache.get_stale(cache_key)
    return stale if stale is not None else []


async def _fetch_gnews_api(
    client: httpx.AsyncClient,
    language: NewsLanguage,
) -> list[tuple[NewsArticleItem, list[str]]]:
    api_key = os.getenv("GNEWS_API_KEY", "").strip()
    if not api_key:
        return []

    cache_key = f"news_source:api_gnews_{language}"
    cached = news_article_cache.get(cache_key)
    if cached is not None:
        return cached

    try:
        resp = await client.get(
            "https://gnews.io/api/v4/top-headlines",
            params={"category": "business", "lang": language, "max": 10, "apikey": api_key},
            headers={"Accept": "application/json"},
        )
        if resp.status_code != 200:
            stale = news_article_cache.get_stale(cache_key)
            return stale if stale is not None else []
        data = resp.json()
        articles = data.get("articles") if isinstance(data, dict) else None
        if not isinstance(articles, list):
            return []
        collected: list[tuple[NewsArticleItem, list[str]]] = []
        default_topics: tuple[NewsTopic, ...] = (
            ("dach_eu", "macro") if language == "de" else ("us_markets", "macro") if language == "en" else ("macro", "geopolitics")
        )
        for entry in articles:
            if not isinstance(entry, dict):
                continue
            src = entry.get("source")
            src_name = src.get("name") if isinstance(src, dict) else "GNews"
            record = build_article_record(
                title=str(entry.get("title") or ""),
                summary=str(entry.get("description") or ""),
                source=str(src_name or "GNews"),
                url=str(entry.get("url") or ""),
                published_at=_parse_pub_date(entry.get("publishedAt")),
                language=language,
                default_topics=default_topics,
                default_category="markets",
                image_url=entry.get("image") if isinstance(entry.get("image"), str) else None,
            )
            if record is not None:
                collected.append(record)
        if collected:
            news_article_cache.set(cache_key, collected, ttl=OPTIONAL_API_NEWS_TTL_SECONDS)
            return collected
    except Exception as exc:
        logger.debug("GNews %s fehlgeschlagen (%s)", language, exc.__class__.__name__)

    stale = news_article_cache.get_stale(cache_key)
    return stale if stale is not None else []


async def _fetch_newsdata_api(
    client: httpx.AsyncClient,
    language: NewsLanguage,
) -> list[tuple[NewsArticleItem, list[str]]]:
    api_key = os.getenv("NEWSDATA_API_KEY", "").strip()
    if not api_key:
        return []

    cache_key = f"news_source:api_newsdata_{language}"
    cached = news_article_cache.get(cache_key)
    if cached is not None:
        return cached

    try:
        resp = await client.get(
            "https://newsdata.io/api/1/latest",
            params={"apikey": api_key, "language": language, "category": "business", "size": 10},
            headers={"Accept": "application/json"},
        )
        if resp.status_code != 200:
            stale = news_article_cache.get_stale(cache_key)
            return stale if stale is not None else []
        data = resp.json()
        results = data.get("results") if isinstance(data, dict) else None
        if not isinstance(results, list):
            return []
        collected: list[tuple[NewsArticleItem, list[str]]] = []
        default_topics: tuple[NewsTopic, ...] = (
            ("dach_eu", "macro") if language == "de" else ("us_markets", "macro") if language == "en" else ("macro", "geopolitics")
        )
        for entry in results:
            if not isinstance(entry, dict):
                continue
            record = build_article_record(
                title=str(entry.get("title") or ""),
                summary=str(entry.get("description") or ""),
                source=str(entry.get("source_name") or entry.get("source_id") or "NewsData"),
                url=str(entry.get("link") or ""),
                published_at=_parse_pub_date(entry.get("pubDate")),
                language=language,
                default_topics=default_topics,
                default_category="markets",
                image_url=entry.get("image_url") if isinstance(entry.get("image_url"), str) else None,
            )
            if record is not None:
                collected.append(record)
        if collected:
            news_article_cache.set(cache_key, collected, ttl=OPTIONAL_API_NEWS_TTL_SECONDS)
            return collected
    except Exception as exc:
        logger.debug("NewsData %s fehlgeschlagen (%s)", language, exc.__class__.__name__)

    stale = news_article_cache.get_stale(cache_key)
    return stale if stale is not None else []


def _balance_by_language(
    items: list[tuple[NewsArticleItem, list[str]]],
    max_total: int = MAX_CURATED_ARTICLES,
    max_per_lang: int = MAX_PER_LANGUAGE,
) -> list[tuple[NewsArticleItem, list[str]]]:
    counts: dict[NewsLanguage, int] = {"de": 0, "en": 0, "ru": 0}
    balanced: list[tuple[NewsArticleItem, list[str]]] = []
    overflow: list[tuple[NewsArticleItem, list[str]]] = []

    for pair in items:
        lang = pair[0].language
        if counts[lang] < max_per_lang:
            counts[lang] += 1
            balanced.append(pair)
        else:
            overflow.append(pair)

    if len(balanced) < max_total and overflow:
        remaining = max_total - len(balanced)
        balanced.extend(overflow[:remaining])

    balanced.sort(key=lambda pair: pair[0].published_at or "", reverse=True)
    return balanced[:max_total]


async def fetch_aggregated_news_async(
    extra_items: list[tuple[NewsArticleItem, list[str]]] | None = None,
) -> list[tuple[NewsArticleItem, list[str]]]:
    """Fetch all free RSS feeds and optional free-tier APIs concurrently with error isolation."""
    timeout = httpx.Timeout(7.0, connect=3.5)
    async with httpx.AsyncClient(timeout=timeout, follow_redirects=True) as client:
        tasks = [_fetch_rss_source(client, source) for source in RSS_FEED_SOURCES]
        tasks.append(_fetch_finnhub_general_news(client))
        for lang in ALLOWED_LANGUAGES:
            tasks.append(_fetch_gnews_api(client, lang))
            tasks.append(_fetch_newsdata_api(client, lang))

        results = await asyncio.gather(*tasks, return_exceptions=True)

    collected: list[tuple[NewsArticleItem, list[str]]] = []
    for result in results:
        if isinstance(result, Exception):
            logger.debug("News-Quelle fehlgeschlagen (%s)", result.__class__.__name__)
            continue
        if isinstance(result, list):
            collected.extend(result)

    if extra_items:
        collected.extend(extra_items)

    deduped = dedupe_articles(collected)
    return _balance_by_language(deduped, max_total=MAX_CURATED_ARTICLES, max_per_lang=MAX_PER_LANGUAGE)


def load_aggregated_news(
    extra_items: list[tuple[NewsArticleItem, list[str]]] | None = None,
) -> tuple[list[NewsArticleItem], str]:
    """Synchronous wrapper returning cached curated multi-language articles + ISO timestamp."""
    cache_key = "news_hub_articles"
    cached = market_cache.get(cache_key)
    if cached is not None:
        return cached

    try:
        curated_pairs = asyncio.run(fetch_aggregated_news_async(extra_items=extra_items))
    except Exception as exc:
        logger.warning("Multi-Language-News-Aggregation fehlgeschlagen: %s", exc)
        stale = market_cache.get_stale(cache_key)
        if stale is not None:
            return stale
        return [], datetime.now(timezone.utc).isoformat()

    if not curated_pairs:
        stale = market_cache.get_stale(cache_key)
        if stale is not None:
            return stale
        return [], datetime.now(timezone.utc).isoformat()

    curated: list[NewsArticleItem] = []
    for article, keywords in curated_pairs:
        curated.append(article)
        news_article_cache.set(
            f"news_article:{article.id}",
            (article, keywords),
            ttl=ARTICLE_DETAIL_CACHE_TTL_SECONDS,
        )

    updated_at = datetime.now(timezone.utc).isoformat()
    payload = (curated, updated_at)
    market_cache.set(cache_key, payload, ttl=NEWS_CACHE_TTL_SECONDS)
    return payload
