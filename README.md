---
title: MarketPulse Stocks & News API
emoji: 📈
colorFrom: blue
colorTo: gray
sdk: docker
app_port: 7860
pinned: false
short_description: FastAPI Backend für Aktien- und Marktanalyse
---

# MarketPulse — Full-Stack Aktien- & Marktanalyse

Eine produktionsreife, voll responsive Full-Stack-Webapp zur Aktien- und Marktanalyse mit strikter Trennung zwischen **Backend (FastAPI + Docker)** und **Frontend (Next.js App Router + TypeScript + Tailwind CSS)**. Beide Teile kommunizieren ausschließlich über REST/JSON.

> **Wichtiger Hinweis:** Alle Scores, Stimmungsindikatoren und Kaufempfehlungen werden automatisiert auf Basis öffentlicher Marktdaten (`yfinance`) berechnet. Sie dienen ausschließlich Informations- und Demonstrationszwecken und stellen **keine Anlageberatung** im Sinne des WpHG dar.

---

## Architektur & Projektstruktur

```text
full-stack-stocks-and-news/
├── backend/                     # Python FastAPI (Hugging Face Spaces, Docker SDK, Port 7860)
│   ├── main.py                  # FastAPI-App, CORS (ALLOWED_ORIGINS), Error-Handling, Routes
│   ├── models/
│   │   └── schemas.py           # Pydantic-v2-Schemas für alle REST-Antworten
│   ├── services/
│   │   ├── cache.py             # Thread-sicherer In-Memory-TTL-Cache (Standard: 5 Min.)
│   │   ├── market_data.py       # yfinance-Abruf (Indizes, Kurse, News, Analystenziele)
│   │   ├── analyzer.py          # Transparentes 0–100-Scoring & DE/EN-Sentiment-Heuristik
│   │   └── report_generator.py  # Strukturierter Tages-Report auf Deutsch
│   ├── tests/
│   │   └── test_backend.py      # Unit- & Endpoint-Tests
│   ├── requirements.txt
│   ├── Dockerfile               # Python 3.11-slim, Non-Root-User (UID 1000), Port 7860
│   └── .env.example
├── frontend/                    # Next.js App Router + TypeScript + Tailwind CSS (Vercel)
│   ├── src/app/
│   │   ├── page.tsx             # Markt-Report (/)
│   │   ├── recommendations/     # Kaufempfehlungen (/recommendations)
│   │   └── stock/               # Ticker-Suche (/stock) & Detail (/stock/[ticker])
│   ├── src/components/          # UI-, Layout-, Chart-, Report- & Detail-Komponenten
│   ├── src/lib/                 # API-Client, TypeScript-Typen, Formatter
│   └── .env.example
└── README.md
```

---

## Funktionen

1. **Markt-Report (`/`)**
   - Live-/nahezu Live-Überblick der wichtigsten Leitindizes (`DAX`, `S&P 500`, `NASDAQ Composite`, `Dow Jones`, `EURO STOXX 50`) inkl. Sparklines.
   - Automatisch generierter, strukturierter Tages-Report mit Marktstimmung, Highlights und drei Analyse-Sektionen.
   - Top Gewinner & Top Verlierer aus der Watchlist (direkt klickbar zur Detailanalyse).
   - Aktueller Markt-News-Feed mit Keyword-Sentiment-Bewertung.

2. **Kaufempfehlungen (`/recommendations`)**
   - Analysierte Default-Watchlist (14 liquide US- & DAX-Titel) absteigend nach Gesamtscore sortiert.
   - Filterbar nach Signal-Kategorie (`Alle`, `Strong Buy`, `Watch`, `Hold`, `Avoid`) inkl. exakter Zähler.
   - Zeigt Score-Badge (0–100), Analysten-Upside (%), 30T-Momentum und transparente Kurzbegründung.

3. **Ticker-Suche & Detail (`/stock` & `/stock/[ticker]`)**
   - Live-Suchleiste für beliebige Yahoo-Finance-Symbole (z. B. `AAPL`, `NVDA`, `SAP.DE`, `SIE.DE`, `RHM.DE`).
   - Interaktiver Kurs-Chart (`recharts`) mit SMA-30-Linie und Zeitraum-Umschaltung (`1M` / `6M` / `1Y`).
   - Analysten-Kurszielspanne (`Low` / `Mean` / `High`) inkl. aktuellem Kursmarker sowie Rating-Verteilung.
   - Detaillierte Score-Aufschlüsselung mit Hinweis bei dynamischer Gewichtsumverteilung.

---

## Transparentes Scoring-Modell (0–100 Punkte)

| Komponente | Basisgewicht | Inhalt |
| --- | ---: | --- |
| **Analysten-Upside & Konsens** | 45 % | Abstand des aktuellen Kurses zum mittleren Kursziel + Buy/Hold/Sell-Verteilung (Fallback: `recommendationKey`) |
| **News-Sentiment** | 30 % | Keyword-basiertes Scoring (EN & DE) der aktuellsten bis zu 10 Schlagzeilen |
| **Kurs-Momentum** | 25 % | 30-Tage-Rendite und Abstand zum gleitenden Durchschnitt (SMA-50, Fallback SMA-30) |

**Signal-Schwellenwerte:**
- `>= 75`: **Strong Buy**
- `60 – 74`: **Watch**
- `40 – 59`: **Hold**
- `< 40`: **Avoid**

**Fallback-Strategie:** Fehlen für einen Ticker einzelne Datenpunkte (z. B. keine Analysten-Kursziele), wird das Basisgewicht automatisch proportional auf die verfügbaren Komponenten umverteilt und im UI transparent gekennzeichnet (`redistributed_weights: true`). Fehlen alle Komponenten, wird ohne Absturz ein neutraler Basisscore von `50` (`Hold`) zurückgegeben.

