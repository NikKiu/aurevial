"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  Captions,
  CaptionsOff,
  CircleDollarSign,
  Headphones,
  Newspaper,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useTheme } from "next-themes";

import { useTranslation } from "@/components/i18n/LocaleProvider";
import { NEWS_LANGUAGES } from "@/lib/newsConfig";
import type { NewsLanguage } from "@/lib/types";
import { getIntlLocale, interpolate } from "@/locales";
import { getSafeExternalUrl, getSafeImageUrl } from "@/lib/security";

interface BriefingSegment {
  startSec: number;
  endSec: number;
  text: string;
  headline: string;
  topic: string;
  sentiment: "positive" | "neutral" | "negative";
  source: string;
  url: string | null;
  imageUrl: string | null;
}

interface BriefingManifest {
  date: string;
  generatedAt?: string;
  audioFile?: string;
  audioUrl?: string;
  edition?: "morning" | "noon" | "evening";
  lang: NewsLanguage;
  durationSec: number;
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

const BRIEFING_BASE_URL = (
  process.env.NEXT_PUBLIC_BRIEFING_BASE_URL || "/briefing"
).replace(/\/+$/, "");

const FOCUS_RING =
  "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

function StageSkeleton() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div className="h-20 w-20 animate-pulse rounded-full bg-elevated/70" />
    </div>
  );
}

