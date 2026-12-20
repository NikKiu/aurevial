# Sicherheitsbericht & Härtung (`SECURITY.md`)

Dieser Bericht dokumentiert das Security-Audit (orientiert an **OWASP Top 10** und **OWASP API Security Top 10**) sowie die direkt umgesetzten Härtungsmaßnahmen für **MarketPulse** (`/backend` & `/frontend`).

> **Audit-Stand:** Dependency-Prüfung (`npm audit`: **0 Schwachstellen** bei 471 Paketen, `pip check`: keine Konflikte) und statischer Code-Scan (**0 Funde** für `eval`, `exec`, `pickle`, `subprocess`, `os.system`, `dangerouslySetInnerHTML`, `innerHTML`, `document.write`). Es werden keine Secrets über `NEXT_PUBLIC_*` offengelegt (einzige öffentliche Variable: `NEXT_PUBLIC_API_URL`).

---

## 1. Gefundene Schwachstellen & Risiken (vor der Härtung)

| Priorität | Bereich | Befund & Risiko (OWASP) |
| --- | --- | --- |
| **Hoch** | Backend API | **Kein Rate-Limiting / Request-Timeout (API4: Unrestricted Resource Consumption):** Wiederholte Aufrufe auf `/api/market-report`, `/api/stock/{ticker}` oder `/api/recommendations` konnten ungebremst `yfinance`-Abfragen auslösen und den Dienst bzw. Upstream blockieren. |
| **Hoch** | Frontend & Backend | **Unzureichende HTTP Security Headers & fehlende CSP (A05: Security Misconfiguration):** Weder `next.config.ts` noch FastAPI setzten eine `Content-Security-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` oder `HSTS` (Frontend). `X-Powered-By` war nicht explizit deaktiviert. |
| **Mittel** | Backend API | **Öffentliche API-Docs & Validierungsdetails in Produktion (API9 / A05):** `/docs`, `/redoc` und `/openapi.json` waren dauerhaft aktiv. Fehlerantworten spiegelten ungefilterte Eingaben (z. B. Ticker-Wert) bzw. Pydantic-Details wider. |
| **Mittel** | Backend CORS | **Wildcard-Risiko & breite Header-Freigabe (A05):** `ALLOWED_ORIGINS=*` wurde im Produktionsmodus nicht abgefangen; `allow_headers=["*"]` war weiter gefasst als nötig. |
| **Mittel** | Backend Validierung | **Pfad-/Query-Parameter nicht über FastAPI-Constraints & Enum gesperrt (A03 / API8):** `ticker` wurde erst im Service geprüft (ohne `..`-Ausschluss), `signal` als freier String statt Enum. |
| **Mittel** | Frontend & Backend | **Unzureichende URL-Prüfung bei externen News-Links (A03: XSS / Phishing):** `item.link.startsWith("http")` im Frontend ließ Sonderformen wie `http:alert(1)` passieren; im Backend fehlte eine strikte Protokoll-Allowlist in `parse_news_items`. |
| **Mittel** | Frontend | **Fehlende Client-seitige Eingabeprüfung & Fehler-Abstraktion (A03 / A05):** Suchfelder hatten kein `maxLength` und keine Allowlist-Prüfung; Netzwerkfehler zeigten die interne API-URL im Fehlermeldungstext; `decodeURIComponent` auf `/stock/[ticker]` war nicht gegen fehlerhaftes `%`-Encoding abgesichert. |
| **Niedrig** | Backend Cache / Regex | **Unbegrenztes Stale-Alter & lange Headlines (API4):** Abgelaufene Cache-Einträge blieben bei `get_stale()` ohne zeitliche Obergrenze liegen; Sentiment-Regex erhielt ungekürzte Titel. |
| **Niedrig** | Docker | **Fehlende Container-Härtungdetails (A05):** `ENVIRONMENT=production`, Read-Only-Rechte auf `/app`, `--shell /usr/sbin/nologin`, `HEALTHCHECK` und `--no-server-header` fehlten. |

---

## 2. Umgesetzte Gegenmaßnahmen

