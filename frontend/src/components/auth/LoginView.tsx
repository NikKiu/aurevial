"use client";

import Link from "next/link";
import { FormEvent, useEffect, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Info,
  LogOut,
  ShieldCheck,
  Star,
} from "lucide-react";

import { useAuth, type AuthErrorKey } from "@/components/auth/AuthProvider";
import { AurevialLogo } from "@/components/AurevialLogo";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import { interpolate } from "@/locales";

type AuthMode = "login" | "signup";
type LoginFormErrorKey =
  | "errorMissingFields"
  | "errorInvalidEmailSubmit"
  | "errorPasswordCriteria"
  | "errorPasswordMismatch"
  | "errorSupabaseUnreachable"
  | "emailInvalidBlur";
type LoginErrorState =
  | { scope: "auth"; key: AuthErrorKey }
  | { scope: "form"; key: LoginFormErrorKey };
type LoginSuccessKey = "successLogin" | "successSignupConfirm" | "successSignupDone";

export function LoginView() {
  const { user, profile, loading, configured, signIn, signUp, signOut } = useAuth();
  const { tickers, syncMode } = useWatchlist();
  const { t } = useTranslation();

  const [mode, setMode] = useState<AuthMode>("login");

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams(window.location.search);
    if (params.get("mode") === "signup") {
      Promise.resolve().then(() => {
        if (active) setMode("signup");
      });
    }
    return () => {
      active = false;
    };
  }, []);
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorState, setErrorState] = useState<LoginErrorState | null>(null);
  const [successKey, setSuccessKey] = useState<LoginSuccessKey | null>(null);

  const error = errorState
    ? errorState.scope === "auth"
      ? t.auth.errors[errorState.key]
      : t.auth[errorState.key]
    : null;
  const successMessage = successKey ? t.auth[successKey] : null;

  const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
  const passwordChecks = [
    { label: t.auth.checkMinLength, valid: password.length >= 8 },
    { label: t.auth.checkUpperLower, valid: /[A-Z]/.test(password) && /[a-z]/.test(password) },
    { label: t.auth.checkNumber, valid: /\d/.test(password) },
  ];
  const passwordValid = passwordChecks.every((item) => item.valid);
  const passwordStrength =
    password.length === 0
      ? ""
      : passwordValid && /[^A-Za-z0-9]/.test(password)
      ? t.auth.strengthStrong
      : passwordValid
      ? t.auth.strengthMedium
      : t.auth.strengthWeak;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorState(null);
    setSuccessKey(null);

    if (!email.trim() || !password) {
      setErrorState({ scope: "form", key: "errorMissingFields" });
      return;
    }
    if (mode === "signup" && !emailValid) {
      setErrorState({ scope: "form", key: "errorInvalidEmailSubmit" });
      return;
    }
    if (mode === "signup" && !passwordValid) {
      setErrorState({ scope: "form", key: "errorPasswordCriteria" });
      return;
    }
    if (mode === "signup" && password !== confirmPassword) {
      setErrorState({ scope: "form", key: "errorPasswordMismatch" });
      return;
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        const res = await signIn(email, password);
        if (res.error || res.errorCode) {
          setErrorState({ scope: "auth", key: res.errorCode ?? "fallback" });
        } else {
          setPassword("");
          setSuccessKey("successLogin");
        }
      } else {
        const res = await signUp(email, password, displayName);
        if (res.error || res.errorCode) {
          setErrorState({ scope: "auth", key: res.errorCode ?? "fallback" });
        } else if (res.requiresEmailConfirmation) {
          setPassword("");
          setSuccessKey("successSignupConfirm");
          setMode("login");
        } else {
          setPassword("");
          setSuccessKey("successSignupDone");
        }
      }
    } catch {
      setErrorState({ scope: "form", key: "errorSupabaseUnreachable" });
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
      t.auth.defaultAccountName;

    return (
      <div className="mx-auto max-w-lg space-y-6 py-6">
        <Link href="/" aria-label={t.nav.homeAria} className="inline-flex">
          <AurevialLogo size={42} />
        </Link>
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
          <div className="flex items-center gap-2 text-brand">
            <ShieldCheck className="h-5 w-5" />
            <span className="font-mono text-xs font-medium uppercase tracking-wider">
              {t.auth.signedInBadge}
            </span>
          </div>
          <h1 className="mt-3 text-2xl font-semibold tracking-tight text-ink">{accountLabel}</h1>
          {user.email && <p className="mt-1 font-mono text-xs text-ink-muted">{user.email}</p>}

          <div className="mt-6 grid grid-cols-2 gap-3 border-y border-line py-4 text-xs">
            <div>
              <p className="text-ink-muted">{t.auth.watchlistLabel}</p>
              <p className="mt-1 font-mono text-base font-semibold text-ink tabular-nums">
                {interpolate(t.auth.tickerCount, { count: tickers.length })}
              </p>
            </div>
            <div>
              <p className="text-ink-muted">{t.auth.syncLabel}</p>
              <p className="mt-1 font-semibold text-positive">
                {syncMode === "supabase" ? t.auth.syncCloudActive : t.auth.syncLocal}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link
              href="/watchlist"
              className="inline-flex items-center gap-2 rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition hover:bg-brand-hover"
            >
              <Star className="h-4 w-4" />
              {t.auth.goToWatchlist}
              <ArrowRight className="h-4 w-4" />
            </Link>
            <button
              id="account-sign-out"
              type="button"
              onClick={() => void signOut()}
              className="inline-flex items-center gap-2 rounded-xl border border-line bg-canvas px-4 py-2.5 text-sm font-semibold text-ink-secondary transition hover:border-line-strong hover:text-ink"
            >
              <LogOut className="h-4 w-4" />
              {t.nav.signOut}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-md space-y-5 py-6">
      <div className="text-center">
        <Link href="/" aria-label={t.nav.homeAria} className="mb-5 inline-flex">
          <AurevialLogo size={42} />
        </Link>
        <p className="font-mono text-xs font-medium uppercase tracking-widest text-brand">
          {t.auth.eyebrow}
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          {mode === "login" ? t.auth.loginTitle : t.auth.signupTitle}
        </h1>
        <p className="mt-1.5 text-sm text-ink-secondary">{t.auth.subtitle}</p>
      </div>

      {!configured && (
        <div className="flex gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs leading-relaxed text-amber-800 dark:text-amber-200">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {t.auth.notConfiguredBefore}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> /{" "}
            <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>).{" "}
            <Link href="/watchlist" className="font-semibold underline">
              {t.auth.notConfiguredLink}
            </Link>{" "}
            {t.auth.notConfiguredAfter}
          </p>
        </div>
      )}

      <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8">
        <div
          className="mb-5 grid grid-cols-2 rounded-lg border border-line bg-elevated/60 p-1 text-xs font-semibold"
          role="tablist"
          aria-label={t.auth.tablistAria}
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "login"}
            onClick={() => {
              setMode("login");
              setErrorState(null);
            }}
            className={`rounded-md py-2 transition ${
              mode === "login" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
            }`}
          >
            {t.auth.tabLogin}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "signup"}
            onClick={() => {
              setMode("signup");
              setErrorState(null);
            }}
            className={`rounded-md py-2 transition ${
              mode === "signup" ? "bg-surface text-ink shadow-xs" : "text-ink-muted hover:text-ink"
            }`}
          >
            {t.auth.tabSignup}
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {mode === "signup" && (
            <div className="space-y-1.5">
              <label htmlFor="auth-display-name" className="block text-xs font-medium text-ink">
                {t.auth.displayNameLabel}{" "}
                <span className="text-ink-muted">{t.auth.optional}</span>
              </label>
              <input
                id="auth-display-name"
                type="text"
                autoComplete="name"
                maxLength={60}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder={t.auth.displayNamePlaceholder}
                className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
            </div>
          )}

          <div className="space-y-1.5">
            <label htmlFor="auth-email" className="block text-xs font-medium text-ink">
              {t.auth.emailLabel}
            </label>
            <input
              id="auth-email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              onBlur={() => {
                if (mode === "signup" && email && !emailValid) {
                  setErrorState({ scope: "form", key: "emailInvalidBlur" });
                }
              }}
              aria-invalid={mode === "signup" && Boolean(email) && !emailValid}
              aria-describedby={mode === "signup" ? "auth-email-feedback" : undefined}
              placeholder={t.auth.emailPlaceholder}
              className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
            />
            {mode === "signup" && email && (
              <p
                id="auth-email-feedback"
                role="status"
                className={`text-xs ${
                  emailValid
                    ? "text-positive"
                    : "text-negative"
                }`}
              >
                {emailValid ? t.auth.emailValid : t.auth.emailInvalid}
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="auth-password" className="block text-xs font-medium text-ink">
              {t.auth.passwordLabel}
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
                placeholder={mode === "signup" ? t.auth.passwordPlaceholderSignup : "••••••••"}
                className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 pr-11 text-sm text-ink placeholder:text-ink-muted focus:border-brand focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                aria-label={showPassword ? t.auth.hidePasswordAria : t.auth.showPasswordAria}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-secondary hover:text-ink"
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {mode === "signup" && (
              <div id="auth-password-feedback" role="status" className="space-y-1 pt-1 text-xs">
                <p className="font-medium text-ink-secondary">
                  {t.auth.passwordStrengthLabel}: {passwordStrength || t.auth.strengthEmpty}
                </p>
                {passwordChecks.map((check) => (
                  <p
                    key={check.label}
                    className={
                      check.valid
                        ? "text-positive"
                        : "text-ink-secondary"
                    }
                  >
                    {check.valid ? "✓" : "○"} {check.label}
                  </p>
                ))}
              </div>
            )}
          </div>

          {mode === "signup" && (
            <div className="space-y-1.5">
              <label htmlFor="auth-confirm-password" className="block text-xs font-medium text-ink">
                {t.auth.confirmPasswordLabel}
              </label>
              <div className="relative">
                <input
                  id="auth-confirm-password"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(event) => setConfirmPassword(event.target.value)}
                  aria-invalid={Boolean(confirmPassword) && confirmPassword !== password}
                  aria-describedby="auth-confirm-feedback"
                  className="w-full rounded-lg border border-line bg-canvas px-3.5 py-2.5 pr-11 text-sm text-ink focus:border-brand focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((value) => !value)}
                  aria-label={
                    showConfirmPassword ? t.auth.hideConfirmAria : t.auth.showConfirmAria
                  }
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-ink-secondary hover:text-ink"
                >
                  {showConfirmPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {confirmPassword && (
                <p
                  id="auth-confirm-feedback"
                  role="status"
                  className={`text-xs ${
                    confirmPassword === password
                      ? "text-positive"
                      : "text-negative"
                  }`}
                >
                  {confirmPassword === password ? t.auth.confirmMatch : t.auth.confirmMismatch}
                </p>
              )}
            </div>
          )}

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-negative-border bg-negative-soft px-3.5 py-2 text-xs text-negative"
            >
              {error}
            </p>
          )}

          {successMessage && (
            <p className="flex items-start gap-2 rounded-lg border border-positive-border bg-positive-soft px-3.5 py-2 text-xs text-positive">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{successMessage}</span>
            </p>
          )}

          <button
            id="auth-submit"
            type="submit"
            disabled={
              !configured ||
              submitting ||
              (mode === "signup" && (!emailValid || !passwordValid || password !== confirmPassword))
            }
            className="w-full rounded-xl bg-brand px-4 py-2.5 text-sm font-semibold text-brand-ink transition hover:bg-brand-hover disabled:cursor-not-allowed disabled:opacity-50"
          >
            {submitting
              ? t.auth.submitLoading
              : mode === "login"
              ? t.auth.submitLogin
              : t.auth.submitSignup}
          </button>
        </form>

        <p className="mt-5 text-center text-xs leading-relaxed text-ink-muted">
          {t.auth.securityNoteBefore}{" "}
          <span className="font-medium text-ink-secondary">Supabase Auth</span>
          {t.auth.securityNoteAfter}
        </p>
      </div>
    </div>
  );
}
