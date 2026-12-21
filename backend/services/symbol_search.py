from __future__ import annotations

from dataclasses import dataclass
import logging
import re
from typing import Any

import httpx

from core.security import TICKER_PATTERN, sanitize_text
from models.schemas import SymbolSearchResult
from services.cache import TTLCache

logger = logging.getLogger(__name__)

_SEARCH_CACHE = TTLCache(default_ttl=900, max_entries=256, max_stale_age=3600)
_ALLOWED_TYPES = {"EQUITY", "ETF", "INDEX"}
_YAHOO_SEARCH_URLS = (
    "https://query1.finance.yahoo.com/v1/finance/search",
    "https://query2.finance.yahoo.com/v1/finance/search",
)
_USER_AGENT = (
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
    "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
)
_TICKER_RE = re.compile(TICKER_PATTERN)

_EXCHANGE_MAP: dict[str, str] = {
    "GER": "XETRA",
    "XETRA": "XETRA",
    "ETR": "XETRA",
    "FRA": "Frankfurt",
    "STU": "Stuttgart",
    "MUN": "Munich",
    "HAM": "Hamburg",
    "DUS": "Düsseldorf",
    "BER": "Berlin",
    "NMS": "NASDAQ",
    "NGM": "NASDAQ",
    "NCM": "NASDAQ",
    "NAS": "NASDAQ",
    "NYQ": "NYSE",
    "ASE": "NYSE Arca",
    "PCX": "NYSE Arca",
    "BTS": "CBOE",
    "LSE": "London",
    "SWX": "SIX Swiss",
    "EBS": "SIX Swiss",
    "PAR": "Euronext Paris",
    "AMS": "Euronext AMS",
    "MIL": "Milan",
    "MCE": "Madrid",
    "VIE": "Vienna",
    "PNK": "OTC",
}


@dataclass(frozen=True)
class _CatalogEntry:
    symbol: str
    name: str
    exchange: str
    type: str
    aliases: tuple[str, ...] = ()


