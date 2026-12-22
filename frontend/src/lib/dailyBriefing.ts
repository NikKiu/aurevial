import { NEWS_TOPICS } from "./newsConfig";
import type { NewsArticleItem, NewsLanguage, NewsTopic, SentimentLabel } from "./types";

export type BriefingPeriod = "morning" | "midday" | "evening";

export interface SentimentPulse {
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
  positivePct: number;
  neutralPct: number;
  negativePct: number;
  totalEvaluated: number;
  uniqueSourcesCount: number;
  averageScore: number;
  dominantMood: SentimentLabel;
  windowIs24h: boolean;
}

export interface BriefingFocusCard {
  id: string;
  topic: NewsTopic;
  lead: NewsArticleItem;
  relatedArticles: NewsArticleItem[];
  sourceCount: number;
  topicArticleCount: number;
  importanceScore: number;
}

export interface SectorPulseItem {
  topic: NewsTopic;
  articleCount: number;
  positiveCount: number;
  neutralCount: number;
  negativeCount: number;
  averageSentiment: number;
  dominantSentiment: SentimentLabel;
}

export interface DailyBriefingData {
  scopedCount: number;
  pulse: SentimentPulse;
  focusCards: BriefingFocusCard[];
  sectorPulse: SectorPulseItem[];
  topTopics: NewsTopic[];
}

export interface BuildDailyBriefingOptions {
  languages?: NewsLanguage[];
  referenceIso?: string | null;
  maxCards?: number;
}

const HOUR_MS = 3_600_000;
const DAY_MS = 24 * HOUR_MS;
const TWO_DAYS_MS = 48 * HOUR_MS;

const TOPIC_PRIORITY_ORDER: readonly NewsTopic[] = [
  "macro",
  "equities",
  "tech_ai",
  "energy_commodities",
  "geopolitics",
  "dach_eu",
  "us_markets",
  "crypto",
];

const TOKEN_RE = /[a-zäöüßа-яё0-9]{4,}/gi;

const STOPWORDS = new Set([
  // German
  "aber", "alle", "als", "also", "auch", "auf", "aus", "beim", "bereits", "bis", "dabei",
  "dadurch", "dafür", "dagegen", "damit", "danach", "dann", "darf", "dass", "dazu", "dein",
  "dem", "den", "denn", "der", "deren", "deshalb", "die", "dies", "diese", "diesem",
  "diesen", "dieser", "dieses", "doch", "dort", "durch", "eine", "einem", "einen", "einer",
  "eines", "einige", "erst", "etwa", "für", "gegen", "gibt", "haben", "hatte", "heute",
  "hier", "ihre", "ihrem", "ihren", "ihrer", "immer", "jahre", "jahren", "jetzt", "kann",
  "kein", "keine", "kommen", "können", "macht", "mehr", "mein", "mit", "muss", "nach",
  "nicht", "noch", "oder", "ohne", "sagt", "schon", "sehr", "sein", "seine", "seinem",
  "seinen", "seiner", "sich", "sind", "sogar", "soll", "sowie", "trotz", "über", "unter",
  "viel", "viele", "vom", "von", "vor", "waren", "was", "weil", "weiter", "wenn", "werden",
  "wie", "wieder", "will", "wird", "wurde", "wurden", "zeit", "zum", "zur", "zwischen",
  // English
  "about", "after", "again", "against", "also", "amid", "among", "around", "back", "been",
  "before", "being", "between", "both", "could", "despite", "down", "during", "even", "first",
  "from", "have", "here", "high", "into", "just", "last", "like", "made", "make", "many",
  "more", "most", "much", "near", "news", "next", "only", "other", "over", "report", "says",
  "said", "some", "still", "such", "take", "than", "that", "their", "them", "then", "there",
  "these", "they", "this", "those", "through", "time", "today", "under", "very", "week",
  "well", "were", "what", "when", "where", "which", "while", "will", "with", "within", "would",
  "year", "years", "your",
  // Russian
  "более", "будет", "будут", "были", "было", "быть", "всего", "всех", "году", "года",
  "даже", "для", "если", "есть", "ещё", "или", "имеет", "каких", "когда", "который",
  "которая", "которые", "кроме", "между", "может", "могут", "назад", "наши", "него",
  "неё", "один", "около", "очень", "после", "почти", "при", "про", "ради", "ранее",
  "самый", "свои", "своих", "сегодня", "сейчас", "снова", "стало", "стали", "такой",
  "также", "теперь", "только", "чтобы", "этим", "этих", "этого", "этой", "этом", "этот",
]);