---

## API-Endpunkte

| Methode | Pfad | Query-Parameter | Beschreibung |
| --- | --- | --- | --- |
| `GET` | `/health` | – | Health-Check inkl. Cache-Status |
| `GET` | `/api/market-report` | – | Leitindizes, Top Mover, Markt-News & Tages-Report |
| `GET` | `/api/stock/{ticker}` | `range=1M\|6M\|1Y` (Standard: `6M`) | Detaildaten, Kursverlauf, Kennzahlen, Kursziele, Ratings, News & Score |
| `GET` | `/api/recommendations` | `signal=Strong Buy\|Watch\|Hold\|Avoid` | Sortierte Watchlist-Signale mit optionalem Filter |

Interaktive OpenAPI-Dokumentation (Swagger UI): `http://localhost:7860/docs`

---

## Lokale Entwicklung

### Voraussetzungen
- **Python 3.11+** (oder Docker)
- **Node.js 20+** und **npm**

### 1. Backend starten (`backend/`)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -r requirements.txt
cp .env.example .env             # Optional anpassen
uvicorn main:app --reload --host 0.0.0.0 --port 7860
```

Alternativ mit Docker:

```bash
cd backend
docker build -t marketpulse-api .
docker run --rm -p 7860:7860 \
  -e ALLOWED_ORIGINS="http://localhost:3000" \
  marketpulse-api
```

Prüfen: `http://localhost:7860/health`

### 2. Frontend starten (`frontend/`)

In einem zweiten Terminal:

```bash
cd frontend
npm install
cp .env.example .env.local       # NEXT_PUBLIC_API_URL=http://localhost:7860
npm run dev
```

Öffnen: `http://localhost:3000`

### 3. Tests & Builds lokal ausführen

```bash
# Backend-Syntaxcheck & Tests
python3 -m py_compile backend/main.py backend/models/*.py backend/services/*.py backend/tests/*.py
PYTHONPATH=backend backend/.venv/bin/pytest backend/tests/test_backend.py -v

# Frontend TypeScript-, Lint- & Build-Check
cd frontend
npx tsc --noEmit
npm run lint
npm run build
```

---

## Deployment

### Teil A: Backend auf Hugging Face Spaces (Docker SDK)

1. Erstelle auf [huggingface.co/spaces](https://huggingface.co/spaces) einen neuen Space.
2. Wähle als SDK **Docker** (Blank) und lege einen Namen fest (z. B. `marketpulse-api`).
3. Übertrage dieses Repository direkt in dein Space-Repository (oder nutze Git-Sync). Dank des Root-`Dockerfile`, der `.dockerignore` und des YAML-Headers in dieser `README.md` (`sdk: docker`, `app_port: 7860`) baut Hugging Face Spaces automatisch das Backend aus `backend/` und ignoriert `frontend/`. *(Alternativ kann der Inhalt von `backend/` samt `backend/Dockerfile` weiterhin standalone betrieben werden.)*
4. Setze unter **Settings → Variables and secrets** die Umgebungsvariablen:
   - `ENVIRONMENT`: `production` (deaktiviert `/docs`, `/redoc` und `/openapi.json` sowie Detail-Fehlermeldungen).
   - `ALLOWED_ORIGINS`: zunächst `http://localhost:3000` (nach dem Vercel-Deploy ergänzt du deine Vercel-URL, z. B. `https://dein-projekt.vercel.app`).
   - Optional `CACHE_TTL_SECONDS`: `300` (Standard: 5 Minuten) sowie `RATE_LIMIT_REQUESTS`: `60`.
5. Hugging Face Spaces baut das `Dockerfile` automatisch und stellt die API auf Port `7860` bereit.
6. Prüfe den Health-Endpunkt deiner Space-URL (Muster: `https://<username>-<space-name>.hf.space/health`).

> Details zum Security-Audit, allen Härtungsmaßnahmen und der vollständigen Deployment-Checkliste findest du in [SECURITY.md](SECURITY.md).

### Teil B: Frontend auf Vercel

1. Gehe zu [vercel.com](https://vercel.com) und importiere dieses GitHub-Repository.
2. Stelle unter **Project Settings → Root Directory** den Wert `frontend` ein.
3. Framework Preset: **Next.js** (wird automatisch erkannt).
4. Setze unter **Environment Variables**:
   - `NEXT_PUBLIC_API_URL`: deine Hugging-Face-Space-URL ohne abschließenden Slash, z. B. `https://<username>-<space-name>.hf.space`.
5. Klicke auf **Deploy**.
6. **Wichtig (CORS):** Trage die vergebene Vercel-Produktions-URL (z. B. `https://dein-projekt.vercel.app`) in Hugging Face Spaces unter `ALLOWED_ORIGINS` nach (kommagetrennt ohne abschließenden Slash) und starte den Space kurz neu.

> **Hinweis zu Kaltstarts:** Kostenlose Hugging-Face-Spaces wechseln bei Inaktivität in den Ruhemodus. Das Frontend zeigt währenddessen einen verständlichen Hinweis und bietet einen direkten Wiederholungsversuch an.

---

## Lizenz & Haftungsausschluss

Dieses Projekt dient ausschließlich Bildungs- und Analysezwecken. Kurse und News stammen von Yahoo Finance über die Open-Source-Bibliothek `yfinance` und können zeitverzögert, unvollständig oder vorübergehend nicht erreichbar sein. Es erfolgt keinerlei Anlage-, Rechts- oder Steuerberatung.
