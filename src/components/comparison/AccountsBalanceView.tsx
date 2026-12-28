import * as React from 'react';
import { CheckCircle2, Scale, Wallet } from 'lucide-react';
import type {
  ComparisonAnalysis,
  CurrencyCode,
  NumberingSystem,
} from '@/types/property';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import { computeOfferLoanEligibleBreakdown } from '@/engine/loanCalculator';
import { computeCashReadiness } from '@/services/fundingAccountsService';
import {
  FundingAccountsSection,
  useFundingAccountsState,
} from '@/components/comparison/FundingAccountsSection';
import { formatCurrency, roundCurrency } from '@/utils/formatters';
import {
  Label,
  NumericTextInput,
} from '@/components/ui/primitives';

interface AccountsBalanceViewProps {
  analysis: ComparisonAnalysis;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  onUpdateOfferLtv?: (offerId: string, ltvPercent: number) => void;
  onOpenComparison?: () => void;
}

export function AccountsBalanceView({
  analysis,
  currency,
  numberingSystem,
  onUpdateOfferLtv,
  onOpenComparison,
}: AccountsBalanceViewProps) {
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const { summary: accountsSummary } = useFundingAccountsState();
  const [localLtvOverrides, setLocalLtvOverrides] = React.useState<Record<string, number>>({});

  const resolveOfferLtv = React.useCallback(
    (offerId: string, savedLtv: number | undefined, isResale: boolean) => {
      if (offerId in localLtvOverrides) {
        return Math.min(100, Math.max(0, localLtvOverrides[offerId]));
      }
      if (typeof savedLtv === 'number' && Number.isFinite(savedLtv)) {
        return Math.min(100, Math.max(0, savedLtv));
      }
      return isResale ? 75 : 80;
    },
    [localLtvOverrides]
  );

  const handlePropertyLtvChange = (offerId: string, rawPct: number) => {
    const safePct = Math.min(100, Math.max(0, roundCurrency(rawPct)));
    setLocalLtvOverrides((prev) => ({ ...prev, [offerId]: safePct }));
    onUpdateOfferLtv?.(offerId, safePct);
  };

  const offerCashRows = React.useMemo(() => {
    return analysis.items.map((item) => {
      const ltvPercent = resolveOfferLtv(
        item.offer.id,
        item.offer.loanLtvPercent,
        item.offer.basicInfo.saleType === 'Resale'
      );
      const downPct = roundCurrency(100 - ltvPercent);
      const elig = computeOfferLoanEligibleBreakdown(item.offer, item.breakdown);
      const bankLoan = roundCurrency(elig.eligibleLoanBase * (ltvPercent / 100));
      const builderDown = roundCurrency(elig.eligibleLoanBase - bankLoan);
      const totalUpfrontCash = roundCurrency(builderDown + elig.nonFinancedExtras);
      const readiness = computeCashReadiness(
        totalUpfrontCash,
        accountsSummary.usableCash,
        accountsSummary.totalAlreadyPaid
      );
      return {
        id: item.offer.id,
        name: getOfferDisplayName(item.offer),
        ltvPercent,
        downPct,
        totalCost: item.breakdown.totalEstimatedPurchaseCost,
        loanBase: elig.eligibleLoanBase,
        bankLoan,
        builderDown,
        unfinancedExtras: elig.nonFinancedExtras,
        totalUpfrontCash,
        readiness,
      };
    });
  }, [
    analysis.items,
    resolveOfferLtv,
    accountsSummary.usableCash,
    accountsSummary.totalAlreadyPaid,
  ]);

  const isSingleOffer = offerCashRows.length === 1;
  const gridClass =
    offerCashRows.length <= 1
      ? 'grid grid-cols-1 gap-4'
      : offerCashRows.length === 2
      ? 'grid grid-cols-1 lg:grid-cols-2 gap-4'
      : 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4';

  return (
    <div className="space-y-6">
      {/* Top KPI Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="glass-tile rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] block">
            Gross Balance ({accountsSummary.includedCount} Accounts)
          </span>
          <p className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
            {fmt(accountsSummary.grossBalance)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)] block">
            Buffer kept: {fmt(accountsSummary.emergencyReserve)}
          </span>
        </div>

        <div className="glass-tile rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-[#4f5ce3] block">
            Usable Cash Ready
          </span>
          <p className="font-mono-num text-2xl font-bold text-[#4f5ce3]">
            {fmt(accountsSummary.usableCash)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)] block">
            Checked accounts minus buffer
          </span>
        </div>

        <div className="glass-tile rounded-2xl p-4 space-y-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
            Already Paid (Token)
          </span>
          <p className="font-mono-num text-2xl font-bold text-emerald-700 dark:text-emerald-400">
            {fmt(accountsSummary.totalAlreadyPaid)}
          </p>
          <span className="text-[11px] text-[var(--text-muted)] block">
            Deducted from upfront needed
          </span>
        </div>

        <div className="slate-dark-summary rounded-2xl p-4 space-y-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-300 block">
            Total Cash Power
          </span>
          <p className="font-editorial text-2xl sm:text-[1.7rem] font-semibold tabular-nums text-white leading-tight">
            {fmt(accountsSummary.usableCash + accountsSummary.totalAlreadyPaid)}
          </p>
          <span className="text-[11px] text-slate-300 block">
            Usable savings + paid advances
          </span>
        </div>
      </div>

      {/* Main Editable Accounts & Already Paid Section */}
      <FundingAccountsSection
        currency={currency}
        numberingSystem={numberingSystem}
        title="My Bank Accounts, Investments & Token"
      />

      {/* Offer-by-Offer Upfront Cash Readiness Check (Per-Property Loan Eligibility) */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              — Deal Readiness Check
            </p>
            <h3 className="font-editorial text-xl sm:text-2xl text-[var(--text-primary)] mt-0.5 leading-tight inline-flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#4f5ce3] shrink-0" aria-hidden="true" />
              <span>
                Upfront Cash Check <em className="italic font-medium text-[var(--brand-primary)]">Per Property</em>
              </span>
            </h3>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Each property uses its own bank loan eligibility (LTV %) &amp; down payment, checked against your {fmt(accountsSummary.usableCash)} usable cash.
            </p>
          </div>

          {onOpenComparison && (
            <button
              type="button"
              onClick={onOpenComparison}
              className="btn-pill-animated inline-flex h-9 items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 text-xs font-semibold text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] cursor-pointer whitespace-nowrap"
            >
              <Scale className="h-3.5 w-3.5 text-[#4f5ce3]" aria-hidden="true" />
              Compare Offers
            </button>
          )}
        </div>

        {offerCashRows.length === 0 ? (
          <div className="glass-tile rounded-2xl border border-dashed border-[var(--border-strong)] p-6 text-center text-xs text-[var(--text-muted)]">
            No active property offers selected for comparison yet. Add or enable an offer in Compare Offers to see your upfront cash readiness per flat.
          </div>
        ) : (
          <div className={gridClass}>
            {offerCashRows.map((row) => {
              const hasEntries =
                accountsSummary.grossBalance > 0 || accountsSummary.totalAlreadyPaid > 0;
              const safeReq = Math.max(1, row.totalUpfrontCash);
              const paidPct = Math.min(100, (row.readiness.alreadyPaid / safeReq) * 100);
              const usableApplied = Math.min(
                Math.max(0, row.readiness.remainingCashToPay),
                accountsSummary.usableCash
              );
              const usablePct = Math.min(100 - paidPct, (usableApplied / safeReq) * 100);
              const gapPct = Math.max(0, 100 - paidPct - usablePct);
              const ltvInputId = `acct-ltv-${row.id}`;

              return (
                <div
                  key={row.id}
                  className={`glass-tile rounded-2xl p-5 transition-all ${
                    isSingleOffer
                      ? 'grid grid-cols-1 lg:grid-cols-12 gap-5 items-center'
                      : 'space-y-4'
                  }`}
                >
                  {/* Column A (or top in grid): Title + Per-Property LTV + Coverage Meter + Verdict */}
                  <div className={isSingleOffer ? 'lg:col-span-6 space-y-4' : 'space-y-3'}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <span className="block text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                          Total Cost: {fmt(row.totalCost)}
                        </span>
                        <h4 className="font-editorial text-lg sm:text-xl font-medium text-[var(--text-primary)] leading-snug mt-0.5">
                          {row.name}
                        </h4>
                      </div>
                      {accountsSummary.grossBalance > 0 && (
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 border ${
                            row.readiness.canManage
                              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                              : 'border-amber-500/35 bg-amber-500/10 text-amber-700 dark:text-amber-300'
                          }`}
                        >
                          {row.readiness.canManage && (
                            <CheckCircle2 className="h-3 w-3 shrink-0" aria-hidden="true" />
                          )}
                          {row.readiness.canManage ? 'Manageable' : 'Extra Needed'}
                        </span>
                      )}
                    </div>

                    {/* Per-Property Loan Eligibility Selector */}
                    <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/75 p-2.5 space-y-2">
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <Label
                          htmlFor={ltvInputId}
                          className="font-semibold text-[var(--text-secondary)]"
                        >
                          Property Loan Eligibility (LTV %)
                        </Label>
                        <span className="font-mono-num font-semibold text-[#4f5ce3]">
                          {row.downPct}% Down
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <NumericTextInput
                          id={ltvInputId}
                          max={100}
                          className="w-14 min-h-7 h-7 py-0 px-1.5 text-xs font-mono-num font-bold text-center rounded-lg bg-[var(--surface-elevated)]"
                          value={row.ltvPercent}
                          onValueChange={(val) => handlePropertyLtvChange(row.id, val)}
                        />
                        {[70, 75, 80, 85].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => handlePropertyLtvChange(row.id, pct)}
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold cursor-pointer transition-colors ${
                              row.ltvPercent === pct
                                ? 'bg-[#1f242b] text-white'
                                : 'bg-[var(--surface-muted)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            {pct}%
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Visual Upfront Cash Coverage Progress Bar */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                        <span>Cash Coverage vs {fmt(row.totalUpfrontCash)} needed</span>
                        <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                          {Math.min(100, Math.round(paidPct + usablePct))}% covered
                        </span>
                      </div>
                      <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                        {paidPct > 0 && (
                          <div
                            style={{ width: `${paidPct}%` }}
                            className="bg-[#4f5ce3] transition-all"
                            title={`Already Paid: ${fmt(row.readiness.alreadyPaid)}`}
                          />
                        )}
                        {usablePct > 0 && (
                          <div
                            style={{ width: `${usablePct}%` }}
                            className="bg-[#1f3a5f] dark:bg-emerald-400 transition-all"
                            title={`Usable Cash: ${fmt(usableApplied)}`}
                          />
                        )}
                        {gapPct > 0 && hasEntries && (
                          <div
                            style={{ width: `${gapPct}%` }}
                            className="bg-amber-400/70 transition-all"
                            title={`Gap: ${fmt(row.readiness.extraNeeded)}`}
                          />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-3 text-[10px] text-[var(--text-muted)]">
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full bg-[#4f5ce3]" />
                          Token Paid
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="h-2 w-2 rounded-full bg-[#1f3a5f] dark:bg-emerald-400" />
                          Usable Cash
                        </span>
                        {gapPct > 0 && hasEntries && (
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-amber-400" />
                            Extra Needed
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Verdict Banner */}
                    {accountsSummary.grossBalance > 0 && (
                      <div
                        className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs font-semibold tabular-nums ${
                          row.readiness.canManage
                            ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-800 dark:text-emerald-300'
                            : 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-300'
                        }`}
                      >
                        <span>
                          {row.readiness.canManage ? 'Surplus Remaining' : 'Extra Cash Needed'}
                        </span>
                        <span className="font-mono-num text-sm font-bold">
                          {row.readiness.canManage
                            ? `+${fmt(row.readiness.surplus)}`
                            : fmt(row.readiness.extraNeeded)}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Column B (or bottom in grid): Crisp Itemized Ledger */}
                  <div
                    className={`rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/80 p-4 space-y-2 text-xs tabular-nums ${
                      isSingleOffer ? 'lg:col-span-6' : ''
                    }`}
                  >
                    <div className="flex items-center justify-between text-[var(--text-secondary)]">
                      <span>Loan Base (Pkg A + GST + Corpus/Maint)</span>
                      <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {fmt(row.loanBase)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--text-secondary)]">
                      <span>Bank Loan ({row.ltvPercent}% LTV)</span>
                      <span className="font-mono-num font-semibold text-[#4f5ce3]">
                        {fmt(row.bankLoan)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--text-secondary)]">
                      <span>{row.downPct}% Builder Down Payment</span>
                      <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {fmt(row.builderDown)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-[var(--text-secondary)]">
                      <span>+ Reg, Stamp Duty &amp; Unfinanced</span>
                      <span className="font-mono-num font-semibold text-[var(--text-primary)]">
                        {fmt(row.unfinancedExtras)}
                      </span>
                    </div>

                    <div className="border-t border-[var(--border-subtle)] pt-2 space-y-1.5">
                      <div className="flex items-center justify-between font-semibold text-[var(--text-primary)]">
                        <span>Total Upfront Cash Needed</span>
                        <span className="font-mono-num">{fmt(row.totalUpfrontCash)}</span>
                      </div>
                      {row.readiness.alreadyPaid > 0 && (
                        <div className="flex items-center justify-between text-[#4f5ce3]">
                          <span>Less Already Paid (Token/Adv.)</span>
                          <span className="font-mono-num font-semibold">
                            −{fmt(row.readiness.alreadyPaid)}
                          </span>
                        </div>
                      )}
                      <div className="flex items-center justify-between font-bold text-sm text-[var(--text-primary)] pt-0.5">
                        <span>Balance Still To Pay</span>
                        <span className="font-mono-num">{fmt(row.readiness.remainingCashToPay)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