const BOILERPLATE_PREFIXES = (
  [
    "aktueller bericht von",
    "latest report from",
    "актуальный материал",
  ] as const
);

interface PreparedArticle {
  article: NewsArticleItem;
  publishedMs: number | null;
  titleTokens: Set<string>;
  fullTokens: Set<string>;
  tickers: Set<string>;
  topics: NewsTopic[];
  primaryTopic: NewsTopic;
  sourceNorm: string;
  isRichSummary: boolean;
}

interface RelatedCandidate {
  target: PreparedArticle;
  similarity: number;
  differentSource: boolean;
  publishedMs: number;
}

export function getBriefingPeriod(hour: number): BriefingPeriod {
  if (hour < 11) return "morning";
  if (hour < 17) return "midday";
  return "evening";
}

function parseTimestampMs(raw: string | null | undefined): number | null {
  if (!raw) return null;
  const parsed = Date.parse(raw);
  return Number.isNaN(parsed) ? null : parsed;
}

function tokenize(text: string): Set<string> {
  const result = new Set<string>();
  const matches = text.toLowerCase().match(TOKEN_RE);
  if (!matches) return result;
  for (const token of matches) {
    if (!STOPWORDS.has(token)) {
      result.add(token);
    }
  }
  return result;
}

function countIntersection(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  const [small, large] = a.size <= b.size ? [a, b] : [b, a];
  let count = 0;
  for (const item of small) {
    if (large.has(item)) count += 1;
  }
  return count;
}

function isBoilerplateSummary(summary: string): boolean {
  const norm = summary.trim().toLowerCase();
  if (norm.length < 90) return true;
  return BOILERPLATE_PREFIXES.some((prefix) => norm.startsWith(prefix));
}

function prepareArticle(article: NewsArticleItem): PreparedArticle {
  const topics: NewsTopic[] =
    article.topics && article.topics.length > 0 ? article.topics : ["macro"];
  const titleTokens = tokenize(article.title);
  const fullTokens = tokenize(`${article.title} ${article.summary}`);
  const tickers = new Set((article.related_tickers ?? []).map((t) => t.toUpperCase()));
  return {
    article,
    publishedMs: parseTimestampMs(article.published_at),
    titleTokens,
    fullTokens,
    tickers,
    topics,
    primaryTopic: topics[0],
    sourceNorm: (article.source || "").trim().toLowerCase(),
    isRichSummary: !isBoilerplateSummary(article.summary || ""),
  };
}

function computePulse(pool: NewsArticleItem[], windowIs24h: boolean): SentimentPulse {
  const total = pool.length;
  if (total === 0) {
    return {
      positiveCount: 0,
      neutralCount: 0,
      negativeCount: 0,
      positivePct: 0,
      neutralPct: 0,
      negativePct: 0,
      totalEvaluated: 0,
      uniqueSourcesCount: 0,
      averageScore: 50,
      dominantMood: "neutral",
      windowIs24h,
    };
  }

  let positiveCount = 0;
  let neutralCount = 0;
  let negativeCount = 0;
  let scoreSum = 0;
  const sources = new Set<string>();

  for (const item of pool) {
    if (item.sentiment_label === "positive") positiveCount += 1;
    else if (item.sentiment_label === "negative") negativeCount += 1;
    else neutralCount += 1;
    scoreSum += Number.isFinite(item.sentiment_score) ? item.sentiment_score : 50;
    if (item.source) sources.add(item.source.trim().toLowerCase());
  }

  const positivePct = Math.round((positiveCount / total) * 100);
  const negativePct = Math.round((negativeCount / total) * 100);
  const neutralPct = Math.max(0, 100 - positivePct - negativePct);
  const averageScore = Math.round(scoreSum / total);

  let dominantMood: SentimentLabel = "neutral";
  if (averageScore >= 54 && positiveCount > negativeCount) {
    dominantMood = "positive";
  } else if (averageScore <= 46 && negativeCount > positiveCount) {
    dominantMood = "negative";
  }

  return {
    positiveCount,
    neutralCount,
    negativeCount,
    positivePct,
    neutralPct,
    negativePct,
    totalEvaluated: total,
    uniqueSourcesCount: sources.size,
    averageScore,
    dominantMood,
    windowIs24h,
  };
}

