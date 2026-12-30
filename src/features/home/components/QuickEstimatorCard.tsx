import * as React from 'react';
import { CheckCircle2, Printer, RotateCcw, Sparkles } from 'lucide-react';
import type { ComparisonItem, PropertyOffer } from '@/types/property';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import { useFundingAccountsState } from '@/features/account-balance';
import type { SimpleTab } from '@/app/navigation';
import type { CurrencyFormatterHelpers } from '@/shared/hooks/useCurrencyFormatter';
import { Tabs } from '@/shared/ui';

const LazyCostSheetPrintModal = React.lazy(() =>
  import('@/features/property-offers/CostSheetPrintModal').then((m) => ({
    default: m.CostSheetPrintModal,
  }))
);
import { FX_RATE_LAST_UPDATED } from '@/utils/formatters';
import {
  BENCHMARK_HOOK_GAP,
  DEFAULT_ESTIMATE,
  ZERO_ESTIMATE,
  evaluateQuickEstimate,
  type EstimatorTab,
  type QuickEstimateInputs,
  type QuickExtraExpense,
} from '@/features/home/quickEstimatorAdapter';
import { QuickEstimatorSteps } from '@/features/home/components/QuickEstimatorSteps';
import { EstimatorLiveSummary } from '@/features/home/components/EstimatorLiveSummary';

const STEP_TABS: readonly { id: EstimatorTab; stepNumber: string; label: string }[] = [
  { id: 'basics', stepNumber: '1', label: 'Property Basics' },
  { id: 'addons', stepNumber: '2', label: 'Add-on Charges' },
  { id: 'taxes', stepNumber: '3', label: 'Taxes & Reg' },
  { id: 'loan', stepNumber: '4', label: 'Loan & Cash' },
];

interface QuickEstimatorCardProps {
  formatter: CurrencyFormatterHelpers;
  bestPerSftOffer: ComparisonItem | null;
  onAddOfferFromEstimate: (offer: PropertyOffer) => void;
  onNavigateTab: (tab: SimpleTab) => void;
  onScrollToCompare: () => void;
}

/**
 * Reusable standalone Quick Property Cost Estimator studio + live summary card.
 * Can be embedded on the homepage or any future calculator page independently.
 */
