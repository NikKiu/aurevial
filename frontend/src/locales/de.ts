import type { TranslationDictionary } from "./types";

export const de: TranslationDictionary = {
  common: {
    refresh: "Aktualisieren",
    updatedAt: "Aktualisiert",
    asOf: "Stand",
    close: "Schließen",
    cancel: "Abbrechen",
    save: "Speichern",
    edit: "Bearbeiten",
    open: "Öffnen",
    ok: "OK",
    retry: "Erneut versuchen",
    backToHome: "Zur Startseite",
    backToMarket: "Zum Markt-Report",
    backToNews: "Zurück zum News-Hub",
    all: "Alle",
    preview: "Vorschau",
    live: "Live",
    notAvailable: "n. v.",
    unknownError: "Unbekannter Fehler.",
    loading: "Lädt …",
    currency: "Währung",
    or: "oder",
    readMore: "Weiterlesen",
  },
  nav: {
    homeAria: "Aurevial Startseite",
    mainAria: "Hauptnavigation",
    mobileAria: "Mobile Navigation",
    market: "Markt-Report",
    news: "News",
    briefing: "Briefing",
    recommendations: "Empfehlungen",
    watchlist: "Watchlist",
    stockSearch: "Suche",
    searchPlaceholder: "Ticker / Name …",
    searchPlaceholderMobile: "Name oder Ticker (z. B. Zeiss, AAPL)",
    searchAria: "Aktie oder Ticker suchen",
    searchError: "Ungültiges Symbol (1–15 Zeichen).",
    account: "Konto",
    signIn: "Anmelden",
    signInOrRegister: "Anmelden / Registrieren",
    signOut: "Abmelden",
    openMenuAria: "Navigation öffnen",
    languageLabel: "Sprache",
  },
  search: {
    searching: "Suche läuft …",
    noResults: "Keine passenden Treffer gefunden.",
    noMatchError: "Kein passender Titel oder gültiges Symbol gefunden.",
    clearAria: "Suche leeren",
    resultsAria: "Suchvorschläge",
  },
  theme: {
    groupAria: "Farbschema wählen",
    designPrefix: "Design",
    system: "System",
    light: "Hell",
    dark: "Dunkel",
  },
  language: {
    selectLabel: "Sprache auswählen",
    names: {
      de: "Deutsch",
      en: "English",
      ru: "Русский",
    },
  },
  footer: {
    disclaimerTitle: "Hinweis & Haftungsausschluss:",
    disclaimerBody:
      "Alle auf Aurevial dargestellten Daten, Analysen, News-Zusammenfassungen und automatisiert berechneten Signale bzw. Kaufempfehlungen dienen ausschließlich zu Informations- und Bildungszwecken. Sie stellen keine Anlage-, Finanz- oder Rechtsberatung dar und sind keine Aufforderung zum Kauf oder Verkauf von Wertpapieren. Für die Richtigkeit, Vollständigkeit, Aktualität oder Verfügbarkeit der Daten sowie für etwaige finanzielle Verluste oder Schäden wird keine Haftung übernommen. Es bestehen keinerlei Garantien.",
    legalNavAria: "Rechtliche Links",
    imprint: "Impressum",
    privacy: "Datenschutz",
    sources: "Datenquellen: Yahoo Finance / Finnhub / RSS",
  },
  marketStatus: {
    open: "Markt offen",
    closed: "Geschlossen",
    tradingHoursPlaceholder: "Handelszeit",
    defaultHoursHint: "Reguläre Börsenhandelszeiten",
    venueEu: "Xetra / EU",
    venueUs: "US-Börse",
    hoursHintEu: "Xetra · Mo–Fr 09:00–17:30 MEZ/MESZ",
    hoursHintUs: "NYSE / NASDAQ · Mo–Fr 09:30–16:00 ET",
  },
  sentiment: {
    positive: "Positiv",
    neutral: "Neutral",
    negative: "Negativ",
    risk: "Risiko",
  },
  signals: {
    strongBuy: "Starker Kauf",
    watch: "Beobachten",
    hold: "Halten",
    avoid: "Meiden",
  },
  ratings: {
    strong_buy: "Starker Kauf",
    buy: "Kaufen",
    outperform: "Übergewichten",
    hold: "Halten",
    underperform: "Untergewichten",
    sell: "Verkaufen",
    strong_sell: "Starker Verkauf",
  },
  feedback: {
    notFoundWithTicker: "Ticker „{ticker}“ nicht gefunden",
    notFoundGeneric: "Eintrag nicht gefunden",
    rateLimited: "Anfragelimit erreicht",
    badRequest: "Ungültiges Symbol oder Anfrageformat",
    sleeping: "Analyse-Backend startet oder ist nicht erreichbar",
    genericError: "Daten konnten nicht geladen werden",
    coldStartHint:
      "Hinweis: Auf kostenlosen Cloud-Instanzen (z. B. Render) schläft das Backend nach Inaktivität kurz ein. Ein Kaltstart dauert typischerweise 20–50 Sekunden.",
    deSuffixHintBefore:
      "Für deutsche Aktien nutze bitte das Yahoo-Finance-Kürzel mit Börsen-Suffix",
    deSuffixHintMiddle: "(z. B.",
    deSuffixHintAfter: ").",
    backendWakeupHint:
      "Das Backend verarbeitet gerade Live-Marktdaten oder wacht aus dem Ruhemodus auf. Einen Moment bitte …",
    messages: {
      not_found: "Das angeforderte Symbol wurde nicht gefunden.",
      not_found_article:
        "Der angeforderte Nachrichtenartikel wurde nicht gefunden.",
      rate_limited:
        "Zu viele Anfragen in kurzer Zeit. Bitte warte einen Moment und versuche es erneut.",
      bad_request: "Ungültige Anfrageparameter.",
      backend_waking:
        "Das Analyse-Backend startet gerade oder ist vorübergehend nicht erreichbar.",
      server_error:
        "Beim Abrufen der Marktdaten ist ein unerwarteter Serverfehler aufgetreten.",
      timeout:
        "Zeitüberschreitung: Der Analyse-Server startet vermutlich aus dem Ruhemodus. Bitte in wenigen Sekunden erneut versuchen.",
      network:
        "Keine Verbindung zum Analyse-Backend möglich. Bitte prüfe, ob der Server erreichbar ist oder gerade aufwacht.",
      invalid_ticker: "Ungültiges Ticker-Symbol.",
      invalid_ticker_empty:
        "Bitte gib ein gültiges Ticker-Symbol ein (z. B. AAPL oder SAP.DE).",
      invalid_ticker_format:
        "Ungültiges Symbol. Erlaubt sind 1–15 Zeichen (A–Z, 0–9, ., -, ^, =) ohne '..'.",
      invalid_article_id: "Ungültige Artikel-ID.",
      unknown: "Unbekannter Fehler.",
    },
  },
  landing: {
    heroAria: "Aurevial Einführung",
    eyebrow: "Aurevial · Aktien · Marktdaten · News-Sentiment",
    eyebrowMobile: "Aurevial · Aktien · News",
    headlineLine1: "Finanzmärkte klar lesen,",
    headlineLine2: "bevor der Lärm beginnt.",
    headlineMobile: "Finanzmärkte klar lesen, bevor der Lärm beginnt.",
    subline:
      "Fünf Leitindizes, transparentes 0–100-Scoring, kuratiertes News-Sentiment und deine geräteübergreifende Watchlist — verbunden durch eine immersive Datenreise.",
    sublineMobile:
      "Fünf Leitindizes, transparentes 0–100-Scoring, kuratiertes News-Sentiment und deine geräteübergreifende Watchlist.",
    ctaMarket: "Zum Markt-Report",
    ctaNews: "News entdecken",
    ctaBriefing: "Briefing anhören",
    valueStripAria: "Was Aurevial liefert",
    valueProps: {
      signalsTitle: "Marktsignale",
      signalsMeta: "Score 0–100",
      newsTitle: "News-Hub",
      newsMeta: "DE · EN · RU",
      briefingTitle: "Audio-Briefing",
      briefingMeta: "Täglich neu",
    },
    chartPins: {
      news: "News-Impuls",
      watchlist: "Watchlist-Sync",
    },
    indexPillAria: "Aktuelle Index-Kurzübersicht",
    indexCardTitle: "Globale Leitindizes",
    indexCardLive: "Live · Stand {time}",
    indexCardPreview: "Beispiel-Vorschau · 15 Min. TTL",
    stationLabels: {
      s0: "00 · Einstieg",
      s1: "01 · Markt",
      s2: "02 · Scoring",
      s3: "03 · News",
      s4: "04 · Start",
    },
    stationAria: {
      s0: "Zu Station 0: Einstieg",
      s1: "Zu Station 1: Live-Markt-Überblick",
      s2: "Zu Station 2: Transparentes Scoring",
      s3: "Zu Station 3: Kuratiertes News-Sentiment",
      s4: "Zu Station 4: Watchlist-Sync und Start",
    },
    hud: {
      navAria: "Kapitel-Navigation",
      progressLabel: "Scroll-Fortschritt",
      chapterCodes: {
        market: "01 · MKT",
        scoring: "02 · SCR",
        news: "03 · NWS",
        watchlist: "04 · WTC",
      },
    },
    s1Eyebrow: "Station 01 · Live-Markt-Überblick",
    s1Title: "Fünf Leitindizes. Ein ruhiger Horizont.",
    s1Body:
      "DAX, S&P 500, NASDAQ, Dow Jones und EURO STOXX 50 — übersichtlich gebündelt mit Währungsangabe (EUR / USD), aktueller Handelszeit und automatischem Tagesfazit.",
    s1BodyMobile:
      "DAX, S&P 500, NASDAQ, Dow Jones und EURO STOXX 50 — mit Währung (EUR / USD) und aktuellem Handelsstatus.",
    s2Eyebrow: "Station 02 · Methodik & Transparenz",
    s2Title: "Kein Blackbox-Algorithmus. Drei offene Säulen.",
    s2Body:
      "Jeder Score zwischen 0 und 100 Punkten entsteht offen aus Analysten-Zielen, News-Sentiment und Kurs-Momentum. Fehlen einzelne Datenpunkte, werden die Gewichte automatisch proportional neu verteilt.",
    s2CardTitle: "Score-Aufschlüsselung (0–100 Punkte)",
    s2Cta: "Alle Kaufempfehlungen",
    s2RedistributeNote:
      "Fehlende Datenpunkte werden automatisch proportional auf 100 % umgewichtet.",
    pillars: {
      analystLabel: "Analysten-Upside & Konsens",
      analystDetail: "Abstand zum Kursziel-Ø sowie Buy/Hold/Sell-Verteilung",
      sentimentLabel: "News-Sentiment",
      sentimentDetail:
        "Automatisierte Auswertung aktueller DE/EN/RU-Schlagzeilen",
      momentumLabel: "Kurs-Momentum",
      momentumDetail: "30-Tage-Rendite und Abstand zum gleitenden Durchschnitt",
    },
    signalMeanings: {
      strongBuy: "Starkes Potenzial",
      watch: "Beobachten",
      hold: "Halten / Neutral",
      avoid: "Meiden / Vorsicht",
    },
    s3Eyebrow: "Station 03 · Redaktioneller News-Hub",
    s3Title: "Schlagzeilen nach Relevanz, nicht nach Lautstärke.",
    s3Body:
      "Märkte, Unternehmen und Wirtschaftspolitik — dedupliziert, nach Sentiment eingeordnet und direkt mit betroffenen Aktien verknüpft.",
    s3Cta: "News-Hub entdecken",
    s3MacroLabel: "Makro-Meldung",
    s3FallbackNews: {
      n1Title:
        "Chip-Nachfrage treibt Rechenzentrums-Umsätze auf neues Rekordniveau",
      n2Title:
        "EZB signalisiert ruhige Zinspolitik bei abnehmendem Inflationsdruck",
      n3Title:
        "Lieferketten und Zölle belasten zyklische Industriewerte im Quartal",
    },
    s4Eyebrow: "Station 04 · Gipfel & Start",
    s4Title: "Bereit für den heutigen Handelstag?",
    s4Body:
      "Öffne den tagesaktuellen Markt-Report, prüfe transparente Signale oder synchronisiere deine persönliche Watchlist sicher über Supabase Auth & Row Level Security.",
    s4CtaMarket: "Markt-Report öffnen",
    s4CtaBriefing: "Tages-Briefing",
    s4CtaSignals: "Signale ansehen",
    s4ToWatchlist: "Zur Watchlist →",
    s4ToLogin: "Anmelden →",
    watchlistPreviewTitle: "Watchlist-Vorschau",
    watchlistUserTitle: "Deine Watchlist",
    watchlistSyncCloud: "Synchronisiert via Supabase",
    watchlistSyncLocal: "Gast-Modus · lokal im Browser",
    watchlistCustomName: "Individueller Watchlist-Titel",
    watchlistFooterAuth:
      "Design-Modus und Favoriten sind automatisch geräteübergreifend synchron.",
    watchlistFooterGuest:
      "Beim Login werden lokal gespeicherte Favoriten einmalig in dein Konto übernommen.",
    heroTerminal: {
      badge: "LIVE-TERMINAL · VORSCHAU",
      benchmarkLabel: "Leitindex-Verlauf",
      indexTabsAria: "Leitindex für die Diagrammvorschau auswählen",
      chartAria: "Interaktiver Kursverlauf mit Zeiger-Crosshair",
      scoreLabel: "Signal-Score",
      indicesLabel: "Leitindizes",
      newsLabel: "News-Sprachen",
    },
    simulator: {
      eyebrow: "INTERAKTIVE MODELLRECHNUNG",
      title: "Live-Score-Simulator",
      hint: "Wähle ein Beispiel oder passe die drei Werte direkt an.",
      examplesAria: "Beispielaktie auswählen",
      slidersAria: "Score-Komponenten anpassen",
      scoreLabel: "Simulierter Gesamtscore",
      formulaLabel: "Gewichtete Berechnung",
      disclaimer:
        "Illustrative Beispielwerte, keine Live-Bewertung oder Anlageempfehlung.",
    },
    scoring: {
      formulaTitle: "Rechenbeispiel · Offene Formel",
      formulaSubtitle: "Gewichteter Gesamtscore aus drei unabhängigen Quellen",
      exampleAnalyst: "Analysten",
      exampleSentiment: "Sentiment",
      exampleMomentum: "Momentum",
      exampleResultLabel: "Gesamtscore",
      redistributionTitle: "Automatische Umgewichtung bei fehlenden Daten",
      redistributionBody:
        "Fehlen für eine Aktie einzelne Datenpunkte (z. B. aktuelle Analysten-Kursziele), werden die verbleibenden Säulen automatisch proportional auf 100 % skaliert — kein Wert wird künstlich benachteiligt.",
      matrixTitle: "Entscheidungs-Matrix · So entsteht die Kaufempfehlung",
      matrixDescriptions: {
        strongBuy:
          "Starkes Aufwärtspotenzial, positives Sentiment und intaktes Momentum.",
        watch:
          "Konstruktives Setup, interessante Einstiegs- oder Beobachtungskandidaten.",
        hold: "Ausgeglichenes Chance-Risiko-Verhältnis, abwartende Haltung.",
        avoid:
          "Schwaches Momentum, negatives Sentiment oder fehlender Analysten-Rückhalt.",
      },
      footnote:
        "Datengetriebene Einordnung — keine individuelle Anlageberatung.",
    },
    scrollCue: "Scrollen zum Eintauchen",
    simulatedBadge: "Illustrative Vorschau",
    sampleBadge: "Beispiel",
    s4CreateAccount: "Konto erstellen",
    s4SignIn: "Anmelden",
    s4ConvergenceSummary: "Markt · 0–100 Scoring · News-Sentiment · Watchlist",
    s4BenchmarkLabel: "Leitkurve (Illustrativ)",
    s3CurveLinkLabel: "Kurven-Anker",
    s3SampleSources: {
      n1: "Beispiel · Tech & KI",
      n2: "Beispiel · Makro",
      n3: "Beispiel · Industrie",
    },
    webglFallbackNotice: "Vereinfachte 3D-Vorschau (WebGL nicht verfügbar)",
  },
  market: {
    title: "Markt-Report",
    subtitle:
      "Globale Leitindizes, täglicher Überblick, Top Mover und News-Sentiment auf einen Blick.",
    indicesAria: "Wichtigste Leitindizes",
    lastPriceUpdate: "Letzte Kurs-Aktualisierung",
    moodPrefix: "Stimmung",
    keyHighlights: "Wichtigste Punkte",
    moversAria: "Top Mover",
    topGainers: "Top Gewinner",
    topLosers: "Top Verlierer",
    noMoversData: "Aktuell keine Daten verfügbar.",
    newsTitle: "Aktuelle Markt-News & Sentiment",
    defaultNewsTitle: "Markt-Nachrichten",
    articlesCount: "{count} Artikel",
    allNewsLink: "Alle News →",
    emptyNews: "Aktuell liegen keine Nachrichten vor.",
    tickerAria: "Live-Markt-Ticker",
    report: {
      mood: {
        bullish: "Freundlich",
        neutral: "Abwartend",
        bearish: "Belastet",
      },
      headline: {
        bullish:
          "Konstruktives Marktumfeld: Leitindizes tendieren überwiegend freundlich",
        neutral: "Gemischtes Bild: Märkte suchen nach klarer Richtung",
        bearish:
          "Zurückhaltung an den Börsen: Druck auf zentrale Aktienindizes",
      },
      summaryCore: "Im Fokus stehen heute {indices}.",
      summaryCoreLimited:
        "Für die zentralen Leitindizes liegen aktuell nur eingeschränkte Kursdaten vor.",
      summaryGainerAndLoser:
        "Auf Einzeltitelebene führt {gainerName} ({gainerTicker}) mit {gainerPct} die Gewinnerliste an, während {loserName} ({loserTicker}) mit {loserPct} am stärksten nachgibt.",
      summaryGainerOnly:
        "Auf Einzeltitelebene führt {gainerName} ({gainerTicker}) mit {gainerPct} die Gewinnerliste an.",
      summaryLoserOnly:
        "Den größten Rücksetzer verzeichnet {loserName} ({loserTicker}) mit {loserPct}.",
      summaryNews:
        "Die automatisierte Auswertung von {count} Schlagzeilen zeigt ein durchschnittliches Sentiment von {avg}/100 ({pos} positiv, {neu} neutral, {neg} negativ).",
      highlightBreadth:
        "Marktbreite: {pos} von {total} beobachteten Indizes im Plus (Ø {avg}).",
      highlightTopGainer: "Stärkster Gewinner: {name} ({ticker}) mit {pct}.",
      highlightTopLoser: "Schwächster Wert: {name} ({ticker}) mit {pct}.",
      highlightImpulse: "Impulsgebende Meldung ({publisher}): „{title}“.",
      highlightLimited:
        "Aktuell stehen nur begrenzte Echtzeit-Marktdaten zur Verfügung.",
      sectionIndicesHeading: "Leitindizes & Marktbreite",
      sectionIndicesContent:
        "Über alle {count} erfassten Leitindizes liegt die durchschnittliche Tagesveränderung bei {avg}. Relative Stärke zeigt {bestName} ({bestPct}), während {worstName} ({worstPct}) das untere Ende bildet.",
      sectionIndicesFallback:
        "Die Indexdaten konnten vorübergehend nicht vollständig abgerufen werden. Bitte später erneut aktualisieren.",
      sectionMoversHeading: "Top Mover im Fokus",
      sectionMoversGainers:
        "Auf der Gewinnerseite überzeugen in der Watchlist vor allem {items}.",
      sectionMoversLosers: "Abgabedruck verzeichnen hingegen {items}.",
      sectionMoversFallback:
        "Aktuell konnten keine auffälligen Tagesbewegungen innerhalb der Watchlist ermittelt werden.",
      sectionNewsHeading: "Nachrichtenlage & Sentiment",
      sectionNewsContent:
        "Die Schlagzeilenlage fällt heute {tone} aus (Ø Score {avg}/100). Von {count} ausgewerteten Artikeln wurden {pos} positiv, {neu} neutral und {neg} negativ eingestuft.",
      sectionNewsFallback:
        "Derzeit liegen keine aktuellen Markt-Schlagzeilen für eine Sentiment-Auswertung vor.",
      newsTone: {
        optimistic: "überwiegend optimistisch",
        balanced: "weitgehend ausgeglichen",
        cautious: "merklich vorsichtig",
      },
      warnings: {
        indices_unavailable:
          "Leitindizes konnten aktuell nicht abgerufen werden.",
        movers_unavailable:
          "Watchlist-Bewegungen stehen vorübergehend nicht zur Verfügung.",
        news_unavailable:
          "Aktuelle Markt-Schlagzeilen konnten nicht geladen werden.",
      },
    },
  },
  analysis: {
    componentNames: {
      analyst: "Analysten-Upside & Konsens",
      sentiment: "News-Sentiment",
      momentum: "Kurs-Momentum",
    },
    tone: {
      positive: "positiv",
      mixed: "gemischt",
      negative: "negativ",
    },
    conjunctionAnd: "und",
    reasonAnalystUpside: "Analysten sehen {upside} Potenzial",
    reasonAnalystConsensus: "Analysten-Konsens bei {score}/100",
    reasonNewsSentiment: "News-Stimmung {tone} ({score}/100)",
    reasonMomentum30d: "30T-Momentum {pct}",
    reasonMomentumScore: "Momentum {score}/100",
    reasonRedistributed: "Gewichte umverteilt (ohne {missing}).",
    reasonNoData:
      "Keine ausreichenden Daten für eine automatisierte Bewertung vorhanden (neutraler Basiswert 50).",
    analystUnavailable: "Keine Analysten-Kursziele oder Ratings verfügbar.",
    analystUpsideAndConsensus: "Upside {upside} zum Kursziel-Ø · {consensus}",
    analystUpsideOnly: "Upside {upside} (ohne Rating-Verteilung)",
    analystConsensusOnly: "{consensus} (ohne Kursziel)",
    analystConsensusPrefix: "Konsens: {rating}",
    analystConsensusFallback: "Analysten-Konsens",
    analystBuyRatio: "{bullish}/{total} Buy/Strong Buy",
    sentimentUnavailable:
      "Keine aktuellen Schlagzeilen für eine Sentiment-Bewertung gefunden.",
    sentimentBreakdown:
      "{count} Schlagzeilen: {pos} positiv, {neu} neutral, {neg} negativ",
    momentumUnavailable:
      "Zu wenige historische Kursdaten für Momentum-Berechnung.",
    momentumBoth: "30T-Rendite {ret} · Abstand {smaLabel}: {smaDist}",
    momentumReturnOnly: "30T-Rendite {ret}",
    momentumSmaOnly: "Abstand {smaLabel}: {smaDist}",
  },
  news: {
    title: "News-Hub",
    subtitle:
      "Mehrsprachige Wirtschafts- und Finanznachrichten (DE, EN, RU) — modular abonnierbar, dedupliziert und mit Sentiment eingeordnet.",
    customizeFeed: "Feed anpassen",
    tabListAria: "News-Ansichten",
    tabForYou: "Für dich",
    tabDiscover: "Entdecken / Alle",
    tabBriefing: "Tages-Briefing",
    loadMoreButton: "Mehr laden (+{next} von {remaining} weiteren)",
    loadMoreRemaining: "Mehr laden (+{remaining} weitere)",
    showingProgress: "{shown} von {total} Artikeln angezeigt",
    allArticlesLoaded: "Alle {total} Artikel geladen",
    sourcesStatus: "{sources} aktive Quellen · {count} Artikel im Cache",
    briefing: {
      eyebrow: {
        morning: "Morgen-Briefing",
        midday: "Mittags-Briefing",
        evening: "Abend-Briefing",
      },
      greeting: {
        morning: "Guten Morgen",
        midday: "Guten Tag",
        evening: "Guten Abend",
      },
      headlineSuffix: "Dein Marktüberblick",
      summaryLine:
        "Im Fokus heute: {topics} — ruhig gebündelt und deterministisch priorisiert.",
      summaryLineFallback:
        "Aktuelle Wirtschafts- und Finanzmeldungen kompakt für dich gebündelt.",
      window24h: "Letzte 24 Std.",
      windowCurrentFeed: "Aktueller Feed",
      evaluatedStats: "{articles} Artikel · {sources} Quellen ausgewertet",
      scopeLabel: "Sprachfokus",
      scopeSubscribed: "Abos",
      sentimentPulseTitle: "Markt-Stimmungs-Puls",
      sentimentBarAria:
        "Stimmungsverteilung: {positive} % positiv, {neutral} % neutral, {negative} % negativ",
      sentimentIndexLabel: "Ø Score",
      moodPositive: "Konstruktiv",
      moodNeutral: "Ausgewogen",
      moodNegative: "Vorsichtig",
      topEventsEyebrow: "Fokus heute",
      topEventsTitle: "Die wichtigsten Ereignisse heute",
      topEventsHint:
        "Automatisch nach Themenbereich, Aktualität und Quellenabdeckung priorisiert — ohne externe KI-Abfragen.",
      topicsCountBadge: "{count} Themen",
      sourcesCountBadge: "{count} Quellen",
      relatedCoverageTitle: "Weitere Einordnung zum Thema",
      openOriginalSource: "Originalquelle",
      readEditorial: "Einordnung lesen",
      sectorPulseEyebrow: "Themenradar",
      sectorPulseTitle: "Sektor-Puls",
      sectorPulseHint:
        "Klicke auf eine Kachel, um direkt den gefilterten Feed zu öffnen.",
      sectorArticleCount: "{count} Artikel",
      sectorOpenAria: "{topic} im Feed öffnen ({count} Artikel)",
      emptyBriefing:
        "Für die gewählte Sprache liegen aktuell keine Artikel für das Tages-Briefing vor.",
      showAllLanguages: "Alle Sprachen anzeigen",
      player: {
        eyebrow: "Aurevial Audio",
        title: "Dein Markt-Briefing zum Anhören",
        hostTitle: "Audio-Briefing",
        statusOnAir: "ON AIR",
        statusReady: "Bereit",
        playAria: "Tages-Briefing abspielen",
        pauseAria: "Tages-Briefing pausieren",
        muteAria: "Ton stummschalten",
        unmuteAria: "Ton einschalten",
        speedAria: "Wiedergabegeschwindigkeit umschalten ({rate}x)",
        languageGroupAria: "Sprache des Audio-Briefings",
        progressAria: "Wiedergabefortschritt",
        captionsShowAria: "Live-Untertitel einblenden",
        captionsHideAria: "Live-Untertitel ausblenden",
        dateLabel: "Ausgabe · {date}",
        generatedAtLabel: "Stand: {time}",
        loadingLabel: "Lade Audio-Briefing …",
        audioLoadError:
          "Audio konnte nicht geladen werden (Fehlercode {code}).",
        unavailableTitle: "Noch kein Audio-Briefing verfügbar",
        unavailableBody:
          "Für {lang} liegt aktuell noch keine Briefing-Datei vor. Wähle eine andere Sprache oder versuche es später erneut.",
        retryButton: "Erneut laden",
        webglFallback: "3D-Ansicht im Energiesparmodus",
        canvasAria:
          "Minimalistischer 3D-Panda-Moderator im Anzug für das Aurevial Tages-Briefing",
        staleEdition: "Ausgabe von {time} – neue folgt",
        affectsWatchlist: "Betrifft: {tickers}",
        watchlistJumpsAria: "Segmente zu deiner Watchlist",
        watchlistJumpAria: "Zum Segment springen: {headline}",
      },
    },
    guestBanner:
      "Melde dich an, um Themen zu abonnieren und deinen Feed dauerhaft zu speichern. Im Tab „Entdecken / Alle“ kannst du weiterhin frei nach Sprache und Thema filtern.",
    guestSignIn: "Anmelden",
    guestPillCta: "Für dich freischalten",
    topStoryBadge: "Top-Meldung",
    yourSubscriptions: "Deine Abos:",
    languageFilterLabel: "Sprache:",
    topicFilterLabel: "Thema:",
    allTopics: "Alle Themen",
    emptyFiltered:
      "Für die aktuelle Auswahl wurden momentan keine passenden Artikel gefunden.",
    resetFilters: "Filter zurücksetzen",
    filteredArticlesCount: "{count} Treffer",
    scopedFilterAria: "Schnellfilter für deine Abos",
    editSubscriptionsAria: "Dauerhafte News-Abos bearbeiten",
    viewAllNews: "Alle News ansehen",
    readArticle: "Beitrag lesen",
    readShort: "Lesen →",
    languageBadgeAria: "Sprache: {lang}",
    languageNames: {
      de: "Deutsch",
      en: "Englisch",
      ru: "Russisch",
    },
    topics: {
      macro: {
        label: "Makroökonomie",
        description: "Zinsen, EZB/Fed, Inflation, Anleihen & Konjunktur",
      },
      equities: {
        label: "Aktien & Earnings",
        description: "Quartalszahlen, Prognosen, Dividenden & Analysen",
      },
      tech_ai: {
        label: "Tech & KI",
        description: "Halbleiter, Cloud, Software, KI-Chips & Big Tech",
      },
      crypto: {
        label: "Krypto",
        description: "Bitcoin, Ethereum, Stablecoins & Regulierung",
      },
      energy_commodities: {
        label: "Energie & Rohstoffe",
        description: "Öl, Gas, Gold, Metalle & Energiewende",
      },
      dach_eu: {
        label: "DACH & Europa",
        description: "DAX, MDAX, EURO STOXX & europäische Wirtschaft",
      },
      us_markets: {
        label: "US-Märkte",
        description: "S&P 500, NASDAQ, Dow Jones & Wall Street",
      },
      geopolitics: {
        label: "Geopolitik",
        description: "Handelszölle, Sanktionen, Wahlen & Wirtschaftspolitik",
      },
    },
    categories: {
      markets: "Märkte",
      companies: "Unternehmen",
      politics: "Politik & Wirtschaft",
    },
    drawer: {
      title: "Feed anpassen",
      subtitle:
        "Wähle deine Sprachen und Themen für deinen persönlichen „Für dich“-Feed.",
      closeAria: "Dialog schließen",
      languagesHeading: "Sprachen",
      minOneLanguage: "Mindestens 1 aktiv",
      topicsHeading: "Themen ({selected}/{total})",
      selectAll: "Alle wählen",
      resetDefault: "Standard",
      errorMinLanguage: "Bitte wähle mindestens eine Sprache aus.",
      errorMinTopic:
        "Bitte wähle mindestens ein Thema für deinen „Für dich“-Feed.",
      saveButton: "Auswahl speichern",
      savedMessage: "Deine News-Einstellungen wurden gespeichert.",
      saveFailedMessage:
        "Speichern in Supabase fehlgeschlagen. Bitte prüfe deine Verbindung und ob die Tabelle user_news_preferences angelegt ist.",
      loadFailedMessage:
        "Deine News-Einstellungen konnten nicht geladen werden. Standard-Abos werden angezeigt.",
      loginRequiredSave:
        "Bitte melde dich an, um deine News-Abos dauerhaft zu speichern.",
    },
    detail: {
      backToHub: "Zurück zum News-Hub",
      readingTime: "{minutes} Min. Lesezeit",
      sentimentPrefix: "Sentiment",
      atAGlance: "Auf einen Blick",
      sourcePrefix: "Quelle",
      openOriginal: "Originalartikel öffnen",
      moreNews: "Weitere News",
      editorial: {
        sentimentTone: {
          positive: "positiv",
          neutral: "neutral / abwartend",
          negative: "negativ",
        },
        takeawayMeta: "Sprache: {lang} · Themen: {topics} · Quelle: {source}.",
        takeawaySentiment: "Automatisiertes Sentiment: {score}/100 ({tone}).",
        takeawayTickers: "Direkt verknüpfte Symbole: {tickers}.",
        takeawayMacroFocus:
          "Fokus liegt auf dem breiten Marktumfeld bzw. Makro-Trends.",
        sectionContextHeading: "Einordnung",
        sectionContextBody:
          "Der Artikel von {source} wird dem Bereich „{category}“ zugeordnet. {summary}",
        sectionWhyHeading: "Warum das für den Markt wichtig ist",
        sectionWhyByCategory: {
          markets:
            "Bewegungen auf Ebene der Leitindizes, Anleiherenditen oder breiter Sektortrends beeinflussen häufig die Risikobereitschaft institutioneller Investoren. Kursschwankungen einzelner Aktien sind in solchen Phasen stark mit dem Gesamtmarkt korreliert.",
          companies:
            "Unternehmensmeldungen zu Quartalszahlen, Prognosen, Produktstarts oder Analysten-Einschätzungen steuern kurzfristig die Bewertung einzelner Titel und liefern oft Rückschlüsse auf die Dynamik der gesamten Branche — etwa bei Margen, Nachfrage oder Investitionszyklen.",
          politics:
            "Geldpolitik, Zinsentscheidungen, Fiskalprogramme, Handelszölle und geopolitische Spannungen verändern die Diskontierungsfaktoren und Gewinnmargen über Ländergrenzen hinweg. Besonders zinssensitive Wachstumswerte, Exportkonzerne sowie Rohstoff- und Devisenmärkte reagieren empfindlich auf neue Impulse.",
        },
        sectionAffectedHeading: "Betroffene Aktien & Sektoren",
        sectionAffectedWithTickers:
          "Im direkten Zusammenhang mit dieser Meldung stehen folgende Symbole: {tickers}. Ein Klick auf ein Ticker-Badge führt direkt zur aktuellen Kursanalyse, Analysten-Kurszielspanne und automatisierten Score-Aufschlüsselung.",
        sectionAffectedMacro:
          "Diese Nachricht betrifft in erster Linie den Gesamtmarkt, Währungen oder konjunkturelle Rahmenbedingungen und wirkt daher indirekt über Indizes wie DAX, S&P 500 oder NASDAQ Composite.",
        sectionSentimentHeading: "Sentiment-Einschätzung",
        sectionSentimentWithKeywords:
          "Die automatisierte Keyword-Heuristik bewertet die Schlagzeile mit {score}/100 Punkten ({tone}). Ausschlaggebend waren unter anderem die Signalbegriffe {keywords}. Hinweis: Das Sentiment basiert ausschließlich auf Überschrift und Kurztext und ersetzt keine vollständige Lektüre der Originalquelle.",
        sectionSentimentNoKeywords:
          "Die automatisierte Keyword-Heuristik stuft den Ton dieser Meldung mit {score}/100 Punkten als {tone} ein, da keine stark polarisierenden Signalbegriffe in der Schlagzeile erkannt wurden. Für eine fundierte Einordnung empfiehlt sich der Blick in den Originalbericht.",
      },
    },
  },
  recommendations: {
    title: "Kaufempfehlungen",
    subtitle:
      "Watchlist sortiert nach Gesamtscore (0–100): 45 % Analysten · 30 % News-Sentiment · 25 % Momentum.",
    filterAria: "Signal-Filter",
    filterAll: "Alle",
    filterWatchlist: "Meine Watchlist",
    watchlistBanner:
      "Zeigt gemerkte Aktien aus der Standard-Watchlist. Eigene Ticker außerhalb dieser Liste findest du komplett in deiner persönlichen Watchlist.",
    toFullWatchlist: "Zur vollständigen Watchlist →",
    emptyWatchlist:
      "Du hast aktuell noch keinen Titel aus dieser Übersicht in deiner Watchlist gespeichert.",
    emptySignal: "Aktuell entspricht kein Titel dem Filter „{filter}“.",
    showAll: "Alle Titel anzeigen",
    openWatchlist: "Watchlist öffnen",
    colWatch: "Merken",
    colStock: "Aktie",
    colPrice: "Kurs",
    colScore: "Score",
    colSignal: "Signal",
    colUpside: "Upside (Ø)",
    colMomentum: "30T-Momentum",
    colReason: "Begründung",
    redistributed: "Gewichte teilweise umverteilt",
    mobilePrice: "Kurs",
    mobileUpside: "Upside",
    mobile30d: "30T",
    quickPreview: {
      openAria: "Schnellvorschau für {ticker} öffnen",
      closeAria: "Schnellvorschau schließen",
      rationaleHeading: "Signal-Begründung",
      dayChange: "Tagesänderung",
      openFullAnalysis: "Vollständige Analyse öffnen",
    },
  },
  stock: {
    searchPageTitle: "Ticker-Suche & Detailanalyse",
    searchPageIntroBefore:
      "Gib ein beliebiges Yahoo-Finance-Symbol ein, um Kursverlauf (",
    searchPageIntroMiddle:
      "), Analysten-Kurszielspanne, Rating-Verteilung, News-Sentiment und die vollständige Score-Aufschlüsselung abzurufen. Für XETRA-Aktien nutze das Suffix",
    searchPageIntroAfter: "(z. B.",
    usBlueChips: "US-Leitwerte",
    deBlueChips: "DAX / Deutschland (.DE)",
    searchPlaceholder: "Symbol oder Name eingeben (z. B. AAPL, NVDA, SAP.DE)",
    searchAria: "Aktiensymbol oder Unternehmensname suchen",
    analyzeButton: "Analysieren",
    quickPick: "Schnellwahl:",
    invalidTicker: "Ungültiges Ticker-Symbol.",
    listedSecurity: "Börsennotiertes Wertpapier",
    lastUpdateCurrency: "Letzte Aktualisierung: {time} · Währung: {currency}",
    marketCap: "Marktkapitalisierung",
    peForward: "KGV / Forward",
    week52Range: "52W-Spanne",
    return30d: "30T-Performance",
    distanceSma50: "Abstand SMA-50",
    volume: "Volumen",
    newsTitle: "Nachrichten zu {ticker}",
    newsEmpty: "Für {ticker} wurden aktuell keine Schlagzeilen gefunden.",
    chartTitle: "Kursverlauf",
    chartClose: "Schlusskurs",
    chartRangeAria: "Chart-Zeitraum",
    chartNotEnoughData:
      "Nicht genügend historische Kursdaten für diesen Zeitraum vorhanden.",
    tooltipClose: "Schluss",
    tooltipDayRange: "Tagesspanne",
    targetsTitle: "Analysten-Kursziele & Ratings",
    analystsCount: "{count} Analysten",
    avgTarget: "Durchschnittliches Kursziel",
    targetLow: "Tief",
    targetCurrentAvg: "Aktuell / Ø",
    targetHigh: "Hoch",
    noTargets:
      "Für diesen Titel sind aktuell keine Analysten-Kursziele verfügbar. Das Scoring-Modell gewichtet stattdessen die verfügbaren Faktoren höher.",
    ratingDistribution: "Rating-Verteilung",
    consensusPrefix: "Konsens",
    noRatings: "Keine detaillierte Verteilung der Analysten-Ratings vorhanden.",
    scoreBreakdownTitle: "Score-Aufschlüsselung",
    dataCoverage: "Datenabdeckung: {pct} %",
    redistributedHint:
      "Einzelne Datenquellen fehlten für diesen Ticker. Die Gewichte wurden automatisch proportional auf die verfügbaren Komponenten umverteilt.",
    effectiveWeight: "eff. {eff} % (Basis {base} %)",
    notAvailableWeight: "n. v. (Basis {base} %)",
    tabs: {
      aria: "Aktienanalyse-Bereiche",
      overview: "Übersicht",
      analysts: "Analysten",
      news: "News",
    },
    scoreAria: "Score {score} von 100",
  },
  watchlist: {
    title: "Persönliche Watchlist",
    subtitle:
      "Behalte deine favorisierten Aktien samt Kurs, Marktstatus, Score und Währung im Blick.",
    syncedSupabase: "Synchronisiert via Supabase",
    storedLocally: "Lokal gespeichert · Zum Login",
    refreshPrices: "Kurse aktualisieren",
    migratedOne:
      "1 lokal gespeicherter Titel wurde automatisch in dein Supabase-Konto übernommen.",
    migratedMany:
      "{count} lokal gespeicherte Titel wurden automatisch in dein Supabase-Konto übernommen.",
    addPlaceholder: "Ticker hinzufügen (z. B. AAPL, SAP.DE, NVDA)",
    addButton: "Hinzufügen",
    emptyTitle: "Deine Watchlist ist noch leer",
    emptyBody:
      "Markiere Aktien in den Kaufempfehlungen, im Markt-Report oder in der Detailansicht — oder starte direkt mit einem der Beispiele unten.",
    loadingMeta: "Lade Stammdaten …",
    unavailable: "Live-Daten vorübergehend nicht verfügbar.",
    loadingQuote: "Lade aktuellen Kurs & Score …",
    openDetails: "Details öffnen",
    toggleAddAria: "{ticker} zur Watchlist hinzufügen",
    toggleRemoveAria: "{ticker} aus der Watchlist entfernen",
    toggleSavedTitle: "Gemerkt — klicken zum Entfernen",
    toggleSaveTitle: "Merken",
    saved: "Gemerkt",
    save: "Merken",
    invalidTickerError: "Ungültiges Ticker-Symbol (z. B. AAPL oder SAP.DE).",
    migrateError:
      "Lokale Favoriten konnten nicht vollständig synchronisiert werden. Sie bleiben im Browser erhalten.",
    loadError:
      "Die Watchlist konnte aktuell nicht von Supabase geladen werden.",
    saveError: "{ticker} konnte nicht in der Watchlist gespeichert werden.",
    removeError: "{ticker} konnte nicht entfernt werden.",
  },
  auth: {
    eyebrow: "Konto & Watchlist",
    loginTitle: "Anmelden",
    signupTitle: "Konto erstellen",
    subtitle:
      "Synchronisiere deine Favoriten und Einstellungen sicher über alle Geräte.",
    notConfiguredBefore:
      "Supabase ist in dieser Umgebung noch nicht konfiguriert (",
    notConfiguredLink: "Du kannst die Watchlist als Gast",
    notConfiguredAfter: "weiterhin lokal im Browser nutzen.",
    tablistAria: "Anmeldung oder Registrierung",
    tabLogin: "Anmelden",
    tabSignup: "Registrieren",
    displayNameLabel: "Anzeigename",
    optional: "(optional)",
    displayNamePlaceholder: "z. B. Max",
    emailLabel: "E-Mail-Adresse",
    emailPlaceholder: "name@beispiel.de",
    emailValid: "E-Mail-Format ist gültig.",
    emailInvalid: "Bitte gib eine gültige E-Mail-Adresse ein.",
    emailInvalidBlur: "Bitte prüfe das Format deiner E-Mail-Adresse.",
    passwordLabel: "Passwort",
    passwordPlaceholderSignup: "Mindestens 8 Zeichen",
    showPasswordAria: "Passwort anzeigen",
    hidePasswordAria: "Passwort verbergen",
    passwordStrengthLabel: "Passwortstärke",
    strengthEmpty: "noch nicht eingegeben",
    strengthWeak: "Schwach",
    strengthMedium: "Mittel",
    strengthStrong: "Stark",
    checkMinLength: "Mindestens 8 Zeichen",
    checkUpperLower: "Groß- und Kleinbuchstabe",
    checkNumber: "Mindestens eine Zahl",
    confirmPasswordLabel: "Passwort bestätigen",
    showConfirmAria: "Bestätigung anzeigen",
    hideConfirmAria: "Bestätigung verbergen",
    confirmMatch: "Passwörter stimmen überein.",
    confirmMismatch: "Passwörter stimmen noch nicht überein.",
    submitLoading: "Bitte warten …",
    submitLogin: "Anmelden",
    submitSignup: "Konto erstellen",
    securityNoteBefore:
      "Authentifizierung erfolgt ausschließlich verschlüsselt über",
    securityNoteAfter:
      ". Es werden keine Passwörter in Aurevial-Tabellen gespeichert.",
    signedInBadge: "Angemeldet via Supabase Auth",
    defaultAccountName: "Aurevial-Konto",
    watchlistLabel: "Watchlist",
    tickerCount: "{count} Ticker",
    syncLabel: "Synchronisation",
    syncCloudActive: "Cloud aktiv",
    syncLocal: "Lokal",
    goToWatchlist: "Zur Watchlist",
    errorMissingFields: "Bitte gib E-Mail-Adresse und Passwort ein.",
    errorInvalidEmailSubmit:
      "Bitte gib eine gültige E-Mail-Adresse ein, zum Beispiel name@beispiel.de.",
    errorPasswordCriteria: "Bitte erfülle zuerst alle Passwortkriterien.",
    errorPasswordMismatch: "Die Passwörter stimmen nicht überein.",
    errorSupabaseUnreachable:
      "Verbindung zu Supabase fehlgeschlagen. Bitte prüfe deine Verbindung und versuche es erneut.",
    successLogin: "Erfolgreich angemeldet.",
    successSignupConfirm:
      "Konto erstellt! Bitte bestätige deine E-Mail-Adresse über den zugesandten Link und melde dich danach an.",
    successSignupDone: "Konto erfolgreich erstellt und angemeldet.",
    errors: {
      notConfigured: "Supabase ist aktuell nicht konfiguriert.",
      invalidCredentials: "E-Mail oder Passwort ist nicht korrekt.",
      emailNotConfirmed:
        "Bitte bestätige zuerst deine E-Mail-Adresse über den zugesandten Link.",
      alreadyRegistered:
        "Für diese E-Mail-Adresse existiert bereits ein Konto.",
      passwordMin: "Das Passwort muss mindestens 6 Zeichen lang sein.",
      rateLimit:
        "Zu viele Anfragen. Bitte warte einen kurzen Moment und versuche es erneut.",
      network:
        "Supabase ist momentan nicht erreichbar. Bitte prüfe deine Verbindung und versuche es erneut.",
      fallback:
        "Anmeldung oder Registrierung fehlgeschlagen. Bitte prüfe deine Eingaben.",
    },
  },
  legal: {
    eyebrow: "Rechtliches",
    germanPrevailsNote: "",
    imprint: {
      title: "Impressum",
      subtitle:
        "Hinweis zum privaten und nicht-kommerziellen Charakter dieses Projekts.",
      projectHeading: "Projektbeschreibung",
      projectParagraph1:
        "Aurevial ist ein rein privates, nicht-kommerzielles Hobbyprojekt für den persönlichen Gebrauch und einen geschlossenen Freundeskreis. Es werden keine Waren oder Dienstleistungen angeboten, keine Werbung geschaltet und es besteht keine Gewinnerzielungsabsicht.",
      projectParagraph2:
        "Sollte das Projekt künftig öffentlich beworben oder kommerziell genutzt werden, werden an dieser Stelle die vollständigen Angaben gemäß § 5 DDG sowie § 18 Abs. 2 MStV ergänzt.",
      contactHeading: "Kontakt",
      contactBeforeEmail:
        "Bei Fragen oder Hinweisen erreichst du das Projekt unter:",
      disclaimerHeading: "Haftungshinweis & Datenschutz",
      disclaimerParagraph1:
        "Alle auf Aurevial bereitgestellten Marktdaten, Analysen, News-Zusammenfassungen und automatisiert berechneten Signale dienen ausschließlich zu Informations- und Bildungszwecken und stellen keine Anlage-, Finanz- oder Rechtsberatung dar.",
      privacyBefore:
        "Informationen zur Verarbeitung personenbezogener Daten findest du in der",
      privacyLink: "Datenschutzerklärung",
      privacyAfter: ".",
    },
    privacy: {
      title: "Datenschutzerklärung",
      subtitleBefore:
        "Kompakte Übersicht darüber, welche Daten beim Besuch von Aurevial verarbeitet werden. Verantwortliche Stelle siehe",
      subtitleImprintLink: "Impressum",
      subtitleAfter: ".",
      hostingHeading: "1. Hosting (Vercel & Render)",
      hostingPart1: "Das Frontend wird bei",
      hostingPart2: " gehostet, die REST-API bei",
      hostingPart3:
        " Beim Aufruf der Website werden technisch notwendige Server-Logs (z.\u00A0B. IP-Adresse, Zeitstempel, aufgerufene Route) verarbeitet, um Auslieferung, Betriebssicherheit und Rate-Limiting zu gewährleisten (Art. 6 Abs. 1 lit. f DSGVO).",
      accountHeading:
        "2. Freiwilliges Konto & Watchlist (Supabase Auth & Datenbank)",
      accountPart1:
        "Aurevial ist vollständig ohne Registrierung nutzbar. Wenn du freiwillig ein Konto erstellst, werden E-Mail-Adresse, verschlüsselte Anmeldedaten (ausschließlich über",
      accountPart2: "), optionaler Anzeigename, Design-Präferenz (",
      accountPart3: ") sowie deine gespeicherten Watchlist-Ticker (",
      accountPart4:
        ") in einer Supabase-PostgreSQL-Datenbank gespeichert (Art. 6 Abs. 1 lit. b DSGVO). Der Zugriff ist durch Row Level Security (RLS) streng auf dein eigenes Konto beschränkt.",
      storageHeading:
        "3. Lokaler Speicher (localStorage) & keine Tracking-Cookies",
      storagePart1: "Aurevial setzt",
      storageNoCookiesStrong:
        "keine Tracking-, Analyse- oder Marketing-Cookies",
      storagePart2: " ein. Im lokalen Browser-Speicher (",
      storagePart3:
        ") werden ausschließlich dein gewähltes Farbschema (System/Hell/Dunkel) und — sofern du nicht angemeldet bist — deine lokale Gast-Watchlist abgelegt. Bei der Anmeldung kann die lokale Gast-Watchlist einmalig in dein Supabase-Konto übertragen und anschließend lokal geleert werden.",
      externalHeading: "4. Externe Marktdaten & Nachrichten-Links",
      externalBody:
        "Kursdaten, Analystenziele und Schlagzeilen werden serverseitig über das Backend von öffentlichen Marktdaten-Quellen (Yahoo Finance sowie optional Finnhub) abgerufen. Externe News-Bilder und ausgehende Artikel-Links führen direkt zu den jeweiligen Anbietern, die eigene Datenschutzbestimmungen anwenden.",
      rightsHeading: "5. Deine Rechte",
      rightsTextBefore:
        "Du hast gemäß DSGVO das Recht auf Auskunft, Berichtigung, Löschung, Einschränkung der Verarbeitung sowie Datenübertragbarkeit. Für die Löschung eines freiwilligen Kontos oder sonstige Anfragen wende dich an die im",
      rightsImprintLink: "Impressum",
      rightsTextAfter: " angegebene Kontaktadresse.",
    },
  },
};
