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

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import {
  DEFAULT_SUBSCRIBED_TOPICS,
  normalizeLanguages,
  normalizeTopics,
} from "@/lib/newsConfig";
import {
  fetchUserNewsPreferences,
  saveUserNewsPreferences,
} from "@/lib/newsPreferences";
import { getSupabaseClient } from "@/lib/supabase";
import type { NewsLanguage, NewsTopic } from "@/lib/types";

interface SavePreferencesResult {
  ok: boolean;
  error?: string;
}

interface NewsPreferencesContextValue {
  topics: NewsTopic[];
  languages: NewsLanguage[];
  loading: boolean;
  saving: boolean;
  hasSavedPreferences: boolean;
  error: string | null;
  saveMessage: string | null;
  savePreferences: (
    nextTopics: NewsTopic[],
    nextLanguages: NewsLanguage[]
  ) => Promise<SavePreferencesResult>;
  clearFeedback: () => void;
}

const NewsPreferencesContext = createContext<NewsPreferencesContextValue | null>(null);

export function NewsPreferencesProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading, configured } = useAuth();
  const { locale, t } = useTranslation();
  const [topics, setTopics] = useState<NewsTopic[]>(DEFAULT_SUBSCRIBED_TOPICS);
  const [savedLanguages, setSavedLanguages] = useState<NewsLanguage[] | null>(null);
  const [hasSavedPreferences, setHasSavedPreferences] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);

  const loadFailedMessageRef = useRef(t.news.drawer.loadFailedMessage);
  useEffect(() => {
    loadFailedMessageRef.current = t.news.drawer.loadFailedMessage;
  }, [t.news.drawer.loadFailedMessage]);

  const languages = useMemo<NewsLanguage[]>(
    () => (hasSavedPreferences && savedLanguages ? savedLanguages : [locale]),
    [hasSavedPreferences, savedLanguages, locale]
  );

  useEffect(() => {
    if (authLoading) return;

    let active = true;
    const supabase = configured && user ? getSupabaseClient() : null;

    if (supabase && user) {
      fetchUserNewsPreferences(supabase, user.id)
        .then((prefs) => {
          if (!active) return;
          if (prefs) {
            setTopics(prefs.topics);
            setSavedLanguages(prefs.languages);
            setHasSavedPreferences(true);
          } else {
            setTopics([...DEFAULT_SUBSCRIBED_TOPICS]);
            setSavedLanguages(null);
            setHasSavedPreferences(false);
          }
          setError(null);
        })
        .catch(() => {
          if (!active) return;
          setTopics([...DEFAULT_SUBSCRIBED_TOPICS]);
          setSavedLanguages(null);
          setHasSavedPreferences(false);
          setError(loadFailedMessageRef.current);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      Promise.resolve().then(() => {
        if (!active) return;
        setTopics([...DEFAULT_SUBSCRIBED_TOPICS]);
        setSavedLanguages(null);
        setHasSavedPreferences(false);
        setError(null);
        setSaveMessage(null);
        setLoading(false);
      });
    }

    return () => {
      active = false;
    };
  }, [authLoading, configured, user]);

  const savePreferences = useCallback(
    async (
      nextTopics: NewsTopic[],
      nextLanguages: NewsLanguage[]
    ): Promise<SavePreferencesResult> => {
      const supabase = configured && user ? getSupabaseClient() : null;
      if (!supabase || !user) {
        const msg = t.news.drawer.loginRequiredSave;
        setError(msg);
        setSaveMessage(null);
        return { ok: false, error: msg };
      }

      const safeTopics = normalizeTopics(nextTopics);
      const safeLanguages = normalizeLanguages(nextLanguages);

      const prevTopics = topics;
      const prevSavedLanguages = savedLanguages;
      const prevSaved = hasSavedPreferences;

      setTopics(safeTopics);
      setSavedLanguages(safeLanguages);
      setHasSavedPreferences(true);
      setSaving(true);
      setError(null);
      setSaveMessage(null);

      try {
        const saved = await saveUserNewsPreferences(
          supabase,
          user.id,
          safeTopics,
          safeLanguages
        );
        setTopics(saved.topics);
        setSavedLanguages(saved.languages);
        setHasSavedPreferences(true);
        setSaveMessage(t.news.drawer.savedMessage);
        return { ok: true };
      } catch {
        setTopics(prevTopics);
        setSavedLanguages(prevSavedLanguages);
        setHasSavedPreferences(prevSaved);
        const msg = t.news.drawer.saveFailedMessage;
        setError(msg);
        return { ok: false, error: msg };
      } finally {
        setSaving(false);
      }
    },
    [
      configured,
      hasSavedPreferences,
      savedLanguages,
      topics,
      user,
      t.news.drawer.loginRequiredSave,
      t.news.drawer.savedMessage,
      t.news.drawer.saveFailedMessage,
    ]
  );

  const clearFeedback = useCallback(() => {
    setError(null);
    setSaveMessage(null);
  }, []);

  const value = useMemo<NewsPreferencesContextValue>(
    () => ({
      topics,
      languages,
      loading,
      saving,
      hasSavedPreferences,
      error,
      saveMessage,
      savePreferences,
      clearFeedback,
    }),
    [
      topics,
      languages,
      loading,
      saving,
      hasSavedPreferences,
      error,
      saveMessage,
      savePreferences,
      clearFeedback,
    ]
  );

  return (
    <NewsPreferencesContext.Provider value={value}>
      {children}
    </NewsPreferencesContext.Provider>
  );
}

export function useNewsPreferences(): NewsPreferencesContextValue {
  const ctx = useContext(NewsPreferencesContext);
  if (!ctx) {
    throw new Error("useNewsPreferences must be used inside NewsPreferencesProvider");
  }
  return ctx;
}
