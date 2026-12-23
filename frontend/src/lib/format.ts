import {
  getIntlLocale,
  type AppLocale,
  type TranslationDictionary,
} from "@/locales";

const CURRENCY_SYMBOLS: Record<string, string> = {
  EUR: "€",
  USD: "$",
  GBP: "£",
  CHF: "CHF",
  JPY: "¥",
  RUB: "₽",
};

export function formatPrice(
  value: number | null | undefined,
  currency = "USD",
  locale: AppLocale = "de",
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  const code = (currency || "USD").toUpperCase();
  const intlLocale = getIntlLocale(locale);
  try {
    return new Intl.NumberFormat(intlLocale, {
      style: "currency",
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    const sym = CURRENCY_SYMBOLS[code] || code;
    return `${value.toLocaleString(intlLocale, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })} ${sym}`;
  }
}

export function formatIndexPoints(
  value: number | null | undefined,
  locale: AppLocale = "de",
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return value.toLocaleString(getIntlLocale(locale), {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatPercent(
  value: number | null | undefined,
  signed = true,
  decimals = 2,
  locale: AppLocale = "de",
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  const sign = signed && value > 0 ? "+" : "";
  const formatted = value.toLocaleString(getIntlLocale(locale), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return locale === "en" ? `${sign}${formatted}%` : `${sign}${formatted} %`;
}

export function formatCompactNumber(
  value: number | null | undefined,
  currency?: string,
  locale: AppLocale = "de",
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  const formatted = new Intl.NumberFormat(getIntlLocale(locale), {
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
  if (!currency) {
    return formatted;
  }
  return `${formatted} ${currency.toUpperCase()}`;
}

export function formatDecimal(
  value: number | null | undefined,
  decimals = 2,
  locale: AppLocale = "de",
): string {
  if (value === null || value === undefined || Number.isNaN(value)) {
    return "—";
  }
  return value.toLocaleString(getIntlLocale(locale), {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function formatDateShort(
  isoDate: string,
  locale: AppLocale = "de",
): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    day: "2-digit",
    month: "2-digit",
  }).format(parsed);
}

export function formatDateFull(
  isoDate: string,
  locale: AppLocale = "de",
): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(parsed);
}

export function formatTimestamp(
  isoString: string | null | undefined,
  locale: AppLocale = "de",
): string {
  if (!isoString) {
    return "—";
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return "—";
  }
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).format(parsed);
}

export function formatRelativeTime(
  isoString: string | null | undefined,
  locale: AppLocale = "de",
): string {
  if (!isoString) {
    return "";
  }
  const parsed = new Date(isoString);
  if (Number.isNaN(parsed.getTime())) {
    return "";
  }
  const diffSeconds = Math.floor((Date.now() - parsed.getTime()) / 1000);
  if (diffSeconds < 60) {
    return locale === "en"
      ? "just now"
      : locale === "ru"
        ? "только что"
        : "gerade eben";
  }
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) {
    return locale === "en"
      ? `${diffMinutes}m ago`
      : locale === "ru"
        ? `${diffMinutes} мин. назад`
        : `vor ${diffMinutes} Min.`;
  }
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) {
    return locale === "en"
      ? `${diffHours}h ago`
      : locale === "ru"
        ? `${diffHours} ч. назад`
        : `vor ${diffHours} Std.`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return locale === "en"
      ? "yesterday"
      : locale === "ru"
        ? "вчера"
        : "gestern";
  }
  if (diffDays < 7) {
    return locale === "en"
      ? `${diffDays}d ago`
      : locale === "ru"
        ? `${diffDays} дн. назад`
        : `vor ${diffDays} Tagen`;
  }
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    day: "2-digit",
    month: "short",
  }).format(parsed);
}

export function translateRecommendationKey(
  key: string | null | undefined,
  labels: TranslationDictionary["ratings"],
): string {
  if (!key) return "—";
  const normalized =
    key.toLowerCase() as keyof TranslationDictionary["ratings"];
  return Object.prototype.hasOwnProperty.call(labels, normalized)
    ? labels[normalized]
    : key.replace(/_/g, " ");
}