export function QuickEstimatorCard({
  formatter,
  bestPerSftOffer,
  onAddOfferFromEstimate,
  onNavigateTab,
  onScrollToCompare,
}: QuickEstimatorCardProps) {
  const { currency, symbol, rateInr, fmt, fmtCompact, fmtNumber, fmtPercent } = formatter;
  const { summary: accountsSummary } = useFundingAccountsState();

  const [estTab, setEstTab] = React.useState<EstimatorTab>('basics');
  const [inputs, setInputs] = React.useState<QuickEstimateInputs>(ZERO_ESTIMATE);
  const [savedBanner, setSavedBanner] = React.useState(false);
  const [printOpen, setPrintOpen] = React.useState(false);

  const updateField = <K extends keyof QuickEstimateInputs>(
    key: K,
    value: QuickEstimateInputs[K]
  ) => {
    setSavedBanner(false);
    setInputs((prev) => ({ ...prev, [key]: value }));
  };

  const evaluation = React.useMemo(
    () =>
      evaluateQuickEstimate(
        inputs,
        accountsSummary.usableCash,
        accountsSummary.totalAlreadyPaid
      ),
    [inputs, accountsSummary.usableCash, accountsSummary.totalAlreadyPaid]
  );

  const { offer: evaluatedOffer, breakdown: evaluatedBreakdown, calc } = evaluation;

  const handleAddExtraExpense = () => {
    setSavedBanner(false);
    setInputs((prev) => ({
      ...prev,
      extraExpenses: [
        ...prev.extraExpenses,
        {
          id: `qexp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          name: '',
          amount: 0,
          section: 'section_c',
        },
      ],
    }));
  };

  const handleUpdateExtraExpense = (id: string, patch: Partial<QuickExtraExpense>) => {
    setSavedBanner(false);
    setInputs((prev) => ({
      ...prev,
      extraExpenses: prev.extraExpenses.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  };

  const handleRemoveExtraExpense = (id: string) => {
    setSavedBanner(false);
    setInputs((prev) => ({
      ...prev,
      extraExpenses: prev.extraExpenses.filter((e) => e.id !== id),
    }));
  };

  const handleSaveEstimateToCompare = () => {
    onAddOfferFromEstimate(evaluatedOffer);
    setSavedBanner(true);
  };

  return (
    <section id="home-estimator" className="space-y-4 scroll-mt-20">
      <div className="mx-auto max-w-5xl text-center space-y-1">
        <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
          What the Brochure Leaves Out
        </p>
        <h2 className="font-editorial italic text-xl sm:text-2xl lg:text-[1.7rem] text-[var(--text-primary)] leading-snug tracking-tight lg:whitespace-nowrap">
          Why a{' '}
          <span className="font-mono-num not-italic font-semibold">
            {fmtCompact(BENCHMARK_HOOK_GAP.basePrice, 1)}
          </span>{' '}
          home typically requires{' '}
          <span className="font-mono-num not-italic font-semibold text-[var(--brand-primary)]">
            {fmtCompact(BENCHMARK_HOOK_GAP.grandTotal, 2)}
          </span>{' '}
          to own.
        </h2>
        <p className="italic text-[11px] sm:text-xs text-[var(--text-secondary)] lg:whitespace-nowrap">
          Move any slider or fill your flat details below to reveal GST, stamp duty, floor-rise premiums, and exact upfront bank readiness.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left Studio Column */}
        <div className="xl:col-span-7 glass-panel rounded-3xl p-5 sm:p-6 space-y-5 overflow-x-hidden">
          <div className="space-y-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
                — Indian Real Estate Estimator
              </p>
              <h3 className="font-editorial text-2xl sm:text-[1.85rem] text-[var(--text-primary)] mt-0.5 leading-tight">
                Quick Property{' '}
                <em className="italic font-medium text-[var(--brand-primary)]">Cost Estimator</em>
              </h3>
              <p className="text-xs text-[var(--text-secondary)] mt-1">
                All-in flat cost synced live with your account balance &amp; token
              </p>
              {currency !== 'INR' && (
                <p className="mt-1.5 inline-flex flex-wrap items-center gap-1.5 rounded-full border border-[#4f5ce3]/25 bg-[#4f5ce3]/8 px-2.5 py-0.5 text-[11px] font-medium text-[#4f5ce3]">
                  <span>
                    Inputs &amp; outputs synced in {currency} (1 {currency} = ₹{rateInr} ·{' '}
                    {FX_RATE_LAST_UPDATED} ref)
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('settings')}
                    className="underline font-semibold cursor-pointer"
                  >
                    Edit rate
                  </button>
                </p>
              )}
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setInputs(ZERO_ESTIMATE);
                  setSavedBanner(false);
                }}
                className="btn-pill-animated inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] whitespace-nowrap cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[var(--text-secondary)]" aria-hidden="true" />
                <span>Reset</span>
              </button>
              {calc.grandTotal === 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setInputs(DEFAULT_ESTIMATE);
                    setSavedBanner(false);
                  }}
                  className="btn-pill-animated inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[#4f5ce3] hover:bg-[var(--surface-elevated)] whitespace-nowrap cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Load Example</span>
                </button>
              )}
              <button
                type="button"
                disabled={calc.grandTotal <= 0}
                onClick={() => setPrintOpen(true)}
                className="btn-pill-animated inline-flex h-10 items-center justify-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 text-[#4f5ce3]" aria-hidden="true" />
                <span>Print Cost Sheet</span>
              </button>
              <button
                type="button"
                disabled={calc.grandTotal <= 0}
                onClick={handleSaveEstimateToCompare}
                className="btn-pill-animated inline-flex h-10 items-center justify-center gap-1.5 rounded-full bg-[#1f242b] px-4 text-xs font-semibold text-white hover:bg-[#333c48] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-[#7fd4e8]" aria-hidden="true" />
                <span>Save to Compare</span>
              </button>
            </div>
          </div>

          {savedBanner && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-[var(--status-success-bg)] px-3.5 py-2.5 text-xs text-[var(--status-success)]">
              <span className="font-semibold">
                Added to Compare Offers ({calc.sft} SFT @ {fmt(inputs.baseRatePerSft)}/sft)!
              </span>
              <button
                type="button"
                onClick={onScrollToCompare}
                className="font-bold underline cursor-pointer"
              >
                View in Offer Comparison ↓
              </button>
            </div>
          )}

          {/* Effective Cost Per Sq Ft Banner */}
          <div className="effective-cost-card space-y-2 rounded-2xl px-4 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#1f242b] text-[#7fd4e8] font-bold shadow-xs ${
                    symbol.length > 2 ? 'text-[10px]' : 'text-base'
                  }`}
                >
                  {symbol}
                </div>
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[#4f5ce3]">
                    Effective Cost Per Sq Ft
                  </span>
                  <span className="text-xs text-[var(--text-secondary)]">
                    {calc.grandTotal > 0
                      ? `True all-in price (+${fmtPercent(calc.hiddenMarkupPct, 1)} over basic rate)`
                      : 'Enter area & rate below to compute all-in price'}
                  </span>
                </div>
              </div>
              <div className="text-right">
                <span className="font-mono-num block text-2xl sm:text-[1.8rem] font-extrabold leading-none text-[#4f5ce3]">
                  {fmt(calc.effectivePerSft)}
                </span>
                <span className="font-mono-num text-[11px] font-medium text-[var(--text-secondary)]">
                  {fmt(calc.grandTotal)} ÷ {fmtNumber(calc.sft)} sqft
                </span>
              </div>
            </div>
            {calc.grandTotal > 0 && bestPerSftOffer && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#4f5ce3]/15 pt-2 text-[11px]">
                <span className="text-[var(--text-secondary)]">
                  vs Best /SFT ({getOfferDisplayName(bestPerSftOffer.offer)}):{' '}
                  <strong className="font-mono-num text-[var(--text-primary)]">
                    {fmt(bestPerSftOffer.breakdown.allInclusivePricePerSft)}/sft
                  </strong>{' '}
                  <span
                    className={`font-mono-num font-bold ${
                      calc.effectivePerSft <= bestPerSftOffer.breakdown.allInclusivePricePerSft
                        ? 'text-[var(--status-success)]'
                        : 'text-[var(--status-danger)]'
                    }`}
                  >
                    (
                    {calc.effectivePerSft <= bestPerSftOffer.breakdown.allInclusivePricePerSft
                      ? `Saves ${fmt(
                          bestPerSftOffer.breakdown.allInclusivePricePerSft - calc.effectivePerSft
                        )}/sft`
                      : `+${fmt(
                          calc.effectivePerSft - bestPerSftOffer.breakdown.allInclusivePricePerSft
                        )}/sft`}
                    )
                  </span>
                </span>
                <button
                  type="button"
                  onClick={onScrollToCompare}
                  className="font-semibold text-[#4f5ce3] hover:underline cursor-pointer"
                >
                  Compare All Offers ↓
                </button>
              </div>
            )}
          </div>

          <div id="quick-estimator-steps-top" className="scroll-mt-24">
            <Tabs
              tabs={STEP_TABS}
              activeTab={estTab}
              onChange={setEstTab}
              ariaLabel="Estimator Steps"
              variant="steps"
            />
          </div>

          <QuickEstimatorSteps
            activeTab={estTab}
            inputs={inputs}
            calc={calc}
            formatter={formatter}
            accountsSummary={accountsSummary}
            onUpdateField={updateField}
            onAddExtraExpense={handleAddExtraExpense}
            onUpdateExtraExpense={handleUpdateExtraExpense}
            onRemoveExtraExpense={handleRemoveExtraExpense}
            onNavigateTab={onNavigateTab}
            onSelectStep={(tab) => {
              setEstTab(tab);
              if (typeof document !== 'undefined') {
                const topEl = document.getElementById('quick-estimator-steps-top');
                if (topEl && topEl.getBoundingClientRect().top < 80) {
                  topEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                }
              }
            }}
          />
        </div>

        {/* Right Live Summary Column */}
        <EstimatorLiveSummary inputs={inputs} calc={calc} formatter={formatter} />
      </div>

      {printOpen && (
        <React.Suspense fallback={null}>
          <LazyCostSheetPrintModal
            open={printOpen}
            offer={evaluatedOffer}
            breakdown={evaluatedBreakdown}
            currency={formatter.currency}
            numberingSystem={formatter.numberingSystem}
            includeOptionalExpenses={true}
            onClose={() => setPrintOpen(false)}
          />
        </React.Suspense>
      )}
    </section>
  );
}
