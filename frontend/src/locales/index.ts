import { de } from "./de";
import { en } from "./en";
import { ru } from "./ru";
import {
  LOCALE_TO_INTL,
  SUPPORTED_LOCALES,
  type AppLocale,
  type TranslationDictionary,
} from "./types";

export { LOCALE_TO_INTL, SUPPORTED_LOCALES };
export type { AppLocale, TranslationDictionary };

export const DICTIONARIES: Record<AppLocale, TranslationDictionary> = {
  de,
  en,
  ru,
};

export function isAppLocale(value: unknown): value is AppLocale {
  return value === "de" || value === "en" || value === "ru";
}

export function detectBrowserLocale(): AppLocale {
  if (typeof navigator === "undefined") {
    return "de";
  }
  const candidates = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language,
  ];
  for (const raw of candidates) {
    const lower = String(raw || "").trim().toLowerCase();
    if (lower.startsWith("ru")) return "ru";
    if (lower.startsWith("en")) return "en";
    if (lower.startsWith("de")) return "de";
  }
  return "de";
}

export function getIntlLocale(locale: AppLocale): string {
  return LOCALE_TO_INTL[locale] ?? "de-DE";
}

export function interpolate(
  template: string,
  vars: Record<string, string | number>
): string {
  return template.replace(/\{(\w+)\}/g, (_match, key: string) =>
    Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : `{${key}}`
  );
}
