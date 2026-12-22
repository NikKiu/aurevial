"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  ExternalLink,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTheme } from "next-themes";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { NEWS_LANGUAGES } from "@/lib/newsConfig";
import { getSafeExternalUrl } from "@/lib/security";
import type { NewsLanguage, NewsTopic, SentimentLabel } from "@/lib/types";
import { getIntlLocale, interpolate } from "@/locales";

interface BriefingSegment {
  startSec: number;
  endSec: number;
  text: string;
  headline: string;
  topic: string;
  sentiment: SentimentLabel;
  source: string;
  url: string;
}

interface BriefingManifest {
  date: string;
  lang: NewsLanguage;
  durationSec: number;
  mood: SentimentLabel;
  segments: BriefingSegment[];
}

interface AudioGraph {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  analyser: AnalyserNode;
  audioEl: HTMLAudioElement;
}

interface FetchState {
  key: string;
  manifest: BriefingManifest | null;
  error: boolean;
}

const BRIEFING_BASE_URL = (process.env.NEXT_PUBLIC_BRIEFING_BASE_URL || "/briefing").replace(
  /\/+$/,
  ""
);

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

const SENTIMENT_PILL_STYLE: Record<SentimentLabel, string> = {
  positive: "bg-positive-soft text-positive",
  neutral: "bg-elevated text-ink-secondary",
  negative: "bg-negative-soft text-negative",
};

const SENTIMENT_DOT_STYLE: Record<SentimentLabel, string> = {
  positive: "bg-positive",
  neutral: "bg-line-strong",
  negative: "bg-negative",
};

const KNOWN_TOPICS = new Set<NewsTopic>([
  "macro",
  "equities",
  "tech_ai",
  "crypto",
  "energy_commodities",
  "dach_eu",
  "us_markets",
  "geopolitics",
]);

function StageSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="flex flex-col items-center gap-3 text-ink-muted">
        <div className="h-24 w-24 animate-pulse rounded-full border border-gold/25 bg-elevated/70" />
        <div className="h-2.5 w-20 animate-pulse rounded-full bg-elevated/80" />
      </div>
    </div>
  );
}

const PandaModeratorCanvas = dynamic(
  () => import("./PandaModeratorCanvas").then((mod) => mod.PandaModeratorCanvas),
  {
    ssr: false,
    loading: () => <StageSkeleton />,
  }
);

const emptySubscribe = () => () => {};

function subscribeReducedMotion(callback: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
  mq.addEventListener("change", callback);
  return () => mq.removeEventListener("change", callback);
}

