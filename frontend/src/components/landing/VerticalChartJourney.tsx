"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import { ArrowRight, Radio, Sparkles } from "lucide-react";

import { useAuth } from "@/components/auth/AuthProvider";
import { useTranslation } from "@/components/i18n/LocaleProvider";
import { useWatchlist } from "@/components/watchlist/WatchlistProvider";
import { ScoringSimulator, type ScoringModel } from "./ScoringSimulator";
import type { IndexQuote, NewsItem } from "@/lib/types";
import { formatIndexPoints, formatPercent } from "@/lib/format";

gsap.registerPlugin(ScrollTrigger, useGSAP);

interface VerticalChartJourneyProps {
  indices: IndexQuote[] | null;
  news: NewsItem[] | null;
  updatedAt: string | null;
}

const CHAPTER_IDS = ["station-1", "methodik", "station-3", "station-4"] as const;
const THEMES = ["market", "scoring", "news", "start"] as const;
const CHART_POINTS = [32, 38, 35, 44, 41, 54, 49, 59, 55, 66, 62, 78, 73, 82, 77, 91];
const VOLUMES = [0.35, 0.6, 0.42, 0.78, 0.52, 0.92, 0.48, 0.7, 0.38, 0.8, 0.56, 1, 0.63, 0.84, 0.52, 0.74];
const SIGNAL_KEYS = ["strongBuy", "watch", "hold", "avoid"] as const;
const SIGNAL_RANGES = ["75–100", "60–74", "40–59", "0–39"] as const;
const FALLBACK_INDICES: IndexQuote[] = [
  { symbol: "^GDAXI", name: "DAX", region: "DE", price: 20480.5, change: 142.3, change_percent: 0.7, currency: "EUR", sparkline: [19950, 20020, 20110, 20080, 20210, 20330, 20480] },
  { symbol: "^GSPC", name: "S&P 500", region: "US", price: 6048.2, change: 28.4, change_percent: 0.47, currency: "USD", sparkline: [5960, 5985, 5972, 6001, 6015, 6029, 6048] },
  { symbol: "^IXIC", name: "NASDAQ", region: "US", price: 19842.1, change: -38.6, change_percent: -0.19, currency: "USD", sparkline: [19920, 19955, 19910, 19895, 19860, 19875, 19842] },
];

function MiniChart({ index, title }: { index: number; title: string }) {
  const points = CHART_POINTS.map((value, i) => {
    const adjusted = value + (index === 0 ? 0 : (index - 1) * 2.2 * Math.sin(i * 0.7));
    return `${(i / (CHART_POINTS.length - 1)) * 300},${100 - adjusted}`;
  }).join(" ");
  return (
    <div aria-hidden="true" className="mini-chart-visual">
      <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-[0.18em] text-ink-muted">
        <span>{title}</span><span>0{index + 1} / 04</span>
      </div>
      <svg viewBox="0 0 300 110" className="mt-3 h-24 w-full overflow-visible">
        {[22, 52, 82].map((y) => <line key={y} x1="0" x2="300" y1={y} y2={y} stroke="currentColor" className="text-line" strokeOpacity=".7" />)}
        <polyline points={points} fill="none" stroke="var(--gold)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="300" cy={100 - CHART_POINTS.at(-1)!} r="4" fill="var(--gold)" />
      </svg>
    </div>
  );
}

