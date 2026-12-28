import { Award, Building2, Plus, Scale, Trophy, Upload } from 'lucide-react';
import type { ComparisonAnalysis } from '@/types/property';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import { formatPercent } from '@/utils/formatters';
import { Button, Card } from '@/shared/ui';

interface ComparisonOverviewStripProps {
  analysis: ComparisonAnalysis;
  totalSavedOffersCount: number;
  fmt: (val: number) => string;
  onSortValuation: () => void;
  onSortTotal: () => void;
  onOpenImportModal: () => void;
  onAddProperty: () => void;
}

export function ComparisonOverviewStrip({
  analysis,
  totalSavedOffersCount,
  fmt,
  onSortValuation,
  onSortTotal,
  onOpenImportModal,
  onAddProperty,
}: ComparisonOverviewStripProps) {
  return (
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              Comparison Overview
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Compare unit valuation (/SFT), total cash outlay, and savings across your active property offers.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => onOpenImportModal()}>
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import CSV
            </Button>
            <Button type="button" size="sm" onClick={onAddProperty}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Configure New Offer
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* Metric 1: Cheaper by Valuation */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1f242b] text-white">
                <Scale className="h-4 w-4" aria-hidden="true" />
              </span>
              <button
                type="button"
                onClick={onSortValuation}
                className="text-[11px] font-semibold text-[#4f5ce3] hover:underline cursor-pointer"
              >
                Sort /SFT
              </button>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Cheaper by Valuation
              </div>
              <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {analysis.cheapestPerSftOption
                  ? `${fmt(analysis.cheapestPerSftOption.breakdown.allInclusivePricePerSft)}/SFT`
                  : '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {analysis.cheapestPerSftOption
                  ? getOfferDisplayName(analysis.cheapestPerSftOption.offer)
                  : 'Add size & rate'}
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-200/70 dark:bg-slate-700 overflow-hidden">
              <div className="h-full w-3/4 rounded-full bg-[#4f5ce3]" />
            </div>
          </div>

          {/* Metric 2: Cheaper by Total Amount */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
              <button
                type="button"
                onClick={onSortTotal}
                className="text-[11px] font-semibold text-emerald-600 hover:underline cursor-pointer"
              >
                Sort Total
              </button>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Cheaper by Total Amount
              </div>
              <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {analysis.cheapestOption
                  ? fmt(analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost)
                  : '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {analysis.cheapestOption
                  ? getOfferDisplayName(analysis.cheapestOption.offer)
                  : 'Lowest cash outlay'}
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full w-4/5 rounded-full bg-emerald-500" />
            </div>
          </div>

          {/* Metric 3: Potential Savings */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-500">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-semibold text-rose-500 tabular-nums">
                {analysis.potentialSavingsPercent > 0
                  ? `${formatPercent(analysis.potentialSavingsPercent)} spread`
                  : 'Savings'}
              </span>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Max Potential Savings
              </div>
              <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {analysis.potentialSavings > 0 ? fmt(analysis.potentialSavings) : '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {analysis.valuationSpreadPerSft > 0
                  ? `${fmt(analysis.valuationSpreadPerSft)}/SFT rate spread`
                  : 'Compare 2+ offers'}
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full w-1/2 rounded-full bg-rose-400" />
            </div>
          </div>

          {/* Metric 4: Portfolio Snapshot */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-semibold text-amber-600 tabular-nums">
                {analysis.comparedCount} Active
              </span>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Avg All-In Rate
              </div>
              <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {analysis.averageAllInclusivePerSft > 0
                  ? `${fmt(analysis.averageAllInclusivePerSft)}/SFT`
                  : '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                Across {totalSavedOffersCount} saved offer(s)
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full w-2/3 rounded-full bg-amber-400" />
            </div>
          </div>
        </div>
      </Card>
  );
}