_LOCAL_CATALOG: tuple[_CatalogEntry, ...] = (
    # DAX / MDAX / TecDAX
    _CatalogEntry(
        "AFX.DE",
        "Carl Zeiss Meditec AG",
        "XETRA",
        "EQUITY",
        ("zeiss", "carl zeiss", "zeiss meditec", "carl zeiss meditec", "afx"),
    ),
    _CatalogEntry("RHM.DE", "Rheinmetall AG", "XETRA", "EQUITY", ("rheinmetall", "rhm")),
    _CatalogEntry("SAP.DE", "SAP SE", "XETRA", "EQUITY", ("sap",)),
    _CatalogEntry("SIE.DE", "Siemens AG", "XETRA", "EQUITY", ("siemens", "sie")),
    _CatalogEntry("SHL.DE", "Siemens Healthineers AG", "XETRA", "EQUITY", ("healthineers", "siemens healthineers")),
    _CatalogEntry("ENR.DE", "Siemens Energy AG", "XETRA", "EQUITY", ("siemens energy",)),
    _CatalogEntry("ALV.DE", "Allianz SE", "XETRA", "EQUITY", ("allianz", "alv")),
    _CatalogEntry("DTE.DE", "Deutsche Telekom AG", "XETRA", "EQUITY", ("telekom", "deutsche telekom", "dte")),
    _CatalogEntry("IFX.DE", "Infineon Technologies AG", "XETRA", "EQUITY", ("infineon", "ifx")),
    _CatalogEntry("MBG.DE", "Mercedes-Benz Group AG", "XETRA", "EQUITY", ("mercedes", "mercedes-benz", "daimler", "mbg")),
    _CatalogEntry("BMW.DE", "Bayerische Motoren Werke AG", "XETRA", "EQUITY", ("bmw",)),
    _CatalogEntry("VOW3.DE", "Volkswagen AG", "XETRA", "EQUITY", ("volkswagen", "vw", "vow")),
    _CatalogEntry("P911.DE", "Dr. Ing. h.c. F. Porsche AG", "XETRA", "EQUITY", ("porsche", "p911")),
    _CatalogEntry("BAS.DE", "BASF SE", "XETRA", "EQUITY", ("basf",)),
    _CatalogEntry("BAYN.DE", "Bayer AG", "XETRA", "EQUITY", ("bayer",)),
    _CatalogEntry("ADS.DE", "adidas AG", "XETRA", "EQUITY", ("adidas",)),
    _CatalogEntry("AIR.DE", "Airbus SE", "XETRA", "EQUITY", ("airbus",)),
    _CatalogEntry("MUV2.DE", "Münchener Rückversicherungs-Gesellschaft AG", "XETRA", "EQUITY", ("munich re", "muenchener rueck", "münchener rück")),
    _CatalogEntry("DBK.DE", "Deutsche Bank AG", "XETRA", "EQUITY", ("deutsche bank", "dbk")),
    _CatalogEntry("CBK.DE", "Commerzbank AG", "XETRA", "EQUITY", ("commerzbank", "cbk")),
    _CatalogEntry("DHL.DE", "Deutsche Post AG", "XETRA", "EQUITY", ("dhl", "deutsche post")),
    _CatalogEntry("DB1.DE", "Deutsche Börse AG", "XETRA", "EQUITY", ("deutsche boerse", "deutsche börse", "db1")),
    _CatalogEntry("MTX.DE", "MTU Aero Engines AG", "XETRA", "EQUITY", ("mtu", "mtu aero")),
    _CatalogEntry("BEI.DE", "Beiersdorf AG", "XETRA", "EQUITY", ("beiersdorf", "nivea")),
    _CatalogEntry("HEN3.DE", "Henkel AG & Co. KGaA", "XETRA", "EQUITY", ("henkel",)),
    _CatalogEntry("FRE.DE", "Fresenius SE & Co. KGaA", "XETRA", "EQUITY", ("fresenius",)),
    _CatalogEntry("MRK.DE", "Merck KGaA", "XETRA", "EQUITY", ("merck kgaa", "merck")),
    _CatalogEntry("SRT3.DE", "Sartorius AG", "XETRA", "EQUITY", ("sartorius",)),
    _CatalogEntry("NEM.DE", "Nemetschek SE", "XETRA", "EQUITY", ("nemetschek",)),
    _CatalogEntry("ZAL.DE", "Zalando SE", "XETRA", "EQUITY", ("zalando",)),
    _CatalogEntry("LHA.DE", "Deutsche Lufthansa AG", "XETRA", "EQUITY", ("lufthansa",)),
    _CatalogEntry("AIXA.DE", "AIXTRON SE", "XETRA", "EQUITY", ("aixtron",)),
    _CatalogEntry("JEN.DE", "JENOPTIK AG", "XETRA", "EQUITY", ("jenoptik",)),
    _CatalogEntry("EOAN.DE", "E.ON SE", "XETRA", "EQUITY", ("eon", "e.on")),
    _CatalogEntry("RWE.DE", "RWE AG", "XETRA", "EQUITY", ("rwe",)),
    _CatalogEntry("VNA.DE", "Vonovia SE", "XETRA", "EQUITY", ("vonovia",)),
    _CatalogEntry("CON.DE", "Continental AG", "XETRA", "EQUITY", ("continental", "conti")),
    _CatalogEntry("HEI.DE", "Heidelberg Materials AG", "XETRA", "EQUITY", ("heidelberg materials", "heidelbergcement")),
    _CatalogEntry("SY1.DE", "Symrise AG", "XETRA", "EQUITY", ("symrise",)),
    _CatalogEntry("HNR1.DE", "Hannover Rück SE", "XETRA", "EQUITY", ("hannover rueck", "hannover rück")),
    _CatalogEntry("QIA.DE", "QIAGEN N.V.", "XETRA", "EQUITY", ("qiagen",)),
    _CatalogEntry("BC8.DE", "Bechtle AG", "XETRA", "EQUITY", ("bechtle",)),
    _CatalogEntry("EVT.DE", "Evotec SE", "XETRA", "EQUITY", ("evotec",)),
    # US & International Blue Chips
    _CatalogEntry("AAPL", "Apple Inc.", "NASDAQ", "EQUITY", ("apple",)),
    _CatalogEntry("MSFT", "Microsoft Corporation", "NASDAQ", "EQUITY", ("microsoft",)),
    _CatalogEntry("NVDA", "NVIDIA Corporation", "NASDAQ", "EQUITY", ("nvidia",)),
    _CatalogEntry("AMZN", "Amazon.com, Inc.", "NASDAQ", "EQUITY", ("amazon",)),
    _CatalogEntry("GOOGL", "Alphabet Inc.", "NASDAQ", "EQUITY", ("alphabet", "google")),
    _CatalogEntry("META", "Meta Platforms, Inc.", "NASDAQ", "EQUITY", ("meta", "facebook")),
    _CatalogEntry("TSLA", "Tesla, Inc.", "NASDAQ", "EQUITY", ("tesla",)),
    _CatalogEntry("LLY", "Eli Lilly and Company", "NYSE", "EQUITY", ("eli lilly", "lilly")),
    _CatalogEntry("AVGO", "Broadcom Inc.", "NASDAQ", "EQUITY", ("broadcom",)),
    _CatalogEntry("JPM", "JPMorgan Chase & Co.", "NYSE", "EQUITY", ("jpmorgan", "jp morgan")),
    _CatalogEntry("V", "Visa Inc.", "NYSE", "EQUITY", ("visa",)),
    _CatalogEntry("MA", "Mastercard Incorporated", "NYSE", "EQUITY", ("mastercard",)),
    _CatalogEntry("AMD", "Advanced Micro Devices, Inc.", "NASDAQ", "EQUITY", ("amd",)),
    _CatalogEntry("NFLX", "Netflix, Inc.", "NASDAQ", "EQUITY", ("netflix",)),
    _CatalogEntry("INTC", "Intel Corporation", "NASDAQ", "EQUITY", ("intel",)),
    _CatalogEntry("ORCL", "Oracle Corporation", "NYSE", "EQUITY", ("oracle",)),
    _CatalogEntry("CRM", "Salesforce, Inc.", "NYSE", "EQUITY", ("salesforce",)),
    _CatalogEntry("PLTR", "Palantir Technologies Inc.", "NASDAQ", "EQUITY", ("palantir",)),
    _CatalogEntry("ASML", "ASML Holding N.V.", "NASDAQ", "EQUITY", ("asml",)),
    _CatalogEntry("NVO", "Novo Nordisk A/S", "NYSE", "EQUITY", ("novo nordisk",)),
    # ETFs & Major Indices
    _CatalogEntry("SPY", "SPDR S&P 500 ETF Trust", "NYSE Arca", "ETF", ("sp500", "s&p 500")),
    _CatalogEntry("QQQ", "Invesco QQQ Trust", "NASDAQ", "ETF", ("nasdaq 100", "qqq")),
    _CatalogEntry("EUNL.DE", "iShares Core MSCI World UCITS ETF", "XETRA", "ETF", ("msci world", "ishares core msci world")),
    _CatalogEntry("^GDAXI", "DAX", "XETRA", "INDEX", ("dax", "dax 40")),
    _CatalogEntry("^GSPC", "S&P 500", "SNP", "INDEX", ("s&p 500", "s&p")),
    _CatalogEntry("^IXIC", "NASDAQ Composite", "NASDAQ", "INDEX", ("nasdaq",)),
)