function getReducedMotionSnapshot(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function formatClock(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${secs.toString().padStart(2, "0")}`;
}

function formatEditionDate(dateStr: string, intlLocale: string): string {
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return dateStr;
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  try {
    return new Intl.DateTimeFormat(intlLocale, {
      day: "numeric",
      month: "long",
      timeZone: "UTC",
    }).format(dt);
  } catch {
    return dateStr;
  }
}

function isValidSentiment(value: unknown): value is SentimentLabel {
  return value === "positive" || value === "neutral" || value === "negative";
}

function parseManifest(raw: unknown): BriefingManifest | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.date !== "string" ||
    (candidate.lang !== "de" && candidate.lang !== "en" && candidate.lang !== "ru") ||
    typeof candidate.durationSec !== "number" ||
    !Number.isFinite(candidate.durationSec) ||
    !Array.isArray(candidate.segments) ||
    candidate.segments.length === 0
  ) {
    return null;
  }

  const segments: BriefingSegment[] = [];
  for (const item of candidate.segments) {
    if (!item || typeof item !== "object") return null;
    const seg = item as Record<string, unknown>;
    if (
      typeof seg.startSec !== "number" ||
      typeof seg.endSec !== "number" ||
      typeof seg.text !== "string" ||
      typeof seg.headline !== "string" ||
      typeof seg.topic !== "string" ||
      typeof seg.source !== "string" ||
      typeof seg.url !== "string"
    ) {
      return null;
    }
    segments.push({
      startSec: seg.startSec,
      endSec: seg.endSec,
      text: seg.text,
      headline: seg.headline,
      topic: seg.topic,
      sentiment: isValidSentiment(seg.sentiment) ? seg.sentiment : "neutral",
      source: seg.source,
      url: seg.url,
    });
  }

  return {
    date: candidate.date,
    lang: candidate.lang,
    durationSec: candidate.durationSec,
    mood: isValidSentiment(candidate.mood) ? candidate.mood : "neutral",
    segments,
  };
}

function getActiveSegmentIndex(segments: BriefingSegment[], currentTime: number): number {
  if (segments.length === 0) return 0;
  for (let i = 0; i < segments.length; i += 1) {
    if (currentTime >= segments[i].startSec && currentTime < segments[i].endSec) {
      return i;
    }
  }
  return currentTime >= segments[segments.length - 1].endSec ? segments.length - 1 : 0;
}

export function DailyBriefingPlayer() {
  const { locale, localeRevision, t } = useTranslation();
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false
  );
  const isDark = mounted ? resolvedTheme !== "light" : true;
  const intlLocale = getIntlLocale(locale);
  const playerCopy = t.news.briefing.player;

  const [langOverride, setLangOverride] = useState<{
    revision: number;
    value: NewsLanguage;
  } | null>(null);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [fetchState, setFetchState] = useState<FetchState | null>(null);
  const [audioErrorKey, setAudioErrorKey] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25>(1);
  const [timeState, setTimeState] = useState<{ key: string; time: number; duration: number }>({
    key: "",
    time: 0,
    duration: 0,
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioGraphRef = useRef<AudioGraph | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const isPlayingRef = useRef(false);
  const progressBarRef = useRef<HTMLDivElement | null>(null);

  const playerLang: NewsLanguage =
    langOverride && langOverride.revision === localeRevision ? langOverride.value : locale;
  const requestKey = `${playerLang}:${reloadNonce}`;
  const manifestUrl = `${BRIEFING_BASE_URL}/briefing-${playerLang}.json`;
  const audioUrl = `${BRIEFING_BASE_URL}/briefing-${playerLang}.mp3`;

  const isLoading = fetchState === null || fetchState.key !== requestKey;
  const activeManifest =
    fetchState && fetchState.key === requestKey ? fetchState.manifest : null;
  const hasManifestError =
    fetchState !== null && fetchState.key === requestKey && fetchState.error;
  const hasAudioError = audioErrorKey === requestKey;
  const showFallback = !isLoading && (!activeManifest || hasManifestError || hasAudioError);

  const currentTime = timeState.key === requestKey ? timeState.time : 0;
  const loadedDuration = timeState.key === requestKey ? timeState.duration : 0;
  const totalDuration = useMemo(() => {
    if (loadedDuration > 0) return loadedDuration;
    return activeManifest?.durationSec ?? 0;
  }, [activeManifest, loadedDuration]);

  const progressPct =
    totalDuration > 0 ? Math.min(100, Math.max(0, (currentTime / totalDuration) * 100)) : 0;

  const activeSegmentIndex = useMemo(
    () => (activeManifest ? getActiveSegmentIndex(activeManifest.segments, currentTime) : 0),
    [activeManifest, currentTime]
  );
  const activeSegment = activeManifest?.segments[activeSegmentIndex] ?? null;
  const safeSourceUrl = activeSegment ? getSafeExternalUrl(activeSegment.url) : null;

  const moodLabel = useMemo(() => {
    if (!activeManifest) return t.news.briefing.moodNeutral;
    if (activeManifest.mood === "positive") return t.news.briefing.moodPositive;
    if (activeManifest.mood === "negative") return t.news.briefing.moodNegative;
    return t.news.briefing.moodNeutral;
  }, [activeManifest, t.news.briefing]);

  const resolveTopicLabel = useCallback(
    (topic: string): string => {
      if (topic === "overview") return playerCopy.topics.overview;
      if (topic === "summary") return playerCopy.topics.summary;
      if (KNOWN_TOPICS.has(topic as NewsTopic)) {
        return t.news.topics[topic as NewsTopic]?.label ?? topic;
      }
      return topic;
    },
    [playerCopy.topics, t.news.topics]
  );

  // Fetch briefing JSON manifest for the selected language
  useEffect(() => {
    const controller = new AbortController();
    fetch(manifestUrl, { signal: controller.signal, cache: "no-cache" })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        return res.json() as Promise<unknown>;
      })
      .then((json) => {
        if (controller.signal.aborted) return;
        const parsed = parseManifest(json);
        if (!parsed) {
          setFetchState({ key: requestKey, manifest: null, error: true });
          return;
        }
        setFetchState({ key: requestKey, manifest: parsed, error: false });
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setFetchState({ key: requestKey, manifest: null, error: true });
      });

    return () => {
      controller.abort();
    };
  }, [manifestUrl, requestKey]);

  // Reset DOM audio element cleanly whenever language or reload key changes
  useEffect(() => {
    const el = audioRef.current;
    isPlayingRef.current = false;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
  }, [requestKey]);

  // Imperatively mirror playback rate and mute state
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.playbackRate = playbackRate;
    el.muted = isMuted;
  }, [playbackRate, isMuted, activeManifest]);

  // Clean up Web Audio graph and HTMLAudioElement on unmount
  useEffect(() => {
    const el = audioRef.current;
    return () => {
      isPlayingRef.current = false;
      if (el) {
        el.pause();
      }
      const graph = audioGraphRef.current;
      if (graph) {
        try {
          graph.source.disconnect();
        } catch {
          // Ignore disconnect errors on already-released nodes.
        }
        try {
          graph.analyser.disconnect();
        } catch {
          // Ignore disconnect errors on already-released nodes.
        }
        void graph.ctx.close().catch(() => {});
        audioGraphRef.current = null;
      }
      analyserRef.current = null;
    };
  }, []);

  const ensureAudioAnalyser = useCallback(async (audioEl: HTMLAudioElement): Promise<void> => {
    try {
      const existing = audioGraphRef.current;
      if (existing && existing.audioEl === audioEl) {
        analyserRef.current = existing.analyser;
        if (existing.ctx.state === "suspended") {
          await existing.ctx.resume();
        }
        return;
      }

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(audioEl);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      source.connect(analyser);
      analyser.connect(ctx.destination);

      audioGraphRef.current = { ctx, source, analyser, audioEl };
      analyserRef.current = analyser;

      if (ctx.state === "suspended") {
        await ctx.resume();
      }
    } catch {
      // Allow normal audio playback even if Web Audio API is restricted or already bound.
    }
  }, []);

  const handleTogglePlay = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !activeManifest || hasAudioError) return;

    if (el.paused || el.ended) {
      if (el.ended) {
        el.currentTime = 0;
        setTimeState({ key: requestKey, time: 0, duration: totalDuration });
      }
      el.playbackRate = playbackRate;
      el.muted = isMuted;
      await ensureAudioAnalyser(el);
      try {
        await el.play();
      } catch {
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
    } else {
      el.pause();
    }
  }, [activeManifest, ensureAudioAnalyser, hasAudioError, isMuted, playbackRate, requestKey, totalDuration]);

  const handleSeekTo = useCallback(
    (nextTime: number) => {
      const el = audioRef.current;
      const maxDuration = totalDuration > 0 ? totalDuration : 0;
      const clamped = Math.min(maxDuration, Math.max(0, nextTime));
      if (el && Number.isFinite(clamped)) {
        try {
          el.currentTime = clamped;
        } catch {
          // Ignore seek errors before audio metadata finishes loading.
        }
      }
      setTimeState({ key: requestKey, time: clamped, duration: maxDuration });
    },
    [requestKey, totalDuration]
  );

  const handleProgressPointer = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar || totalDuration <= 0) return;
      const rect = bar.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
      handleSeekTo(ratio * totalDuration);
    },
    [handleSeekTo, totalDuration]
  );

  const handleProgressKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLDivElement>) => {
      if (totalDuration <= 0) return;
      if (e.key === "ArrowRight") {
        e.preventDefault();
        handleSeekTo(currentTime + 5);
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handleSeekTo(currentTime - 5);
      } else if (e.key === "Home") {
        e.preventDefault();
        handleSeekTo(0);
      } else if (e.key === "End") {
        e.preventDefault();
        handleSeekTo(totalDuration);
      }
    },
    [currentTime, handleSeekTo, totalDuration]
  );

  const handleSelectLanguage = useCallback((nextLang: NewsLanguage) => {
    const el = audioRef.current;
    isPlayingRef.current = false;
    if (el) {
      el.pause();
    }
    setIsPlaying(false);
    setLangOverride({ revision: localeRevision, value: nextLang });
  }, [localeRevision]);

  const handleRetry = useCallback(() => {
    setAudioErrorKey(null);
    setIsPlaying(false);
    isPlayingRef.current = false;
    setReloadNonce((n) => n + 1);
  }, []);

  const handleToggleSpeed = useCallback(() => {
    setPlaybackRate((prev) => (prev === 1 ? 1.25 : 1));
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => !prev);
  }, []);

  const languageDisplayName = t.news.languageNames[playerLang] ?? playerLang.toUpperCase();

  return (
    <section
      aria-label={playerCopy.hostTitle}
      className="editorial-surface relative overflow-hidden rounded-2xl"
    >
      <div
        className="h-[2px] w-full bg-gradient-to-r from-transparent via-gold/75 to-transparent"
        aria-hidden="true"
      />

      {/* Always mount a single HTMLAudioElement so MediaElementSource stays bound once per lifetime */}
      <audio
        ref={audioRef}
        crossOrigin="anonymous"
        preload="metadata"
        src={activeManifest ? audioUrl : undefined}
        onPlay={() => {
          isPlayingRef.current = true;
          setIsPlaying(true);
        }}
        onPause={() => {
          isPlayingRef.current = false;
          setIsPlaying(false);
        }}
        onEnded={() => {
          isPlayingRef.current = false;
          setIsPlaying(false);
          const dur = audioRef.current?.duration;
          const safeDur =
            typeof dur === "number" && Number.isFinite(dur) && dur > 0 ? dur : totalDuration;
          setTimeState({ key: requestKey, time: safeDur, duration: safeDur });
        }}
        onLoadedMetadata={(e) => {
          const dur = e.currentTarget.duration;
          if (Number.isFinite(dur) && dur > 0) {
            setTimeState((prev) => ({
              key: requestKey,
              time: prev.key === requestKey ? prev.time : 0,
              duration: dur,
            }));
          }
        }}
        onTimeUpdate={(e) => {
          const tVal = e.currentTarget.currentTime;
          const dur = e.currentTarget.duration;
          setTimeState((prev) => ({
            key: requestKey,
            time: Number.isFinite(tVal) ? tVal : 0,
            duration:
              Number.isFinite(dur) && dur > 0
                ? dur
                : prev.key === requestKey
                  ? prev.duration
                  : activeManifest?.durationSec ?? 0,
          }));
        }}
        onError={() => {
          if (!activeManifest) return;
          isPlayingRef.current = false;
          setIsPlaying(false);
          setAudioErrorKey(requestKey);
        }}
      />

      {showFallback ? (
        <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between sm:p-7">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-gold-soft text-gold-text">
              <Headphones className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center rounded-full border border-gold/30 bg-gold-soft px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-gold-text uppercase">
                  {playerCopy.studioBadge}
                </span>
                <span className="font-mono text-[11px] font-bold text-ink-muted uppercase">
                  {playerLang.toUpperCase()}
                </span>
              </div>
              <h2 className="text-base font-semibold tracking-tight text-ink">
                {playerCopy.unavailableTitle}
              </h2>
              <p className="max-w-xl text-sm leading-relaxed text-ink-secondary">
                {interpolate(playerCopy.unavailableBody, { lang: languageDisplayName })}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
            <div
              className="inline-flex items-center rounded-lg border border-line/80 bg-elevated/80 p-0.5"
              role="group"
              aria-label={playerCopy.languageGroupAria}
            >
              {NEWS_LANGUAGES.map((lang) => {
                const active = playerLang === lang.code;
                return (
                  <button
                    key={lang.code}
                    type="button"
                    aria-pressed={active}
                    onClick={() => handleSelectLanguage(lang.code)}
                    className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold uppercase transition ${FOCUS_RING} ${
                      active
                        ? "bg-surface text-brand shadow-xs"
                        : "text-ink-secondary hover:text-ink"
                    }`}
                  >
                    {lang.badge}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={handleRetry}
              className={`inline-flex items-center gap-1.5 rounded-lg border border-line-strong/80 bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-gold/50 hover:text-brand ${FOCUS_RING}`}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{playerCopy.retryButton}</span>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Main Bento Studio Layout */}
          <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-12">
            {/* Left: 3D Panda Moderator Stage */}
            <div
              className="relative flex h-[250px] flex-col overflow-hidden rounded-xl border border-line/80 sm:h-[280px] lg:col-span-5 lg:h-[300px]"
              style={{
                background: isDark
                  ? "radial-gradient(circle at 50% 42%, rgba(229,199,107,0.16) 0%, rgba(17,34,77,0.45) 48%, rgba(6,9,19,0.92) 100%)"
                  : "radial-gradient(circle at 50% 40%, rgba(229,199,107,0.18) 0%, rgba(246,245,241,0.92) 56%, rgba(235,230,218,0.85) 100%)",
              }}
            >
              {/* Top status chrome */}
              <div className="pointer-events-none absolute inset-x-3 top-3 z-10 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-gold/30 bg-surface/80 px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider text-gold-text uppercase backdrop-blur-md">
                  <Headphones className="h-3 w-3" aria-hidden="true" />
                  <span>{playerCopy.studioBadge}</span>
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider uppercase backdrop-blur-md transition-colors ${
                    isPlaying
                      ? "border-gold/50 bg-surface/85 text-gold-text"
                      : "border-line/70 bg-surface/75 text-ink-secondary"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isPlaying ? "animate-pulse bg-gold" : "bg-line-strong"
                    }`}
                    aria-hidden="true"
                  />
                  <span>{isPlaying ? playerCopy.statusOnAir : playerCopy.statusReady}</span>
                  <span className="flex h-3 items-end gap-[2px]" aria-hidden="true">
                    {[0, 0.2, 0.4, 0.12].map((delay, idx) => (
                      <span
                        key={idx}
                        className={`w-[2px] rounded-full bg-gold transition-transform ${
                          isPlaying ? "briefing-eq-bar h-3" : "h-1 opacity-45"
                        }`}
                        style={isPlaying ? { animationDelay: `${delay}s` } : undefined}
                      />
                    ))}
                  </span>
                </span>
              </div>

              {/* 3D Canvas */}
              <div className="h-full w-full">
                <PandaModeratorCanvas
                  analyserRef={analyserRef}
                  isPlayingRef={isPlayingRef}
                  isPlaying={isPlaying}
                  isDark={isDark}
                  reducedMotion={reducedMotion}
                  fallbackLabel={playerCopy.webglFallback}
                  canvasAriaLabel={playerCopy.canvasAria}
                />
              </div>

              {/* Bottom edition & mood pill */}
              <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full border border-line/70 bg-surface/80 px-2.5 py-1 font-mono text-[10px] font-medium text-ink-secondary backdrop-blur-md tabular-nums">
                  {activeManifest
                    ? interpolate(playerCopy.dateLabel, {
                        date: formatEditionDate(activeManifest.date, intlLocale),
                      })
                    : playerCopy.hostTitle}
                </span>
                {activeManifest && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold backdrop-blur-md ${
                      SENTIMENT_PILL_STYLE[activeManifest.mood]
                    }`}
                  >
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        SENTIMENT_DOT_STYLE[activeManifest.mood]
                      }`}
                      aria-hidden="true"
                    />
                    {moodLabel}
                  </span>
                )}
              </div>
            </div>

            {/* Right: Synchronized Topic Card + Dynamic Subtitles */}
            <div className="flex flex-col justify-between gap-3.5 lg:col-span-7">
              {isLoading ? (
                <div className="flex h-full min-h-[250px] flex-col items-center justify-center gap-3 rounded-xl border border-line/70 bg-surface/55 p-6 text-center">
                  <Loader2 className="h-5 w-5 animate-spin text-gold-text" aria-hidden="true" />
                  <p className="text-sm text-ink-secondary">{playerCopy.loadingLabel}</p>
                </div>
              ) : activeManifest && activeSegment ? (
                <>
                  {/* Synchronized Topic Card */}
                  <div className="flex flex-1 flex-col justify-between rounded-xl border border-line/80 bg-surface/65 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
                    <div
                      key={`${requestKey}-seg-${activeSegmentIndex}`}
                      className="editorial-fade-in space-y-3.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="inline-flex items-center rounded-full border border-gold/35 bg-gold-soft px-2.5 py-0.5 text-[11px] font-semibold tracking-wide text-gold-text">
                            {resolveTopicLabel(activeSegment.topic)}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              SENTIMENT_PILL_STYLE[activeSegment.sentiment]
                            }`}
                          >
                            <span
                              className={`h-1.5 w-1.5 rounded-full ${
                                SENTIMENT_DOT_STYLE[activeSegment.sentiment]
                              }`}
                              aria-hidden="true"
                            />
                            {t.sentiment[activeSegment.sentiment] || t.sentiment.neutral}
                          </span>
                        </div>

                        <span className="font-mono text-[11px] font-medium text-ink-muted tabular-nums">
                          {interpolate(playerCopy.segmentCounter, {
                            current: activeSegmentIndex + 1,
                            total: activeManifest.segments.length,
                          })}
                        </span>
                      </div>

                      <h2 className="text-lg font-semibold leading-snug tracking-tight text-ink sm:text-[1.2rem]">
                        {activeSegment.headline}
                      </h2>

                      <div className="flex flex-wrap items-center gap-3 text-xs text-ink-secondary">
                        <span className="font-medium text-ink-muted">{activeSegment.source}</span>
                        {safeSourceUrl && (
                          <a
                            href={safeSourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`inline-flex items-center gap-1 font-semibold text-gold-text transition hover:text-ink ${FOCUS_RING}`}
                          >
                            <span>{playerCopy.sourceOpen}</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Interactive Chapter Pills */}
                    <div className="mt-5 flex flex-wrap items-center gap-1.5">
                      {activeManifest.segments.map((seg, idx) => {
                        const active = idx === activeSegmentIndex;
                        return (
                          <button
                            key={`${requestKey}-jump-${idx}`}
                            type="button"
                            onClick={() => handleSeekTo(seg.startSec)}
                            aria-current={active ? "step" : undefined}
                            aria-label={interpolate(playerCopy.segmentJumpAria, {
                              index: idx + 1,
                              headline: seg.headline,
                            })}
                            className={`group flex h-6 items-center gap-1.5 rounded-full border px-2 font-mono text-[10px] font-semibold transition tabular-nums ${FOCUS_RING} ${
                              active
                                ? "border-gold/55 bg-gold-soft text-gold-text"
                                : "border-line/70 bg-elevated/60 text-ink-muted hover:border-gold/35 hover:text-ink"
                            }`}
                          >
                            <span>{idx + 1}</span>
                            <span
                              className={`hidden max-w-[100px] truncate font-sans font-medium sm:inline ${
                                active ? "text-ink" : "text-ink-secondary group-hover:text-ink"
                              }`}
                            >
                              {resolveTopicLabel(seg.topic)}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Dynamic Live Subtitles */}
                  <div className="rounded-xl border border-line/75 bg-elevated/55 px-4 py-3.5">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold tracking-wider text-gold-text uppercase">
                        {playerCopy.subtitleLabel}
                      </span>
                      <span className="font-mono text-[10px] text-ink-muted tabular-nums">
                        {formatClock(activeSegment.startSec)} – {formatClock(activeSegment.endSec)}
                      </span>
                    </div>
                    <p
                      aria-live="polite"
                      className="min-h-[4.25rem] text-sm leading-relaxed text-ink"
                    >
                      {activeSegment.text}
                    </p>
                  </div>
                </>
              ) : null}
            </div>
          </div>

          {/* Bottom Controls Bar */}
          <div className="flex flex-col gap-3 border-t border-line/70 bg-elevated/45 px-4 py-3.5 sm:px-5 lg:flex-row lg:items-center lg:gap-4">
            <div className="flex flex-1 items-center gap-3">
              {/* Play / Pause */}
              <button
                type="button"
                disabled={isLoading || !activeManifest}
                onClick={() => void handleTogglePlay()}
                aria-label={isPlaying ? playerCopy.pauseAria : playerCopy.playAria}
                className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-brand-ink shadow-sm transition hover:bg-brand-hover active:scale-95 disabled:opacity-50 ${FOCUS_RING}`}
              >
                {isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 translate-x-[1px] fill-current" aria-hidden="true" />
                )}
              </button>

              {/* Progress bar with segment markers */}
              <div className="flex flex-1 flex-col gap-1.5">
                <div
                  ref={progressBarRef}
                  role="slider"
                  tabIndex={0}
                  aria-label={playerCopy.progressAria}
                  aria-valuemin={0}
                  aria-valuemax={Math.round(totalDuration)}
                  aria-valuenow={Math.round(currentTime)}
                  aria-valuetext={`${formatClock(currentTime)} / ${formatClock(totalDuration)}`}
                  onClick={(e) => handleProgressPointer(e.clientX)}
                  onKeyDown={handleProgressKeyDown}
                  className={`group relative flex h-5 cursor-pointer items-center ${FOCUS_RING} rounded-full`}
                >
                  <div className="relative h-2 w-full overflow-hidden rounded-full bg-line/75">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand to-gold transition-[width] duration-100"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                  {/* Segment divider markers */}
                  {activeManifest &&
                    totalDuration > 0 &&
                    activeManifest.segments.slice(1).map((seg, idx) => {
                      const pct = Math.min(99, Math.max(1, (seg.startSec / totalDuration) * 100));
                      return (
                        <span
                          key={`${requestKey}-marker-${idx}`}
                          title={seg.headline}
                          aria-hidden="true"
                          className="pointer-events-none absolute top-1/2 h-3 w-[2px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-surface/90 shadow-xs"
                          style={{ left: `${pct}%` }}
                        />
                      );
                    })}
                  {/* Thumb */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-gold shadow-sm transition-transform group-hover:scale-110"
                    style={{ left: `${progressPct}%` }}
                  />
                </div>

                <div className="flex items-center justify-between font-mono text-[11px] text-ink-muted tabular-nums">
                  <span>{formatClock(currentTime)}</span>
                  <span>{formatClock(totalDuration)}</span>
                </div>
              </div>
            </div>

            {/* Right Controls: Language, Speed, Mute */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
              <div
                className="inline-flex items-center rounded-lg border border-line/80 bg-surface/75 p-0.5"
                role="group"
                aria-label={playerCopy.languageGroupAria}
              >
                {NEWS_LANGUAGES.map((lang) => {
                  const active = playerLang === lang.code;
                  return (
                    <button
                      key={lang.code}
                      type="button"
                      aria-pressed={active}
                      onClick={() => handleSelectLanguage(lang.code)}
                      className={`rounded-md px-2.5 py-1 font-mono text-[11px] font-bold uppercase transition ${FOCUS_RING} ${
                        active
                          ? "bg-brand text-brand-ink shadow-xs"
                          : "text-ink-secondary hover:text-ink"
                      }`}
                    >
                      {lang.badge}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleToggleSpeed}
                aria-label={interpolate(playerCopy.speedAria, { rate: playbackRate })}
                className={`inline-flex h-8 min-w-[3.25rem] items-center justify-center rounded-lg border border-line/80 bg-surface/75 px-2.5 font-mono text-[11px] font-semibold text-ink transition hover:border-gold/45 hover:text-gold-text tabular-nums ${FOCUS_RING}`}
              >
                {playbackRate}x
              </button>

              <button
                type="button"
                onClick={handleToggleMute}
                aria-pressed={isMuted}
                aria-label={isMuted ? playerCopy.unmuteAria : playerCopy.muteAria}
                className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line/80 bg-surface/75 text-ink-secondary transition hover:border-gold/45 hover:text-ink ${FOCUS_RING}`}
              >
                {isMuted ? (
                  <VolumeX className="h-4 w-4 text-negative" aria-hidden="true" />
                ) : (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