function matchSimilarity(a: PreparedArticle, b: PreparedArticle): number {
  const titleOverlap = countIntersection(a.titleTokens, b.titleTokens);
  const minTitleSize = Math.min(a.titleTokens.size, b.titleTokens.size);
  const overlapCoeff = minTitleSize > 0 ? titleOverlap / minTitleSize : 0;

  if (titleOverlap >= 2 && overlapCoeff >= 0.25) {
    return 10 + titleOverlap * 2 + overlapCoeff * 4;
  }

  const sharesAnyTopic = a.topics.some((topic) => b.topics.includes(topic));
  if (sharesAnyTopic && a.tickers.size > 0 && b.tickers.size > 0) {
    const sharedTickers = countIntersection(a.tickers, b.tickers);
    if (sharedTickers > 0) {
      return 6 + sharedTickers * 3;
    }
  }

  if (a.primaryTopic === b.primaryTopic) {
    const within48h =
      a.publishedMs !== null &&
      b.publishedMs !== null &&
      Math.abs(a.publishedMs - b.publishedMs) <= TWO_DAYS_MS;
    if (within48h) {
      const fullOverlap = countIntersection(a.fullTokens, b.fullTokens);
      if (fullOverlap >= 4) {
        return 4 + fullOverlap;
      }
    }
  }

  return 0;
}

function comparePreparedByRecency(a: PreparedArticle, b: PreparedArticle): number {
  const aMs = a.publishedMs ?? 0;
  const bMs = b.publishedMs ?? 0;
  if (bMs !== aMs) return bMs - aMs;
  return a.article.id.localeCompare(b.article.id);
}

function computeSectorPulse(articles: NewsArticleItem[]): SectorPulseItem[] {
  return NEWS_TOPICS.map(({ slug }) => {
    let articleCount = 0;
    let positiveCount = 0;
    let neutralCount = 0;
    let negativeCount = 0;
    let scoreSum = 0;

    for (const article of articles) {
      const topics = article.topics ?? [];
      if (!topics.includes(slug)) continue;
      articleCount += 1;
      if (article.sentiment_label === "positive") positiveCount += 1;
      else if (article.sentiment_label === "negative") negativeCount += 1;
      else neutralCount += 1;
      scoreSum += Number.isFinite(article.sentiment_score) ? article.sentiment_score : 50;
    }

    const averageSentiment = articleCount > 0 ? Math.round(scoreSum / articleCount) : 50;
    let dominantSentiment: SentimentLabel = "neutral";
    if (articleCount > 0) {
      if (positiveCount > negativeCount && averageSentiment >= 53) {
        dominantSentiment = "positive";
      } else if (negativeCount > positiveCount && averageSentiment <= 47) {
        dominantSentiment = "negative";
      }
    }

    return {
      topic: slug,
      articleCount,
      positiveCount,
      neutralCount,
      negativeCount,
      averageSentiment,
      dominantSentiment,
    };
  });
}