def _normalize_query(raw: str) -> str:
    cleaned = re.sub(r"[\x00-\x1f\x7f]+", " ", raw or "")
    cleaned = re.sub(r"\s+", " ", cleaned).strip()
    return cleaned[:60]


def _normalize_exchange(exchange: str | None, exch_disp: str | None) -> str:
    raw_code = (exchange or "").strip().upper()
    if raw_code in _EXCHANGE_MAP:
        return _EXCHANGE_MAP[raw_code]
    disp = sanitize_text(exch_disp or "", max_length=24)
    if disp:
        if "xetra" in disp.lower():
            return "XETRA"
        return disp
    return raw_code or "MARKET"


def _match_local_catalog(query: str) -> list[SymbolSearchResult]:
    q_lower = query.lower()
    tokens = [tok for tok in re.split(r"[\s,.-]+", q_lower) if tok]
    if not tokens:
        return []

    scored: list[tuple[int, _CatalogEntry]] = []
    for entry in _LOCAL_CATALOG:
        sym_lower = entry.symbol.lower()
        name_lower = entry.name.lower()
        haystack = " ".join((sym_lower, name_lower, *entry.aliases))

        if not all(tok in haystack for tok in tokens):
            continue

        rank = 0
        if sym_lower == q_lower:
            rank = 100
        elif sym_lower.startswith(q_lower):
            rank = 85
        elif any(alias == q_lower for alias in entry.aliases):
            rank = 80
        elif any(alias.startswith(q_lower) for alias in entry.aliases):
            rank = 72
        elif name_lower.startswith(q_lower):
            rank = 68
        elif q_lower in name_lower:
            rank = 60
        else:
            rank = 50

        if entry.exchange == "XETRA" and entry.type == "EQUITY":
            rank += 4
        elif entry.type == "EQUITY":
            rank += 2

        scored.append((rank, entry))

    scored.sort(key=lambda item: (-item[0], item[1].symbol))
    return [
        SymbolSearchResult(
            symbol=entry.symbol,
            name=entry.name,
            exchange=entry.exchange,
            type=entry.type,
        )
        for _, entry in scored
    ]


