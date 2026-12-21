import type { NewsLanguage, NewsTopic } from "./types";

export interface NewsTopicMeta {
  slug: NewsTopic;
  label: string;
  description: string;
}

export interface NewsLanguageMeta {
  code: NewsLanguage;
  badge: string;
  label: string;
  nativeLabel: string;
}

export const NEWS_TOPICS: NewsTopicMeta[] = [
  {
    slug: "macro",
    label: "Makroökonomie",
    description: "Zinsen, EZB/Fed, Inflation, Anleihen & Konjunktur",
  },
  {
    slug: "equities",
    label: "Aktien & Earnings",
    description: "Quartalszahlen, Prognosen, Dividenden & Analysen",
  },
  {
    slug: "tech_ai",
    label: "Tech & KI",
    description: "Halbleiter, Cloud, Software, KI-Chips & Big Tech",
  },
  {
    slug: "crypto",
    label: "Krypto",
    description: "Bitcoin, Ethereum, Stablecoins & Regulierung",
  },
  {
    slug: "energy_commodities",
    label: "Energie & Rohstoffe",
    description: "Öl, Gas, Gold, Metalle & Energiewende",
  },
  {
    slug: "dach_eu",
    label: "DACH & Europa",
    description: "DAX, MDAX, EURO STOXX & europäische Wirtschaft",
  },
  {
    slug: "us_markets",
    label: "US-Märkte",
    description: "S&P 500, NASDAQ, Dow Jones & Wall Street",
  },
  {
    slug: "geopolitics",
    label: "Geopolitik",
    description: "Handelszölle, Sanktionen, Wahlen & Wirtschaftspolitik",
  },
];

export const NEWS_LANGUAGES: NewsLanguageMeta[] = [
  { code: "de", badge: "DE", label: "Deutsch", nativeLabel: "Deutsch" },
  { code: "en", badge: "EN", label: "Englisch", nativeLabel: "English" },
  { code: "ru", badge: "RU", label: "Russisch", nativeLabel: "Русский" },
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

const TOPIC_LABEL_MAP = new Map<NewsTopic, string>(
  NEWS_TOPICS.map((t) => [t.slug, t.label])
);
const LANG_LABEL_MAP = new Map<NewsLanguage, string>(
  NEWS_LANGUAGES.map((l) => [l.code, l.label])
);

export function getTopicLabel(slug: string): string {
  return TOPIC_LABEL_MAP.get(slug as NewsTopic) ?? slug;
}

export function getLanguageLabel(code: string): string {
  return LANG_LABEL_MAP.get(code as NewsLanguage) ?? code.toUpperCase();
}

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