export function buildDailyBriefing(
  articles: NewsArticleItem[],
  options: BuildDailyBriefingOptions = {}
): DailyBriefingData {
  const maxCards = Math.max(1, Math.min(6, options.maxCards ?? 6));
  const langFilter =
    options.languages && options.languages.length > 0 ? new Set<NewsLanguage>(options.languages) : null;

  const scopedArticles = langFilter
    ? articles.filter((article) => langFilter.has(article.language ?? "en"))
    : articles.slice();

  if (scopedArticles.length === 0) {
    return {
      scopedCount: 0,
      pulse: computePulse([], true),
      focusCards: [],
      sectorPulse: computeSectorPulse([]),
      topTopics: [],
    };
  }

  const prepared = scopedArticles.map(prepareArticle).sort(comparePreparedByRecency);

  let referenceMs = parseTimestampMs(options.referenceIso);
  if (referenceMs === null) {
    for (const item of prepared) {
      if (item.publishedMs !== null && (referenceMs === null || item.publishedMs > referenceMs)) {
        referenceMs = item.publishedMs;
      }
    }
  }
  if (referenceMs === null) {
    referenceMs = 0;
  }

  const last24h =
    referenceMs > 0
      ? prepared
          .filter((item) => item.publishedMs !== null && referenceMs - item.publishedMs <= DAY_MS)
          .map((item) => item.article)
      : [];

  const windowIs24h = last24h.length >= 6;
  const pulse = computePulse(windowIs24h ? last24h : scopedArticles, windowIs24h);
  const sectorPulse = computeSectorPulse(scopedArticles);
  const topicCountMap = new Map<NewsTopic, number>(
    sectorPulse.map((item) => [item.topic, item.articleCount])
  );

  // Cap pairwise matching pool deterministically to keep client computation instant.
  const scoringPool = prepared.slice(0, 120);
  const relatedMap = new Map<string, RelatedCandidate[]>();
  const importanceMap = new Map<string, number>();

  for (let i = 0; i < scoringPool.length; i += 1) {
    const current = scoringPool[i];
    const candidates: RelatedCandidate[] = [];
    const distinctOtherSources = new Set<string>();

    for (let j = 0; j < scoringPool.length; j += 1) {
      if (i === j) continue;
      const other = scoringPool[j];
      const similarity = matchSimilarity(current, other);
      if (similarity <= 0) continue;
      const differentSource = Boolean(other.sourceNorm && other.sourceNorm !== current.sourceNorm);
      if (differentSource) {
        distinctOtherSources.add(other.sourceNorm);
      }
      candidates.push({
        target: other,
        similarity,
        differentSource,
        publishedMs: other.publishedMs ?? 0,
      });
    }

    candidates.sort((a, b) => {
      if (a.differentSource !== b.differentSource) return a.differentSource ? -1 : 1;
      if (b.similarity !== a.similarity) return b.similarity - a.similarity;
      if (b.publishedMs !== a.publishedMs) return b.publishedMs - a.publishedMs;
      return a.target.article.id.localeCompare(b.target.article.id);
    });

    relatedMap.set(current.article.id, candidates);

    const ageHours =
      current.publishedMs !== null && referenceMs > 0
        ? Math.max(0, (referenceMs - current.publishedMs) / HOUR_MS)
        : null;
    const recencyScore = ageHours !== null ? 40 * Math.exp(-ageHours / 18) : 10;
    const coverageScore = Math.min(25, distinctOtherSources.size * 10);
    const sentimentSignal = Math.min(
      15,
      Math.abs((Number.isFinite(current.article.sentiment_score) ? current.article.sentiment_score : 50) - 50) *
        0.45
    );
    const richnessScore =
      (current.isRichSummary ? 4 : 0) +
      (current.tickers.size > 0 ? 4 : 0) +
      (current.article.image_url ? 4 : 0);

    importanceMap.set(current.article.id, recencyScore + coverageScore + sentimentSignal + richnessScore);
  }

  const compareByImportance = (a: PreparedArticle, b: PreparedArticle): number => {
    const scoreA = importanceMap.get(a.article.id) ?? 0;
    const scoreB = importanceMap.get(b.article.id) ?? 0;
    if (scoreB !== scoreA) return scoreB - scoreA;
    return comparePreparedByRecency(a, b);
  };

  // Phase 1: pick best lead per topic (preferring primary topic match).
  const usedLeadIds = new Set<string>();
  const topicSelections: Array<{
    topic: NewsTopic;
    lead: PreparedArticle;
    rankScore: number;
    importanceScore: number;
  }> = [];

  for (const topic of TOPIC_PRIORITY_ORDER) {
    const primaryMatches = scoringPool
      .filter((item) => !usedLeadIds.has(item.article.id) && item.primaryTopic === topic)
      .sort(compareByImportance);
    const fallbackMatches =
      primaryMatches.length > 0
        ? primaryMatches
        : scoringPool
            .filter((item) => !usedLeadIds.has(item.article.id) && item.topics.includes(topic))
            .sort(compareByImportance);

    const best = fallbackMatches[0];
    if (!best) continue;

    usedLeadIds.add(best.article.id);
    const impScore = importanceMap.get(best.article.id) ?? 0;
    const topicCount = topicCountMap.get(topic) ?? 1;
    topicSelections.push({
      topic,
      lead: best,
      importanceScore: impScore,
      rankScore: impScore + Math.min(8, topicCount * 0.5),
    });
  }

  topicSelections.sort((a, b) => {
    if (b.rankScore !== a.rankScore) return b.rankScore - a.rankScore;
    return comparePreparedByRecency(a.lead, b.lead);
  });

  const chosen = topicSelections.slice(0, maxCards);
  const finalLeadIds = new Set(chosen.map((entry) => entry.lead.article.id));

  // Phase 2: if fewer than 4 distinct topics matched (e.g. narrow scope), backfill highest-scoring unused articles.
  if (chosen.length < Math.min(4, maxCards) && scoringPool.length > finalLeadIds.size) {
    const remaining = scoringPool
      .filter((item) => !finalLeadIds.has(item.article.id))
      .sort(compareByImportance);
    for (const candidate of remaining) {
      if (chosen.length >= Math.min(maxCards, scoringPool.length)) break;
      chosen.push({
        topic: candidate.primaryTopic,
        lead: candidate,
        importanceScore: importanceMap.get(candidate.article.id) ?? 0,
        rankScore: importanceMap.get(candidate.article.id) ?? 0,
      });
      finalLeadIds.add(candidate.article.id);
    }
  }

  // Phase 3: attach up to 3 related articles per card (excluding locked leads, avoiding cross-card dupes where possible).
  const usedRelatedIds = new Set<string>();
  const focusCards: BriefingFocusCard[] = chosen.map((entry) => {
    const candidates = relatedMap.get(entry.lead.article.id) ?? [];
    const selectedRelated: NewsArticleItem[] = [];
    const distinctSources = new Set<string>();
    if (entry.lead.sourceNorm) distinctSources.add(entry.lead.sourceNorm);

    // Prefer fresh related articles not already linked on another card.
    for (const pass of ["unique", "shared"] as const) {
      for (const candidate of candidates) {
        if (selectedRelated.length >= 3) break;
        const candId = candidate.target.article.id;
        if (finalLeadIds.has(candId)) continue;
        if (selectedRelated.some((item) => item.id === candId)) continue;
        if (pass === "unique" && usedRelatedIds.has(candId)) continue;
        selectedRelated.push(candidate.target.article);
        usedRelatedIds.add(candId);
        if (candidate.target.sourceNorm) distinctSources.add(candidate.target.sourceNorm);
      }
    }

    return {
      id: `${entry.topic}-${entry.lead.article.id}`,
      topic: entry.topic,
      lead: entry.lead.article,
      relatedArticles: selectedRelated,
      sourceCount: Math.max(1, distinctSources.size),
      topicArticleCount: topicCountMap.get(entry.topic) ?? 1,
      importanceScore: entry.importanceScore,
    };
  });

  const topTopics: NewsTopic[] = [];
  for (const card of focusCards) {
    if (!topTopics.includes(card.topic)) {
      topTopics.push(card.topic);
    }
    if (topTopics.length >= 3) break;
  }

  return {
    scopedCount: scopedArticles.length,
    pulse,
    focusCards,
    sectorPulse,
    topTopics,
  };
}