const PandaModeratorCanvas = dynamic(
  () =>
    import("./PandaModeratorCanvas").then((mod) => mod.PandaModeratorCanvas),
  {
    ssr: false,
    loading: () => <StageSkeleton />,
  },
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
  const safe =
    Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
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
  if (
    !Number.isFinite(year) ||
    !Number.isFinite(month) ||
    !Number.isFinite(day)
  ) {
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

function formatEditionTime(value: string, intlLocale: string): string {
  const date = new Date(value);
  if (!Number.isFinite(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(intlLocale, {
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZone: "Europe/Berlin",
    }).format(date);
  } catch {
    return "";
  }
}

function parseManifest(raw: unknown): BriefingManifest | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as Record<string, unknown>;
  if (
    typeof candidate.date !== "string" ||
    (candidate.lang !== "de" &&
      candidate.lang !== "en" &&
      candidate.lang !== "ru") ||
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
      typeof seg.text !== "string"
    ) {
      return null;
    }
    segments.push({
      startSec: seg.startSec,
      endSec: seg.endSec,
      text: seg.text,
      headline: typeof seg.headline === "string" ? seg.headline : seg.text,
      topic: typeof seg.topic === "string" ? seg.topic : "macro",
      sentiment:
        seg.sentiment === "positive" || seg.sentiment === "negative"
          ? seg.sentiment
          : "neutral",
      source: typeof seg.source === "string" ? seg.source : "Aurevial",
      url: getSafeExternalUrl(typeof seg.url === "string" ? seg.url : null),
      imageUrl: getSafeImageUrl(
        typeof seg.imageUrl === "string" ? seg.imageUrl : null,
      ),
    });
  }

  const generatedAt =
    typeof candidate.generatedAt === "string" && candidate.generatedAt.trim()
      ? candidate.generatedAt.trim()
      : undefined;
  const audioFile =
    typeof candidate.audioFile === "string" &&
    /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(candidate.audioFile) &&
    !candidate.audioFile.includes("..")
      ? candidate.audioFile
      : undefined;
  const rawAudioUrl =
    typeof candidate.audioUrl === "string" ? candidate.audioUrl.trim() : "";
  const audioUrl =
    getSafeExternalUrl(rawAudioUrl) ??
    (/^\/?[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(rawAudioUrl) &&
    !rawAudioUrl.includes("..")
      ? rawAudioUrl
      : undefined);
  const edition =
    candidate.edition === "morning" ||
    candidate.edition === "noon" ||
    candidate.edition === "evening"
      ? candidate.edition
      : undefined;

  return {
    date: candidate.date,
    generatedAt,
    audioFile,
    audioUrl,
    edition,
    lang: candidate.lang,
    durationSec: candidate.durationSec,
    segments,
  };
}

function getActiveSegmentText(
  segments: BriefingSegment[],
  currentTime: number,
): string {
  if (segments.length === 0) return "";
  for (let i = 0; i < segments.length; i += 1) {
    if (
      currentTime >= segments[i].startSec &&
      currentTime < segments[i].endSec
    ) {
      return segments[i].text;
    }
  }
  return currentTime >= segments[segments.length - 1].endSec
    ? segments[segments.length - 1].text
    : segments[0].text;
}

function getActiveSegmentIndex(
  segments: BriefingSegment[],
  currentTime: number,
): number {
  const index = segments.findIndex(
    (segment) =>
      currentTime >= segment.startSec && currentTime < segment.endSec,
  );
  return index < 0 ? Math.max(0, segments.length - 1) : index;
}

export function DailyBriefingPlayer() {
  const { locale, localeRevision, t } = useTranslation();
  const { resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false,
  );
  const reducedMotion = useSyncExternalStore(
    subscribeReducedMotion,
    getReducedMotionSnapshot,
    () => false,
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
  const [audioErrorCode, setAudioErrorCode] = useState<number | null>(null);
  const [plainAudioKey, setPlainAudioKey] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [failedSlideImage, setFailedSlideImage] = useState<string | null>(null);
  const [playbackRate, setPlaybackRate] = useState<1 | 1.25>(1);
  const [timeState, setTimeState] = useState<{
    key: string;
    time: number;
    duration: number;
  }>({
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
    langOverride && langOverride.revision === localeRevision
      ? langOverride.value
      : locale;
  const requestKey = `${playerLang}:${reloadNonce}`;
  const manifestUrl = `${BRIEFING_BASE_URL}/briefing-${playerLang}.json`;

  const isLoading = fetchState === null || fetchState.key !== requestKey;
  const activeManifest =
    fetchState && fetchState.key === requestKey ? fetchState.manifest : null;
  const audioUrl = activeManifest
    ? activeManifest.audioUrl
      ? /^https?:\/\//i.test(activeManifest.audioUrl)
        ? activeManifest.audioUrl
        : activeManifest.audioUrl.startsWith("/")
          ? activeManifest.audioUrl
          : `${BRIEFING_BASE_URL}/${activeManifest.audioUrl
              .split("/")
              .map(encodeURIComponent)
              .join("/")}`
      : activeManifest.audioFile
        ? `${BRIEFING_BASE_URL}/${encodeURIComponent(activeManifest.audioFile)}`
        : `${BRIEFING_BASE_URL}/briefing-${playerLang}.mp3?v=${encodeURIComponent(
            activeManifest.generatedAt ?? "",
          )}`
    : undefined;
  const hasManifestError =
    fetchState !== null && fetchState.key === requestKey && fetchState.error;
  const hasAudioError = audioErrorKey === requestKey;
  const usePlainAudio = plainAudioKey === requestKey;
  const showFallback = !isLoading && (!activeManifest || hasManifestError);

  const currentTime = timeState.key === requestKey ? timeState.time : 0;
  const loadedDuration = timeState.key === requestKey ? timeState.duration : 0;
  const totalDuration = useMemo(() => {
    if (loadedDuration > 0) return loadedDuration;
    return activeManifest?.durationSec ?? 0;
  }, [activeManifest, loadedDuration]);

  const progressPct =
    totalDuration > 0
      ? Math.min(100, Math.max(0, (currentTime / totalDuration) * 100))
      : 0;

  const activeCaptionText = useMemo(
    () =>
      activeManifest
        ? getActiveSegmentText(activeManifest.segments, currentTime)
        : "",
    [activeManifest, currentTime],
  );
  const activeSegmentIndex = activeManifest
    ? getActiveSegmentIndex(activeManifest.segments, currentTime)
    : 0;
  const activeSegment = activeManifest?.segments[activeSegmentIndex] ?? null;
  const activeImageUrl = activeSegment?.imageUrl ?? null;
  const topicKey = activeSegment?.topic as
    | keyof typeof t.news.topics
    | undefined;
  const topicLabel =
    topicKey && t.news.topics[topicKey]
      ? t.news.topics[topicKey].label
      : activeSegment?.topic;
  const sentimentStyle =
    activeSegment?.sentiment === "positive"
      ? "bg-positive-soft text-positive"
      : activeSegment?.sentiment === "negative"
        ? "bg-negative-soft text-negative"
        : "bg-elevated/90 text-ink-secondary";

  // Fetch briefing JSON manifest for edition date, duration, and live captions
  useEffect(() => {
    const controller = new AbortController();
    fetch(`${manifestUrl}?t=${Date.now()}`, {
      signal: controller.signal,
      cache: "no-store",
    })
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

  useEffect(() => {
    const el = audioRef.current;
    if (!el || !usePlainAudio) return;

    el.pause();
    el.removeAttribute("crossorigin");
    const graph = audioGraphRef.current;
    if (graph?.audioEl === el) {
      graph.source.disconnect();
      graph.analyser.disconnect();
      void graph.ctx.close().catch(() => {});
      audioGraphRef.current = null;
    }
    analyserRef.current = null;
    el.load();
  }, [audioUrl, usePlainAudio]);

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

  const ensureAudioAnalyser = useCallback(
    async (audioEl: HTMLAudioElement): Promise<void> => {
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
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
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
    },
    [],
  );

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
      if (!usePlainAudio) {
        await ensureAudioAnalyser(el);
      }
      try {
        await el.play();
      } catch {
        isPlayingRef.current = false;
        setIsPlaying(false);
      }
    } else {
      el.pause();
    }
  }, [
    activeManifest,
    ensureAudioAnalyser,
    hasAudioError,
    isMuted,
    playbackRate,
    requestKey,
    totalDuration,
    usePlainAudio,
  ]);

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
    [requestKey, totalDuration],
  );

  const handleProgressPointer = useCallback(
    (clientX: number) => {
      const bar = progressBarRef.current;
      if (!bar || totalDuration <= 0) return;
      const rect = bar.getBoundingClientRect();
      if (rect.width <= 0) return;
      const ratio = Math.min(
        1,
        Math.max(0, (clientX - rect.left) / rect.width),
      );
      handleSeekTo(ratio * totalDuration);
    },
    [handleSeekTo, totalDuration],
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
    [currentTime, handleSeekTo, totalDuration],
  );

  const handleSelectLanguage = useCallback(
    (nextLang: NewsLanguage) => {
      const el = audioRef.current;
      isPlayingRef.current = false;
      if (el) {
        el.pause();
      }
      setIsPlaying(false);
      setLangOverride({ revision: localeRevision, value: nextLang });
    },
    [localeRevision],
  );

  const handleRetry = useCallback(() => {
    setAudioErrorKey(null);
    setAudioErrorCode(null);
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

  const handleToggleCaptions = useCallback(() => {
    setShowCaptions((prev) => !prev);
  }, []);

  const languageDisplayName =
    t.news.languageNames[playerLang] ?? playerLang.toUpperCase();

  return (
    <section
      aria-label={playerCopy.hostTitle}
      className="editorial-surface relative overflow-hidden rounded-3xl"
    >
      {/* Delicate Champagne-Gold top rim */}
      <div
        className="h-[2px] w-full bg-gradient-to-r from-transparent via-gold/70 to-transparent"
        aria-hidden="true"
      />

      {/* Persistent audio element so MediaElementSource binds once per lifetime */}
      <audio
        ref={audioRef}
        crossOrigin={usePlainAudio ? undefined : "anonymous"}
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
            typeof dur === "number" && Number.isFinite(dur) && dur > 0
              ? dur
              : totalDuration;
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
                  : (activeManifest?.durationSec ?? 0),
          }));
        }}
        onError={(event) => {
          const mediaError = event.currentTarget.error;
          const code = mediaError?.code ?? null;
          console.error("[DailyBriefingPlayer] Audio load failed", {
            code,
            message: mediaError?.message ?? "MediaError unavailable",
            source: event.currentTarget.currentSrc || audioUrl || "unknown",
            crossOrigin: event.currentTarget.crossOrigin || "disabled",
          });
          if (!activeManifest) return;
          isPlayingRef.current = false;
          setIsPlaying(false);
          if (!usePlainAudio) {
            setAudioErrorCode(null);
            setAudioErrorKey(null);
            setPlainAudioKey(requestKey);
            return;
          }
          setAudioErrorCode(code);
          setAudioErrorKey(requestKey);
        }}
      />

      {showFallback ? (
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex items-start gap-3.5">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gold/30 bg-gold-soft text-gold-text">
              <Headphones className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div className="space-y-1">
              <h2 className="text-sm font-semibold text-ink">
                {playerCopy.unavailableTitle}
              </h2>
              <p className="max-w-lg text-xs leading-relaxed text-ink-secondary">
                {interpolate(playerCopy.unavailableBody, {
                  lang: languageDisplayName,
                })}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
            <div
              className="inline-flex items-center rounded-lg border border-line/75 bg-elevated/75 p-0.5"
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
        <div className="relative flex flex-col">
          {hasAudioError && (
            <div
              className="flex flex-wrap items-center justify-between gap-3 border-b border-negative/20 bg-negative-soft/40 px-4 py-3 text-xs text-ink-secondary sm:px-6"
              role="alert"
            >
              <span>
                {interpolate(playerCopy.audioLoadError, {
                  code: audioErrorCode === null ? "?" : String(audioErrorCode),
                })}
              </span>
              <button
                type="button"
                onClick={handleRetry}
                className={`inline-flex items-center gap-1.5 rounded-lg border border-line-strong/80 bg-surface px-3 py-1.5 text-xs font-semibold text-ink transition hover:border-gold/50 hover:text-brand ${FOCUS_RING}`}
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{playerCopy.retryButton}</span>
              </button>
            </div>
          )}
          {/* Ambient studio glow behind the frameless Panda portrait */}
          <div
            className="pointer-events-none absolute -left-8 top-1/2 h-56 w-56 -translate-y-1/2 rounded-full opacity-80 blur-2xl"
            style={{
              background: isDark
                ? "radial-gradient(circle, rgba(229,199,107,0.16) 0%, rgba(17,34,77,0.14) 55%, transparent 78%)"
                : "radial-gradient(circle, rgba(201,168,76,0.18) 0%, rgba(235,230,218,0.22) 55%, transparent 78%)",
            }}
            aria-hidden="true"
          />

          {/* Left: Frameless 3D Panda Studio Portrait */}
          <div className="relative mx-auto aspect-[4/3] min-h-[220px] w-full max-w-[420px] shrink-0 sm:min-h-[250px] md:absolute md:left-0 md:top-0 md:mx-0 md:h-[340px] md:min-h-0 md:w-[35%] md:max-w-none md:aspect-auto lg:w-[34%]">
            {/* Quiet floating ON AIR badge */}
            <span
              className={`pointer-events-none absolute left-4 top-3.5 z-10 inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase backdrop-blur-md transition-colors ${
                isPlaying
                  ? "border-gold/45 bg-surface/80 text-gold-text"
                  : "border-line/65 bg-surface/65 text-ink-muted"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isPlaying ? "animate-pulse bg-gold" : "bg-line-strong"
                }`}
                aria-hidden="true"
              />
              <span>
                {isPlaying ? playerCopy.statusOnAir : playerCopy.statusReady}
              </span>
              <span
                className="flex h-2.5 items-end gap-[2px]"
                aria-hidden="true"
              >
                {[0, 0.22, 0.42].map((delay, idx) => (
                  <span
                    key={idx}
                    className={`w-[2px] rounded-full bg-gold transition-transform ${
                      isPlaying ? "briefing-eq-bar h-2.5" : "h-1 opacity-40"
                    }`}
                    style={
                      isPlaying ? { animationDelay: `${delay}s` } : undefined
                    }
                  />
                ))}
              </span>
            </span>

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

          {/* Story stage beside the host, followed by the compact audio desk. */}
          <div className="relative flex min-w-0 flex-col gap-3.5 px-4 pb-5 pt-1 sm:px-5 md:ml-[35%] md:min-h-[340px] md:py-5 md:pr-7 lg:ml-[34%]">
            <div className="relative isolate aspect-[4/3] min-h-[230px] w-full overflow-hidden rounded-2xl border border-line/70 bg-gradient-to-br from-[#11224D] via-[#172C60] to-[#302644] shadow-inner sm:min-h-[280px] md:min-h-0">
              {activeImageUrl && activeImageUrl !== failedSlideImage ? (
                <Image
                  key={activeImageUrl}
                  src={activeImageUrl}
                  alt=""
                  fill
                  unoptimized
                  sizes="(min-width: 768px) 55vw, 100vw"
                  onError={() => setFailedSlideImage(activeImageUrl)}
                  style={{
                    animationDuration: `${Math.max(4, (activeSegment?.endSec ?? 12) - (activeSegment?.startSec ?? 0))}s, 600ms`,
                  }}
                  className={`absolute inset-0 h-full w-full object-cover ${reducedMotion ? "" : "briefing-slide-image"}`}
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center overflow-hidden bg-[radial-gradient(circle_at_78%_22%,rgba(229,199,107,0.28),transparent_35%),linear-gradient(135deg,#10214a,#1b315e_55%,#332744)]">
                  <div
                    className="absolute -right-10 -top-14 h-56 w-56 rounded-full border border-gold/20"
                    aria-hidden="true"
                  />
                  <div
                    className="absolute -right-2 -top-6 h-40 w-40 rounded-full border border-gold/15"
                    aria-hidden="true"
                  />
                  {activeSegment?.topic === "crypto" ? (
                    <CircleDollarSign
                      className="h-24 w-24 text-gold/45 sm:h-32 sm:w-32"
                      strokeWidth={0.8}
                      aria-hidden="true"
                    />
                  ) : (
                    <Newspaper
                      className="h-24 w-24 text-gold/45 sm:h-32 sm:w-32"
                      strokeWidth={0.8}
                      aria-hidden="true"
                    />
                  )}
                </div>
              )}
              <div
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#090d18]/95 via-[#090d18]/35 to-transparent"
                aria-hidden="true"
              />
              <div
                key={activeSegmentIndex}
                className={`absolute inset-x-0 bottom-0 p-4 sm:p-5 ${reducedMotion ? "" : "animate-[briefing-slide-in_500ms_ease-out_both]"}`}
              >
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-black/25 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-white backdrop-blur-md">
                    <Newspaper
                      className="h-3 w-3 text-gold"
                      aria-hidden="true"
                    />
                    {topicLabel || playerCopy.eyebrow}
                  </span>
                  {activeSegment && (
                    <span
                      className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${sentimentStyle}`}
                    >
                      {t.sentiment[activeSegment.sentiment]}
                    </span>
                  )}
                </div>
                <h3 className="line-clamp-2 max-w-2xl text-lg font-semibold leading-snug tracking-tight text-white drop-shadow sm:text-xl">
                  {activeSegment?.headline || playerCopy.title}
                </h3>
                {activeSegment && (
                  <div className="mt-2 flex items-center justify-between gap-3">
                    {activeSegment.url ? (
                      <a
                        href={activeSegment.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="truncate text-xs font-medium text-white/75 underline decoration-white/35 underline-offset-2 hover:text-white"
                      >
                        {activeSegment.source} ↗
                      </a>
                    ) : (
                      <span className="truncate text-xs text-white/70">
                        {activeSegment.source}
                      </span>
                    )}
                    <span className="shrink-0 font-mono text-[10px] text-white/55">
                      {activeSegmentIndex + 1} /{" "}
                      {activeManifest?.segments.length ?? 0}
                    </span>
                  </div>
                )}
                {showCaptions && activeCaptionText && (
                  <p
                    aria-live="polite"
                    className="mt-3 line-clamp-2 border-l-2 border-gold/70 pl-3 text-xs leading-relaxed text-white/85 sm:text-[13px]"
                  >
                    {activeCaptionText}
                  </p>
                )}
              </div>
            </div>

            {activeManifest && (
              <div
                className="flex gap-1.5"
                role="group"
                aria-label={playerCopy.progressAria}
              >
                {activeManifest.segments.map((segment, index) => {
                  const active = index === activeSegmentIndex;
                  const fill =
                    active && segment.endSec > segment.startSec
                      ? Math.min(
                          100,
                          Math.max(
                            0,
                            ((currentTime - segment.startSec) /
                              (segment.endSec - segment.startSec)) *
                              100,
                          ),
                        )
                      : index < activeSegmentIndex
                        ? 100
                        : 0;
                  return (
                    <button
                      key={`${segment.startSec}-${index}`}
                      type="button"
                      onClick={() => handleSeekTo(segment.startSec)}
                      aria-label={`${formatClock(segment.startSec)} ${segment.headline}`}
                      className={`group h-5 min-w-0 flex-1 rounded-full py-2 ${FOCUS_RING}`}
                    >
                      <span className="block h-1 overflow-hidden rounded-full bg-line/70 transition-colors group-hover:bg-line-strong">
                        <span
                          className="block h-full rounded-full bg-gradient-to-r from-brand to-gold"
                          style={{ width: `${fill}%` }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Eyebrow + edition date */}
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
              <span className="font-mono text-[10px] font-semibold tracking-[0.14em] text-gold-text uppercase">
                {playerCopy.eyebrow}
              </span>
              {activeManifest && (
                <>
                  <span
                    className="h-1 w-1 rounded-full bg-line-strong"
                    aria-hidden="true"
                  />
                  <span className="text-ink-muted tabular-nums">
                    {interpolate(playerCopy.dateLabel, {
                      date: formatEditionDate(activeManifest.date, intlLocale),
                    })}
                  </span>
                  {activeManifest.generatedAt &&
                    formatEditionTime(
                      activeManifest.generatedAt,
                      intlLocale,
                    ) && (
                      <>
                        <span
                          className="h-1 w-1 rounded-full bg-line-strong"
                          aria-hidden="true"
                        />
                        <span className="text-ink-muted tabular-nums">
                          {interpolate(playerCopy.generatedAtLabel, {
                            time: formatEditionTime(
                              activeManifest.generatedAt,
                              intlLocale,
                            ),
                          })}
                        </span>
                      </>
                    )}
                </>
              )}
            </div>

            {/* Calm headline */}
            <h2 className="text-lg font-semibold leading-snug tracking-tight text-ink sm:text-[1.22rem]">
              {playerCopy.title}
            </h2>

            {/* Clean Audio Controls Bar */}
            <div className="flex flex-col gap-3 pt-1 sm:flex-row sm:items-center sm:gap-4">
              {/* Play / Pause + Scrubber + Timestamps */}
              <div className="flex flex-1 items-center gap-3">
                <button
                  type="button"
                  disabled={isLoading || !activeManifest}
                  onClick={() => void handleTogglePlay()}
                  aria-label={
                    isPlaying ? playerCopy.pauseAria : playerCopy.playAria
                  }
                  className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand text-brand-ink shadow-sm transition hover:bg-brand-hover active:scale-95 disabled:opacity-50 ${FOCUS_RING}`}
                >
                  {isPlaying ? (
                    <Pause
                      className="h-4 w-4 fill-current"
                      aria-hidden="true"
                    />
                  ) : (
                    <Play
                      className="h-4 w-4 translate-x-[1px] fill-current"
                      aria-hidden="true"
                    />
                  )}
                </button>

                <div className="flex min-w-0 flex-1 flex-col gap-1">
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
                    className={`group relative flex h-5 cursor-pointer items-center rounded-full ${FOCUS_RING}`}
                  >
                    <div className="relative h-1.5 w-full overflow-hidden rounded-full bg-line/70">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-brand to-gold transition-[width] duration-100"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-surface bg-gold shadow-sm transition-transform group-hover:scale-110"
                      style={{ left: `${progressPct}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between font-mono text-[10px] text-ink-muted tabular-nums">
                    <span>{formatClock(currentTime)}</span>
                    <span>{formatClock(totalDuration)}</span>
                  </div>
                </div>
              </div>

              {/* Compact Utility Controls: DE/EN/RU, Speed, Mute, Captions */}
              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <div
                  className="inline-flex items-center rounded-lg border border-line/75 bg-elevated/60 p-0.5"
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
                        className={`rounded-md px-2 py-1 font-mono text-[10px] font-bold uppercase transition ${FOCUS_RING} ${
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
                  aria-label={interpolate(playerCopy.speedAria, {
                    rate: playbackRate,
                  })}
                  className={`inline-flex h-8 min-w-[3rem] items-center justify-center rounded-lg border border-line/75 bg-elevated/60 px-2 font-mono text-[11px] font-semibold text-ink transition hover:border-gold/45 hover:text-gold-text tabular-nums ${FOCUS_RING}`}
                >
                  {playbackRate}x
                </button>

                <button
                  type="button"
                  onClick={handleToggleMute}
                  aria-pressed={isMuted}
                  aria-label={
                    isMuted ? playerCopy.unmuteAria : playerCopy.muteAria
                  }
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border border-line/75 bg-elevated/60 text-ink-secondary transition hover:border-gold/45 hover:text-ink ${FOCUS_RING}`}
                >
                  {isMuted ? (
                    <VolumeX
                      className="h-3.5 w-3.5 text-negative"
                      aria-hidden="true"
                    />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={handleToggleCaptions}
                  aria-pressed={showCaptions}
                  aria-label={
                    showCaptions
                      ? playerCopy.captionsHideAria
                      : playerCopy.captionsShowAria
                  }
                  className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border transition ${FOCUS_RING} ${
                    showCaptions
                      ? "border-gold/45 bg-gold-soft text-gold-text"
                      : "border-line/75 bg-elevated/60 text-ink-muted hover:border-gold/45 hover:text-ink"
                  }`}
                >
                  {showCaptions ? (
                    <Captions className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <CaptionsOff className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
