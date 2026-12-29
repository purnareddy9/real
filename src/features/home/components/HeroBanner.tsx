import * as React from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Scale,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { SimpleTab } from '@/components/layout/AppShell';
import heroTowersUrl from '@/assets/hero-slide-towers.svg';
import heroCourtyardUrl from '@/assets/hero-slide-courtyard.svg';
import heroPenthouseUrl from '@/assets/hero-slide-penthouse.svg';
import heroWaterfrontUrl from '@/assets/hero-slide-waterfront.svg';

const HERO_ARCHITECTURAL_SLIDES = [
  { id: 'towers', label: 'Metropolitan High-Rises', src: heroTowersUrl },
  { id: 'courtyard', label: 'Skybridge Residences', src: heroCourtyardUrl },
  { id: 'penthouse', label: 'Glass Penthouse Towers', src: heroPenthouseUrl },
  { id: 'waterfront', label: 'Sunset Waterfront Skyline', src: heroWaterfrontUrl },
] as const;

const SLIDE_INTERVAL_MS = 5000;

interface HeroBannerProps {
  activeOffersCount: number;
  formattedUsableCash: string;
  onScrollToEstimator: () => void;
  onScrollToCompare: () => void;
  onNavigateTab: (tab: SimpleTab) => void;
  fullBleed?: boolean;
}