### Backend (`/backend`)
- **Neues Sicherheitsmodul ([`backend/core/security.py`](backend/core/security.py)):**
  - `TICKER_PATTERN` (`^[A-Za-z0-9^][A-Za-z0-9.\-^=]{0,14}$`, kompatibel mit Pydantic v2 / Rust-Regex) plus explizite `..`-Prüfung in `validate_ticker_symbol()` gegen Path Traversal, führende Punkte/Slashes, Shell-Zeichen und Überlängen.
  - `sanitize_external_url(...)`: parst via `urllib.parse.urlparse`, erlaubt ausschließlich `http`/`https` mit gültigem `netloc`, ohne Zugangsdaten, Steuerzeichen oder Länge > 2048.
  - `sanitize_text(...)`: entfernt ASCII-Steuerzeichen und begrenzt Längen.
  - `SlidingWindowRateLimiter` + `RateLimitMiddleware`: IP-basiertes Rate-Limiting für `/api/*` (Standard: `60` Anfragen / `60` s, `/health` und `OPTIONS` ausgenommen), begrenzte Client-Map (`max_clients=10_000`) gegen Memory-Exhaustion, liefert HTTP `429` inkl. `Retry-After` und `X-RateLimit-*`.
  - `SecurityHeadersMiddleware`: setzt `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Resource-Policy: cross-origin`, restriktive `Content-Security-Policy` (außer `/docs`/`/redoc` im Dev-Modus) sowie passendes `Cache-Control` (`no-store` für `/health`/Fehler, `public, max-age=60, stale-while-revalidate=240` für erfolgreiche `/api/*`-Antworten).
  - `load_security_settings()`: validiert jede Origin in `ALLOWED_ORIGINS` und ignoriert Wildcard `*` im Produktionsmodus.
- **FastAPI-App ([`backend/main.py`](backend/main.py)):**
  - Factory `create_app()`; deaktiviert `/docs`, `/redoc` und `/openapi.json` bei `ENVIRONMENT=production`.
  - `CORSMiddleware` als äußerste Schicht (damit auch `429`/Fehler-Antworten korrekte CORS-Header erhalten), `allow_credentials=False`, `allow_methods=["GET", "OPTIONS"]`, `allow_headers=["Accept", "Content-Type"]`, `max_age=600`.
  - Strikte Parameter-Constraints: `Path(..., min_length=1, max_length=15, pattern=TICKER_PATTERN)`, `range` & optionales Alias `period` als `ChartRange` (`1M`/`6M`/`1Y`), `signal` als `SignalFilterEnum` (`Strong Buy`/`Watch`/`Hold`/`Avoid`).
  - Timeout-Wrapper `asyncio.wait_for(...)` (`API_REQUEST_TIMEOUT_SECONDS`, Standard `45` s) für alle externen `yfinance`-Aufrufe.
  - Sicheres Error-Handling: in Produktion nur generische Fehlermeldungen bei `422`/`400`/`500`/`503` ohne Stacktraces oder Pydantic-Interna; internes Logging ohne sensible Daten.
- **Cache, Analyzer & Daten-Layer:**
  - [`backend/services/cache.py`](backend/services/cache.py): `CACHE_TTL_SECONDS` (`10..3600`), `CACHE_MAX_ENTRIES` (`16..1024`) und `max_stale_age` (Standard: `max(3 * TTL, 900)` s).
  - [`backend/services/analyzer.py`](backend/services/analyzer.py): kürzt Schlagzeilen vor dem Regex-Scoring auf `500` Zeichen.
  - [`backend/services/market_data.py`](backend/services/market_data.py): delegiert Ticker-Prüfung und News-Sanitizing (`title`, `publisher`, `link`) vollständig an `core.security`.
- **Docker ([`Dockerfile`](Dockerfile) & [`backend/Dockerfile`](backend/Dockerfile)):**
  - Beide Dockerfiles (Root für Hugging Face Spaces Monorepo-Deploy, `backend/Dockerfile` für Standalone-Builds) sind identisch gehärtet: `ENVIRONMENT=production`, `LOG_LEVEL=INFO`, `PIP_NO_CACHE_DIR=1`.
  - Non-Root-Benutzer `user` (`UID 1000`, `/usr/sbin/nologin`); `/app` per `chmod -R a-w /app` schreibgeschützt; nur `/tmp/yfinance_cache` & `/tmp/.cache` beschreibbar.
  - Integrierter `HEALTHCHECK` auf `http://127.0.0.1:7860/health` und `uvicorn`-Start mit `--no-server-header --proxy-headers`.

