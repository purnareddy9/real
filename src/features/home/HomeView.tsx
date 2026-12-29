import * as React from 'react';
import type {
  ComparisonAnalysis,
  CurrencyCode,
  NumberingSystem,
  PropertyOffer,
} from '@/types/property';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import { useFundingAccountsState } from '@/components/comparison/FundingAccountsSection';
import type { SimpleTab } from '@/components/layout/AppShell';
import { useCurrencyFormatter } from '@/shared/hooks/useCurrencyFormatter';
import { Button } from '@/shared/ui';
import { AdSlot } from '@/features/ads';
import { HeroBanner } from '@/features/home/components/HeroBanner';
import { QuickEstimatorCard } from '@/features/home/components/QuickEstimatorCard';
import {
  BenchmarkGapSection,
  ClosingCtaBanner,
  PlatformStatsStrip,
  WhyPropValueGrid,
} from '@/features/home/components/HomeEditorialSections';

export interface HomeViewProps {
  analysis: ComparisonAnalysis;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  onNavigateTab: (tab: SimpleTab) => void;
  onAddOfferFromEstimate: (offer: PropertyOffer) => void;
  onOpenNewOffer: () => void;
  comparisonNode?: React.ReactNode;
  hideHero?: boolean;
}

export function HomeHeroSlot({
  activeOffersCount,
  currency,
  numberingSystem,
  onNavigateTab,
}: {
  activeOffersCount: number;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  onNavigateTab: (tab: SimpleTab) => void;
}) {
  const { fmt } = useCurrencyFormatter(currency, numberingSystem);
  const { summary: accountsSummary } = useFundingAccountsState();

  return (
    <HeroBanner
      fullBleed
      activeOffersCount={activeOffersCount}
      formattedUsableCash={fmt(accountsSummary.usableCash)}
      onScrollToEstimator={() =>
        document.getElementById('home-estimator')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      onScrollToCompare={() =>
        document.getElementById('home-compare')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      onNavigateTab={onNavigateTab}
    />
  );
}

export function HomeView({
  analysis,
  currency,
  numberingSystem,
  onNavigateTab,
  onAddOfferFromEstimate,
  onOpenNewOffer,
  comparisonNode,
  hideHero = false,
}: HomeViewProps) {
  const formatter = useCurrencyFormatter(currency, numberingSystem);
  const { fmt, symbol } = formatter;
  const { summary: accountsSummary } = useFundingAccountsState();

  const scrollToEstimator = () => {
    document.getElementById('home-estimator')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const scrollToCompare = () => {
    document.getElementById('home-compare')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const bestTotalOffer = analysis.cheapestOption;
  const bestPerSftOffer = analysis.cheapestPerSftOption;

  return (
    <div className="space-y-8 pb-6">
      {!hideHero && (
        <HeroBanner
          fullBleed={false}
          activeOffersCount={analysis.items.length}
          formattedUsableCash={fmt(accountsSummary.usableCash)}
          onScrollToEstimator={scrollToEstimator}
          onScrollToCompare={scrollToCompare}
          onNavigateTab={onNavigateTab}
        />
      )}

      <QuickEstimatorCard
        formatter={formatter}
        bestPerSftOffer={bestPerSftOffer}
        onAddOfferFromEstimate={onAddOfferFromEstimate}
        onNavigateTab={onNavigateTab}
        onScrollToCompare={scrollToCompare}
      />

      <AdSlot slotId="home_below_estimator" />

      {/* Live Snapshot of Compared Offers */}
      {(bestPerSftOffer || bestTotalOffer) && (
        <section aria-label="Live Offer Snapshot" className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {bestPerSftOffer && (
            <div className="glass-panel rounded-2xl p-5 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--status-success)]">
                  Cheaper by Valuation ({symbol} / Sq.Ft)
                </span>
                <p className="font-editorial text-xl font-semibold text-[var(--text-primary)] mt-1">
                  {getOfferDisplayName(bestPerSftOffer.offer)} —{' '}
                  {fmt(bestPerSftOffer.breakdown.allInclusivePricePerSft)}/sft
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {bestPerSftOffer.offer.basicInfo.flatSizeSft} SFT · Total{' '}
                  {fmt(bestPerSftOffer.breakdown.totalEstimatedPurchaseCost)}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={scrollToCompare}>
                Compare ↓
              </Button>
            </div>
          )}
          {bestTotalOffer && (
            <div className="glass-panel rounded-2xl p-5 flex items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
                  Cheaper by Total Amount
                </span>
                <p className="font-editorial text-xl font-semibold text-[var(--text-primary)] mt-1">
                  {getOfferDisplayName(bestTotalOffer.offer)} —{' '}
                  {fmt(bestTotalOffer.breakdown.totalEstimatedPurchaseCost)}
                </p>
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                  {bestTotalOffer.offer.basicInfo.flatSizeSft} SFT ·{' '}
                  {fmt(bestTotalOffer.breakdown.allInclusivePricePerSft)}/sft all-in
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={scrollToCompare}>
                Inspect ↓
              </Button>
            </div>
          )}
        </section>
      )}

      {/* Embedded Full Offers & Comparison Workspace */}
      {comparisonNode && (
        <section
          id="home-compare"
          aria-label="Compare Property Offers"
          className="scroll-mt-24 space-y-4"
        >
          {comparisonNode}
        </section>
      )}

      <BenchmarkGapSection formatter={formatter} />

      <AdSlot slotId="home_banner" />

      <WhyPropValueGrid
        onScrollToCompare={scrollToCompare}
        onNavigateTab={onNavigateTab}
        onOpenNewOffer={onOpenNewOffer}
      />

      <PlatformStatsStrip />

      <ClosingCtaBanner
        onScrollToCompare={scrollToCompare}
        onNavigateTab={onNavigateTab}
      />
    </div>
  );
}