def _parse_yahoo_quotes(payload: dict[str, Any]) -> list[SymbolSearchResult]:
    raw_quotes = payload.get("quotes")
    if not isinstance(raw_quotes, list):
        return []

    results: list[SymbolSearchResult] = []
    for item in raw_quotes:
        if not isinstance(item, dict):
            continue
        quote_type = str(item.get("quoteType") or "").strip().upper()
        if quote_type not in _ALLOWED_TYPES:
            continue
        symbol = str(item.get("symbol") or "").strip().upper()
        if not symbol or len(symbol) > 15 or not _TICKER_RE.fullmatch(symbol):
            continue
        raw_name = item.get("longname") or item.get("shortname") or item.get("name") or symbol
        name = sanitize_text(str(raw_name), max_length=120) or symbol
        exchange = _normalize_exchange(item.get("exchange"), item.get("exchDisp"))
        results.append(
            SymbolSearchResult(
                symbol=symbol,
                name=name,
                exchange=exchange,
                type=quote_type,
            )
        )
    return results


async def _fetch_yahoo_search(query: str) -> list[SymbolSearchResult]:
    params = {
        "q": query,
        "quotesCount": "8",
        "newsCount": "0",
        "enableFuzzyQuery": "true",
    }
    headers = {
        "User-Agent": _USER_AGENT,
        "Accept": "application/json",
    }
    async with httpx.AsyncClient(timeout=4.5, follow_redirects=True, headers=headers) as client:
        last_exc: Exception | None = None
        for url in _YAHOO_SEARCH_URLS:
            try:
                response = await client.get(url, params=params)
                if response.status_code != 200:
                    continue
                data = response.json()
                if isinstance(data, dict):
                    return _parse_yahoo_quotes(data)
            except Exception as exc:
                last_exc = exc
                continue
        if last_exc is not None:
            raise last_exc
    return []


def _rank_merged_result(
    item: SymbolSearchResult,
    q_lower: str,
    local_symbols: set[str],
) -> tuple[int, int, int, str]:
    sym_lower = item.symbol.lower()
    name_lower = item.name.lower()

    if sym_lower == q_lower:
        match_score = 0
    elif sym_lower.startswith(q_lower):
        match_score = 1
    elif item.symbol in local_symbols:
        match_score = 2
    elif q_lower in name_lower:
        match_score = 3
    else:
        match_score = 4

    type_score = 0 if item.type == "EQUITY" else 1 if item.type == "ETF" else 2
    exchange_score = 0 if item.exchange in {"XETRA", "NASDAQ", "NYSE"} else 1 if item.exchange != "OTC" else 2
    return (match_score, type_score, exchange_score, item.symbol)


async def search_symbols(raw_query: str, limit: int = 8) -> list[SymbolSearchResult]:
    """Search tickers and company names via Yahoo Finance with cached local fallback."""
    query = _normalize_query(raw_query)
    if len(query) < 2:
        return []

    cache_key = f"symbol_search:{query.lower()}:{limit}"
    cached = _SEARCH_CACHE.get(cache_key)
    if cached is not None:
        return cached

    local_hits = _match_local_catalog(query)
    local_symbols = {hit.symbol for hit in local_hits}
    yahoo_hits: list[SymbolSearchResult] = []
    yahoo_ok = False

    try:
        yahoo_hits = await _fetch_yahoo_search(query)
        yahoo_ok = True
    except Exception as exc:
        logger.debug("Yahoo Finance symbol search fallback for '%s': %s", query, exc)

    if not yahoo_ok and not local_hits:
        stale = _SEARCH_CACHE.get_stale(cache_key)
        if stale is not None:
            return stale
        return []

    merged: dict[str, SymbolSearchResult] = {}
    # Insert local catalog hits first so clean German/XETRA naming is preferred on symbol collision.
    for entry in local_hits:
        merged[entry.symbol] = entry
    for entry in yahoo_hits:
        if entry.symbol not in merged:
            merged[entry.symbol] = entry

    q_lower = query.lower()
    ordered = sorted(
        merged.values(),
        key=lambda item: _rank_merged_result(item, q_lower, local_symbols),
    )[: max(1, min(12, limit))]

    if yahoo_ok or ordered:
        _SEARCH_CACHE.set(cache_key, ordered, ttl=900)
    return ordered
