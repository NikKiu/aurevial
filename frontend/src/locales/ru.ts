import type { TranslationDictionary } from "./types";

export const ru: TranslationDictionary = {
  common: {
    refresh: "Обновить",
    updatedAt: "Обновлено",
    asOf: "По сост. на",
    close: "Закрыть",
    cancel: "Отмена",
    save: "Сохранить",
    edit: "Изменить",
    open: "Открыть",
    ok: "ОК",
    retry: "Повторить",
    backToHome: "На главную",
    backToMarket: "К обзору рынка",
    backToNews: "К новостям",
    all: "Все",
    preview: "Превью",
    live: "Онлайн",
    notAvailable: "н/д",
    unknownError: "Неизвестная ошибка.",
    loading: "Загрузка …",
    currency: "Валюта",
    or: "или",
    readMore: "Читать далее",
  },
  nav: {
    homeAria: "Главная Aurevial",
    mainAria: "Основная навигация",
    mobileAria: "Мобильная навигация",
    market: "Обзор рынка",
    news: "Новости",
    briefing: "Брифинг",
    recommendations: "Сигналы",
    watchlist: "Избранное",
    stockSearch: "Поиск",
    searchPlaceholder: "Тикер / акция …",
    searchPlaceholderMobile: "Название или тикер (Zeiss, AAPL)",
    searchAria: "Поиск компании или тикера",
    searchError: "Неверный символ (1–15 симв.).",
    account: "Аккаунт",
    signIn: "Войти",
    signInOrRegister: "Войти / Регистрация",
    signOut: "Выйти",
    openMenuAria: "Открыть меню",
    languageLabel: "Язык",
  },
  search: {
    searching: "Поиск …",
    noResults: "Подходящих результатов не найдено.",
    noMatchError: "Не найдено подходящей компании или тикера.",
    clearAria: "Очистить поиск",
    resultsAria: "Результаты поиска",
  },
  theme: {
    groupAria: "Выбор цветовой темы",
    designPrefix: "Тема",
    system: "Система",
    light: "Светлая",
    dark: "Тёмная",
  },
  language: {
    selectLabel: "Выбрать язык",
    names: {
      de: "Deutsch",
      en: "English",
      ru: "Русский",
    },
  },
  footer: {
    disclaimerTitle: "Уведомление и отказ от ответственности:",
    disclaimerBody:
      "Все данные, аналитические обзоры, сводки новостей и автоматически рассчитываемые сигналы или рекомендации на Aurevial предназначены исключительно для информационных и образовательных целей. Они не являются инвестиционной, финансовой или юридической консультацией и не содержат призыва к покупке или продаже ценных бумаг. Ответственность за точность, полноту, актуальность или доступность данных, а также за возможные финансовые убытки не несётся. Гарантии не предоставляются.",
    legalNavAria: "Правовая информация",
    imprint: "Импрессум",
    privacy: "Конфиденциальность",
    sources: "Источники: Yahoo Finance / Finnhub / RSS",
  },
  marketStatus: {
    open: "Рынок открыт",
    closed: "Закрыт",
    tradingHoursPlaceholder: "Торги",
    defaultHoursHint: "Обычные часы работы биржи",
    venueEu: "Xetra / ЕС",
    venueUs: "Биржа США",
    hoursHintEu: "Xetra · Пн–Пт 09:00–17:30 CET/CEST",
    hoursHintUs: "NYSE / NASDAQ · Пн–Пт 09:30–16:00 ET",
  },
  sentiment: {
    positive: "Позитивно",
    neutral: "Нейтрально",
    negative: "Негативно",
    risk: "Риск",
  },
  signals: {
    strongBuy: "Активно покупать",
    watch: "Наблюдать",
    hold: "Держать",
    avoid: "Избегать",
  },
  ratings: {
    strong_buy: "Активно покупать",
    buy: "Покупать",
    outperform: "Лучше рынка",
    hold: "Держать",
    underperform: "Хуже рынка",
    sell: "Продавать",
    strong_sell: "Активно продавать",
  },
  feedback: {
    notFoundWithTicker: "Тикер «{ticker}» не найден",
    notFoundGeneric: "Запись не найдена",
    rateLimited: "Превышен лимит запросов",
    badRequest: "Неверный символ или формат запроса",
    sleeping: "Аналитический сервер запускается или недоступен",
    genericError: "Не удалось загрузить данные",
    coldStartHint:
      "Примечание: на бесплатных облачных тарифах (например, Render) сервер засыпает при простое. Холодный старт обычно занимает 20–50 секунд.",
    deSuffixHintBefore:
      "Для немецких акций используйте тикер Yahoo Finance с суффиксом биржи",
    deSuffixHintMiddle: "(например,",
    deSuffixHintAfter: ").",
    backendWakeupHint:
      "Сервер обрабатывает рыночные данные или выходит из спящего режима. Пожалуйста, подождите …",
    messages: {
      not_found: "Запрошенный тикер не найден.",
      not_found_article: "Запрошенная новостная статья не найдена.",
      rate_limited:
        "Слишком много запросов за короткое время. Подождите немного и повторите попытку.",
      bad_request: "Некорректные параметры запроса.",
      backend_waking:
        "Аналитический сервер сейчас запускается или временно недоступен.",
      server_error:
        "Произошла непредвиденная ошибка сервера при загрузке рыночных данных.",
      timeout:
        "Превышено время ожидания: аналитический сервер, вероятно, выходит из спящего режима. Повторите попытку через несколько секунд.",
      network:
        "Не удалось подключиться к аналитическому серверу. Проверьте соединение или подождите, пока сервер проснётся.",
      invalid_ticker: "Некорректный тикер.",
      invalid_ticker_empty:
        "Введите корректный тикер (например, AAPL или SAP.DE).",
      invalid_ticker_format:
        "Недопустимый символ. Разрешено 1–15 символов (A–Z, 0–9, ., -, ^, =) без '..'.",
      invalid_article_id: "Некорректный идентификатор статьи.",
      unknown: "Неизвестная ошибка.",
    },
  },
  landing: {
    heroAria: "Знакомство с Aurevial",
    eyebrow: "Aurevial · Акции · Рыночные данные · Тональность новостей",
    eyebrowMobile: "Aurevial · Акции · Новости",
    headlineLine1: "Читайте рынки ясно,",
    headlineLine2: "прежде чем начнётся шум.",
    headlineMobile: "Читайте рынки ясно, прежде чем начнётся шум.",
    subline:
      "Пять ключевых индексов, прозрачный скоринг 0–100, отобранная новостная повестка и синхронизируемый список избранного — в рамках единого интерактивного маршрута по данным.",
    sublineMobile:
      "Пять ключевых индексов, прозрачный скоринг 0–100, отобранные новости и синхронизируемый список избранного.",
    ctaMarket: "Открыть обзор рынка",
    ctaNews: "Перейти к новостям",
    chartPins: {
      news: "Новостной импульс",
      watchlist: "Синхр. портфеля",
    },
    indexPillAria: "Краткая сводка индексов",
    indexCardTitle: "Мировые индексы",
    indexCardLive: "Онлайн · на {time}",
    indexCardPreview: "Пример превью · TTL 15 мин",
    stationLabels: {
      s0: "00 · Старт",
      s1: "01 · Рынки",
      s2: "02 · Скоринг",
      s3: "03 · Новости",
      s4: "04 · Запуск",
    },
    stationAria: {
      s0: "К станции 0: Старт",
      s1: "К станции 1: Обзор рынков",
      s2: "К станции 2: Прозрачный скоринг",
      s3: "К станции 3: Новости и сентимент",
      s4: "К станции 4: Избранное и запуск",
    },
    hud: {
      navAria: "Навигация по разделам",
      progressLabel: "Прогресс прокрутки",
      chapterCodes: {
        market: "01 · РЫН",
        scoring: "02 · СКР",
        news: "03 · НОВ",
        watchlist: "04 · ИЗБ",
      },
    },
    s1Eyebrow: "Станция 01 · Обзор рынка в реальном времени",
    s1Title: "Пять индексов. Один спокойный горизонт.",
    s1Body:
      "DAX, S&P 500, NASDAQ, Dow Jones и EURO STOXX 50 — с указанием валюты (EUR / USD), статуса торгов и автоматической дневной сводкой.",
    s1BodyMobile:
      "DAX, S&P 500, NASDAQ, Dow Jones и EURO STOXX 50 — с валютой (EUR / USD) и текущим статусом торгов.",
    s2Eyebrow: "Станция 02 · Методика и прозрачность",
    s2Title: "Никакого «чёрного ящика». Три открытых фактора.",
    s2Body:
      "Каждый рейтинг от 0 до 100 складывается из целевых цен аналитиков, сентимента новостей и импульса цены. При отсутствии части данных веса перераспределяются пропорционально.",
    s2CardTitle: "Структура оценки (0–100 баллов)",
    s2Cta: "Все сигналы",
    s2RedistributeNote:
      "Недостающие данные автоматически перевзвешиваются до 100 %.",
    pillars: {
      analystLabel: "Потенциал и консенсус аналитиков",
      analystDetail: "Отклонение до средней цели и распределение Buy/Hold/Sell",
      sentimentLabel: "Тональность новостей",
      sentimentDetail: "Автоматический анализ свежих заголовков на DE/EN/RU",
      momentumLabel: "Импульс цены",
      momentumDetail:
        "Доходность за 30 дней и отклонение от скользящей средней",
    },
    signalMeanings: {
      strongBuy: "Сильный потенциал",
      watch: "Наблюдать",
      hold: "Держать / Нейтрально",
      avoid: "Избегать / Осторожно",
    },
    s3Eyebrow: "Станция 03 · Редакционный центр новостей",
    s3Title: "Заголовки по значимости, а не по громкости.",
    s3Body:
      "Рынки, компании и макроэкономика — без дубликатов, с оценкой тональности и прямой привязкой к тикерам.",
    s3Cta: "Открыть новости",
    s3MacroLabel: "Макроновость",
    s3FallbackNews: {
      n1Title: "Спрос на чипы выводит выручку дата-центров на новый рекорд",
      n2Title:
        "ЕЦБ сигнализирует о спокойной ставке на фоне замедления инфляции",
      n3Title: "Логистика и пошлины давят на циклический промышленный сектор",
    },
    s4Eyebrow: "Станция 04 · Вершина и старт",
    s4Title: "Готовы к сегодняшней торговой сессии?",
    s4Body:
      "Откройте свежий обзор рынка, изучите прозрачные сигналы или синхронизируйте личный список через Supabase Auth и Row Level Security.",
    s4CtaMarket: "Открыть обзор рынка",
    s4CtaBriefing: "Дневной брифинг",
    s4CtaSignals: "Смотреть сигналы",
    s4ToWatchlist: "К избранному →",
    s4ToLogin: "Войти →",
    watchlistPreviewTitle: "Превью избранного",
    watchlistUserTitle: "Ваше избранное",
    watchlistSyncCloud: "Синхронизация через Supabase",
    watchlistSyncLocal: "Гостевой режим · локально",
    watchlistCustomName: "Пользовательский тикер",
    watchlistFooterAuth:
      "Тема оформления и избранное синхронизируются между устройствами.",
    watchlistFooterGuest:
      "При входе локальный список автоматически переносится в ваш аккаунт.",
    heroTerminal: {
      badge: "ТЕРМИНАЛ · ПРЕВЬЮ",
      benchmarkLabel: "Динамика индекса",
      indexTabsAria: "Выберите индекс для превью графика",
      chartAria: "Интерактивная история цены с перекрестием указателя",
      scoreLabel: "Скоринг",
      indicesLabel: "Индексы",
      newsLabel: "Языки новостей",
    },
    simulator: {
      eyebrow: "ИНТЕРАКТИВНАЯ МОДЕЛЬ",
      title: "Симулятор скоринга",
      hint: "Выберите пример или измените три значения.",
      examplesAria: "Выбрать пример акции",
      slidersAria: "Изменить компоненты оценки",
      scoreLabel: "Расчётный итоговый балл",
      formulaLabel: "Взвешенный расчёт",
      disclaimer:
        "Примерные значения, не актуальная оценка и не инвестиционная рекомендация.",
    },
    scoring: {
      formulaTitle: "Пример расчёта · Открытая формула",
      formulaSubtitle:
        "Взвешенная итоговая оценка из трёх независимых источников",
      exampleAnalyst: "Аналитики",
      exampleSentiment: "Сентимент",
      exampleMomentum: "Импульс",
      exampleResultLabel: "Итоговый балл",
      redistributionTitle:
        "Автоматическое перераспределение при нехватке данных",
      redistributionBody:
        "Если по бумаге отсутствует часть данных (например, целевые цены аналитиков), оставшиеся компоненты автоматически масштабируются до 100 % — оценка не искажается.",
      matrixTitle: "Матрица решений · Как формируется сигнал",
      matrixDescriptions: {
        strongBuy:
          "Сильный потенциал роста, позитивный новостной фон и устойчивый импульс.",
        watch:
          "Конструктивная картина — перспективные кандидаты для наблюдения или входа.",
        hold: "Сбалансированное соотношение риска и доходности, выжидательная позиция.",
        avoid:
          "Слабый импульс, негативный фон или отсутствие поддержки аналитиков.",
      },
      footnote:
        "Оценка на основе данных — не является индивидуальной инвестиционной рекомендацией.",
    },
    scrollCue: "Прокрутите для погружения",
    simulatedBadge: "Примерные данные",
    sampleBadge: "Пример",
    s4CreateAccount: "Создать аккаунт",
    s4SignIn: "Войти",
    s4ConvergenceSummary: "Рынки · Скоринг 0–100 · Новости · Избранное",
    s4BenchmarkLabel: "Основная кривая (пример)",
    s3CurveLinkLabel: "Точка на кривой",
    s3SampleSources: {
      n1: "Пример · Технологии",
      n2: "Пример · Макро",
      n3: "Пример · Индустрия",
    },
    webglFallbackNotice: "Упрощённый 3D-режим (WebGL недоступен)",
  },
  market: {
    title: "Обзор рынка",
    subtitle:
      "Мировые индексы, дневная сводка, лидеры роста/падения и новостной фон на одном экране.",
    indicesAria: "Основные индексы",
    lastPriceUpdate: "Последнее обновление котировок",
    moodPrefix: "Настроение",
    keyHighlights: "Ключевые тезисы",
    moversAria: "Лидеры движений",
    topGainers: "Лидеры роста",
    topLosers: "Лидеры падения",
    noMoversData: "Данные временно недоступны.",
    newsTitle: "Актуальные новости и сентимент",
    defaultNewsTitle: "Новости рынка",
    articlesCount: "{count} мат.",
    allNewsLink: "Все новости →",
    emptyNews: "Сейчас нет доступных новостей.",
    tickerAria: "Биржевая лента",
    report: {
      mood: {
        bullish: "Позитивное",
        neutral: "Выжидательное",
        bearish: "Под давлением",
      },
      headline: {
        bullish: "Конструктивный фон: ведущие индексы преимущественно в плюсе",
        neutral: "Смешанная динамика: рынки ищут чёткое направление",
        bearish:
          "Осторожность на биржах: давление на ключевые фондовые индексы",
      },
      summaryCore: "В центре внимания сегодня: {indices}.",
      summaryCoreLimited:
        "По ключевым фондовым индексам сейчас доступны ограниченные котировки.",
      summaryGainerAndLoser:
        "Среди отдельных бумаг лидирует {gainerName} ({gainerTicker}) с результатом {gainerPct}, тогда как сильнее всего снижается {loserName} ({loserTicker}) ({loserPct}).",
      summaryGainerOnly:
        "Среди отдельных бумаг лидирует {gainerName} ({gainerTicker}) с результатом {gainerPct}.",
      summaryLoserOnly:
        "Наибольшее снижение показывает {loserName} ({loserTicker}) ({loserPct}).",
      summaryNews:
        "Автоматическая оценка {count} заголовков показывает средний сентимент {avg}/100 ({pos} позитивных, {neu} нейтральных, {neg} негативных).",
      highlightBreadth:
        "Ширина рынка: {pos} из {total} отслеживаемых индексов в плюсе (в среднем {avg}).",
      highlightTopGainer: "Лидер роста: {name} ({ticker}) — {pct}.",
      highlightTopLoser: "Наибольшее падение: {name} ({ticker}) — {pct}.",
      highlightImpulse: "Значимая новость ({publisher}): «{title}».",
      highlightLimited:
        "Сейчас доступно ограниченное количество рыночных данных.",
      sectionIndicesHeading: "Ключевые индексы и ширина рынка",
      sectionIndicesContent:
        "По всем {count} отслеживаемым индексам среднее дневное изменение составляет {avg}. Относительную силу демонстрирует {bestName} ({bestPct}), а замыкает список {worstName} ({worstPct}).",
      sectionIndicesFallback:
        "Данные по индексам временно загружены не полностью. Попробуйте обновить позже.",
      sectionMoversHeading: "Лидеры движений в фокусе",
      sectionMoversGainers: "Среди лидеров роста в списке выделяются {items}.",
      sectionMoversLosers: "Давление продавцов заметнее всего в {items}.",
      sectionMoversFallback:
        "Заметных внутридневных движений в базовом списке пока не зафиксировано.",
      sectionNewsHeading: "Новостной фон и сентимент",
      sectionNewsContent:
        "Общая тональность новостей сегодня {tone} (средний балл {avg}/100). Из {count} проанализированных материалов {pos} оценены позитивно, {neu} — нейтрально и {neg} — негативно.",
      sectionNewsFallback:
        "Сейчас нет актуальных рыночных заголовков для оценки сентимента.",
      newsTone: {
        optimistic: "преимущественно оптимистичная",
        balanced: "в целом сбалансированная",
        cautious: "заметно осторожная",
      },
      warnings: {
        indices_unavailable: "Не удалось временно загрузить ведущие индексы.",
        movers_unavailable: "Данные по лидерам движений временно недоступны.",
        news_unavailable: "Не удалось загрузить актуальные рыночные заголовки.",
      },
    },
  },
  analysis: {
    componentNames: {
      analyst: "Прогноз и консенсус аналитиков",
      sentiment: "Новостной сентимент",
      momentum: "Ценовой импульс",
    },
    tone: {
      positive: "позитивный",
      mixed: "смешанный",
      negative: "негативный",
    },
    conjunctionAnd: "и",
    reasonAnalystUpside: "Прогноз аналитиков: {upside}",
    reasonAnalystConsensus: "Консенсус аналитиков: {score}/100",
    reasonNewsSentiment: "Новостной фон {tone} ({score}/100)",
    reasonMomentum30d: "Импульс 30д: {pct}",
    reasonMomentumScore: "Импульс: {score}/100",
    reasonRedistributed: "Веса перераспределены (без: {missing}).",
    reasonNoData:
      "Недостаточно данных для автоматической оценки (нейтральная база 50).",
    analystUnavailable: "Целевые цены и рейтинги аналитиков недоступны.",
    analystUpsideAndConsensus:
      "Потенциал {upside} до средней цели · {consensus}",
    analystUpsideOnly: "Потенциал {upside} (без распределения рейтингов)",
    analystConsensusOnly: "{consensus} (без целевой цены)",
    analystConsensusPrefix: "Консенсус: {rating}",
    analystConsensusFallback: "Консенсус аналитиков",
    analystBuyRatio: "{bullish}/{total} Buy/Strong Buy",
    sentimentUnavailable: "Нет свежих заголовков для оценки новостного фона.",
    sentimentBreakdown:
      "{count} заголовков: {pos} позитивных, {neu} нейтральных, {neg} негативных",
    momentumUnavailable:
      "Недостаточно исторических данных для расчёта импульса.",
    momentumBoth: "Доходность 30д: {ret} · к {smaLabel}: {smaDist}",
    momentumReturnOnly: "Доходность 30д: {ret}",
    momentumSmaOnly: "Отклонение от {smaLabel}: {smaDist}",
  },
  news: {
    title: "Центр новостей",
    subtitle:
      "Деловые и финансовые новости на трёх языках (DE, EN, RU) — модульные подписки, удаление дублей и оценка сентимента.",
    customizeFeed: "Настроить ленту",
    tabListAria: "Разделы новостей",
    tabForYou: "Для вас",
    tabDiscover: "Обзор / Все",
    tabBriefing: "Дневной брифинг",
    loadMoreButton: "Загрузить ещё (+{next} из {remaining})",
    loadMoreRemaining: "Загрузить ещё (+{remaining})",
    showingProgress: "Показано {shown} из {total} статей",
    allArticlesLoaded: "Все {total} статей загружены",
    sourcesStatus: "{sources} акт. источников · {count} статей в кэше",
    briefing: {
      eyebrow: {
        morning: "Утренний брифинг",
        midday: "Дневной брифинг",
        evening: "Вечерний брифинг",
      },
      greeting: {
        morning: "Доброе утро",
        midday: "Добрый день",
        evening: "Добрый вечер",
      },
      headlineSuffix: "Ваш обзор рынков",
      summaryLine:
        "В фокусе сегодня: {topics} — спокойно сгруппировано и детерминированно отобрано.",
      summaryLineFallback:
        "Актуальные деловые и финансовые новости в одной спокойной сводке.",
      window24h: "За последние 24 ч",
      windowCurrentFeed: "Текущая лента",
      evaluatedStats: "{articles} статей · {sources} источников учтено",
      scopeLabel: "Языки",
      scopeSubscribed: "Подписки",
      sentimentPulseTitle: "Пульс рыночных настроений",
      sentimentBarAria:
        "Распределение тона: {positive} % позитивно, {neutral} % нейтрально, {negative} % негативно",
      sentimentIndexLabel: "Ср. балл",
      moodPositive: "Позитивный",
      moodNeutral: "Сбалансированный",
      moodNegative: "Осторожный",
      topEventsEyebrow: "Фокус дня",
      topEventsTitle: "Главные события сегодня",
      topEventsHint:
        "Детерминированная приоритизация по темам, свежести и охвату источников — без внешних ИИ-запросов.",
      topicsCountBadge: "Тем: {count}",
      sourcesCountBadge: "Источников: {count}",
      relatedCoverageTitle: "Связанные публикации",
      openOriginalSource: "Первоисточник",
      readEditorial: "Читать разбор",
      sectorPulseEyebrow: "Радар тем",
      sectorPulseTitle: "Пульс секторов",
      sectorPulseHint:
        "Нажмите на плитку, чтобы сразу перейти к отфильтрованной ленте.",
      sectorArticleCount: "Статей: {count}",
      sectorOpenAria: "Открыть тему {topic} в ленте ({count} статей)",
      emptyBriefing:
        "Для выбранного языка сейчас нет статей для формирования брифинга.",
      showAllLanguages: "Показать все языки",
      player: {
        eyebrow: "Аудио Aurevial",
        title: "Ваш рыночный брифинг в аудио",
        hostTitle: "Аудио-брифинг",
        statusOnAir: "В ЭФИРЕ",
        statusReady: "Готов",
        playAria: "Воспроизвести брифинг",
        pauseAria: "Пауза",
        muteAria: "Выключить звук",
        unmuteAria: "Включить звук",
        speedAria: "Переключить скорость ({rate}x)",
        languageGroupAria: "Язык аудио-брифинга",
        progressAria: "Прогресс воспроизведения",
        captionsShowAria: "Показать субтитры",
        captionsHideAria: "Скрыть субтитры",
        dateLabel: "Выпуск · {date}",
        generatedAtLabel: "Обновлено: {time}",
        loadingLabel: "Загрузка аудио-брифинга …",
        audioLoadError: "Не удалось загрузить аудио (код ошибки {code}).",
        unavailableTitle: "Аудио-брифинг пока недоступен",
        unavailableBody:
          "Для языка {lang} файл брифинга пока не готов. Выберите другой язык или повторите попытку позже.",
        retryButton: "Повторить",
        webglFallback: "3D-превью в упрощённом режиме",
        canvasAria:
          "Минималистичный 3D-панда-ведущий в костюме для дневного брифинга Aurevial",
        staleEdition: "Выпуск от {time} – скоро новый",
        affectsWatchlist: "Касается: {tickers}",
        watchlistJumpsAria: "Сегменты по вашему списку наблюдения",
        watchlistJumpAria: "Перейти к сегменту: {headline}",
      },
    },
    guestBanner:
      "Войдите, чтобы подписываться на темы и сохранять ленту навсегда. Во вкладке «Обзор / Все» фильтры по языкам и темам доступны без входа.",
    guestSignIn: "Войти",
    guestPillCta: "Открыть «Для вас»",
    topStoryBadge: "Главное",
    yourSubscriptions: "Ваши подписки:",
    languageFilterLabel: "Язык:",
    topicFilterLabel: "Тема:",
    allTopics: "Все темы",
    emptyFiltered:
      "По выбранным параметрам сейчас не найдено подходящих статей.",
    resetFilters: "Сбросить фильтры",
    filteredArticlesCount: "Найдено: {count}",
    scopedFilterAria: "Быстрые фильтры по вашим подпискам",
    editSubscriptionsAria: "Изменить сохранённые подписки",
    viewAllNews: "Показать все новости",
    readArticle: "Читать статью",
    readShort: "Читать →",
    languageBadgeAria: "Язык: {lang}",
    languageNames: {
      de: "Немецкий",
      en: "Английский",
      ru: "Русский",
    },
    topics: {
      macro: {
        label: "Макроэкономика",
        description: "Ставки, ЕЦБ/ФРС, инфляция, облигации и ВВП",
      },
      equities: {
        label: "Акции и отчёты",
        description: "Квартальные отчёты, прогнозы, дивиденды и рейтинги",
      },
      tech_ai: {
        label: "Технологии и ИИ",
        description: "Полупроводники, облака, софт, ИИ-чипы и Big Tech",
      },
      crypto: {
        label: "Криптовалюты",
        description: "Биткоин, эфириум, стейблкоины и регулирование",
      },
      energy_commodities: {
        label: "Энергетика и сырьё",
        description: "Нефть, газ, золото, металлы и энергопереход",
      },
      dach_eu: {
        label: "DACH и Европа",
        description: "DAX, MDAX, EURO STOXX и экономика Европы",
      },
      us_markets: {
        label: "Рынки США",
        description: "S&P 500, NASDAQ, Dow Jones и Уолл-стрит",
      },
      geopolitics: {
        label: "Геополитика",
        description: "Пошлины, санкции, выборы и торговая политика",
      },
    },
    categories: {
      markets: "Рынки",
      companies: "Компании",
      politics: "Политика и экономика",
    },
    drawer: {
      title: "Настроить ленту",
      subtitle: "Выберите языки и темы для персональной ленты «Для вас».",
      closeAria: "Закрыть окно",
      languagesHeading: "Языки",
      minOneLanguage: "Минимум 1",
      topicsHeading: "Темы ({selected}/{total})",
      selectAll: "Выбрать все",
      resetDefault: "По умолчанию",
      errorMinLanguage: "Выберите хотя бы один язык.",
      errorMinTopic: "Выберите хотя бы одну тему для ленты «Для вас».",
      saveButton: "Сохранить выбор",
      savedMessage: "Ваши настройки новостей сохранены.",
      saveFailedMessage:
        "Не удалось сохранить в Supabase. Проверьте соединение и наличие таблицы user_news_preferences.",
      loadFailedMessage:
        "Не удалось загрузить настройки новостей. Показаны подписки по умолчанию.",
      loginRequiredSave:
        "Войдите в аккаунт, чтобы сохранять подписки на новости.",
    },
    detail: {
      backToHub: "Назад к новостям",
      readingTime: "{minutes} мин чтения",
      sentimentPrefix: "Сентимент",
      atAGlance: "Коротко о главном",
      sourcePrefix: "Источник",
      openOriginal: "Открыть оригинал",
      moreNews: "Другие новости",
      editorial: {
        sentimentTone: {
          positive: "позитивный",
          neutral: "нейтральный / выжидательный",
          negative: "негативный",
        },
        takeawayMeta: "Язык: {lang} · Темы: {topics} · Источник: {source}.",
        takeawaySentiment: "Автоматический сентимент: {score}/100 ({tone}).",
        takeawayTickers: "Связанные тикеры: {tickers}.",
        takeawayMacroFocus:
          "Фокус на общем рыночном фоне и макроэкономических трендах.",
        sectionContextHeading: "Контекст",
        sectionContextBody:
          "Материал от {source} отнесён к разделу «{category}». {summary}",
        sectionWhyHeading: "Почему это важно для рынка",
        sectionWhyByCategory: {
          markets:
            "Движения ключевых индексов, доходностей облигаций и широких секторов часто меняют аппетит институциональных инвесторов к риску. В такие периоды колебания отдельных акций сильно коррелируют с рынком в целом.",
          companies:
            "Корпоративные новости о квартальных отчётах, прогнозах, запусках продуктов и пересмотре рейтингов напрямую влияют на оценку отдельных бумаг и задают ориентиры для всей отрасли — по марже, спросу и капитальным затратам.",
          politics:
            "Денежно-кредитная политика, решения по ставкам, фискальные меры, пошлины и геополитические события меняют ставки дисконтирования и рентабельность компаний по всему миру. Наиболее чувствительны к ним акции роста, экспортёры, сырьевой и валютный рынки.",
        },
        sectionAffectedHeading: "Затронутые акции и сектора",
        sectionAffectedWithTickers:
          "С этой новостью напрямую связаны следующие тикеры: {tickers}. Нажмите на любой бейдж, чтобы открыть график, диапазон целевых цен аналитиков и подробный скоринг.",
        sectionAffectedMacro:
          "Эта новость прежде всего затрагивает рынок в целом, валюты и макроэкономические условия и поэтому отражается косвенно через индексы DAX, S&P 500 и NASDAQ Composite.",
        sectionSentimentHeading: "Оценка сентимента",
        sectionSentimentWithKeywords:
          "Автоматический анализ ключевых слов оценивает заголовок в {score}/100 ({tone}) на основе сигнальных терминов: {keywords}. Примечание: оценка основана только на заголовке и кратком тексте и не заменяет чтение оригинала.",
        sectionSentimentNoKeywords:
          "Автоматический анализ оценивает тон сообщения в {score}/100 ({tone}), так как ярко выраженные поляризующие слова в заголовке не обнаружены. Для полной картины рекомендуем обратиться к первоисточнику.",
      },
    },
  },
  recommendations: {
    title: "Торговые сигналы",
    subtitle:
      "Компании, отсортированные по скорингу (0–100): 45 % аналитики · 30 % новости · 25 % импульс.",
    filterAria: "Фильтр по сигналам",
    filterAll: "Все",
    filterWatchlist: "Моё избранное",
    watchlistBanner:
      "Показаны сохранённые тикеры из базовой выборки. Остальные добавленные бумаги доступны в полном списке избранного.",
    toFullWatchlist: "Перейти в избранное →",
    emptyWatchlist:
      "В вашем избранном пока нет ни одной бумаги из этого списка.",
    emptySignal: "По фильтру «{filter}» сейчас нет подходящих акций.",
    showAll: "Показать все",
    openWatchlist: "Открыть избранное",
    colWatch: "В избр.",
    colStock: "Акция",
    colPrice: "Цена",
    colScore: "Скоринг",
    colSignal: "Сигнал",
    colUpside: "Потенциал (Ø)",
    colMomentum: "Импульс 30д",
    colReason: "Обоснование",
    redistributed: "Веса частично перераспределены",
    mobilePrice: "Цена",
    mobileUpside: "Потенциал",
    mobile30d: "30д",
    quickPreview: {
      openAria: "Открыть быстрый просмотр {ticker}",
      closeAria: "Закрыть предпросмотр",
      rationaleHeading: "Обоснование сигнала",
      dayChange: "За день",
      openFullAnalysis: "Открыть полный анализ",
    },
  },
  stock: {
    searchPageTitle: "Поиск тикера и анализ",
    searchPageIntroBefore:
      "Введите любой символ Yahoo Finance для загрузки графика (",
    searchPageIntroMiddle:
      "), целевых цен аналитиков, распределения рейтингов, сентимента и подробного скоринга. Для акций XETRA добавьте суффикс",
    searchPageIntroAfter: "(например,",
    usBlueChips: "Лидеры США",
    deBlueChips: "DAX / Германия (.DE)",
    searchPlaceholder: "Тикер или название (напр. AAPL, NVDA, SAP.DE)",
    searchAria: "Поиск тикера или компании",
    analyzeButton: "Анализировать",
    quickPick: "Быстрый выбор:",
    invalidTicker: "Неверный тикер.",
    listedSecurity: "Биржевая ценная бумага",
    lastUpdateCurrency: "Обновлено: {time} · Валюта: {currency}",
    marketCap: "Капитализация",
    peForward: "P/E / Forward",
    week52Range: "Диапазон 52 нед.",
    return30d: "Доходность 30д",
    distanceSma50: "От SMA-50",
    volume: "Объём",
    newsTitle: "Новости по {ticker}",
    newsEmpty: "Для {ticker} сейчас не найдено свежих заголовков.",
    chartTitle: "График цены",
    chartClose: "Закрытие",
    chartRangeAria: "Период графика",
    chartNotEnoughData: "Недостаточно исторических данных за выбранный период.",
    tooltipClose: "Закрытие",
    tooltipDayRange: "Диапазон дня",
    targetsTitle: "Цели и рейтинги аналитиков",
    analystsCount: "{count} аналитиков",
    avgTarget: "Средняя целевая цена",
    targetLow: "Мин.",
    targetCurrentAvg: "Тек. / Сред.",
    targetHigh: "Макс.",
    noTargets:
      "Целевые цены аналитиков для этого тикера сейчас недоступны. Модель скоринга автоматически усиливает вес доступных факторов.",
    ratingDistribution: "Распределение рейтингов",
    consensusPrefix: "Консенсус",
    noRatings: "Подробное распределение рейтингов аналитиков отсутствует.",
    scoreBreakdownTitle: "Структура скоринга",
    dataCoverage: "Полнота данных: {pct} %",
    redistributedHint:
      "Часть источников данных отсутствовала. Веса автоматически перераспределены между доступными компонентами.",
    effectiveWeight: "эфф. {eff} % (база {base} %)",
    notAvailableWeight: "н/д (база {base} %)",
    tabs: {
      aria: "Разделы анализа акции",
      overview: "Обзор",
      analysts: "Аналитики",
      news: "Новости",
    },
    scoreAria: "Оценка {score} из 100",
  },
  watchlist: {
    title: "Личный список избранного",
    subtitle:
      "Следите за выбранными акциями: котировки, статус рынка, скоринг и валюта.",
    syncedSupabase: "Синхронизировано в Supabase",
    storedLocally: "Локально · Войти",
    refreshPrices: "Обновить котировки",
    migratedOne:
      "1 локально сохранённый тикер автоматически перенесён в ваш аккаунт Supabase.",
    migratedMany:
      "{count} локально сохранённых тикера автоматически перенесены в ваш аккаунт Supabase.",
    addPlaceholder: "Добавить тикер (напр. AAPL, SAP.DE, NVDA)",
    addButton: "Добавить",
    emptyTitle: "Список избранного пока пуст",
    emptyBody:
      "Отметьте акции в разделе сигналов, обзоре рынка или на странице тикера — либо начните с примеров ниже.",
    loadingMeta: "Загрузка данных …",
    unavailable: "Данные временно недоступны.",
    loadingQuote: "Загрузка цены и оценки …",
    openDetails: "Подробнее",
    toggleAddAria: "Добавить {ticker} в избранное",
    toggleRemoveAria: "Удалить {ticker} из избранного",
    toggleSavedTitle: "В избранном — нажмите, чтобы удалить",
    toggleSaveTitle: "Сохранить",
    saved: "В избр.",
    save: "В избр.",
    invalidTickerError: "Неверный тикер (напр. AAPL или SAP.DE).",
    migrateError:
      "Не удалось полностью перенести локальные избранные тикеры. Они сохранены в браузере.",
    loadError: "Не удалось загрузить избранное из Supabase.",
    saveError: "Не удалось сохранить {ticker} в избранном.",
    removeError: "Не удалось удалить {ticker}.",
  },
  auth: {
    eyebrow: "Аккаунт и избранное",
    loginTitle: "Вход",
    signupTitle: "Создать аккаунт",
    subtitle:
      "Синхронизируйте избранное и настройки безопасности на всех устройствах.",
    notConfiguredBefore: "Supabase ещё не настроен в этом окружении (",
    notConfiguredLink: "Вы по-прежнему можете использовать гостевое избранное",
    notConfiguredAfter: "локально в браузере.",
    tablistAria: "Вход или регистрация",
    tabLogin: "Вход",
    tabSignup: "Регистрация",
    displayNameLabel: "Имя",
    optional: "(необязательно)",
    displayNamePlaceholder: "напр. Алексей",
    emailLabel: "Электронная почта",
    emailPlaceholder: "name@example.com",
    emailValid: "Формат email корректен.",
    emailInvalid: "Введите корректный адрес электронной почты.",
    emailInvalidBlur: "Проверьте формат электронной почты.",
    passwordLabel: "Пароль",
    passwordPlaceholderSignup: "Минимум 8 символов",
    showPasswordAria: "Показать пароль",
    hidePasswordAria: "Скрыть пароль",
    passwordStrengthLabel: "Надёжность пароля",
    strengthEmpty: "ещё не введён",
    strengthWeak: "Слабый",
    strengthMedium: "Средний",
    strengthStrong: "Надёжный",
    checkMinLength: "Минимум 8 символов",
    checkUpperLower: "Заглавная и строчная буквы",
    checkNumber: "Хотя бы одна цифра",
    confirmPasswordLabel: "Подтвердите пароль",
    showConfirmAria: "Показать подтверждение",
    hideConfirmAria: "Скрыть подтверждение",
    confirmMatch: "Пароли совпадают.",
    confirmMismatch: "Пароли пока не совпадают.",
    submitLoading: "Подождите …",
    submitLogin: "Войти",
    submitSignup: "Создать аккаунт",
    securityNoteBefore:
      "Аутентификация выполняется исключительно в зашифрованном виде через",
    securityNoteAfter: ". Пароли не хранятся в таблицах Aurevial.",
    signedInBadge: "Вход выполнен через Supabase Auth",
    defaultAccountName: "Аккаунт Aurevial",
    watchlistLabel: "Избранное",
    tickerCount: "{count} тик.",
    syncLabel: "Синхронизация",
    syncCloudActive: "Облако активно",
    syncLocal: "Локально",
    goToWatchlist: "К избранному",
    errorMissingFields: "Введите электронную почту и пароль.",
    errorInvalidEmailSubmit:
      "Введите корректный email, например name@example.com.",
    errorPasswordCriteria: "Сначала выполните все требования к паролю.",
    errorPasswordMismatch: "Пароли не совпадают.",
    errorSupabaseUnreachable:
      "Не удалось подключиться к Supabase. Проверьте интернет и повторите попытку.",
    successLogin: "Вы успешно вошли.",
    successSignupConfirm:
      "Аккаунт создан! Подтвердите email по ссылке из письма, затем выполните вход.",
    successSignupDone: "Аккаунт успешно создан, вход выполнен.",
    errors: {
      notConfigured: "Supabase сейчас не настроен.",
      invalidCredentials: "Неверный email или пароль.",
      emailNotConfirmed: "Сначала подтвердите ваш email по ссылке из письма.",
      alreadyRegistered: "Аккаунт с таким email уже существует.",
      passwordMin: "Пароль должен содержать минимум 6 символов.",
      rateLimit:
        "Слишком много запросов. Подождите немного и повторите попытку.",
      network:
        "Supabase временно недоступен. Проверьте соединение и повторите попытку.",
      fallback:
        "Не удалось выполнить вход или регистрацию. Проверьте введённые данные.",
    },
  },
  legal: {
    eyebrow: "Правовая информация",
    germanPrevailsNote:
      "В случае расхождений преимущественную силу имеет немецкая версия.",
    imprint: {
      title: "Правовая информация (Импрессум)",
      subtitle:
        "Сведения о частном и некоммерческом характере данного проекта.",
      projectHeading: "Описание проекта",
      projectParagraph1:
        "Aurevial — это сугубо частный, некоммерческий хобби-проект, созданный для личного использования и узкого круга друзей. Товары и услуги не предлагаются, реклама не размещается, цель извлечения прибыли отсутствует.",
      projectParagraph2:
        "Если в будущем проект будет публично продвигаться или использоваться в коммерческих целях, в этом разделе будут размещены полные сведения в соответствии с § 5 DDG и § 18 абз. 2 MStV.",
      contactHeading: "Контакты",
      contactBeforeEmail:
        "По вопросам и замечаниям вы можете связаться с проектом по адресу:",
      disclaimerHeading: "Отказ от ответственности и конфиденциальность",
      disclaimerParagraph1:
        "Все рыночные данные, аналитические материалы, обзоры новостей и автоматически рассчитанные сигналы на Aurevial предназначены исключительно для информационных и образовательных целей и не являются инвестиционной, финансовой или юридической консультацией.",
      privacyBefore:
        "Подробная информация об обработке персональных данных приведена в",
      privacyLink: "Политике конфиденциальности",
      privacyAfter: ".",
    },
    privacy: {
      title: "Политика конфиденциальности",
      subtitleBefore:
        "Краткий обзор того, какие данные обрабатываются при посещении Aurevial. Контактные данные ответственного лица указаны в разделе",
      subtitleImprintLink: "Правовая информация",
      subtitleAfter: ".",
      hostingHeading: "1. Хостинг (Vercel и Render)",
      hostingPart1: "Фронтенд размещается на платформе",
      hostingPart2: ", а REST API — на",
      hostingPart3:
        " При посещении сайта обрабатываются технически необходимые серверные журналы (например, IP-адрес, временная метка, запрошенный маршрут) для обеспечения доставки контента, безопасности работы и ограничения частоты запросов (ст. 6 п. 1 лит. f GDPR / DSGVO).",
      accountHeading:
        "2. Добровольный аккаунт и избранное (Supabase Auth и база данных)",
      accountPart1:
        "Aurevial можно полностью использовать без регистрации. Если вы добровольно создаёте аккаунт, ваш адрес электронной почты, зашифрованные учётные данные (исключительно через",
      accountPart2:
        "), необязательное отображаемое имя, настройки оформления и языка (",
      accountPart3: "), а также сохранённые тикеры избранного (",
      accountPart4:
        ") хранятся в базе данных Supabase PostgreSQL (ст. 6 п. 1 лит. b GDPR / DSGVO). Доступ строго ограничен вашим аккаунтом с помощью Row Level Security (RLS).",
      storageHeading:
        "3. Локальное хранилище (localStorage) и отсутствие трекинговых cookie",
      storagePart1: "Aurevial",
      storageNoCookiesStrong:
        "не использует трекинговые, аналитические или маркетинговые файлы cookie",
      storagePart2: ". Локальное хранилище браузера (",
      storagePart3:
        ") применяется исключительно для сохранения выбранной темы оформления (Системная/Светлая/Тёмная), языка интерфейса и — если вы не вошли в аккаунт — локального гостевого списка избранного. При входе в аккаунт гостевой список может быть однократно перенесён в ваш аккаунт Supabase и затем очищен локально.",
      externalHeading: "4. Внешние рыночные данные и ссылки на новости",
      externalBody:
        "Котировки, целевые цены аналитиков и заголовки новостей загружаются на стороне сервера через бэкенд из открытых источников рыночных данных (Yahoo Finance и опционально Finnhub). Внешние изображения новостей и исходящие ссылки на статьи ведут напрямую к соответствующим издателям, применяющим собственные политики конфиденциальности.",
      rightsHeading: "5. Ваши права",
      rightsTextBefore:
        "В соответствии с GDPR (DSGVO) вы имеете право на получение информации, исправление, удаление, ограничение обработки и переносимость данных. Для удаления добровольно созданного аккаунта или по иным вопросам обратитесь по контактному адресу, указанному в разделе",
      rightsImprintLink: "Правовая информация",
      rightsTextAfter: ".",
    },
  },
};
