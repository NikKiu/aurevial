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

import {
  getSupabaseClient,
  isSupabaseConfigured,
  type ProfileRow,
  type ThemePreference,
} from "@/lib/supabase";
import { clearGuestWatchlist } from "@/lib/watchlist";

interface AuthResult {
  error: string | null;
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
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isThemePreference(value: string | null | undefined): value is ThemePreference {
  return value === "system" || value === "light" || value === "dark";
}

function translateAuthError(message: string): string {
  const lower = message.toLowerCase();
  if (lower.includes("invalid login credentials")) {
    return "E-Mail oder Passwort ist nicht korrekt.";
  }
  if (lower.includes("email not confirmed")) {
    return "Bitte bestätige zuerst deine E-Mail-Adresse über den zugesandten Link.";
  }
  if (lower.includes("user already registered")) {
    return "Für diese E-Mail-Adresse existiert bereits ein Konto.";
  }
  if (lower.includes("password should be at least")) {
    return "Das Passwort muss mindestens 6 Zeichen lang sein.";
  }
  if (lower.includes("rate limit")) {
    return "Zu viele Anfragen. Bitte warte einen kurzen Moment und versuche es erneut.";
  }
  if (lower.includes("fetch") || lower.includes("network") || lower.includes("timeout")) {
    return "Supabase ist momentan nicht erreichbar. Bitte prüfe deine Verbindung und versuche es erneut.";
  }
  return "Anmeldung oder Registrierung fehlgeschlagen. Bitte prüfe deine Eingaben.";
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const { setTheme } = useTheme();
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
          .select("id, display_name, theme_preference, default_currency, created_at, updated_at")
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
      } catch {
        // Keep app functional even if profile row has not been created yet.
      }
    },
    [setTheme]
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

  const signIn = useCallback(async (email: string, password: string): Promise<AuthResult> => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return { error: "Supabase ist aktuell nicht konfiguriert." };
    }
    try {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      return error ? { error: translateAuthError(error.message) } : { error: null };
    } catch (error) {
      return { error: translateAuthError(error instanceof Error ? error.message : "network error") };
    }
  }, []);

  const signUp = useCallback(
    async (email: string, password: string, displayName?: string): Promise<AuthResult> => {
      const supabase = getSupabaseClient();
      if (!supabase) {
        return { error: "Supabase ist aktuell nicht konfiguriert." };
      }
      const cleanName = (displayName || "").trim().slice(0, 60);
      let data;
      try {
        const result = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: {
            emailRedirectTo: typeof window !== "undefined" ? `${window.location.origin}/login` : undefined,
            ...(cleanName ? { data: { display_name: cleanName } } : {}),
          },
        });
        if (result.error) return { error: translateAuthError(result.error.message) };
        data = result.data;
      } catch (error) {
        return { error: translateAuthError(error instanceof Error ? error.message : "network error") };
      }
      if (data.session?.user) {
        try {
          await supabase.from("profiles").upsert(
            {
              id: data.session.user.id,
              display_name: cleanName || null,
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
    [loadProfile]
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
                  default_currency: null,
                  updated_at: nowIso,
                }
          );
        }
      } catch {
        // Theme continues to work locally even if profile sync fails.
      }
    },
    [session]
  );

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
    }),
    [session, profile, loading, signIn, signUp, signOut, syncThemePreference]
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
