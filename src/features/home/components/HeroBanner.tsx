import { ArrowRight, Scale, Sparkles, Wallet } from 'lucide-react';
import type { SimpleTab } from '@/components/layout/AppShell';

interface HeroBannerProps {
  activeOffersCount: number;
  formattedUsableCash: string;
  onScrollToEstimator: () => void;
  onScrollToCompare: () => void;
  onNavigateTab: (tab: SimpleTab) => void;
}

export function HeroBanner({
  activeOffersCount,
  formattedUsableCash,
  onScrollToEstimator,
  onScrollToCompare,
  onNavigateTab,
}: HeroBannerProps) {
  return (
    <section
      aria-label="Welcome to PropValue"
      className="slate-hero-surface relative overflow-hidden rounded-3xl px-5 py-10 sm:px-10 sm:py-14 shadow-bento"
    >
      {/* Subtle architectural SVG grid backdrop */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 h-full w-full opacity-[0.07]"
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

      <div className="relative z-10 mx-auto max-w-4xl text-center space-y-5">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#bae6fd] backdrop-blur-md">
          <Sparkles className="h-3.5 w-3.5 text-[#7fd4e8]" aria-hidden="true" />
          True Cost Intelligence for Homebuyers
        </div>

        <h1 className="hero-display-title text-white font-normal">
          Your dream house costs{' '}
          <em className="italic font-medium text-[#7fd4e8]">25% more</em>{' '}
          than the brochure says.
        </h1>

        <p className="text-pretty-copy mx-auto max-w-2xl text-sm sm:text-base text-slate-200/90 leading-relaxed">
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
            className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/10 px-6 py-3 text-sm font-semibold text-white backdrop-blur-md hover:bg-white/20 transition-all cursor-pointer"
          >
            <Scale className="h-4 w-4 text-[#7fd4e8]" aria-hidden="true" />
            Compare {activeOffersCount} Active Offers
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('accounts')}
            className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/5 px-5 py-3 text-sm font-medium text-slate-100 hover:bg-white/15 transition-all cursor-pointer"
          >
            <Wallet className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            My Account Balance ({formattedUsableCash})
          </button>
        </div>
      </div>
    </section>
  );
}