function TerminalChart({
  index,
  activeChapter,
  model,
  sources,
  selectedSymbol,
  onSelectSymbol,
}: {
  index: IndexQuote;
  activeChapter: number;
  model: ScoringModel;
  sources: { title: string; language: string; sentiment: string; score: number }[];
  selectedSymbol: string;
  onSelectSymbol: (symbol: string) => void;
}) {
  const { locale, t } = useTranslation();
  const indexTilt = index.symbol === "^GDAXI" ? 0 : index.symbol === "^GSPC" ? 7 : -6;
  const curve = CHART_POINTS.map((value, i) => Math.max(26, Math.min(94, value + indexTilt * Math.sin(i * 0.48) + (indexTilt * i) / CHART_POINTS.length)));
  const path = curve.map((value, i) => `${(i / (curve.length - 1)) * 600},${176 - value * 1.55}`).join(" ");
  const selectedSeries = CHART_POINTS.map((value, i) => `${(i / (CHART_POINTS.length - 1)) * 600},${174 - (value + 7 * Math.sin(i * 0.6)) * 1.48}`).join(" ");
  const comparisonSeries = CHART_POINTS.map((value, i) => `${(i / (CHART_POINTS.length - 1)) * 600},${179 - (value - 6 * Math.cos(i * 0.52)) * 1.4}`).join(" ");
  const values = index.sparkline && index.sparkline.length > 1 ? index.sparkline : CHART_POINTS;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const last = index.price === null ? "—" : formatIndexPoints(index.price, locale);
  const upswing = Math.max(0, Math.round(model.score * 0.18));
  const signal = model.signal || t.landing.signalMeanings.strongBuy;
  const areaY = Math.max(32, 92 - (model.score - 50) * 0.45);
  const targetTransform = `translateY(${(77 - model.score) * 0.6}px)`;

  return (
    <div className="chart-terminal-frame">
      <div className="chart-terminal-glass">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5">
            <span className="relative flex h-2.5 w-2.5"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-positive opacity-50" /><span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-positive" /></span>
            <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-white/75">Aurevial / {t.common.live}</span>
          </div>
          <div className="font-mono text-[10px] tabular-nums text-white/45">{String(52.31 + activeChapter * 0.16).slice(0, 5)}°N · {String(13.40 + activeChapter * 0.11).slice(0, 5)}°E</div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-4 pt-4 sm:px-5">
          <div className="flex items-baseline gap-2.5">
            <span className="font-mono text-2xl font-semibold tracking-tight text-white tabular-nums sm:text-3xl">{index.symbol.replace("^", "")}</span>
            <span className="font-mono text-xs text-white/50">{index.currency}</span>
          </div>
          <div className="text-right">
            <div className="font-mono text-lg font-semibold text-white tabular-nums sm:text-xl">{last}</div>
            <div className="font-mono text-xs font-medium text-emerald-300 tabular-nums">{formatPercent(index.change_percent, true, 2, locale)}</div>
          </div>
        </div>

        <div className="mx-4 mt-4 flex gap-1 rounded-xl border border-white/10 bg-white/[0.035] p-1 sm:mx-5">
          {["^GDAXI", "^GSPC", "^IXIC"].map((symbol) => {
            const label = symbol === "^GDAXI" ? "DAX" : symbol === "^GSPC" ? "S&P 500" : "NASDAQ";
            return (
              <button key={symbol} type="button" aria-pressed={selectedSymbol === symbol} onClick={() => onSelectSymbol(symbol)} className={`flex-1 rounded-lg px-2 py-2 text-center font-mono text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E5C76B] ${selectedSymbol === symbol ? "bg-white/10 text-[#E5C76B]" : "text-white/55 hover:text-white"}`}>{label}</button>
            );
          })}
        </div>

        <div className="relative px-3 pt-3 sm:px-5">
          <div className="absolute right-4 top-4 z-10 rounded-xl border border-[#E5C76B]/35 bg-[#0A1020]/90 px-3 py-2 shadow-[0_0_26px_rgba(212,175,55,.12)] sm:right-6">
            <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-white/45">{t.landing.simulator.scoreLabel}</div>
            <div className="mt-0.5 flex items-center gap-2"><svg viewBox="0 0 40 40" className="h-9 w-9 -rotate-90" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,.14)" strokeWidth="3" /><circle cx="20" cy="20" r="16" fill="none" stroke="#E5C76B" strokeWidth="3" strokeLinecap="round" strokeDasharray="100.53" strokeDashoffset={100.53 * (1 - model.score / 100)} className="transition-[stroke-dashoffset] duration-300" /></svg><span className="font-mono text-2xl font-semibold text-[#E5C76B] tabular-nums">{model.score}</span><span className="font-mono text-[10px] text-white/45">/100</span></div>
            <span className="mt-1 inline-flex rounded-full border border-emerald-300/25 bg-emerald-300/10 px-2 py-0.5 font-sans text-[9px] font-semibold text-emerald-200">{signal}</span>
          </div>
          <svg viewBox="0 0 660 220" className="h-[210px] w-full sm:h-[250px]" role="img" aria-label={t.landing.heroTerminal.chartAria}>
            <defs>
              <linearGradient id="terminal-fill" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#D4AF37" stopOpacity=".24" /><stop offset="1" stopColor="#D4AF37" stopOpacity="0" /></linearGradient>
              <linearGradient id="target-fill" x1="0" x2="1"><stop offset="0" stopColor="#D4AF37" stopOpacity=".04" /><stop offset="1" stopColor="#E5C76B" stopOpacity=".18" /></linearGradient>
              <filter id="line-glow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3" result="blur" /><feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
            </defs>
            {[26, 68, 110, 152, 194].map((y) => <line key={y} x1="18" x2="622" y1={y} y2={y} stroke="white" strokeOpacity=".075" strokeDasharray="2 7" />)}
            {[100, 220, 340, 460, 580].map((x) => <line key={x} x1={x} x2={x} y1="12" y2="198" stroke="white" strokeOpacity=".045" />)}
            <g className="phase-corridor" data-phase="1" style={{ transform: targetTransform }}>
              <path d={`M 18 ${areaY + 2} L 618 ${areaY - 42} L 618 ${areaY - 8} L 18 ${areaY + 34} Z`} fill="url(#target-fill)" />
              <path d={`M 18 ${areaY + 2} L 618 ${areaY - 42}`} fill="none" stroke="#E5C76B" strokeOpacity=".62" strokeWidth="1.3" strokeDasharray="5 5" />
              <text x="24" y={Math.max(20, areaY - 5)} fill="#E5C76B" fillOpacity=".85" fontSize="9" fontFamily="var(--font-mono)">{t.landing.pillars.analystLabel.toUpperCase()} · +{upswing}%</text>
            </g>
            <polygon points={`${path} 600,205 0,205`} fill="url(#terminal-fill)" />
            <polyline className="price-line" points={path} fill="none" stroke="#E5C76B" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" filter="url(#line-glow)" />
            <polyline className="momentum-line" data-phase="1" points={selectedSeries} fill="none" stroke="#8AA8FF" strokeOpacity=".88" strokeWidth="1.5" strokeDasharray="6 5" />
            <polyline className="watchlist-line watchlist-line-a" data-phase="3" points={selectedSeries} fill="none" stroke="#84D9B7" strokeWidth="1.6" strokeDasharray="5 5" />
            <polyline className="watchlist-line watchlist-line-b" data-phase="3" points={comparisonSeries} fill="none" stroke="#A9B6FF" strokeWidth="1.6" strokeDasharray="4 6" />
            <g className="volume-bars">
              {VOLUMES.map((volume, i) => <rect key={i} className="volume-bar" x={20 + i * 38} y={204 - volume * 34} width="13" height={volume * 34} rx="2" style={{ transformOrigin: `0 ${204 - volume * 34}px`, transformBox: "fill-box" }} fill="#D4AF37" fillOpacity={i % 3 === 0 ? ".45" : ".2"} />)}
            </g>
            <g className="price-crosshair"><line x1="0" x2="0" y1="16" y2="200" stroke="#F5DB8F" strokeOpacity=".62" strokeDasharray="3 5" /><circle cx="0" cy="61" r="5" fill="#F5DB8F" stroke="#10182A" strokeWidth="2" /></g>
            <g className="event-pins" data-phase="2">
              {[{ x: 218, y: 112, lang: "DE" }, { x: 390, y: 73, lang: "EN" }, { x: 506, y: 96, lang: "RU" }].map((pin) => <g key={pin.lang} className="event-pin" transform={`translate(${pin.x} ${pin.y})`}><circle r="8" fill="#0B1222" stroke="#E5C76B" strokeWidth="1.5" /><circle r="3" fill="#E5C76B" /><text x="0" y="-13" textAnchor="middle" fill="#F4E4B0" fontSize="9" fontWeight="600" fontFamily="var(--font-mono)">{pin.lang}</text></g>)}
            </g>
            <text x="624" y="29" fill="white" fillOpacity=".38" fontSize="9" textAnchor="end" fontFamily="var(--font-mono)">{max.toLocaleString(locale)} ↑</text>
            <text x="624" y="188" fill="white" fillOpacity=".38" fontSize="9" textAnchor="end" fontFamily="var(--font-mono)">{min.toLocaleString(locale)} ↓</text>
          </svg>
          <div className="pointer-events-none absolute bottom-4 right-5 hidden rounded-lg border border-white/10 bg-[#0A1020]/90 px-2.5 py-1.5 font-mono text-[9px] text-white/60 sm:block">{t.landing.pillars.momentumLabel.toUpperCase()}</div>
        </div>

        <div className="grid grid-cols-3 gap-px border-y border-white/10 bg-white/10">
          {[{ value: `${model.score}`, label: t.landing.heroTerminal.scoreLabel }, { value: `${index.change_percent?.toFixed(2) ?? "0.00"}%`, label: t.landing.heroTerminal.benchmarkLabel }, { value: `${sources.length.toString().padStart(2, "0")}`, label: t.landing.heroTerminal.newsLabel }].map((metric) => <div key={metric.label} className="bg-[#0C1426]/90 px-3 py-3 text-center"><div className="font-mono text-sm font-semibold text-white tabular-nums">{metric.value}</div><div className="mt-1 truncate font-sans text-[9px] uppercase tracking-wider text-white/45">{metric.label}</div></div>)}
        </div>

        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <span className="flex items-center gap-2 font-mono text-[9px] uppercase tracking-[0.14em] text-white/45"><Radio className="h-3 w-3 text-emerald-300" /> {t.landing.heroTerminal.badge}</span>
          <div className="flex -space-x-1.5" aria-label="DE EN RU"><span className="grid h-6 w-6 place-items-center rounded-full border border-[#17233C] bg-[#182B51] font-mono text-[8px] text-white">DE</span><span className="grid h-6 w-6 place-items-center rounded-full border border-[#17233C] bg-[#273A62] font-mono text-[8px] text-white">EN</span><span className="grid h-6 w-6 place-items-center rounded-full border border-[#17233C] bg-[#563C22] font-mono text-[8px] text-white">RU</span></div>
        </div>
        <div className="phase-watchlist mx-4 mb-4 flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/[0.035] px-3 py-2 sm:mx-5">
          <span className="font-sans text-[10px] font-medium text-white/60">{t.landing.watchlistPreviewTitle}</span>
          <div className="flex gap-1.5 font-mono text-[9px] tabular-nums text-white/75">{[model.ticker, "SAP.DE", "AFX.DE"].map((ticker) => <span key={ticker} className="rounded border border-white/10 px-2 py-1">{ticker}</span>)}</div>
        </div>
      </div>
    </div>
  );
}

