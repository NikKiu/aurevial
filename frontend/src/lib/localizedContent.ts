import { formatPercent, translateRecommendationKey } from "@/lib/format";
import type {
  DailyMarketReport,
  IndexQuote,
  MarketWarningKey,
  MoverItem,
  NewsDetailResponse,
  NewsItem,
  RecommendationItem,
  ScoreBreakdown,
  ScoreComponent,
  ScoreComponentKey,
  StockDetailResponse,
} from "@/lib/types";
import {
  interpolate,
  type AppLocale,
  type TranslationDictionary,
} from "@/locales";

export interface LocalizedDailyReportContent {
  moodLabel: string;
  headline: string;
  summary: string;
  highlights: string[];
  sections: { heading: string; content: string }[];
}

const LEGACY_WARNING_MAP: Record<string, MarketWarningKey> = {
  "Leitindizes konnten aktuell nicht abgerufen werden.": "indices_unavailable",
  "Watchlist-Bewegungen stehen vorübergehend nicht zur Verfügung.":
    "movers_unavailable",
  "Aktuelle Markt-Schlagzeilen konnten nicht geladen werden.":
    "news_unavailable",
};

const KNOWN_SCORE_COMPONENT_KEYS = new Set<ScoreComponentKey>([
  "analyst",
  "sentiment",
  "momentum",
]);

function quoteText(text: string, locale: AppLocale): string {
  if (locale === "de") return `„${text}“`;
  if (locale === "ru") return `«${text}»`;
  return `“${text}”`;
}

