"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import {
  DICTIONARIES,
  detectBrowserLocale,
  getIntlLocale,
  isAppLocale,
  type AppLocale,
  type TranslationDictionary,
} from "@/locales";

const LOCALE_STORAGE_KEY = "marketpulse_locale";

type RemoteSyncFn = (nextLocale: AppLocale) => Promise<void> | void;

interface LocaleContextValue {
  locale: AppLocale;
  localeRevision: number;
  intlLocale: string;
  t: TranslationDictionary;
  hydrated: boolean;
  setLocale: (next: AppLocale) => void;
  applyRemoteLocale: (remote: string | null | undefined) => void;
  registerRemoteSync: (fn: RemoteSyncFn | null) => void;
}

const LocaleContext = createContext<LocaleContextValue | null>(null);

function readStoredLocale(): AppLocale | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCALE_STORAGE_KEY);
    return isAppLocale(raw) ? raw : null;
  } catch {
    return null;
  }
}

function writeStoredLocale(locale: AppLocale): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    // Ignore storage quota or privacy-mode errors.
  }
}

export function LocaleProvider({ children }: { children: ReactNode }) {
  // Start with "de" for SSR and first paint to avoid hydration mismatches.
  const [locale, setLocaleState] = useState<AppLocale>("de");
  const [localeRevision, setLocaleRevision] = useState(0);
  const [hydrated, setHydrated] = useState(false);
  const localeRef = useRef<AppLocale>("de");
  const remoteSyncRef = useRef<RemoteSyncFn | null>(null);

  const commitLocale = useCallback((next: AppLocale) => {
    if (next !== localeRef.current) {
      localeRef.current = next;
      setLocaleState(next);
      setLocaleRevision((rev) => rev + 1);
    }
    if (typeof document !== "undefined") {
      document.documentElement.lang = next;
    }
  }, []);

  useEffect(() => {
    let active = true;
    let rafId: number | null = null;
    // Defer browser/storage locale sync past initial Suspense hydration so SSR ("de") matches first client hydration pass.
    const timerId = window.setTimeout(() => {
      rafId = window.requestAnimationFrame(() => {
        if (!active) return;
        const resolved = readStoredLocale() ?? detectBrowserLocale();
        commitLocale(resolved);
        setHydrated(true);
      });
    }, 0);
    return () => {
      active = false;
      window.clearTimeout(timerId);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, [commitLocale]);

  useEffect(() => {
    localeRef.current = locale;
    if (typeof document !== "undefined") {
      document.documentElement.lang = locale;
    }
  }, [locale]);

  const registerRemoteSync = useCallback((fn: RemoteSyncFn | null) => {
    remoteSyncRef.current = fn;
  }, []);

  const applyRemoteLocale = useCallback(
    (remote: string | null | undefined) => {
      if (!isAppLocale(remote)) return;
      commitLocale(remote);
      writeStoredLocale(remote);
    },
    [commitLocale]
  );

  const setLocale = useCallback(
    (next: AppLocale) => {
      if (!isAppLocale(next)) return;
      if (next === localeRef.current) {
        return;
      }
      commitLocale(next);
      writeStoredLocale(next);
      const syncFn = remoteSyncRef.current;
      if (syncFn) {
        Promise.resolve(syncFn(next)).catch(() => {
          // Keep local choice intact even if Supabase sync temporarily fails.
        });
      }
    },
    [commitLocale]
  );

  const value = useMemo<LocaleContextValue>(
    () => ({
      locale,
      localeRevision,
      intlLocale: getIntlLocale(locale),
      t: DICTIONARIES[locale],
      hydrated,
      setLocale,
      applyRemoteLocale,
      registerRemoteSync,
    }),
    [locale, localeRevision, hydrated, setLocale, applyRemoteLocale, registerRemoteSync]
  );

  return <LocaleContext.Provider value={value}>{children}</LocaleContext.Provider>;
}

export function useLocale(): LocaleContextValue {
  const ctx = useContext(LocaleContext);
  if (!ctx) {
    throw new Error("useLocale must be used inside LocaleProvider");
  }
  return ctx;
}

export function useTranslation() {
  const { locale, localeRevision, intlLocale, t, setLocale } = useLocale();
  return { locale, localeRevision, intlLocale, t, setLocale };
}
