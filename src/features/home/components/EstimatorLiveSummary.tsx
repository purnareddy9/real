import * as React from 'react';
import type { CurrencyFormatterHelpers } from '@/shared/hooks/useCurrencyFormatter';
import type {
  QuickEstimateCalculated,
  QuickEstimateInputs,
} from '@/features/home/quickEstimatorAdapter';

interface EstimatorLiveSummaryProps {
  inputs: QuickEstimateInputs;
  calc: QuickEstimateCalculated;
  formatter: CurrencyFormatterHelpers;
}

export const EstimatorLiveSummary = React.memo(function EstimatorLiveSummary({
  inputs,
  calc,
  formatter,
}: EstimatorLiveSummaryProps) {
  const { fmt, fmtPercent } = formatter;

  // Donut gradient angles
  const stop1 = Math.max(1, Math.round(calc.pctBase));
  const stop2 = Math.min(99, stop1 + Math.round(calc.pctTaxes));

  return (
    <div className="xl:col-span-5 glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
          Live Summary
        </span>
        <span className="rounded-full bg-[var(--surface-muted)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)]">
          {calc.sft} SFT · Floor {inputs.floorNumber}
        </span>
      </div>

      {/* Grand Total Charcoal Card */}
      <div className="slate-dark-summary rounded-2xl p-5 space-y-3">
        <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-slate-300">
          Grand Total · All-In
        </span>
        <div>
          <p className="font-editorial text-3xl sm:text-4xl font-semibold tabular-nums tracking-tight text-white">
            {fmt(calc.grandTotal)}
          </p>
          <p className="text-xs text-slate-300 mt-0.5">
            Includes {fmt(calc.hiddenDelta)} (+{fmtPercent(calc.hiddenMarkupPct, 1)}) over quoted basic cost
          </p>
        </div>
        <div className="space-y-1.5 border-t border-white/15 pt-3 text-xs">
          <div className="flex items-center justify-between text-slate-200">
            <span>Basic Package (A)</span>
            <span className="font-mono-num font-semibold">{fmt(calc.basicPackageA)}</span>
          </div>
          <div className="flex items-center justify-between text-slate-200">
            <span>GST + Stamp &amp; Reg</span>
            <span className="font-mono-num font-semibold text-rose-400">
              +{fmt(calc.totalTaxes)}
            </span>
          </div>
          <div className="flex items-center justify-between text-slate-200">
            <span>Corpus, Maint. &amp; Doc Fee</span>
            <span className="font-mono-num font-semibold">+{fmt(calc.handover)}</span>
          </div>
        </div>
      </div>

      {/* 2x2 Classic 3-Color Breakdown Grid (Charcoal, Neutral Slate, Steel Accent) */}
      <div className="grid grid-cols-2 gap-3">
        <div className="glass-tile rounded-xl p-3">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Basic Cost
          </span>
          <p className="font-mono-num text-base font-semibold text-[var(--text-primary)] mt-0.5">
            {fmt(calc.basicCost)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            {calc.sft} × {fmt(inputs.baseRatePerSft)}
          </span>
        </div>
        <div className="glass-tile rounded-xl p-3">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Rise + Facing
          </span>
          <p className="font-mono-num text-base font-semibold text-[var(--text-primary)] mt-0.5">
            {fmt(calc.floorRiseCost + calc.facingCost)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            Floor {inputs.floorNumber} + PLC
          </span>
        </div>
        <div className="glass-tile rounded-xl p-3">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Total Taxes
          </span>
          <p className="font-mono-num text-base font-semibold text-red-600/90 dark:text-rose-400 mt-0.5">
            {fmt(calc.totalTaxes)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            {inputs.gstPercent}% GST + {inputs.regPercent}% Reg
          </span>
        </div>
        <div className="glass-tile rounded-xl p-3">
          <span className="block text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
            Cash Needed ({100 - inputs.ltvPercent}%+Reg)
          </span>
          <p className="font-mono-num text-base font-semibold text-amber-600/95 dark:text-amber-400 mt-0.5">
            {fmt(calc.balanceCashAfterPaid)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)]">
            EMI ~{fmt(calc.monthlyEmi)}/mo
          </span>
        </div>
      </div>

      {/* Clean Donut Visualization */}
      <div className="glass-tile flex items-center gap-4 rounded-2xl p-4">
        <div
          aria-hidden="true"
          className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
          style={{
            background: `conic-gradient(#1f3a5f 0% ${stop1}%, #4f5ce3 ${stop1}% ${stop2}%, #7fd4e8 ${stop2}% 100%)`,
          }}
        >
          <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-[var(--surface-card)] text-center shadow-xs">
            <span className="text-[9px] font-bold uppercase text-[var(--text-muted)]">All-In</span>
            <span className="font-mono-num text-[11px] font-bold text-[var(--text-primary)]">
              100%
            </span>
          </div>
        </div>
        <div className="flex-1 space-y-1.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#1f3a5f]" />
              Base, Rise &amp; PLC
            </span>
            <span className="font-mono-num font-semibold">{fmtPercent(calc.pctBase, 1)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#4f5ce3]" />
              GST &amp; Registration
            </span>
            <span className="font-mono-num font-semibold">{fmtPercent(calc.pctTaxes, 1)}</span>
          </div>
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span className="h-2.5 w-2.5 rounded-full bg-[#7fd4e8]" />
              Amenities &amp; Handover
            </span>
            <span className="font-mono-num font-semibold">
              {fmtPercent(calc.pctAmenitiesHandover, 1)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
});