function asNumber(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function asString(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

function sentimentToneForScore(
  score: number,
  t: TranslationDictionary,
): string {
  if (score >= 58) return t.analysis.tone.positive;
  if (score <= 42) return t.analysis.tone.negative;
  return t.analysis.tone.mixed;
}

function formatSummaryReasonFromParts({
  analystScore,
  analystUpside,
  sentimentScore,
  momentumScore,
  return30d,
  redistributed,
  missingComponents,
  locale,
  t,
}: {
  analystScore: number | null;
  analystUpside: number | null;
  sentimentScore: number | null;
  momentumScore: number | null;
  return30d: number | null;
  redistributed: boolean;
  missingComponents: ScoreComponentKey[];
  locale: AppLocale;
  t: TranslationDictionary;
}): string {
  if (
    analystScore === null &&
    sentimentScore === null &&
    momentumScore === null
  ) {
    return t.analysis.reasonNoData;
  }

  const parts: string[] = [];

  if (analystScore !== null) {
    if (analystUpside !== null) {
      parts.push(
        interpolate(t.analysis.reasonAnalystUpside, {
          upside: formatPercent(analystUpside, true, 1, locale),
        }),
      );
    } else {
      parts.push(
        interpolate(t.analysis.reasonAnalystConsensus, {
          score: Math.round(analystScore),
        }),
      );
    }
  }

  if (sentimentScore !== null) {
    parts.push(
      interpolate(t.analysis.reasonNewsSentiment, {
        tone: sentimentToneForScore(sentimentScore, t),
        score: Math.round(sentimentScore),
      }),
    );
  }

  if (momentumScore !== null) {
    if (return30d !== null) {
      parts.push(
        interpolate(t.analysis.reasonMomentum30d, {
          pct: formatPercent(return30d, true, 1, locale),
        }),
      );
    } else {
      parts.push(
        interpolate(t.analysis.reasonMomentumScore, {
          score: Math.round(momentumScore),
        }),
      );
    }
  }

  let summary =
    parts.length > 0 ? `${parts.join(", ")}.` : t.analysis.reasonNoData;
  if (redistributed && missingComponents.length > 0) {
    const names = missingComponents.map(
      (key) => t.analysis.componentNames[key],
    );
    const joinedMissing = names.join(` ${t.analysis.conjunctionAnd} `);
    summary = `${summary} ${interpolate(t.analysis.reasonRedistributed, {
      missing: joinedMissing,
    })}`;
  }
  return summary;
}

export function buildLocalizedDailyReport(
  report: DailyMarketReport,
  indices: IndexQuote[],
  gainers: MoverItem[],
  losers: MoverItem[],
  news: NewsItem[],
  locale: AppLocale,
  t: TranslationDictionary,
): LocalizedDailyReportContent {
  const r = t.market.report;
  const moodKey = report.market_mood in r.mood ? report.market_mood : "neutral";
  const moodLabel = r.mood[moodKey];
  const headline = r.headline[moodKey];

  const validChanges = indices
    .map((idx) => idx.change_percent)
    .filter(
      (pct): pct is number =>
        pct !== null && pct !== undefined && Number.isFinite(pct),
    );
  const avgIndexChange =
    validChanges.length > 0
      ? validChanges.reduce((sum, val) => sum + val, 0) / validChanges.length
      : 0;

  const avgSentiment =
    news.length > 0
      ? news.reduce((sum, item) => sum + item.sentiment_score, 0) / news.length
      : 50;
  const posNews = news.filter(
    (item) => item.sentiment_label === "positive",
  ).length;
  const neuNews = news.filter(
    (item) => item.sentiment_label === "neutral",
  ).length;
  const negNews = news.filter(
    (item) => item.sentiment_label === "negative",
  ).length;

  const indexMap = new Map(indices.map((idx) => [idx.symbol, idx]));
  const coreEntries: Array<[string, number]> = [];
  for (const [label, symbol] of [
    ["DAX", "^GDAXI"],
    ["S&P 500", "^GSPC"],
    ["NASDAQ", "^IXIC"],
  ] as const) {
    const pct = indexMap.get(symbol)?.change_percent;
    if (pct !== null && pct !== undefined && Number.isFinite(pct)) {
      coreEntries.push([label, pct]);
    }
  }

  const summaryParts: string[] = [];
  if (coreEntries.length > 0) {
    const formattedCore = coreEntries
      .map(([name, pct]) => `${name} (${formatPercent(pct, true, 2, locale)})`)
      .join(", ");
    summaryParts.push(interpolate(r.summaryCore, { indices: formattedCore }));
  } else {
    summaryParts.push(r.summaryCoreLimited);
  }

  if (gainers.length > 0) {
    const leadGainer = gainers[0];
    if (losers.length > 0) {
      const leadLoser = losers[0];
      summaryParts.push(
        interpolate(r.summaryGainerAndLoser, {
          gainerName: leadGainer.name,
          gainerTicker: leadGainer.ticker,
          gainerPct: formatPercent(leadGainer.change_percent, true, 2, locale),
          loserName: leadLoser.name,
          loserTicker: leadLoser.ticker,
          loserPct: formatPercent(leadLoser.change_percent, true, 2, locale),
        }),
      );
    } else {
      summaryParts.push(
        interpolate(r.summaryGainerOnly, {
          gainerName: leadGainer.name,
          gainerTicker: leadGainer.ticker,
          gainerPct: formatPercent(leadGainer.change_percent, true, 2, locale),
        }),
      );
    }
  } else if (losers.length > 0) {
    const leadLoser = losers[0];
    summaryParts.push(
      interpolate(r.summaryLoserOnly, {
        loserName: leadLoser.name,
        loserTicker: leadLoser.ticker,
        loserPct: formatPercent(leadLoser.change_percent, true, 2, locale),
      }),
    );
  }

  if (news.length > 0) {
    summaryParts.push(
      interpolate(r.summaryNews, {
        count: news.length,
        avg: Math.round(avgSentiment),
        pos: posNews,
        neu: neuNews,
        neg: negNews,
      }),
    );
  }

  const highlights: string[] = [];
  const positiveIndices = validChanges.filter((pct) => pct > 0).length;
  if (validChanges.length > 0) {
    highlights.push(
      interpolate(r.highlightBreadth, {
        pos: positiveIndices,
        total: validChanges.length,
        avg: formatPercent(avgIndexChange, true, 2, locale),
      }),
    );
  }
  if (gainers.length > 0) {
    highlights.push(
      interpolate(r.highlightTopGainer, {
        name: gainers[0].name,
        ticker: gainers[0].ticker,
        pct: formatPercent(gainers[0].change_percent, true, 2, locale),
      }),
    );
  }
  if (losers.length > 0) {
    highlights.push(
      interpolate(r.highlightTopLoser, {
        name: losers[0].name,
        ticker: losers[0].ticker,
        pct: formatPercent(losers[0].change_percent, true, 2, locale),
      }),
    );
  }
  if (news.length > 0) {
    const topStory = news.reduce((best, current) =>
      Math.abs(current.sentiment_score - 50) >
      Math.abs(best.sentiment_score - 50)
        ? current
        : best,
    );
    highlights.push(
      interpolate(r.highlightImpulse, {
        publisher: topStory.publisher,
        title: topStory.title,
      }),
    );
  }
  if (highlights.length === 0) {
    highlights.push(r.highlightLimited);
  }

  let indicesContent = r.sectionIndicesFallback;
  const pricedIndices = indices.filter(
    (idx): idx is IndexQuote & { change_percent: number } =>
      idx.change_percent !== null && idx.change_percent !== undefined,
  );
  if (pricedIndices.length > 0) {
    const bestIdx = pricedIndices.reduce((best, curr) =>
      curr.change_percent > best.change_percent ? curr : best,
    );
    const worstIdx = pricedIndices.reduce((worst, curr) =>
      curr.change_percent < worst.change_percent ? curr : worst,
    );
    indicesContent = interpolate(r.sectionIndicesContent, {
      count: pricedIndices.length,
      avg: formatPercent(avgIndexChange, true, 2, locale),
      bestName: bestIdx.name,
      bestPct: formatPercent(bestIdx.change_percent, true, 2, locale),
      worstName: worstIdx.name,
      worstPct: formatPercent(worstIdx.change_percent, true, 2, locale),
    });
  }

  const moverSentences: string[] = [];
  if (gainers.length > 0) {
    const items = gainers
      .slice(0, 3)
      .map(
        (m) =>
          `${m.ticker} (${formatPercent(m.change_percent, true, 2, locale)})`,
      )
      .join(", ");
    moverSentences.push(interpolate(r.sectionMoversGainers, { items }));
  }
  if (losers.length > 0) {
    const items = losers
      .slice(0, 3)
      .map(
        (m) =>
          `${m.ticker} (${formatPercent(m.change_percent, true, 2, locale)})`,
      )
      .join(", ");
    moverSentences.push(interpolate(r.sectionMoversLosers, { items }));
  }
  const moversContent =
    moverSentences.length > 0
      ? moverSentences.join(" ")
      : r.sectionMoversFallback;

  let newsContent = r.sectionNewsFallback;
  if (news.length > 0) {
    const tone =
      avgSentiment >= 58
        ? r.newsTone.optimistic
        : avgSentiment <= 42
          ? r.newsTone.cautious
          : r.newsTone.balanced;
    newsContent = interpolate(r.sectionNewsContent, {
      tone,
      avg: Math.round(avgSentiment),
      count: news.length,
      pos: posNews,
      neu: neuNews,
      neg: negNews,
    });
  }

  return {
    moodLabel,
    headline,
    summary: summaryParts.join(" "),
    highlights,
    sections: [
      { heading: r.sectionIndicesHeading, content: indicesContent },
      { heading: r.sectionMoversHeading, content: moversContent },
      { heading: r.sectionNewsHeading, content: newsContent },
    ],
  };
}

export function localizeMarketWarnings(
  warnings: string[],
  warningKeys: MarketWarningKey[] | undefined,
  t: TranslationDictionary,
): string[] {
  if (warningKeys && warningKeys.length > 0) {
    return warningKeys.map((key) => t.market.report.warnings[key]);
  }
  return warnings.map((warning) => {
    const mapped = LEGACY_WARNING_MAP[warning];
    return mapped ? t.market.report.warnings[mapped] : warning;
  });
}

export function formatRecommendationReason(
  item: RecommendationItem,
  locale: AppLocale,
  t: TranslationDictionary,
): string {
  // Handle pre-deploy cached backend payloads that omit analyst_score.
  let analystScore: number | null = item.analyst_score ?? null;
  if (
    analystScore === null &&
    item.analyst_upside_percent === null &&
    item.reason
  ) {
    const match = item.reason.match(/Analysten-Konsens bei\s+(\d+)\/100/i);
    if (match) {
      analystScore = Number(match[1]);
    }
  }
  if (
    analystScore === null &&
    item.analyst_upside_percent === null &&
    item.sentiment_score === null &&
    item.momentum_score === null &&
    item.return_30d_percent === null &&
    item.reason
  ) {
    return t.analysis.reasonNoData;
  }

  const missingComponents: ScoreComponentKey[] =
    item.missing_components && item.missing_components.length > 0
      ? item.missing_components.filter((key) =>
          KNOWN_SCORE_COMPONENT_KEYS.has(key),
        )
      : [
          ...(analystScore === null && item.analyst_upside_percent === null
            ? (["analyst"] as ScoreComponentKey[])
            : []),
          ...(item.sentiment_score === null
            ? (["sentiment"] as ScoreComponentKey[])
            : []),
          ...(item.momentum_score === null && item.return_30d_percent === null
            ? (["momentum"] as ScoreComponentKey[])
            : []),
        ];

  return formatSummaryReasonFromParts({
    analystScore:
      analystScore ?? (item.analyst_upside_percent !== null ? 50 : null),
    analystUpside: item.analyst_upside_percent,
    sentimentScore: item.sentiment_score,
    momentumScore:
      item.momentum_score ?? (item.return_30d_percent !== null ? 50 : null),
    return30d: item.return_30d_percent,
    redistributed: item.redistributed_weights,
    missingComponents,
    locale,
    t,
  });
}

export function formatScoreSummaryReason(
  score: ScoreBreakdown,
  stock: StockDetailResponse | undefined,
  locale: AppLocale,
  t: TranslationDictionary,
): string {
  const byKey = new Map(score.components.map((comp) => [comp.key, comp]));
  const analystComp = byKey.get("analyst");
  const sentimentComp = byKey.get("sentiment");
  const momentumComp = byKey.get("momentum");

  const analystUpside =
    score.analyst_upside_percent ??
    stock?.analyst_targets.upside_percent ??
    null;
  const return30d =
    score.return_30d_percent ?? stock?.metrics.return_30d_percent ?? null;

  const missingComponents: ScoreComponentKey[] =
    score.missing_components && score.missing_components.length > 0
      ? score.missing_components.filter((key) =>
          KNOWN_SCORE_COMPONENT_KEYS.has(key),
        )
      : score.components
          .filter((comp) => !comp.available)
          .map((comp) => comp.key);

  return formatSummaryReasonFromParts({
    analystScore: analystComp?.score ?? null,
    analystUpside,
    sentimentScore: sentimentComp?.score ?? null,
    momentumScore: momentumComp?.score ?? null,
    return30d,
    redistributed: score.redistributed_weights,
    missingComponents,
    locale,
    t,
  });
}

export function formatScoreComponentDetail(
  comp: ScoreComponent,
  stock: StockDetailResponse | undefined,
  locale: AppLocale,
  t: TranslationDictionary,
): string {
  const data = comp.detail_data ?? {};
  const a = t.analysis;

  if (comp.key === "analyst") {
    const computedUpside =
      stock &&
      stock.analyst_targets.mean !== null &&
      stock.analyst_targets.mean > 0 &&
      stock.price > 0
        ? ((stock.analyst_targets.mean - stock.price) / stock.price) * 100
        : null;
    const upside =
      asNumber(data.upside_percent) ??
      stock?.analyst_targets.upside_percent ??
      computedUpside;

    const bullishFromData = asNumber(data.bullish_count);
    const totalFromData = asNumber(data.rating_total);
    const ratingTotal =
      totalFromData ??
      (stock && stock.rating_distribution.total > 0
        ? stock.rating_distribution.total
        : null);
    const bullishCount =
      bullishFromData ??
      (stock && stock.rating_distribution.total > 0
        ? stock.rating_distribution.strong_buy + stock.rating_distribution.buy
        : null);
    const recKey =
      asString(data.recommendation_key) ??
      (ratingTotal === null
        ? (stock?.analyst_targets.recommendation_key ?? null)
        : null);

    let consensusLabel: string | null = null;
    if (bullishCount !== null && ratingTotal !== null && ratingTotal > 0) {
      consensusLabel = interpolate(a.analystBuyRatio, {
        bullish: bullishCount,
        total: ratingTotal,
      });
    } else if (recKey) {
      consensusLabel = interpolate(a.analystConsensusPrefix, {
        rating: translateRecommendationKey(recKey, t.ratings),
      });
    }

    if (!comp.available && upside === null && consensusLabel === null) {
      return a.analystUnavailable;
    }
    if (upside !== null && consensusLabel !== null) {
      return interpolate(a.analystUpsideAndConsensus, {
        upside: formatPercent(upside, true, 1, locale),
        consensus: consensusLabel,
      });
    }
    if (upside !== null) {
      return interpolate(a.analystUpsideOnly, {
        upside: formatPercent(upside, true, 1, locale),
      });
    }
    return interpolate(a.analystConsensusOnly, {
      consensus: consensusLabel ?? a.analystConsensusFallback,
    });
  }

  if (comp.key === "sentiment") {
    const sampleFallback = stock ? stock.news.slice(0, 10) : [];
    const sampleCount = asNumber(data.sample_count) ?? sampleFallback.length;
    if (!comp.available || sampleCount === 0) {
      return a.sentimentUnavailable;
    }
    const pos =
      asNumber(data.positive_count) ??
      sampleFallback.filter((item) => item.sentiment_label === "positive")
        .length;
    const neu =
      asNumber(data.neutral_count) ??
      sampleFallback.filter((item) => item.sentiment_label === "neutral")
        .length;
    const neg =
      asNumber(data.negative_count) ??
      sampleFallback.filter((item) => item.sentiment_label === "negative")
        .length;
    return interpolate(a.sentimentBreakdown, {
      count: sampleCount,
      pos,
      neu,
      neg,
    });
  }

  // momentum
  const ret30 =
    asNumber(data.return_30d_percent) ??
    stock?.metrics.return_30d_percent ??
    null;
  const smaDist =
    asNumber(data.sma_distance_percent) ??
    stock?.metrics.distance_to_sma50_percent ??
    null;
  const smaLabel = asString(data.sma_label) ?? "SMA-50";

  if (!comp.available || (ret30 === null && smaDist === null)) {
    return a.momentumUnavailable;
  }
  if (ret30 !== null && smaDist !== null) {
    return interpolate(a.momentumBoth, {
      ret: formatPercent(ret30, true, 1, locale),
      smaLabel,
      smaDist: formatPercent(smaDist, true, 1, locale),
    });
  }
  if (ret30 !== null) {
    return interpolate(a.momentumReturnOnly, {
      ret: formatPercent(ret30, true, 1, locale),
    });
  }
  return interpolate(a.momentumSmaOnly, {
    smaLabel,
    smaDist: formatPercent(smaDist, true, 1, locale),
  });
}

export function buildLocalizedNewsDetailEditorial(
  data: NewsDetailResponse,
  locale: AppLocale,
  t: TranslationDictionary,
): {
  keyTakeaways: string[];
  sections: { heading: string; content: string }[];
} {
  const ed = t.news.detail.editorial;
  const sentimentTone =
    ed.sentimentTone[data.sentiment_label] ?? ed.sentimentTone.neutral;
  const categoryLabel = t.news.categories[data.category] ?? data.category_label;
  const lang = data.language ?? "en";
  const langName = t.news.languageNames[lang] ?? lang.toUpperCase();
  const topicsList =
    data.topics && data.topics.length > 0
      ? data.topics.map((slug) => t.news.topics[slug]?.label ?? slug).join(", ")
      : categoryLabel;

  const keyTakeaways = [
    interpolate(ed.takeawayMeta, {
      lang: langName,
      topics: topicsList,
      source: data.source,
    }),
    interpolate(ed.takeawaySentiment, {
      score: Math.round(data.sentiment_score),
      tone: sentimentTone,
    }),
    data.related_tickers.length > 0
      ? interpolate(ed.takeawayTickers, {
          tickers: data.related_tickers.slice(0, 4).join(", "),
        })
      : ed.takeawayMacroFocus,
  ];

  const introContent = interpolate(ed.sectionContextBody, {
    source: data.source,
    category: categoryLabel,
    summary: data.summary,
  });
  const marketWhyContent =
    ed.sectionWhyByCategory[data.category] ?? ed.sectionWhyByCategory.markets;
  const affectedContent =
    data.related_tickers.length > 0
      ? interpolate(ed.sectionAffectedWithTickers, {
          tickers: data.related_tickers.join(", "),
        })
      : ed.sectionAffectedMacro;

  const sentimentContent =
    data.matched_keywords.length > 0
      ? interpolate(ed.sectionSentimentWithKeywords, {
          score: Math.round(data.sentiment_score),
          tone: sentimentTone,
          keywords: data.matched_keywords
            .slice(0, 6)
            .map((kw) => quoteText(kw, locale))
            .join(", "),
        })
      : interpolate(ed.sectionSentimentNoKeywords, {
          score: Math.round(data.sentiment_score),
          tone: sentimentTone,
        });

  return {
    keyTakeaways,
    sections: [
      { heading: ed.sectionContextHeading, content: introContent },
      { heading: ed.sectionWhyHeading, content: marketWhyContent },
      { heading: ed.sectionAffectedHeading, content: affectedContent },
      { heading: ed.sectionSentimentHeading, content: sentimentContent },
    ],
  };
}