export function HeroBanner({
  activeOffersCount,
  formattedUsableCash,
  onScrollToEstimator,
  onScrollToCompare,
  onNavigateTab,
  fullBleed = true,
}: HeroBannerProps) {
  const [activeIndex, setActiveIndex] = React.useState(0);
  const [isPaused, setIsPaused] = React.useState(false);

  const slideCount = HERO_ARCHITECTURAL_SLIDES.length;

  const goToPrevSlide = React.useCallback(() => {
    setActiveIndex((prev) => (prev - 1 + slideCount) % slideCount);
  }, [slideCount]);

  const goToNextSlide = React.useCallback(() => {
    setActiveIndex((prev) => (prev + 1) % slideCount);
  }, [slideCount]);

  React.useEffect(() => {
    if (isPaused || typeof window === 'undefined') return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isPaused, slideCount, activeIndex]);

  const activeSlide = HERO_ARCHITECTURAL_SLIDES[activeIndex];

  return (
    <section
      aria-label="Welcome to PropValue"
      onMouseEnter={() => setIsPaused(true)}
      onMouseLeave={() => setIsPaused(false)}
      className={
        fullBleed
          ? 'relative w-full overflow-hidden bg-[#0b1322] pt-24 pb-16 sm:pt-28 sm:pb-16 px-4 sm:px-7 shadow-lg'
          : 'slate-hero-surface relative overflow-hidden rounded-3xl px-5 py-10 sm:px-10 sm:py-16 shadow-bento'
      }
    >
      {/* Timed Sliding Architectural Buildings Carousel */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 overflow-hidden select-none"
      >
        <div
          className="flex h-full transition-transform duration-700 ease-out will-change-transform"
          style={{
            width: `${slideCount * 100}%`,
            transform: `translate3d(-${(activeIndex * 100) / slideCount}%, 0, 0)`,
          }}
          data-active-hero-slide={activeSlide.id}
        >
          {HERO_ARCHITECTURAL_SLIDES.map((slide) => (
            <div
              key={slide.id}
              className="relative h-full shrink-0"
              style={{ width: `${100 / slideCount}%` }}
            >
              <img
                src={slide.src}
                alt=""
                decoding="async"
                className="h-full w-full object-cover object-center"
              />
            </div>
          ))}
        </div>

        {/* Balanced atmospheric gradient so buildings stay visible behind crisp typography & translucent navbar */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#09101d]/52 via-[#111c2e]/42 to-[#09101d]/74" />
        <div
          className="absolute inset-0"
          style={{
            background:
              'radial-gradient(circle at 82% 20%, rgba(127, 212, 232, 0.16), transparent 44%), radial-gradient(circle at 16% 82%, rgba(79, 92, 227, 0.20), transparent 48%)',
          }}
        />
      </div>

      {/* Subtle architectural SVG grid backdrop */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.06]"
        viewBox="0 0 800 400"
        preserveAspectRatio="none"
      >
        <defs>
          <pattern id="propvalue-grid" width="40" height="40" patternUnits="userSpaceOnUse">
            <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="800" height="400" fill="url(#propvalue-grid)" />
      </svg>

      {/* Left / Right Background Switcher Buttons */}
      <button
        type="button"
        onClick={goToPrevSlide}
        aria-label="Previous building background"
        title="Previous building scene"
        className="hidden sm:flex absolute left-4 lg:left-6 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-slate-950/35 text-white backdrop-blur-md hover:bg-slate-950/60 hover:scale-105 transition-all cursor-pointer"
      >
        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={goToNextSlide}
        aria-label="Next building background"
        title="Next building scene"
        className="hidden sm:flex absolute right-4 lg:right-6 top-1/2 -translate-y-1/2 z-20 h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-slate-950/35 text-white backdrop-blur-md hover:bg-slate-950/60 hover:scale-105 transition-all cursor-pointer"
      >
        <ChevronRight className="h-5 w-5" aria-hidden="true" />
      </button>

      <div className="relative z-10 mx-auto max-w-4xl text-center space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#bae6fd] backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-[#7fd4e8]" aria-hidden="true" />
          True Cost Intelligence for Homebuyers
        </div>

        <h1 className="hero-display-title text-white font-normal drop-shadow-xs">
          Your dream house costs{' '}
          <em className="italic font-medium text-[#7fd4e8]">25% more</em>{' '}
          than the brochure says.
        </h1>

        <p className="text-pretty-copy mx-auto max-w-2xl text-sm sm:text-base text-slate-100/90 leading-relaxed">
          From floor rise and GST to registration, corpus deposits, and unfinanced handover
          cash — see every hidden rupee and compare multiple properties, builders, and investor
          quotes side by side.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={onScrollToEstimator}
            className="inline-flex items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-bold text-[#1f242b] shadow-lg hover:bg-slate-100 transition-transform hover:-translate-y-0.5 cursor-pointer"
          >
            See Your Real Cost
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={onScrollToCompare}
            className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/12 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/22 transition-all cursor-pointer"
          >
            <Scale className="h-4 w-4 text-[#7fd4e8]" aria-hidden="true" />
            Compare {activeOffersCount} Active Offers
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('accounts')}
            className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/8 px-5 py-3 text-sm font-medium text-slate-100 backdrop-blur-md hover:bg-white/18 transition-all cursor-pointer"
          >
            <Wallet className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            My Account Balance ({formattedUsableCash})
          </button>
        </div>
      </div>

      {/* Bottom Interactive Scene Switcher (Works on Mobile & Desktop) */}
      <div className="relative z-20 mt-7 flex items-center justify-center gap-2">
        <button
          type="button"
          onClick={goToPrevSlide}
          aria-label="Previous background scene"
          className="flex sm:hidden h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-slate-950/40 text-white backdrop-blur-md cursor-pointer"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
        </button>

        <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-slate-950/35 px-3 py-1.5 backdrop-blur-md">
          {HERO_ARCHITECTURAL_SLIDES.map((slide, idx) => {
            const active = idx === activeIndex;
            return (
              <button
                key={`hero-dot-${slide.id}`}
                type="button"
                onClick={() => setActiveIndex(idx)}
                aria-label={`Show ${slide.label} background`}
                aria-pressed={active}
                title={slide.label}
                className={`h-2 rounded-full transition-all cursor-pointer ${
                  active ? 'w-6 bg-[#7fd4e8]' : 'w-2 bg-white/45 hover:bg-white/75'
                }`}
              />
            );
          })}
          <span className="ml-1 hidden sm:inline text-[10px] font-medium text-slate-200/90">
            {activeSlide.label}
          </span>
        </div>

        <button
          type="button"
          onClick={goToNextSlide}
          aria-label="Next background scene"
          className="flex sm:hidden h-7 w-7 items-center justify-center rounded-full border border-white/25 bg-slate-950/40 text-white backdrop-blur-md cursor-pointer"
        >
          <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
