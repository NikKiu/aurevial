export type SignalCategory = "Strong Buy" | "Watch" | "Hold" | "Avoid";
export type SentimentLabel = "positive" | "neutral" | "negative";
export type ChartRange = "1M" | "6M" | "1Y";
export type MarketMood = "bullish" | "neutral" | "bearish";
export type MarketStatus = "open" | "closed";
export type MarketWarningKey = "indices_unavailable" | "movers_unavailable" | "news_unavailable";
export type ScoreComponentKey = "analyst" | "sentiment" | "momentum";

export interface HealthResponse {
  status: "ok";
  service: string;
  timestamp: string;
  cache_ttl_seconds: number;
  cache_entries: number;
}

export interface IndexQuote {
  symbol: string;
  name: string;
  region: string;
  price: number | null;
  change: number | null;
  change_percent: number | null;
  currency: string;
  sparkline: number[];
  market_status?: MarketStatus | null;
  market_status_label?: string | null;
}

export interface MoverItem {
  ticker: string;
  name: string;
  price: number;
  change: number;
  change_percent: number;
  currency: string;
  volume: number | null;
  sector: string | null;
  market_status?: MarketStatus | null;
}

export interface NewsItem {
  title: string;
  publisher: string;
  link: string;
  published_at: string | null;
  related_ticker: string | null;
  sentiment_score: number;
  sentiment_label: SentimentLabel;
  matched_keywords: string[];
}

export interface DailyReportSection {
  heading: string;
  content: string;
}

export interface DailyMarketReport {
  headline: string;
  market_mood: MarketMood;
  mood_label: string;
  summary: string;
  highlights: string[];
  sections: DailyReportSection[];
  generated_at: string;
}

export interface MarketReportResponse {
  indices: IndexQuote[];
  top_gainers: MoverItem[];
  top_losers: MoverItem[];
  news: NewsItem[];
  report: DailyMarketReport;
  updated_at: string;
  warnings: string[];
  warning_keys?: MarketWarningKey[];
}

export interface PricePoint {
  date: string;
  open: number | null;
  high: number | null;
  low: number | null;
  close: number;
  volume: number | null;
  sma_30: number | null;
}

export interface AnalystTargets {
  current_price: number | null;
  low: number | null;
  mean: number | null;
  median: number | null;
  high: number | null;
  upside_percent: number | null;
  analyst_count: number | null;
  recommendation_key: string | null;
}

export interface RatingDistribution {
  strong_buy: number;
  buy: number;
  hold: number;
  sell: number;
  strong_sell: number;
  total: number;
}

export interface ScoreComponent {
  key: ScoreComponentKey;
  name: string;
  score: number | null;
  base_weight: number;
  effective_weight: number;
  available: boolean;
  detail: string;
  detail_data?: Record<string, number | string | null | undefined>;
}

export interface ScoreBreakdown {
  total_score: number;
  signal: SignalCategory;
  components: ScoreComponent[];
  summary_reason: string;
  data_completeness: number;
  redistributed_weights: boolean;
  missing_components?: ScoreComponentKey[];
  analyst_upside_percent?: number | null;
  return_30d_percent?: number | null;
}

export interface StockMetrics {
  market_cap: number | null;
  pe_ratio: number | null;
  forward_pe: number | null;
  fifty_two_week_high: number | null;
  fifty_two_week_low: number | null;
  volume: number | null;
  average_volume: number | null;
  return_30d_percent: number | null;
  distance_to_sma50_percent: number | null;
  distance_to_sma200_percent: number | null;
}

export interface SymbolSearchResult {
  symbol: string;
  name: string;
  exchange: string;
  type: string;
}

export interface StockDetailResponse {
  ticker: string;
  name: string;
  exchange: string | null;
  currency: string;
  sector: string | null;
  industry: string | null;
  price: number;
  previous_close: number | null;
  change: number | null;
  change_percent: number | null;
  range: ChartRange;
  history: PricePoint[];
  metrics: StockMetrics;
  analyst_targets: AnalystTargets;
  rating_distribution: RatingDistribution;
  news: NewsItem[];
  score: ScoreBreakdown;
  updated_at: string;
  market_status?: MarketStatus | null;
  market_status_label?: string | null;
}

export interface RecommendationItem {
  ticker: string;
  name: string;
  sector: string | null;
  currency: string;
  price: number;
  change_percent: number | null;
  score: number;
  signal: SignalCategory;
  analyst_score?: number | null;
  analyst_upside_percent: number | null;
  target_mean: number | null;
  sentiment_score: number | null;
  momentum_score: number | null;
  return_30d_percent: number | null;
  reason: string;
  redistributed_weights: boolean;
  missing_components?: ScoreComponentKey[];
  market_status?: MarketStatus | null;
}

export interface RecommendationsResponse {
  items: RecommendationItem[];
  total_count: number;
  applied_filter: SignalCategory | null;
  counts_by_signal: Record<string, number>;
  updated_at: string;
}

export type NewsCategory = "all" | "markets" | "companies" | "politics";
export type NewsArticleCategory = "markets" | "companies" | "politics";
export type NewsLanguage = "de" | "en" | "ru";
export type NewsTopic =
  | "macro"
  | "equities"
  | "tech_ai"
  | "crypto"
  | "energy_commodities"
  | "dach_eu"
  | "us_markets"
  | "geopolitics";

export interface NewsArticleItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  published_at: string | null;
  category: NewsArticleCategory;
  category_label: string;
  image_url: string | null;
  original_url: string;
  url?: string;
  language?: NewsLanguage;
  topics?: NewsTopic[];
  related_tickers: string[];
  sentiment_score: number;
  sentiment_label: SentimentLabel;
  sentiment?: SentimentLabel | null;
}

export interface NewsHubResponse {
  items: NewsArticleItem[];
  total_count: number;
  filtered_count?: number;
  applied_category: NewsCategory;
  applied_topics?: NewsTopic[];
  applied_languages?: NewsLanguage[];
  counts_by_category: Record<string, number>;
  counts_by_language?: Record<string, number>;
  counts_by_topic?: Record<string, number>;
  active_sources?: string[];
  updated_at: string;
}

export interface NewsDetailSection {
  heading: string;
  content: string;
}

export interface NewsDetailResponse {
  id: string;
  title: string;
  summary: string;
  source: string;
  published_at: string | null;
  category: NewsArticleCategory;
  category_label: string;
  image_url: string | null;
  original_url: string;
  language?: NewsLanguage;
  topics?: NewsTopic[];
  related_tickers: string[];
  sentiment_score: number;
  sentiment_label: SentimentLabel;
  matched_keywords: string[];
  reading_time_minutes: number;
  key_takeaways: string[];
  sections: NewsDetailSection[];
  updated_at: string;
}