export function VerticalChartJourney({ indices, news }: VerticalChartJourneyProps) {
  const { locale, t } = useTranslation();
  const { user } = useAuth();
  const { tickers } = useWatchlist();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const progressRef = useRef<HTMLDivElement | null>(null);
  const auroraRefs = useRef<(HTMLDivElement | null)[]>([]);
  const chapterRefs = useRef<(HTMLElement | null)[]>([]);
  const [activeChapter, setActiveChapter] = useState(0);
  const [model, setModel] = useState<ScoringModel>({ ticker: "NVDA", score: 77, signal: t.landing.signalMeanings.strongBuy });
  const [selectedSymbol, setSelectedSymbol] = useState("^GDAXI");
  const activeIndex = indices?.find((item) => item.symbol === selectedSymbol) ?? FALLBACK_INDICES.find((item) => item.symbol === selectedSymbol) ?? indices?.find((item) => item.symbol === ["^GDAXI", "^GSPC", "^IXIC"][activeChapter % 3]) ?? indices?.[0] ?? FALLBACK_INDICES[0];
  const ribbonIndices = indices?.length ? indices.slice(0, 3) : FALLBACK_INDICES;
  const fallbackHeadlines = [t.landing.s3FallbackNews.n1Title, t.landing.s3FallbackNews.n2Title, t.landing.s3FallbackNews.n3Title];
  const eventSources = (news?.slice(0, 3) ?? []).map((item, i) => ({ title: item.title, language: (["DE", "EN", "RU"] as const)[i], sentiment: item.sentiment_label, score: item.sentiment_score }));
  while (eventSources.length < 3) {
    const i = eventSources.length;
    eventSources.push({ title: fallbackHeadlines[i], language: (["DE", "EN", "RU"] as const)[i], sentiment: (["positive", "neutral", "negative"] as const)[i], score: [81, 54, 34][i] });
  }
  const sentimentLabels = { positive: t.sentiment.positive, neutral: t.sentiment.neutral, negative: t.sentiment.risk };
  const story = [
    { id: CHAPTER_IDS[0], eyebrow: t.landing.s1Eyebrow, title: t.landing.s1Title, body: t.landing.s1Body },
    { id: CHAPTER_IDS[1], eyebrow: t.landing.s2Eyebrow, title: t.landing.s2Title, body: t.landing.s2Body },
    { id: CHAPTER_IDS[2], eyebrow: t.landing.s3Eyebrow, title: t.landing.s3Title, body: t.landing.s3Body },
    { id: CHAPTER_IDS[3], eyebrow: t.landing.s4Eyebrow, title: t.landing.s4Title, body: t.landing.s4Body },
  ];
  useGSAP(() => {
    const root = rootRef.current;
    if (!root) return;
    const mm = gsap.matchMedia();
    const setActive = (index: number) => setActiveChapter((current) => {
      if (current === index) return current;
      auroraRefs.current.forEach((layer, layerIndex) => {
        if (layer) gsap.to(layer, { opacity: layerIndex === index ? 1 : 0, duration: 0.65, ease: "power2.out", overwrite: "auto" });
      });
      return index;
    });
    mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
      const line = root.querySelector<SVGPolylineElement>(".price-line");
      const length = line?.getTotalLength() ?? 1;
      if (line) gsap.set(line, { strokeDasharray: length, strokeDashoffset: length });
      gsap.set(root.querySelectorAll(".volume-bar"), { scaleY: 0 });
      gsap.set(root.querySelectorAll(".phase-corridor, .momentum-line, .event-pin, .watchlist-line, .phase-watchlist"), { autoAlpha: 0 });
      gsap.set(root.querySelector(".price-crosshair"), { x: 0 });
      const timeline = gsap.timeline({
        scrollTrigger: {
          trigger: root.querySelector(".story-grid"), start: "top top+=96", end: "bottom bottom", scrub: 0.5, invalidateOnRefresh: true,
          onUpdate: (self) => { if (progressRef.current) progressRef.current.style.transform = `scaleY(${self.progress})`; },
        },
      });
      if (line) timeline.to(line, { strokeDashoffset: 0, ease: "none" }, 0);
      timeline.to(root.querySelectorAll(".volume-bar"), { scaleY: 1, duration: 0.42, stagger: 0.018, ease: "power2.out" }, 0.02)
        .to(root.querySelector(".price-crosshair"), { x: 600, ease: "none" }, 0)
        .to(root.querySelectorAll(".phase-corridor, .momentum-line"), { autoAlpha: 1, duration: 0.22 }, 0.25)
        .to(root.querySelectorAll(".event-pin"), { autoAlpha: 1, scale: 1.25, transformOrigin: "center", duration: 0.18, stagger: 0.08 }, 0.52)
        .to(root.querySelectorAll(".watchlist-line, .phase-watchlist"), { autoAlpha: 1, duration: 0.25 }, 0.78)
        .to(root.querySelector(".chart-terminal-frame"), { rotateY: 2, rotateX: -1, ease: "none" }, 0);
      chapterRefs.current.forEach((section, index) => {
        if (!section) return;
        ScrollTrigger.create({ trigger: section, start: "top 55%", end: "bottom 45%", onEnter: () => setActive(index), onEnterBack: () => setActive(index) });
      });
      return () => timeline.scrollTrigger?.kill();
    });
    mm.add("(max-width: 1023px) and (prefers-reduced-motion: no-preference)", () => {
      root.querySelectorAll<SVGPolylineElement>(".mini-chart-visual polyline").forEach((line) => {
        const length = line.getTotalLength();
        gsap.fromTo(line, { strokeDasharray: length, strokeDashoffset: length }, { strokeDashoffset: 0, duration: 1.1, ease: "power2.out", scrollTrigger: { trigger: line, start: "top 88%", once: true } });
      });
      chapterRefs.current.forEach((section, index) => {
        if (!section) return;
        ScrollTrigger.create({ trigger: section, start: "top 58%", end: "bottom 42%", onEnter: () => setActive(index), onEnterBack: () => setActive(index) });
      });
    });
    mm.add("(prefers-reduced-motion: reduce)", () => {
      gsap.set(root.querySelectorAll(".phase-corridor, .momentum-line, .event-pin, .watchlist-line, .phase-watchlist"), { autoAlpha: 1 });
      gsap.set(root.querySelectorAll(".volume-bar"), { scaleY: 1 });
      const line = root.querySelector<SVGPolylineElement>(".price-line");
      if (line) gsap.set(line, { strokeDasharray: line.getTotalLength(), strokeDashoffset: 0 });
      chapterRefs.current.forEach((section, index) => {
        if (!section) return;
        ScrollTrigger.create({ trigger: section, start: "top 58%", end: "bottom 42%", onEnter: () => setActive(index), onEnterBack: () => setActive(index) });
      });
    });
    return () => mm.revert();
  }, { scope: rootRef, dependencies: [locale], revertOnUpdate: true });

  const ctaClass = "inline-flex min-h-11 items-center gap-2 rounded-xl bg-brand px-5 py-3 text-sm font-semibold text-brand-ink shadow-lg shadow-brand/10 transition hover:-translate-y-0.5 hover:bg-brand-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 focus-visible:ring-offset-canvas";

  return (
    <div ref={rootRef} className="full-bleed landing-story relative isolate overflow-x-clip text-ink">
      <div aria-hidden="true" className="landing-aurora-stack pointer-events-none absolute inset-0 overflow-hidden">
        {THEMES.map((theme, i) => <div key={theme} ref={(el) => { auroraRefs.current[i] = el; }} className={`landing-aurora landing-aurora-${theme}`} style={{ opacity: i === 0 ? 1 : 0 }} />)}
      </div>
      <div className="relative z-10">
        <section className="mx-auto grid min-h-[72svh] max-w-7xl grid-cols-1 items-center gap-8 px-4 pb-14 pt-8 sm:px-6 lg:grid-cols-12 lg:gap-10 lg:px-8 lg:pb-20 lg:pt-12">
          <div className="lg:col-span-7">
            <p className="mb-6 inline-flex items-center gap-2 rounded-full border border-gold/25 bg-surface/75 px-3.5 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.17em] text-gold-text backdrop-blur-md"><Sparkles className="h-3.5 w-3.5" />{t.landing.eyebrow}</p>
            <h1 className="max-w-3xl text-4xl font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-6xl lg:text-[3.25rem] xl:text-6xl"><span className="hidden sm:inline">{t.landing.headlineLine1}<br />{t.landing.headlineLine2}</span><span className="sm:hidden">{t.landing.headlineMobile}</span></h1>
            <p className="mt-6 max-w-2xl text-base leading-relaxed text-ink-secondary sm:text-lg">{t.landing.subline}</p>
            <div className="mt-8 flex flex-wrap gap-3"><Link href="/market" className={ctaClass}>{t.landing.ctaMarket}<ArrowRight className="h-4 w-4" /></Link><Link href="/news" className="editorial-surface inline-flex min-h-11 items-center rounded-xl px-5 py-3 text-sm font-semibold text-ink transition hover:-translate-y-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand">{t.landing.ctaNews}</Link></div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-3 border-t border-line/70 pt-5" aria-label={t.landing.indexPillAria}>{ribbonIndices.map((item) => <div key={item.symbol} className="flex items-baseline gap-2"><span className="text-xs font-medium text-ink-secondary">{item.name}</span><span className="font-mono text-xs font-semibold text-ink tabular-nums">{item.price === null ? "—" : formatIndexPoints(item.price, locale)}</span><span className={`font-mono text-[10px] font-semibold tabular-nums ${(item.change_percent ?? 0) >= 0 ? "text-positive" : "text-negative"}`}>{formatPercent(item.change_percent, true, 2, locale)}</span></div>)}</div>
          </div>
          <div className="lg:col-span-5"><MiniChart index={0} title={t.landing.heroTerminal.benchmarkLabel} /><div className="mt-4 flex items-center gap-3 font-mono text-[10px] uppercase tracking-[0.12em] text-ink-muted"><span className="h-px flex-1 bg-gold/30" />{t.landing.heroTerminal.badge}<span className="h-px flex-1 bg-gold/30" /></div></div>
        </section>

        <div className="story-grid mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:grid lg:grid-cols-12 lg:gap-10 lg:px-8">
          <div className="relative z-10 lg:col-span-5">
            {story.map((chapter, i) => (
              <section key={chapter.id} id={chapter.id} ref={(el) => { chapterRefs.current[i] = el; }} aria-label={chapter.eyebrow} className={`story-chapter min-h-[82svh] scroll-mt-24 py-12 transition-opacity duration-500 lg:flex lg:items-center lg:py-16 ${activeChapter === i ? "is-active" : ""}`}>
                <div className="w-full">
                  <div className="lg:hidden"><MiniChart index={i} title={chapter.eyebrow} /></div>
                  <div className="mt-8 flex items-center gap-3"><span className="font-mono text-xs font-bold tracking-[0.18em] text-gold-text">0{i + 1}</span><span className="h-px w-8 bg-gold/50" /><p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-brand">{chapter.eyebrow}</p></div>
                  <h2 className="mt-4 text-3xl font-semibold leading-[1.05] tracking-[-0.03em] text-ink sm:text-4xl">{chapter.title}</h2>
                  <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-secondary sm:text-base">{chapter.body}</p>

                  {i === 0 && <div className="mt-6 grid grid-cols-3 gap-2">{(indices ?? []).slice(0, 3).map((item) => <div key={item.symbol} className="rounded-xl border border-line/80 bg-surface/75 p-3 backdrop-blur-sm"><p className="truncate text-[10px] font-medium text-ink-muted">{item.name}</p><p className="mt-1 font-mono text-sm font-semibold text-ink tabular-nums">{item.price === null ? "—" : formatIndexPoints(item.price, locale)}</p></div>)}</div>}

                  {i === 1 && <div className="mt-6 space-y-4">
                    <div className="grid gap-2 sm:grid-cols-3">{[{ label: t.landing.pillars.analystLabel, weight: 45, detail: t.landing.pillars.analystDetail }, { label: t.landing.pillars.sentimentLabel, weight: 30, detail: t.landing.pillars.sentimentDetail }, { label: t.landing.pillars.momentumLabel, weight: 25, detail: t.landing.pillars.momentumDetail }].map((pillar) => <div key={pillar.label} className="rounded-xl border border-line/80 bg-surface/75 p-3 backdrop-blur-sm"><div className="flex items-start justify-between gap-2"><span className="text-xs font-semibold text-ink">{pillar.label}</span><span className="font-mono text-xs font-semibold text-gold-text tabular-nums">{pillar.weight}%</span></div><p className="mt-2 text-[10px] leading-relaxed text-ink-muted">{pillar.detail}</p></div>)}</div>
                    <p className="rounded-xl border border-gold/20 bg-gold-soft/60 p-3 font-mono text-[11px] leading-relaxed text-ink tabular-nums">82×0.45 + 70×0.30 + 76×0.25 = 77 → {t.landing.signalMeanings.strongBuy}</p>
                    <ScoringSimulator onModelChange={setModel} />
                    <p className="text-xs leading-relaxed text-ink-muted">{t.landing.scoring.redistributionBody}</p>
                    <div className="rounded-xl border border-line bg-surface/65 p-3"><p className="mb-2 text-xs font-semibold text-ink">{t.landing.scoring.matrixTitle}</p><div className="grid grid-cols-2 gap-2">{SIGNAL_KEYS.map((key, idx) => <div key={key} className="flex items-center justify-between gap-2 rounded-lg bg-elevated/70 px-2.5 py-2"><span className="text-[10px] font-medium text-ink-secondary">{t.landing.signalMeanings[key]}</span><span className="font-mono text-[10px] text-ink tabular-nums">{SIGNAL_RANGES[idx]}</span></div>)}</div></div>
                  </div>}

                  {i === 2 && <div className="mt-6 space-y-2.5">{eventSources.map((item, idx) => <article key={`${item.language}-${idx}`} className="rounded-xl border border-line/80 bg-surface/75 p-3.5 backdrop-blur-sm"><div className="flex items-center justify-between gap-3"><span className="font-mono text-[10px] font-bold text-brand">{item.language} · {item.score}/100</span><span className="rounded-full bg-brand-soft px-2 py-1 text-[10px] font-semibold text-brand">{sentimentLabels[item.sentiment]}</span></div><p className="mt-2 line-clamp-2 text-xs font-medium leading-relaxed text-ink">{item.title}</p></article>)}</div>}

                  {i === 3 && <div className="mt-6 rounded-2xl border border-line/80 bg-surface/75 p-4 backdrop-blur-sm"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-ink">{user ? t.landing.watchlistUserTitle : t.landing.watchlistPreviewTitle}</span><span className="font-mono text-[10px] text-ink-muted">{tickers.length.toString().padStart(2, "0")} {t.landing.heroTerminal.indicesLabel}</span></div><div className="mt-4 flex flex-wrap gap-2">{(tickers.length ? tickers.slice(0, 4) : ["NVDA", "SAP.DE", "AAPL"]).map((ticker) => <span key={ticker} className="rounded-lg border border-line bg-elevated px-3 py-2 font-mono text-xs font-semibold text-ink tabular-nums">{ticker}</span>)}</div><div className="mt-4 flex flex-wrap gap-2"><Link href="/market" className={ctaClass}>{t.landing.s4CtaMarket}<ArrowRight className="h-4 w-4" /></Link><Link href={user ? "/watchlist" : "/login"} className="editorial-surface inline-flex min-h-11 items-center rounded-xl px-4 py-3 text-sm font-semibold text-ink">{user ? t.landing.s4ToWatchlist : t.landing.s4ToLogin}</Link></div></div>}
                </div>
              </section>
            ))}
          </div>

          <div className="hidden lg:col-span-7 lg:block">
            <div className="sticky top-24 flex h-[calc(100svh-7.5rem)] items-center py-4">
              <TerminalChart index={activeIndex} activeChapter={activeChapter} model={model} sources={eventSources} selectedSymbol={selectedSymbol} onSelectSymbol={setSelectedSymbol} />
            </div>
          </div>
        </div>
      </div>

      <aside className="fixed right-5 top-1/2 z-50 hidden -translate-y-1/2 lg:block" aria-label={t.landing.hud.navAria}>
        <div className="flex flex-col items-center gap-3"><div className="relative h-28 w-px bg-line-strong/70"><div ref={progressRef} className="absolute inset-x-0 top-0 h-full origin-top scale-y-0 bg-gold shadow-[0_0_10px_var(--gold)]" /></div><nav className="flex flex-col gap-3">{CHAPTER_IDS.map((id, i) => <a key={id} href={`#${id}`} onClick={(event) => { event.preventDefault(); document.getElementById(id)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); }} aria-label={[t.landing.stationAria.s1, t.landing.stationAria.s2, t.landing.stationAria.s3, t.landing.stationAria.s4][i]} aria-current={activeChapter === i ? "step" : undefined} className={`font-mono text-[10px] tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand ${activeChapter === i ? "font-bold text-gold-text" : "text-ink-muted hover:text-ink"}`}>0{i + 1}</a>)}</nav></div>
      </aside>
    </div>
  );
}
