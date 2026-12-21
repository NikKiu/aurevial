"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, RotateCcw, SlidersHorizontal, X } from "lucide-react";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import {
  DEFAULT_SUBSCRIBED_LANGUAGES,
  DEFAULT_SUBSCRIBED_TOPICS,
  NEWS_LANGUAGES,
  NEWS_TOPICS,
} from "@/lib/newsConfig";
import type { NewsLanguage, NewsTopic } from "@/lib/types";
import { interpolate } from "@/locales";

interface NewsPreferencesDrawerProps {
  open: boolean;
  initialTopics: NewsTopic[];
  initialLanguages: NewsLanguage[];
  saving: boolean;
  saveError: string | null;
  onClose: () => void;
  onSave: (topics: NewsTopic[], languages: NewsLanguage[]) => Promise<{ ok: boolean; error?: string }>;
}

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-surface";

function DrawerInner({
  initialTopics,
  initialLanguages,
  saving,
  saveError,
  onClose,
  onSave,
}: Omit<NewsPreferencesDrawerProps, "open">) {
  const { t } = useTranslation();
  const [draftTopics, setDraftTopics] = useState<NewsTopic[]>(initialTopics);
  const [draftLanguages, setDraftLanguages] = useState<NewsLanguage[]>(initialLanguages);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  const toggleLanguage = (code: NewsLanguage) => {
    setLocalError(null);
    setDraftLanguages((prev) => {
      if (prev.includes(code)) {
        if (prev.length === 1) {
          setLocalError(t.news.drawer.errorMinLanguage);
          return prev;
        }
        return prev.filter((item) => item !== code);
      }
      return [...prev, code];
    });
  };

  const toggleTopic = (slug: NewsTopic) => {
    setLocalError(null);
    setDraftTopics((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug]
    );
  };

  const selectAllTopics = () => {
    setLocalError(null);
    setDraftTopics(NEWS_TOPICS.map((item) => item.slug));
  };

  const resetDefaults = () => {
    setLocalError(null);
    setDraftTopics([...DEFAULT_SUBSCRIBED_TOPICS]);
    setDraftLanguages([...DEFAULT_SUBSCRIBED_LANGUAGES]);
  };

  const handleSubmit = async () => {
    if (draftLanguages.length === 0) {
      setLocalError(t.news.drawer.errorMinLanguage);
      return;
    }
    if (draftTopics.length === 0) {
      setLocalError(t.news.drawer.errorMinTopic);
      return;
    }
    setLocalError(null);
    const result = await onSave(draftTopics, draftLanguages);
    if (result.ok) {
      onClose();
    }
  };

  const displayError = localError || saveError;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-labelledby="news-prefs-title"
    >
      <div
        className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
        aria-hidden="true"
        onClick={onClose}
      />

      <div className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-line-strong bg-surface shadow-2xl">
        <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4 sm:px-6">
          <div className="flex items-start gap-3">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand">
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <h2 id="news-prefs-title" className="text-lg font-semibold text-ink">
                {t.news.drawer.title}
              </h2>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-secondary">
                {t.news.drawer.subtitle}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t.news.drawer.closeAria}
            className={`inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-line text-ink-secondary transition hover:bg-elevated hover:text-ink ${FOCUS_RING}`}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </header>

        <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
          {/* Languages */}
          <section aria-labelledby="news-prefs-lang-heading" className="space-y-3">
            <div className="flex items-baseline justify-between gap-2">
              <h3 id="news-prefs-lang-heading" className="text-sm font-semibold text-ink">
                {t.news.drawer.languagesHeading}
              </h3>
              <span className="text-xs text-ink-secondary">{t.news.drawer.minOneLanguage}</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {NEWS_LANGUAGES.map((lang) => {
                const selected = draftLanguages.includes(lang.code);
                return (
                  <button
                    key={lang.code}
                    id={`pref-lang-${lang.code}`}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleLanguage(lang.code)}
                    className={`flex flex-col items-start rounded-xl border px-3 py-2.5 text-left transition ${FOCUS_RING} ${
                      selected
                        ? "border-brand/60 bg-brand-soft text-ink"
                        : "border-line bg-canvas text-ink-secondary hover:border-line-strong hover:text-ink"
                    }`}
                  >
                    <div className="flex w-full items-center justify-between gap-1">
                      <span className="font-mono text-xs font-bold text-ink">{lang.badge}</span>
                      {selected && <Check className="h-3.5 w-3.5 text-brand" aria-hidden="true" />}
                    </div>
                    <span className="mt-1 text-xs font-medium text-ink-secondary">
                      {lang.nativeLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Topics */}
          <section aria-labelledby="news-prefs-topics-heading" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 id="news-prefs-topics-heading" className="text-sm font-semibold text-ink">
                {interpolate(t.news.drawer.topicsHeading, {
                  selected: draftTopics.length,
                  total: NEWS_TOPICS.length,
                })}
              </h3>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={selectAllTopics}
                  className={`rounded px-1.5 py-0.5 font-medium text-brand hover:underline ${FOCUS_RING}`}
                >
                  {t.news.drawer.selectAll}
                </button>
                <span className="text-line-strong" aria-hidden="true">
                  ·
                </span>
                <button
                  type="button"
                  onClick={resetDefaults}
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-medium text-ink-secondary hover:text-ink hover:underline ${FOCUS_RING}`}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  {t.news.drawer.resetDefault}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {NEWS_TOPICS.map((topic) => {
                const selected = draftTopics.includes(topic.slug);
                const localizedTopic = t.news.topics[topic.slug];
                return (
                  <button
                    key={topic.slug}
                    id={`pref-topic-${topic.slug}`}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggleTopic(topic.slug)}
                    className={`flex items-start justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition ${FOCUS_RING} ${
                      selected
                        ? "border-brand/60 bg-brand-soft"
                        : "border-line bg-canvas hover:border-line-strong hover:bg-elevated/60"
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-ink">{localizedTopic.label}</p>
                      <p className="mt-0.5 text-xs leading-snug text-ink-secondary">
                        {localizedTopic.description}
                      </p>
                    </div>
                    <span
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                        selected
                          ? "border-brand bg-brand text-white dark:text-slate-950"
                          : "border-line-strong bg-surface"
                      }`}
                      aria-hidden="true"
                    >
                      {selected && <Check className="h-3.5 w-3.5" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {displayError && (
            <div
              role="alert"
              className="rounded-xl border border-rose-500/35 bg-rose-500/10 px-3.5 py-2.5 text-xs font-medium text-rose-800 dark:text-rose-300"
            >
              {displayError}
            </div>
          )}
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-line bg-surface px-5 py-4 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className={`rounded-xl border border-line-strong bg-canvas px-4 py-2.5 text-sm font-medium text-ink transition hover:bg-elevated ${FOCUS_RING}`}
          >
            {t.common.cancel}
          </button>
          <button
            id="save-news-preferences"
            type="button"
            disabled={saving}
            onClick={() => void handleSubmit()}
            className={`inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400 ${FOCUS_RING}`}
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
            {t.news.drawer.saveButton}
          </button>
        </footer>
      </div>
    </div>
  );
}

export function NewsPreferencesDrawer(props: NewsPreferencesDrawerProps) {
  if (!props.open) {
    return null;
  }
  const key = `${props.initialTopics.join(",")}|${props.initialLanguages.join(",")}`;
  return (
    <DrawerInner
      key={key}
      initialTopics={props.initialTopics}
      initialLanguages={props.initialLanguages}
      saving={props.saving}
      saveError={props.saveError}
      onClose={props.onClose}
      onSave={props.onSave}
    />
  );
}
