"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { ArrowRight, CheckCircle2, Eye, EyeOff, Info, LogOut, ShieldCheck, Star } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";

type AuthMode = "login" | "signup";

export function LoginView() {
  const { user, profile, loading, configured, signIn, signUp, signOut } = useAuth();
  const { tickers, syncMode } = useWatchlist();

  const [mode, setMode] = useState<AuthMode>("login");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const passwordChecks = [
    { label: "Mindestens 8 Zeichen", valid: password.length >= 8 },
    { label: "Groß- und Kleinbuchstabe", valid: /[A-Z]/.test(password) && /[a-z]/.test(password) },
    { label: "Mindestens eine Zahl", valid: /\d/.test(password) },
  ];
  const passwordValid = passwordChecks.every((item) => item.valid);
  const passwordStrength = password.length === 0 ? "" : passwordValid && /[^A-Za-z0-9]/.test(password) ? "Stark" : passwordValid ? "Mittel" : "Schwach";

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSuccessMessage(null);

    if (!email.trim() || !password) {
      setError("Bitte gib E-Mail-Adresse und Passwort ein.");
      return;
    }
    if (mode === "signup" && !emailValid) {
      setError("Bitte gib eine gültige E-Mail-Adresse ein, zum Beispiel name@beispiel.de.");
      return;
    }
    if (mode === "signup" && !passwordValid) {
      setError("Bitte erfülle zuerst alle Passwortkriterien.");
      return;
    }
    if (mode === "signup" && password !== confirmPassword) {
      setError("Die Passwörter stimmen nicht überein.");
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        const res = await signIn(email, password);
        if (res.error) {
          setError(res.error);
        } else {
          setPassword("");
          setSuccessMessage("Erfolgreich angemeldet.");
        }
      } else {
        const res = await signUp(email, password, displayName);
        if (res.error) {
          setError(res.error);
        } else if (res.requiresEmailConfirmation) {
          setPassword("");
          setSuccessMessage(
            "Konto erstellt! Bitte bestätige deine E-Mail-Adresse über den zugesandten Link und melde dich danach an."
          );
          setMode("login");
        } else {
          setPassword("");
          setSuccessMessage("Konto erfolgreich erstellt und angemeldet.");
        }
      }
    } catch {
      setError("Verbindung zu Supabase fehlgeschlagen. Bitte prüfe deine Verbindung und versuche es erneut.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-md py-12">
        <div className="h-72 animate-pulse rounded-2xl border border-line bg-surface" />
      </div>
    );
  }

  if (user) {
    const accountLabel =
      profile?.display_name ||
      (typeof user.user_metadata?.display_name === "string"
        ? user.user_metadata.display_name
        : null) ||
      user.email ||
      "MarketPulse-Konto";

    return (
      <div className="mx-auto max-w-lg space-y-6 py-6">
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <div className="flex items-center gap-2 text-brand">
            <ShieldCheck className="h-5 w-5" />
            <span className="font-mono text-xs font-medium uppercase tracking-wider">
              Angemeldet via Supabase Auth
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">{accountLabel}</h1>
          {user.email && (
            <p className="mt-1 font-mono text-xs text-ink-muted">{user.email}</p>
          )}

          <div className="mt-6 grid grid-cols-2 gap-3 border-y border-line py-4 text-xs">
            <div>
              <p className="text-ink-muted">Watchlist</p>
              <p className="mt-1 font-mono text-base font-semibold text-ink tabular-nums">
                {tickers.length} Ticker
              </p>
            </div>
            <div>
              <p className="text-ink-muted">Synchronisation</p>
              <p className="mt-1 font-semibold text-emerald-600 dark:text-emerald-400">
                {syncMode === "supabase" ? "Cloud aktiv" : "Lokal"}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/watchlist"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover"
            >
              <Star className="h-4 w-4" />
              Zur Watchlist
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              id="account-sign-out"
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-canvas px-4 py-2.5 text-sm font-semibold text-ink-secondary transition hover:border-line-strong hover:text-ink"
            >
              <LogOut className="h-4 w-4" />
              Abmelden
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-5 py-6">
      <div className="text-center">
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
          Konto &amp; Watchlist
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {mode === "login" ? "Anmelden" : "Konto erstellen"}
        </h1>
        <p className="mt-1.5 text-sm text-ink-secondary">
          Synchronisiere deine Favoriten und Design-Einstellungen sicher über alle Geräte.
        </p>
      </div>

      {!configured && (
        <div className="flex gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Supabase ist in dieser Umgebung noch nicht konfiguriert (
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> /{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>). Du kannst die{" "}
            <Link href="/watchlist" className="font-semibold underline">
              Watchlist als Gast
            </Link>{" "}
            weiterhin lokal im Browser nutzen.
          </p>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <div
          className="mb-5 grid grid-cols-2 rounded-lg border border-line bg-elevated/60 p-1 text-xs font-semibold"
          role="tablist"
          aria-label="Anmeldung oder Registrierung"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => {
              setMode("login");
              setError(null);
            }}
            className={`rounded-md py-2 transition ${
              mode === "login" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
            }`}
          >
            Anmelden
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => {
              setMode("signup");
              setError(null);
            }}
            className={`rounded-md py-2 transition ${
              mode === "signup" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
            }`}
          >
            Registrieren
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {mode === "signup" && (
            <div className="space-y-1.5">
              <label htmlFor="auth-display-name" className="block text-xs font-medium text-ink">
                Anzeigename <span className="text-ink-muted">(optional)</span>
              </label>
              <input
                id="auth-display-name"
                type="text"
                autoComplete="name"
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="z. B. Max"
                className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-ink">
              E-Mail-Adresse
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => { if (mode === "signup" && email && !emailValid) setError("Bitte prüfe das Format deiner E-Mail-Adresse."); }}
              aria-invalid={mode === "signup" && Boolean(email) && !emailValid}
              aria-describedby={mode === "signup" ? "auth-email-feedback" : undefined}
              placeholder="name@beispiel.de"
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
            {mode === "signup" && email && <p id="auth-email-feedback" role="status" className={`text-xs ${emailValid ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>{emailValid ? "E-Mail-Format ist gültig." : "Bitte gib eine gültige E-Mail-Adresse ein."}</p>}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-xs font-medium text-ink">
              Passwort
            </label>
            <div className="relative">
            <input
              id="auth-password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={mode === "signup" ? 8 : undefined}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={mode === "signup" && Boolean(password) && !passwordValid}
              aria-describedby={mode === "signup" ? "auth-password-feedback" : undefined}
              placeholder={mode === "signup" ? "Mindestens 8 Zeichen" : "••••••••"}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 pr-11 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
            <button type="button" onClick={() => setShowPassword((value) => !value)} aria-label={showPassword ? "Passwort verbergen" : "Passwort anzeigen"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-secondary hover:text-ink">{showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </div>
            {mode === "signup" && <div id="auth-password-feedback" role="status" className="space-y-1 pt-1 text-xs"><p className="font-medium text-ink-secondary">Passwortstärke: {passwordStrength || "noch nicht eingegeben"}</p>{passwordChecks.map((check) => <p key={check.label} className={check.valid ? "text-emerald-700 dark:text-emerald-300" : "text-ink-secondary"}>{check.valid ? "✓" : "○"} {check.label}</p>)}</div>}
          </div>

          {mode === "signup" && <div className="space-y-1.5"><label htmlFor="auth-confirm-password" className="block text-xs font-medium text-ink">Passwort bestätigen</label><div className="relative"><input id="auth-confirm-password" type={showConfirmPassword ? "text" : "password"} autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} aria-invalid={Boolean(confirmPassword) && confirmPassword !== password} aria-describedby="auth-confirm-feedback" className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 pr-11 text-sm text-ink focus:border-brand focus:outline-none" /><button type="button" onClick={() => setShowConfirmPassword((value) => !value)} aria-label={showConfirmPassword ? "Bestätigung verbergen" : "Bestätigung anzeigen"} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-secondary hover:text-ink">{showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button></div>{confirmPassword && <p id="auth-confirm-feedback" role="status" className={`text-xs ${confirmPassword === password ? "text-emerald-700 dark:text-emerald-300" : "text-rose-700 dark:text-rose-300"}`}>{confirmPassword === password ? "Passwörter stimmen überein." : "Passwörter stimmen noch nicht überein."}</p>}</div>}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2 text-xs text-rose-700 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          {successMessage && (
            <p className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2 text-xs text-emerald-800 dark:text-emerald-200">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{successMessage}</span>
            </p>
          )}

          <button
            id="auth-submit"
            type="submit"
            disabled={!configured || submitting || (mode === "signup" && (!emailValid || !passwordValid || password !== confirmPassword))}
            className="w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? "Bitte warten …"
              : mode === "login"
              ? "Anmelden"
              : "Konto erstellen"}
          </button>
        </form>

        <p className="mt-5 text-center text-[11px] leading-relaxed text-ink-muted">
          Authentifizierung erfolgt ausschließlich verschlüsselt über{" "}
          <span className="font-medium text-ink-secondary">Supabase Auth</span>. Es werden keine
          Passwörter in MarketPulse-Tabellen gespeichert.
        </p>
      </div>
    </div>
  );
}