### Frontend (`/frontend`)
- **HTTP Security Headers ([`frontend/next.config.ts`](frontend/next.config.ts)):**
  - `poweredByHeader: false`.
  - Strenge `Content-Security-Policy` (`default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `form-action 'self'`, `connect-src 'self' <backend-origin>`, `upgrade-insecure-requests` nur in Produktion, `'unsafe-eval'` nur in Entwicklung).
  - `Strict-Transport-Security`, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, `X-DNS-Prefetch-Control: off`.
- **Sicherheitsmodul ([`frontend/src/lib/security.ts`](frontend/src/lib/security.ts)):**
  - `validateTickerInput(...)` (max. 15 Zeichen, Allowlist ohne `..`).
  - `safeDecodeTicker(...)` (fängt fehlerhaftes `%`-Encoding ab).
  - `getSafeExternalUrl(...)` (erlaubt ausschließlich `https:`/`http:` ohne Credentials oder Steuerzeichen; blockiert `javascript:`, `data:`, `vbscript:`, `http:alert(1)`, `//evil.com`).
  - `getSafeApiBaseUrl(...)` (validiert `NEXT_PUBLIC_API_URL` auf `http:`/`https:`).
- **Komponenten & API-Client:**
  - [`NewsFeed.tsx`](frontend/src/components/market/NewsFeed.tsx): nutzt `getSafeExternalUrl(item.link)` + `rel="noopener noreferrer"`.
  - [`TickerSearchBar.tsx`](frontend/src/components/stock/TickerSearchBar.tsx) & [`Navbar.tsx`](frontend/src/components/layout/Navbar.tsx): `maxLength={15}`, `spellCheck={false}`, `validateTickerInput(...)` vor Navigation.
  - [`api.ts`](frontend/src/lib/api.ts): `AbortController`-Timeout (55 s), `credentials: "omit"`, Slash-Normalisierung gegen `//api/...`, `validateTickerInput` vor dem Request, `429`-Behandlung (`rate_limited`), keine Preisgabe interner Backend-URLs oder `5xx`-Details.
  - [`StateFeedback.tsx`](frontend/src/components/ui/StateFeedback.tsx): dedizierte Hinweise für `429` (`rate_limited`) und `400`/`422` (`bad_request`).

---

## 3. Checkliste für das sichere Produktions-Deployment

### Render (Backend, Docker, dynamischer `PORT` / Fallback `7860`)
- **Live-URL:** `https://full-stack-stocks-and-news.onrender.com`

| Variable | Pflicht | Finaler Wert | Hinweis |
| --- | :---: | --- | --- |
| `ENVIRONMENT` | **Ja** | `production` | Deaktiviert `/docs`, `/redoc`, `/openapi.json` und Detail-Fehler |
| `ALLOWED_ORIGINS` | **Ja** | `https://full-stack-stocks-and-news.vercel.app` | Keine Wildcards (`*`), kein abschließender Slash |
| `PORT` | Auto | *(von Render gesetzt)* | Dockerfile liest `${PORT:-7860}` automatisch für `uvicorn` & `HEALTHCHECK` |
| `RATE_LIMIT_REQUESTS` | Optional | `60` | Max. Anfragen pro IP und Zeitfenster für `/api/*` |
| `RATE_LIMIT_WINDOW_SECONDS` | Optional | `60` | Länge des Sliding-Windows in Sekunden |
| `TRUST_PROXY_HEADERS` | Optional | `true` | Nutzt `X-Forwarded-For` hinter dem Render-Reverse-Proxy |
| `CACHE_TTL_SECONDS` | Optional | `300` | In-Memory-Cache-TTL (10–3600 s) |
| `CACHE_MAX_ENTRIES` | Optional | `256` | Obergrenze Cache-Einträge (16–1024) |
| `API_REQUEST_TIMEOUT_SECONDS` | Optional | `45` | Timeout pro externem `yfinance`-Aufruf (5–120 s) |

### Vercel (Frontend, Root Directory: `frontend`)
- **Live-URL:** `https://full-stack-stocks-and-news.vercel.app`

| Variable | Pflicht | Finaler Wert | Hinweis |
| --- | :---: | --- | --- |
| `NEXT_PUBLIC_API_URL` | **Ja** | `https://full-stack-stocks-and-news.onrender.com` | HTTPS ohne abschließenden Slash; wird in CSP `connect-src` aufgenommen |

### Post-Deploy-Prüfung (empfohlen)
```bash
# 1. Docs müssen in Produktion 404 liefern:
curl -s -o /dev/null -w "%{http_code}\n" https://full-stack-stocks-and-news.onrender.com/docs

# 2. Security-Header & CORS am Backend prüfen:
curl -sI -H "Origin: https://full-stack-stocks-and-news.vercel.app" \
  https://full-stack-stocks-and-news.onrender.com/health

# 3. Security-Header & CSP am Frontend prüfen:
curl -sI https://full-stack-stocks-and-news.vercel.app/
```

---

## 4. Bekannte Restgrenzen & nächste Ausbaustufen
- **In-Memory Rate-Limiting:** Bei mehreren Backend-Replicas oder häufigen Neustarts teilt sich der Limiter den Zustand nicht (für Skalierung künftig Redis-gestützt betreiben).
- **CSP `'unsafe-inline'`:** Next.js Inline-Styles/-Scripts benötigen aktuell `'unsafe-inline'`; für noch strengere XSS-Abwehr kann später eine Nonce-basierte CSP per Next.js-Middleware ergänzt werden.
- **Externe Datenquelle (`yfinance`):** Yahoo Finance ist keine garantierte SLA-API; für produktive Last empfiehlt sich langfristig ein offizieller Marktdaten-Anbieter mit API-Key.
