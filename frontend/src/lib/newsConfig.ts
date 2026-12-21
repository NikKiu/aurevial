import type { NewsLanguage, NewsTopic } from "./types";

export interface NewsTopicMeta {
  slug: NewsTopic;
}

export interface NewsLanguageMeta {
  code: NewsLanguage;
  badge: string;
  nativeLabel: string;
}

export const NEWS_TOPICS: NewsTopicMeta[] = [
  { slug: "macro" },
  { slug: "equities" },
  { slug: "tech_ai" },
  { slug: "crypto" },
  { slug: "energy_commodities" },
  { slug: "dach_eu" },
  { slug: "us_markets" },
  { slug: "geopolitics" },
];

export const NEWS_LANGUAGES: NewsLanguageMeta[] = [
  { code: "de", badge: "DE", nativeLabel: "Deutsch" },
  { code: "en", badge: "EN", nativeLabel: "English" },
  { code: "ru", badge: "RU", nativeLabel: "Русский" },
];

export const DEFAULT_SUBSCRIBED_TOPICS: NewsTopic[] = [
  "macro",
  "equities",
  "tech_ai",
  "dach_eu",
  "us_markets",
];

export const DEFAULT_SUBSCRIBED_LANGUAGES: NewsLanguage[] = ["de", "en"];

const VALID_TOPIC_SET = new Set<string>(NEWS_TOPICS.map((t) => t.slug));
const VALID_LANG_SET = new Set<string>(NEWS_LANGUAGES.map((l) => l.code));

export function normalizeTopics(raw: string[] | null | undefined): NewsTopic[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_SUBSCRIBED_TOPICS];
  }
  const seen = new Set<NewsTopic>();
  for (const item of raw) {
    const cleaned = String(item || "").trim().toLowerCase();
    if (VALID_TOPIC_SET.has(cleaned)) {
      seen.add(cleaned as NewsTopic);
    }
  }
  return Array.from(seen);
}

export function normalizeLanguages(raw: string[] | null | undefined): NewsLanguage[] {
  if (!Array.isArray(raw)) {
    return [...DEFAULT_SUBSCRIBED_LANGUAGES];
  }
  const seen = new Set<NewsLanguage>();
  for (const item of raw) {
    const cleaned = String(item || "").trim().toLowerCase();
    if (VALID_LANG_SET.has(cleaned)) {
      seen.add(cleaned as NewsLanguage);
    }
  }
  return seen.size > 0 ? Array.from(seen) : [...DEFAULT_SUBSCRIBED_LANGUAGES];
}
