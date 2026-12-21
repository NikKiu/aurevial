"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Session, User } from "@supabase/supabase-js";
import { useTheme } from "next-themes";

import { useLocale } from "@/components/i18n/LocaleProvider";
import {
  getSupabaseClient,
  isSupabaseConfigured,
  type LanguagePreference,
  type ProfileRow,
  type ThemePreference,
} from "@/lib/supabase";
import { clearGuestWatchlist } from "@/lib/watchlist";
import { isAppLocale, type TranslationDictionary } from "@/locales";

export type AuthErrorKey = keyof TranslationDictionary["auth"]["errors"];

interface AuthResult {
  error: string | null;
  errorCode?: AuthErrorKey;
  requiresEmailConfirmation?: boolean;
}

interface AuthContextValue {
  user: User | null;
  session: Session | null;
  profile: ProfileRow | null;
  loading: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string, displayName?: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  syncThemePreference: (theme: ThemePreference) => Promise<void>;
  syncLanguagePreference: (language: LanguagePreference) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isThemePreference(value: string | null | undefined): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function translateAuthError(message: string): AuthErrorKey {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "invalidCredentials";
  }
  if (lower.includes("email not confirmed")) {
    return "emailNotConfirmed";
  }
  if (lower.includes("user already registered")) {
    return "alreadyRegistered";
  }
  if (lower.includes("password should be at least")) {
    return "passwordMin";
  }
  if (lower.includes("rate limit")) {
    return "rateLimit";
  }
  if (lower.includes("fetch") || lower.includes("network") || lower.includes("timeout")) {
    return "network";
  }
  return "fallback";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme();
  const { locale, t, applyRemoteLocale, registerRemoteSync } = useLocale();
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<ProfileRow | null>(null);
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured);

  const loadProfile = useCallback(
    async (userId: string) => {
      const supabase = getSupabaseClient();
      if (!supabase) return;
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select(
            "id, display_name, theme_preference, language_preference, default_currency, created_at, updated_at"
          )
          .eq("id", userId)
          .maybeSingle();

        if (error || !data) {
          return;
        }
        const row = data as ProfileRow;
        setProfile(row);
        if (isThemePreference(row.theme_preference)) {
          setTheme(row.theme_preference);
        }
        if (isAppLocale(row.language_preference)) {
          applyRemoteLocale(row.language_preference);
        }
      } catch {
        // Keep app functional even if profile row or column has not been migrated yet.
      }
    },
    [setTheme, applyRemoteLocale]
  );

  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return;
    }

    let active = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) return;
        const currentSession = data.session ?? null;
        setSession(currentSession);
        if (currentSession?.user) {
          void loadProfile(currentSession.user.id);
        }
      })
      .catch(() => {
        if (!active) return;
        setSession(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) return;
      setSession(nextSession);
      if (nextSession?.user) {
        void loadProfile(nextSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(
    async (email: string, password: string): Promise<AuthResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return { error: t.auth.errors.notConfigured, errorCode: "notConfigured" };
      }
      try {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
        if (error) {
          const errorCode = translateAuthError(error.message);
          return { error: t.auth.errors[errorCode], errorCode };
        }
        return { error: null };
      } catch (error) {
        const errorCode = translateAuthError(
          error instanceof Error ? error.message : "network error"
        );
        return { error: t.auth.errors[errorCode], errorCode };
      }
    },
    [t.auth.errors]
  );

  const signUp = useCallback(
    async (email: string, password: string, displayName?: string): Promise<AuthResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return { error: t.auth.errors.notConfigured, errorCode: "notConfigured" };
      }
      const cleanName = (displayName || "").trim().slice(0, 60);
      let data;
      try {
        const result = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo:
              typeof window !== "undefined" ? `${window.location.origin}/login` : undefined,
            ...(cleanName ? { data: { display_name: cleanName } } : {}),
          },
        });
        if (result.error) {
          const errorCode = translateAuthError(result.error.message);
          return { error: t.auth.errors[errorCode], errorCode };
        }
        data = result.data;
      } catch (error) {
        const errorCode = translateAuthError(
          error instanceof Error ? error.message : "network error"
        );
        return { error: t.auth.errors[errorCode], errorCode };
      }
      if (data.session?.user) {
        try {
          await supabase.from("profiles").upsert(
            {
              id: data.session.user.id,
              display_name: cleanName || null,
              language_preference: locale,
              updated_at: new Date().toISOString(),
            },
            { onConflict: "id" }
          );
          await loadProfile(data.session.user.id);
        } catch {
          // Optional profile bootstrap must not block successful auth.
        }
        return { error: null, requiresEmailConfirmation: false };
      }
      return { error: null, requiresEmailConfirmation: true };
    },
    [loadProfile, locale, t.auth.errors]
  );

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    try {
      const { error } = await supabase.auth.signOut();
      if (error) return;
      clearGuestWatchlist();
      setSession(null);
      setProfile(null);
    } catch {
      // Keep local auth state intact if remote logout fails.
    }
  }, []);

  const syncThemePreference = useCallback(
    async (nextTheme: ThemePreference) => {
      const supabase = getSupabaseClient();
      const userId = session?.user?.id;
      if (!supabase || !userId) return;
      try {
        const nowIso = new Date().toISOString();
        const { error } = await supabase.from("profiles").upsert(
          {
            id: userId,
            theme_preference: nextTheme,
            updated_at: nowIso,
          },
          { onConflict: "id" }
        );
        if (!error) {
          setProfile((prev) =>
            prev
              ? { ...prev, theme_preference: nextTheme, updated_at: nowIso }
              : {
                  id: userId,
                  display_name: null,
                  theme_preference: nextTheme,
                  language_preference: locale,
                  default_currency: null,
                  updated_at: nowIso,
                }
          );
        }
      } catch {
        // Theme continues to work locally even if profile sync fails.
      }
    },
    [session, locale]
  );

  const syncLanguagePreference = useCallback(
    async (nextLanguage: LanguagePreference) => {
      const supabase = getSupabaseClient();
      const userId = session?.user?.id;
      if (!supabase || !userId) return;
      try {
        const nowIso = new Date().toISOString();
        const { error } = await supabase.from("profiles").upsert(
          {
            id: userId,
            language_preference: nextLanguage,
            updated_at: nowIso,
          },
          { onConflict: "id" }
        );
        if (!error) {
          setProfile((prev) =>
            prev
              ? { ...prev, language_preference: nextLanguage, updated_at: nowIso }
              : {
                  id: userId,
                  display_name: null,
                  theme_preference: null,
                  language_preference: nextLanguage,
                  default_currency: null,
                  updated_at: nowIso,
                }
          );
        }
      } catch {
        // Language choice continues to work locally even if Supabase sync fails.
      }
    },
    [session]
  );

  useEffect(() => {
    registerRemoteSync(syncLanguagePreference);
    return () => {
      registerRemoteSync(null);
    };
  }, [registerRemoteSync, syncLanguagePreference]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user: session?.user ?? null,
      session,
      profile,
      loading,
      configured: isSupabaseConfigured,
      signIn,
      signUp,
      signOut,
      syncThemePreference,
      syncLanguagePreference,
    }),
    [session, profile, loading, signIn, signUp, signOut, syncThemePreference, syncLanguagePreference]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}
