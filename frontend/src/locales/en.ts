import type { TranslationDictionary } from "./types";

export const en: TranslationDictionary = {
  common: {
    refresh: "Refresh",
    updatedAt: "Updated",
    asOf: "As of",
    close: "Close",
    cancel: "Cancel",
    save: "Save",
    edit: "Edit",
    open: "Open",
    ok: "OK",
    retry: "Try again",
    backToHome: "Back to home",
    backToMarket: "Market Report",
    backToNews: "Back to News Hub",
    all: "All",
    preview: "Preview",
    live: "Live",
    notAvailable: "n/a",
    unknownError: "Unknown error.",
    loading: "Loading …",
    currency: "Currency",
    or: "or",
    readMore: "Read more",
  },
  nav: {
    homeAria: "Aurevial Home",
    mainAria: "Main navigation",
    mobileAria: "Mobile navigation",
    market: "Market Report",
    news: "News",
    briefing: "Briefing",
    recommendations: "Top Picks",
    watchlist: "Watchlist",
    stockSearch: "Search",
    searchPlaceholder: "Ticker / Name …",
    searchPlaceholderMobile: "Name or ticker (e.g. Zeiss, AAPL)",
    searchAria: "Search company or ticker",
    searchError: "Invalid symbol (1–15 chars).",
    account: "Account",
    signIn: "Sign in",
    signInOrRegister: "Sign in / Register",
    signOut: "Sign out",
    openMenuAria: "Open navigation",
    languageLabel: "Language",
  },
  search: {
    searching: "Searching …",
    noResults: "No matching results found.",
    noMatchError: "No matching company or valid symbol found.",
    clearAria: "Clear search",
    resultsAria: "Search suggestions",
  },
  theme: {
    groupAria: "Select color theme",
    designPrefix: "Theme",
    system: "System",
    light: "Light",
    dark: "Dark",
  },
  language: {
    selectLabel: "Select language",
    names: {
      de: "Deutsch",
      en: "English",
      ru: "Русский",
    },
  },
  footer: {
    disclaimerTitle: "Notice & Disclaimer:",
    disclaimerBody:
      "All data, analyses, news summaries, and automated signals or recommendations displayed on Aurevial are provided solely for informational and educational purposes. They do not constitute investment, financial, or legal advice, nor a solicitation to buy or sell securities. No liability is assumed for the accuracy, completeness, timeliness, or availability of the data, or for any financial losses or damages. No warranties are given.",
    legalNavAria: "Legal links",
    imprint: "Legal Notice",
    privacy: "Privacy Policy",
    sources: "Sources: Yahoo Finance / Finnhub / RSS",
  },
  marketStatus: {
    open: "Market open",
    closed: "Closed",
    tradingHoursPlaceholder: "Trading hours",
    defaultHoursHint: "Regular exchange trading hours",
    venueEu: "Xetra / EU",
    venueUs: "US Exchange",
    hoursHintEu: "Xetra · Mon–Fri 09:00–17:30 CET/CEST",
    hoursHintUs: "NYSE / NASDAQ · Mon–Fri 09:30–16:00 ET",
  },
  sentiment: {
    positive: "Positive",
    neutral: "Neutral",
    negative: "Negative",
    risk: "Risk",
  },
  feedback: {
    notFoundWithTicker: "Ticker “{ticker}” not found",
    notFoundGeneric: "Entry not found",
    rateLimited: "Rate limit reached",
    badRequest: "Invalid symbol or request format",
    sleeping: "Analytics backend is waking up or unreachable",
    genericError: "Could not load data",
    coldStartHint:
      "Note: On free cloud instances (e.g. Render), the backend goes to sleep after inactivity. A cold start typically takes 20–50 seconds.",
    deSuffixHintBefore:
      "For German equities, use the Yahoo Finance symbol with exchange suffix",
    deSuffixHintMiddle: "(e.g.",
    deSuffixHintAfter: ").",
    backendWakeupHint:
      "The backend is processing live market data or waking up from sleep. One moment please …",
    messages: {
      not_found: "The requested symbol could not be found.",
      not_found_article: "The requested news article could not be found.",
      rate_limited:
        "Too many requests in a short time. Please wait a moment and try again.",
      bad_request: "Invalid request parameters.",
      backend_waking:
        "The analytics backend is starting up or temporarily unreachable.",
      server_error:
        "An unexpected server error occurred while fetching market data.",
      timeout:
        "Request timed out: the analytics server is likely waking from sleep. Please try again in a few seconds.",
      network:
        "Unable to reach the analytics backend. Please check whether the server is online or still waking up.",
      invalid_ticker: "Invalid ticker symbol.",
      invalid_ticker_empty:
        "Please enter a valid ticker symbol (e.g. AAPL or SAP.DE).",
      invalid_ticker_format:
        "Invalid symbol. Use 1–15 characters (A–Z, 0–9, ., -, ^, =) without '..'.",
      invalid_article_id: "Invalid article ID.",
      unknown: "Unknown error.",
    },
  },
  landing: {
    heroAria: "Aurevial introduction",
    eyebrow: "Aurevial · Equities · Market Data · News Sentiment",
    eyebrowMobile: "Aurevial · Equities · News",
    headlineLine1: "Read financial markets clearly,",
    headlineLine2: "before the noise begins.",
    headlineMobile: "Read financial markets clearly, before the noise begins.",
    subline:
      "Five benchmark indices, transparent 0–100 scoring, curated news sentiment, and a cross-device watchlist — connected through an immersive data journey.",
    sublineMobile:
      "Five benchmark indices, transparent 0–100 scoring, curated news sentiment, and a cross-device watchlist.",
    ctaMarket: "Open Market Report",
    ctaNews: "Explore News",
    chartPins: {
      news: "News Impulse",
      watchlist: "Watchlist Sync",
    },
    indexPillAria: "Quick benchmark index overview",
    indexCardTitle: "Global Benchmark Indices",
    indexCardLive: "Live · As of {time}",
    indexCardPreview: "Sample preview · 15 min TTL",
    stationLabels: {
      s0: "00 · Intro",
      s1: "01 · Markets",
      s2: "02 · Scoring",
      s3: "03 · News",
      s4: "04 · Start",
    },
    stationAria: {
      s0: "Go to Station 0: Intro",
      s1: "Go to Station 1: Live market overview",
      s2: "Go to Station 2: Transparent scoring",
      s3: "Go to Station 3: Curated news sentiment",
      s4: "Go to Station 4: Watchlist sync and start",
    },
    hud: {
      navAria: "Chapter navigation",
      progressLabel: "Scroll progress",
      chapterCodes: {
        market: "01 · MKT",
        scoring: "02 · SCR",
        news: "03 · NWS",
        watchlist: "04 · WTC",
      },
    },
    s1Eyebrow: "Station 01 · Live Market Overview",
    s1Title: "Five benchmark indices. One calm horizon.",
    s1Body:
      "DAX, S&P 500, NASDAQ, Dow Jones, and EURO STOXX 50 — cleanly bundled with currency labels (EUR / USD), live market status, and an automated daily summary.",
    s1BodyMobile:
      "DAX, S&P 500, NASDAQ, Dow Jones, and EURO STOXX 50 — with currency (EUR / USD) and current trading status.",
    s2Eyebrow: "Station 02 · Methodology & Transparency",
    s2Title: "No black-box algorithm. Three open pillars.",
    s2Body:
      "Every score from 0 to 100 is openly built from analyst price targets, news sentiment, and price momentum. If a component is missing, weights are automatically redistributed proportionally.",
    s2CardTitle: "Score Breakdown (0–100 points)",
    s2Cta: "View all picks",
    s2RedistributeNote:
      "Missing data points are automatically reweighted proportionally to 100%.",
    pillars: {
      analystLabel: "Analyst Upside & Consensus",
      analystDetail: "Gap to mean price target plus Buy/Hold/Sell distribution",
      sentimentLabel: "News Sentiment",
      sentimentDetail: "Automated analysis of current DE/EN/RU headlines",
      momentumLabel: "Price Momentum",
      momentumDetail: "30-day return and distance to moving average",
    },
    signalMeanings: {
      strongBuy: "Strong potential",
      watch: "Monitor closely",
      hold: "Hold / Neutral",
      avoid: "Avoid / Caution",
    },
    s3Eyebrow: "Station 03 · Editorial News Hub",
    s3Title: "Headlines ranked by relevance, not volume.",
    s3Body:
      "Markets, companies, and macro policy — deduplicated, tagged by sentiment, and linked straight to affected tickers.",
    s3Cta: "Explore News Hub",
    s3MacroLabel: "Macro update",
    s3FallbackNews: {
      n1Title: "Chip demand lifts data-center revenues to a new record high",
      n2Title: "ECB signals steady rate policy as inflation pressures ease",
      n3Title:
        "Supply chains and tariffs weigh on cyclical industrials this quarter",
    },
    s4Eyebrow: "Station 04 · Summit & Launch",
    s4Title: "Ready for today's trading session?",
    s4Body:
      "Open today's market report, inspect transparent signals, or sync your personal watchlist securely with Supabase Auth & Row Level Security.",
    s4CtaMarket: "Open Market Report",
    s4CtaBriefing: "Daily Brief",
    s4CtaSignals: "Browse signals",
    s4ToWatchlist: "Go to Watchlist →",
    s4ToLogin: "Sign in →",
    watchlistPreviewTitle: "Watchlist Preview",
    watchlistUserTitle: "Your Watchlist",
    watchlistSyncCloud: "Synced via Supabase",
    watchlistSyncLocal: "Guest mode · stored locally",
    watchlistCustomName: "Custom watchlist ticker",
    watchlistFooterAuth:
      "Theme preference and favorites sync automatically across devices.",
    watchlistFooterGuest:
      "When you sign in, locally saved favorites migrate once to your account.",
    heroTerminal: {
      badge: "LIVE TERMINAL · PREVIEW",
      benchmarkLabel: "Benchmark trajectory",
      indexTabsAria: "Select benchmark index for chart preview",
      chartAria: "Interactive price history with pointer crosshair",
      scoreLabel: "Signal Score",
      indicesLabel: "Benchmarks",
      newsLabel: "News Languages",
    },
    simulator: {
      eyebrow: "INTERACTIVE MODEL",
      title: "Live Score Simulator",
      hint: "Choose an example or adjust the three inputs directly.",
      examplesAria: "Choose an example stock",
      slidersAria: "Adjust score components",
      scoreLabel: "Simulated total score",
      formulaLabel: "Weighted calculation",
      disclaimer:
        "Illustrative sample values, not live valuations or investment advice.",
    },
    scoring: {
      formulaTitle: "Worked Example · Open Formula",
      formulaSubtitle:
        "Weighted composite score from three independent sources",
      exampleAnalyst: "Analysts",
      exampleSentiment: "Sentiment",
      exampleMomentum: "Momentum",
      exampleResultLabel: "Total Score",
      redistributionTitle: "Automatic Redistribution for Missing Data",
      redistributionBody:
        "If a data source is unavailable for a ticker (e.g., missing analyst price targets), the remaining pillars are automatically scaled proportionally to 100% so no stock is artificially penalized.",
      matrixTitle: "Decision Matrix · How Signals Are Derived",
      matrixDescriptions: {
        strongBuy:
          "Strong upside potential, constructive sentiment, and intact momentum.",
        watch: "Constructive setup, attractive entry or watchlist candidates.",
        hold: "Balanced risk-reward profile, wait-and-see stance.",
        avoid:
          "Weak momentum, negative sentiment, or lack of analyst conviction.",
      },
      footnote:
        "Data-driven classification — not individualized investment advice.",
    },
    scrollCue: "Scroll to explore",
    simulatedBadge: "Illustrative Preview",
    sampleBadge: "Sample",
    s4CreateAccount: "Create Account",
    s4SignIn: "Sign In",
    s4ConvergenceSummary:
      "Markets · 0–100 Scoring · News Sentiment · Watchlist",
    s4BenchmarkLabel: "Main Curve (Illustrative)",
    s3CurveLinkLabel: "Curve anchor",
    s3SampleSources: {
      n1: "Sample · Tech & AI",
      n2: "Sample · Macro",
      n3: "Sample · Industrials",
    },
    webglFallbackNotice: "Simplified 3D preview (WebGL unavailable)",
  },
  market: {
    title: "Market Report",
    subtitle:
      "Global benchmark indices, daily overview, top movers, and news sentiment at a glance.",
    indicesAria: "Major benchmark indices",
    lastPriceUpdate: "Last quote update",
    moodPrefix: "Sentiment",
    keyHighlights: "Key Highlights",
    moversAria: "Top Movers",
    topGainers: "Top Gainers",
    topLosers: "Top Losers",
    noMoversData: "No data currently available.",
    newsTitle: "Latest Market News & Sentiment",
    defaultNewsTitle: "Market News",
    articlesCount: "{count} articles",
    allNewsLink: "All news →",
    emptyNews: "No news articles available right now.",
    tickerAria: "Live market ticker",
    report: {
      mood: {
        bullish: "Constructive",
        neutral: "Cautious",
        bearish: "Under Pressure",
      },
      headline: {
        bullish: "Constructive market backdrop: benchmark indices lean higher",
        neutral: "Mixed session: markets search for clear direction",
        bearish: "Cautious tone: selling pressure across major equity indices",
      },
      summaryCore: "Key benchmarks in focus today: {indices}.",
      summaryCoreLimited:
        "Live quote coverage for the major benchmark indices is currently limited.",
      summaryGainerAndLoser:
        "Among individual stocks, {gainerName} ({gainerTicker}) leads the gainers at {gainerPct}, while {loserName} ({loserTicker}) lags at {loserPct}.",
      summaryGainerOnly:
        "Among individual stocks, {gainerName} ({gainerTicker}) leads the gainers at {gainerPct}.",
      summaryLoserOnly:
        "The steepest pullback comes from {loserName} ({loserTicker}) at {loserPct}.",
      summaryNews:
        "Automated analysis of {count} headlines shows an average sentiment score of {avg}/100 ({pos} positive, {neu} neutral, {neg} negative).",
      highlightBreadth:
        "Market breadth: {pos} of {total} tracked indices in positive territory (avg {avg}).",
      highlightTopGainer: "Top gainer: {name} ({ticker}) at {pct}.",
      highlightTopLoser: "Weakest mover: {name} ({ticker}) at {pct}.",
      highlightImpulse: "Key market-moving headline ({publisher}): “{title}”.",
      highlightLimited:
        "Only limited real-time market data is currently available.",
      sectionIndicesHeading: "Benchmark Indices & Breadth",
      sectionIndicesContent:
        "Across all {count} tracked benchmark indices, the average daily move stands at {avg}. Relative strength is led by {bestName} ({bestPct}), while {worstName} ({worstPct}) trails at the bottom.",
      sectionIndicesFallback:
        "Index quotes could not be retrieved completely right now. Please refresh again shortly.",
      sectionMoversHeading: "Top Movers in Focus",
      sectionMoversGainers:
        "On the upside, {items} stand out across the watchlist.",
      sectionMoversLosers: "Selling pressure is most visible in {items}.",
      sectionMoversFallback:
        "No notable intraday moves could be determined across the watchlist right now.",
      sectionNewsHeading: "News Flow & Sentiment",
      sectionNewsContent:
        "Overall headline tone is {tone} today (avg score {avg}/100). Out of {count} analyzed articles, {pos} scored positive, {neu} neutral, and {neg} negative.",
      sectionNewsFallback:
        "No recent market headlines are currently available for sentiment scoring.",
      newsTone: {
        optimistic: "predominantly optimistic",
        balanced: "largely balanced",
        cautious: "noticeably cautious",
      },
      warnings: {
        indices_unavailable:
          "Benchmark indices could not be retrieved right now.",
        movers_unavailable: "Watchlist movers are temporarily unavailable.",
        news_unavailable: "Latest market headlines could not be loaded.",
      },
    },
  },
  analysis: {
    componentNames: {
      analyst: "Analyst Upside & Consensus",
      sentiment: "News Sentiment",
      momentum: "Price Momentum",
    },
    tone: {
      positive: "positive",
      mixed: "mixed",
      negative: "negative",
    },
    conjunctionAnd: "and",
    reasonAnalystUpside: "Analyst target implies {upside}",
    reasonAnalystConsensus: "Analyst consensus at {score}/100",
    reasonNewsSentiment: "News sentiment {tone} ({score}/100)",
    reasonMomentum30d: "30D momentum {pct}",
    reasonMomentumScore: "Momentum {score}/100",
    reasonRedistributed: "Weights redistributed (excluding {missing}).",
    reasonNoData:
      "Insufficient data available for automated scoring (neutral baseline 50).",
    analystUnavailable: "No analyst price targets or ratings available.",
    analystUpsideAndConsensus: "Upside {upside} to avg target · {consensus}",
    analystUpsideOnly: "Upside {upside} (no rating breakdown)",
    analystConsensusOnly: "{consensus} (no price target)",
    analystConsensusPrefix: "Consensus: {rating}",
    analystConsensusFallback: "Analyst consensus",
    analystBuyRatio: "{bullish}/{total} Buy/Strong Buy",
    sentimentUnavailable:
      "No recent headlines available for sentiment scoring.",
    sentimentBreakdown:
      "{count} headlines: {pos} positive, {neu} neutral, {neg} negative",
    momentumUnavailable:
      "Insufficient historical price data for momentum scoring.",
    momentumBoth: "30D return {ret} · vs. {smaLabel}: {smaDist}",
    momentumReturnOnly: "30D return {ret}",
    momentumSmaOnly: "vs. {smaLabel}: {smaDist}",
  },
  news: {
    title: "News Hub",
    subtitle:
      "Multilingual business and finance news (DE, EN, RU) — modularly subscribable, deduplicated, and scored for sentiment.",
    customizeFeed: "Customize feed",
    tabListAria: "News views",
    tabForYou: "For you",
    tabDiscover: "Discover / All",
    tabBriefing: "Daily Brief",
    loadMoreButton: "Load more (+{next} of {remaining} more)",
    loadMoreRemaining: "Load more (+{remaining} more)",
    showingProgress: "Showing {shown} of {total} articles",
    allArticlesLoaded: "All {total} articles loaded",
    sourcesStatus: "{sources} active sources · {count} cached articles",
    briefing: {
      eyebrow: {
        morning: "Morning Brief",
        midday: "Midday Brief",
        evening: "Evening Brief",
      },
      greeting: {
        morning: "Good morning",
        midday: "Good afternoon",
        evening: "Good evening",
      },
      headlineSuffix: "Your market digest",
      summaryLine:
        "In focus today: {topics} — calmly clustered and deterministically prioritized.",
      summaryLineFallback:
        "Current business and finance headlines distilled into one calm overview.",
      window24h: "Last 24h",
      windowCurrentFeed: "Current feed",
      evaluatedStats: "{articles} articles · {sources} sources evaluated",
      scopeLabel: "Language scope",
      scopeSubscribed: "Subscribed",
      sentimentPulseTitle: "Market Sentiment Pulse",
      sentimentBarAria:
        "Sentiment distribution: {positive}% positive, {neutral}% neutral, {negative}% negative",
      sentimentIndexLabel: "Avg score",
      moodPositive: "Constructive",
      moodNeutral: "Balanced",
      moodNegative: "Cautious",
      topEventsEyebrow: "Today's focus",
      topEventsTitle: "Top events today",
      topEventsHint:
        "Deterministically prioritized by topic, recency, and multi-source coverage — no external AI calls.",
      topicsCountBadge: "{count} topics",
      sourcesCountBadge: "{count} sources",
      relatedCoverageTitle: "Related coverage",
      openOriginalSource: "Original source",
      readEditorial: "Read breakdown",
      sectorPulseEyebrow: "Topic radar",
      sectorPulseTitle: "Sector Pulse",
      sectorPulseHint: "Select a tile to jump directly into the filtered feed.",
      sectorArticleCount: "{count} articles",
      sectorOpenAria: "Open {topic} in feed ({count} articles)",
      emptyBriefing:
        "No articles are currently available for the selected language scope.",
      showAllLanguages: "Show all languages",
      player: {
        eyebrow: "Aurevial Audio",
        title: "Your daily market brief in audio",
        hostTitle: "Audio Briefing",
        statusOnAir: "ON AIR",
        statusReady: "Ready",
        playAria: "Play daily briefing",
        pauseAria: "Pause daily briefing",
        muteAria: "Mute audio",
        unmuteAria: "Unmute audio",
        speedAria: "Toggle playback speed ({rate}x)",
        languageGroupAria: "Audio briefing language",
        progressAria: "Playback progress",
        captionsShowAria: "Show live captions",
        captionsHideAria: "Hide live captions",
        dateLabel: "Edition · {date}",
        generatedAtLabel: "As of {time}",
        loadingLabel: "Loading audio briefing …",
        audioLoadError: "Audio could not be loaded (error code {code}).",
        unavailableTitle: "No audio briefing available yet",
        unavailableBody:
          "No briefing file is available for {lang} yet. Try another language or check back shortly.",
        retryButton: "Try again",
        webglFallback: "3D preview in fallback mode",
        canvasAria:
          "Minimalist 3D panda moderator in a suit for the Aurevial Daily Brief",
      },
    },
    guestBanner:
      "Sign in to subscribe to topics and save your feed permanently. You can still filter freely by language and topic in the “Discover / All” tab.",
    guestSignIn: "Sign in",
    guestPillCta: "Unlock For You",
    topStoryBadge: "Top Story",
    yourSubscriptions: "Your subscriptions:",
    languageFilterLabel: "Language:",
    topicFilterLabel: "Topic:",
    allTopics: "All topics",
    emptyFiltered: "No matching articles were found for the current selection.",
    resetFilters: "Reset filters",
    filteredArticlesCount: "{count} matches",
    scopedFilterAria: "Quick filters for your subscriptions",
    editSubscriptionsAria: "Edit saved news subscriptions",
    viewAllNews: "View all news",
    readArticle: "Read article",
    readShort: "Read →",
    languageBadgeAria: "Language: {lang}",
    languageNames: {
      de: "German",
      en: "English",
      ru: "Russian",
    },
    topics: {
      macro: {
        label: "Macroeconomics",
        description: "Rates, ECB/Fed, inflation, bonds & economic data",
      },
      equities: {
        label: "Equities & Earnings",
        description: "Quarterly results, guidance, dividends & ratings",
      },
      tech_ai: {
        label: "Tech & AI",
        description: "Semiconductors, cloud, software, AI chips & Big Tech",
      },
      crypto: {
        label: "Crypto",
        description: "Bitcoin, Ethereum, stablecoins & regulation",
      },
      energy_commodities: {
        label: "Energy & Commodities",
        description: "Oil, gas, gold, metals & energy transition",
      },
      dach_eu: {
        label: "DACH & Europe",
        description: "DAX, MDAX, EURO STOXX & European economy",
      },
      us_markets: {
        label: "US Markets",
        description: "S&P 500, NASDAQ, Dow Jones & Wall Street",
      },
      geopolitics: {
        label: "Geopolitics",
        description: "Tariffs, sanctions, elections & trade policy",
      },
    },
    categories: {
      markets: "Markets",
      companies: "Companies",
      politics: "Politics & Economy",
    },
    drawer: {
      title: "Customize feed",
      subtitle:
        "Pick your languages and topics for your personalized “For you” feed.",
      closeAria: "Close dialog",
      languagesHeading: "Languages",
      minOneLanguage: "At least 1 active",
      topicsHeading: "Topics ({selected}/{total})",
      selectAll: "Select all",
      resetDefault: "Default",
      errorMinLanguage: "Please select at least one language.",
      errorMinTopic:
        "Please select at least one topic for your “For you” feed.",
      saveButton: "Save preferences",
      savedMessage: "Your news preferences have been saved.",
      saveFailedMessage:
        "Saving to Supabase failed. Please check your connection and confirm the user_news_preferences table exists.",
      loadFailedMessage:
        "Could not load your news preferences. Showing default subscriptions.",
      loginRequiredSave:
        "Please sign in to save your news subscriptions permanently.",
    },
    detail: {
      backToHub: "Back to News Hub",
      readingTime: "{minutes} min read",
      sentimentPrefix: "Sentiment",
      atAGlance: "At a glance",
      sourcePrefix: "Source",
      openOriginal: "Open original article",
      moreNews: "More news",
      editorial: {
        sentimentTone: {
          positive: "positive",
          neutral: "neutral / wait-and-see",
          negative: "negative",
        },
        takeawayMeta: "Language: {lang} · Topics: {topics} · Source: {source}.",
        takeawaySentiment: "Automated sentiment: {score}/100 ({tone}).",
        takeawayTickers: "Directly linked symbols: {tickers}.",
        takeawayMacroFocus:
          "Focus is on the broader market backdrop and macro trends.",
        sectionContextHeading: "Context",
        sectionContextBody:
          "This article from {source} is categorized under “{category}”. {summary}",
        sectionWhyHeading: "Why this matters for the market",
        sectionWhyByCategory: {
          markets:
            "Moves across major benchmark indices, bond yields, or broad sector trends often shift institutional risk appetite. During such sessions, single-stock price swings tend to correlate closely with the overall market.",
          companies:
            "Corporate updates on quarterly earnings, guidance, product launches, or analyst revisions drive near-term valuations for individual stocks and frequently offer clues about sector-wide margins, demand, and capex cycles.",
          politics:
            "Monetary policy, rate decisions, fiscal programs, trade tariffs, and geopolitical tensions alter discount rates and profit margins across borders. Rate-sensitive growth stocks, exporters, commodities, and FX markets are especially responsive to new developments.",
        },
        sectionAffectedHeading: "Affected Stocks & Sectors",
        sectionAffectedWithTickers:
          "Directly linked to this report are the following symbols: {tickers}. Click any ticker badge to open its live price analysis, analyst target range, and full score breakdown.",
        sectionAffectedMacro:
          "This story primarily affects the broader market, currencies, or macroeconomic conditions and therefore transmits indirectly via indices such as DAX, S&P 500, or NASDAQ Composite.",
        sectionSentimentHeading: "Sentiment Assessment",
        sectionSentimentWithKeywords:
          "The automated keyword heuristic scores this headline at {score}/100 ({tone}), driven in part by the signal terms {keywords}. Note: Sentiment is computed solely from the headline and summary and does not replace reading the original source.",
        sectionSentimentNoKeywords:
          "The automated keyword heuristic rates the tone of this report at {score}/100 ({tone}), as no strongly polarizing keywords were detected in the headline. Please refer to the original article for full context.",
      },
    },
  },
  recommendations: {
    title: "Top Picks",
    subtitle:
      "Watchlist ranked by total score (0–100): 45% analysts · 30% news sentiment · 25% momentum.",
    filterAria: "Signal filter",
    filterAll: "All",
    filterWatchlist: "My Watchlist",
    watchlistBanner:
      "Shows saved tickers from the default universe. Custom symbols outside this list appear in your full personal watchlist.",
    toFullWatchlist: "Open full watchlist →",
    emptyWatchlist:
      "You haven't saved any stocks from this overview to your watchlist yet.",
    emptySignal: "No stocks currently match the “{filter}” filter.",
    showAll: "Show all stocks",
    openWatchlist: "Open watchlist",
    colWatch: "Save",
    colStock: "Stock",
    colPrice: "Price",
    colScore: "Score",
    colSignal: "Signal",
    colUpside: "Upside (avg)",
    colMomentum: "30D Momentum",
    colReason: "Rationale",
    redistributed: "Weights partially redistributed",
    mobilePrice: "Price",
    mobileUpside: "Upside",
    mobile30d: "30D",
    quickPreview: {
      openAria: "Open quick preview for {ticker}",
      closeAria: "Close quick preview",
      rationaleHeading: "Signal rationale",
      dayChange: "Daily change",
      openFullAnalysis: "Open full analysis",
    },
  },
  stock: {
    searchPageTitle: "Ticker Search & Deep Analysis",
    searchPageIntroBefore:
      "Enter any Yahoo Finance symbol to load price history (",
    searchPageIntroMiddle:
      "), analyst target range, rating distribution, news sentiment, and full score breakdown. For XETRA listings use the suffix",
    searchPageIntroAfter: "(e.g.",
    usBlueChips: "US Blue Chips",
    deBlueChips: "DAX / Germany (.DE)",
    searchPlaceholder: "Enter symbol or name (e.g. AAPL, NVDA, SAP.DE)",
    searchAria: "Search stock symbol or company name",
    analyzeButton: "Analyze",
    quickPick: "Quick pick:",
    invalidTicker: "Invalid ticker symbol.",
    listedSecurity: "Publicly traded security",
    lastUpdateCurrency: "Last update: {time} · Currency: {currency}",
    marketCap: "Market cap",
    peForward: "P/E / Forward",
    week52Range: "52W Range",
    return30d: "30D Return",
    distanceSma50: "vs. SMA-50",
    volume: "Volume",
    newsTitle: "News for {ticker}",
    newsEmpty: "No recent headlines found for {ticker}.",
    chartTitle: "Price History",
    chartClose: "Close",
    chartRangeAria: "Chart range",
    chartNotEnoughData:
      "Not enough historical price data available for this range.",
    tooltipClose: "Close",
    tooltipDayRange: "Day range",
    targetsTitle: "Analyst Targets & Ratings",
    analystsCount: "{count} analysts",
    avgTarget: "Average price target",
    targetLow: "Low",
    targetCurrentAvg: "Current / Avg",
    targetHigh: "High",
    noTargets:
      "Analyst price targets are currently unavailable for this ticker. The scoring model reweights the available factors accordingly.",
    ratingDistribution: "Rating distribution",
    consensusPrefix: "Consensus",
    noRatings: "No detailed analyst rating breakdown available.",
    scoreBreakdownTitle: "Score Breakdown",
    dataCoverage: "Data coverage: {pct}%",
    redistributedHint:
      "Some data sources were missing for this ticker. Weights were automatically redistributed proportionally across available components.",
    effectiveWeight: "eff. {eff}% (base {base}%)",
    notAvailableWeight: "n/a (base {base}%)",
    tabs: {
      aria: "Stock analysis sections",
      overview: "Overview",
      analysts: "Analysts",
      news: "News",
    },
    scoreAria: "Score {score} out of 100",
  },
  watchlist: {
    title: "Personal Watchlist",
    subtitle:
      "Track your favorite stocks with live quotes, market status, scores, and currency.",
    syncedSupabase: "Synced via Supabase",
    storedLocally: "Stored locally · Sign in",
    refreshPrices: "Refresh quotes",
    migratedOne:
      "1 locally saved ticker was automatically migrated to your Supabase account.",
    migratedMany:
      "{count} locally saved tickers were automatically migrated to your Supabase account.",
    addPlaceholder: "Add ticker (e.g. AAPL, SAP.DE, NVDA)",
    addButton: "Add",
    emptyTitle: "Your watchlist is empty",
    emptyBody:
      "Star stocks in Top Picks, the Market Report, or any detail page — or get started with one of the examples below.",
    loadingMeta: "Loading metadata …",
    unavailable: "Live data temporarily unavailable.",
    loadingQuote: "Loading quote & score …",
    openDetails: "Open details",
    toggleAddAria: "Add {ticker} to watchlist",
    toggleRemoveAria: "Remove {ticker} from watchlist",
    toggleSavedTitle: "Saved — click to remove",
    toggleSaveTitle: "Save",
    saved: "Saved",
    save: "Save",
    invalidTickerError: "Invalid ticker symbol (e.g. AAPL or SAP.DE).",
    migrateError:
      "Local favorites could not be fully synced. They remain saved in your browser.",
    loadError: "Your watchlist could not be loaded from Supabase right now.",
    saveError: "Could not save {ticker} to your watchlist.",
    removeError: "Could not remove {ticker}.",
  },
  auth: {
    eyebrow: "Account & Watchlist",
    loginTitle: "Sign in",
    signupTitle: "Create account",
    subtitle:
      "Sync your favorites and preferences securely across all devices.",
    notConfiguredBefore: "Supabase is not configured in this environment yet (",
    notConfiguredLink: "You can still use the guest watchlist",
    notConfiguredAfter: "locally in your browser.",
    tablistAria: "Sign in or register",
    tabLogin: "Sign in",
    tabSignup: "Register",
    displayNameLabel: "Display name",
    optional: "(optional)",
    displayNamePlaceholder: "e.g. Alex",
    emailLabel: "Email address",
    emailPlaceholder: "name@example.com",
    emailValid: "Email format looks valid.",
    emailInvalid: "Please enter a valid email address.",
    emailInvalidBlur: "Please check the format of your email address.",
    passwordLabel: "Password",
    passwordPlaceholderSignup: "At least 8 characters",
    showPasswordAria: "Show password",
    hidePasswordAria: "Hide password",
    passwordStrengthLabel: "Password strength",
    strengthEmpty: "not entered yet",
    strengthWeak: "Weak",
    strengthMedium: "Medium",
    strengthStrong: "Strong",
    checkMinLength: "At least 8 characters",
    checkUpperLower: "Uppercase and lowercase letter",
    checkNumber: "At least one number",
    confirmPasswordLabel: "Confirm password",
    showConfirmAria: "Show confirmation",
    hideConfirmAria: "Hide confirmation",
    confirmMatch: "Passwords match.",
    confirmMismatch: "Passwords do not match yet.",
    submitLoading: "Please wait …",
    submitLogin: "Sign in",
    submitSignup: "Create account",
    securityNoteBefore:
      "Authentication is handled exclusively and securely via",
    securityNoteAfter: ". No passwords are stored in Aurevial tables.",
    signedInBadge: "Signed in via Supabase Auth",
    defaultAccountName: "Aurevial Account",
    watchlistLabel: "Watchlist",
    tickerCount: "{count} tickers",
    syncLabel: "Sync status",
    syncCloudActive: "Cloud active",
    syncLocal: "Local",
    goToWatchlist: "Open Watchlist",
    errorMissingFields: "Please enter both email address and password.",
    errorInvalidEmailSubmit:
      "Please enter a valid email address, e.g. name@example.com.",
    errorPasswordCriteria: "Please satisfy all password requirements first.",
    errorPasswordMismatch: "Passwords do not match.",
    errorSupabaseUnreachable:
      "Could not connect to Supabase. Please check your connection and try again.",
    successLogin: "Signed in successfully.",
    successSignupConfirm:
      "Account created! Please confirm your email address via the link we sent, then sign in.",
    successSignupDone: "Account created and signed in successfully.",
    errors: {
      notConfigured: "Supabase is currently not configured.",
      invalidCredentials: "Email or password is incorrect.",
      emailNotConfirmed:
        "Please confirm your email address via the sent link first.",
      alreadyRegistered: "An account with this email address already exists.",
      passwordMin: "Password must be at least 6 characters long.",
      rateLimit: "Too many requests. Please wait a moment and try again.",
      network:
        "Supabase is currently unreachable. Please check your connection and try again.",
      fallback: "Sign in or registration failed. Please check your input.",
    },
  },
  legal: {
    eyebrow: "Legal",
    germanPrevailsNote:
      "In the event of discrepancies, the German version shall prevail.",
    imprint: {
      title: "Legal Notice",
      subtitle:
        "Information regarding the private and non-commercial nature of this project.",
      projectHeading: "Project Description",
      projectParagraph1:
        "Aurevial is a purely private, non-commercial hobby project created for personal use and a closed circle of friends. No goods or services are offered, no advertising is displayed, and there is no commercial intent.",
      projectParagraph2:
        "Should this project ever be publicly promoted or used commercially in the future, full disclosures pursuant to § 5 DDG and § 18(2) MStV will be provided here.",
      contactHeading: "Contact",
      contactBeforeEmail:
        "For questions or notices, you can reach the project at:",
      disclaimerHeading: "Disclaimer & Privacy",
      disclaimerParagraph1:
        "All market data, analyses, news summaries, and automated signals provided on Aurevial are strictly for informational and educational purposes and do not constitute investment, financial, or legal advice.",
      privacyBefore:
        "For details on how personal data is processed, please refer to the",
      privacyLink: "Privacy Policy",
      privacyAfter: ".",
    },
    privacy: {
      title: "Privacy Policy",
      subtitleBefore:
        "A concise overview of what data is processed when you visit Aurevial. For the responsible contact, see the",
      subtitleImprintLink: "Legal Notice",
      subtitleAfter: ".",
      hostingHeading: "1. Hosting (Vercel & Render)",
      hostingPart1: "The frontend is hosted by",
      hostingPart2: " and the REST API by",
      hostingPart3:
        " When accessing the website, technically necessary server logs (e.g., IP address, timestamp, requested route) are processed to ensure delivery, operational security, and rate limiting (Art. 6(1)(f) GDPR).",
      accountHeading:
        "2. Optional Account & Watchlist (Supabase Auth & Database)",
      accountPart1:
        "Aurevial can be used completely without registration. If you optionally create an account, your email address, encrypted credentials (handled exclusively via",
      accountPart2:
        "), optional display name, appearance and language preferences (",
      accountPart3: "), and your saved watchlist tickers (",
      accountPart4:
        ") are stored in a Supabase PostgreSQL database (Art. 6(1)(b) GDPR). Access is strictly restricted to your own account via Row Level Security (RLS).",
      storageHeading: "3. Local Storage (localStorage) & No Tracking Cookies",
      storagePart1: "Aurevial uses",
      storageNoCookiesStrong: "no tracking, analytics, or marketing cookies",
      storagePart2: ". Local browser storage (",
      storagePart3:
        ") is used solely to save your chosen theme (System/Light/Dark), language preference, and—when signed out—your local guest watchlist. Upon signing in, your local guest watchlist can be migrated once to your Supabase account and cleared locally afterward.",
      externalHeading: "4. External Market Data & News Links",
      externalBody:
        "Market quotes, analyst targets, and headlines are fetched server-side via the backend from public market data providers (Yahoo Finance and optionally Finnhub). External news images and outbound article links connect directly to the respective publishers, who apply their own privacy policies.",
      rightsHeading: "5. Your Rights",
      rightsTextBefore:
        "Under the GDPR, you have the right of access, rectification, erasure, restriction of processing, and data portability. To delete an optional account or submit any other inquiry, please contact the address listed in the",
      rightsImprintLink: "Legal Notice",
      rightsTextAfter: ".",
    },
  },
};
