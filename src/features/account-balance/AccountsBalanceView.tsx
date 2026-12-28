import * as React from 'react';
import { Scale, Wallet } from 'lucide-react';
import type {
  ComparisonAnalysis,
  CurrencyCode,
  NumberingSystem,
} from '@/types/property';
import { roundCurrency } from '@/utils/formatters';
import { useCurrencyFormatter } from '@/shared/hooks/useCurrencyFormatter';
import { EmptyState, KpiTile } from '@/shared/ui';
import {
  FundingAccountsSection,
  useFundingAccountsState,
} from '@/features/account-balance/FundingAccountsSection';
import { buildOfferCashReadinessRows } from '@/features/account-balance/accountReadinessAdapter';
import { OfferCashCheckCard } from '@/features/account-balance/OfferCashCheckCard';
import { AdSlot } from '@/features/ads';

export interface AccountsBalanceViewProps {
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
  const { fmt } = useCurrencyFormatter(currency, numberingSystem);
  const { summary: accountsSummary } = useFundingAccountsState();
  const [localLtvOverrides, setLocalLtvOverrides] = React.useState<Record<string, number>>({});

  const handlePropertyLtvChange = (offerId: string, rawPct: number) => {
    const safePct = Math.min(100, Math.max(0, roundCurrency(rawPct)));
    setLocalLtvOverrides((prev) => ({ ...prev, [offerId]: safePct }));
    onUpdateOfferLtv?.(offerId, safePct);
  };

  const offerCashRows = React.useMemo(
    () =>
      buildOfferCashReadinessRows(
        analysis,
        accountsSummary.usableCash,
        accountsSummary.totalAlreadyPaid,
        localLtvOverrides
      ),
    [
      analysis,
      accountsSummary.usableCash,
      accountsSummary.totalAlreadyPaid,
      localLtvOverrides,
    ]
  );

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
        <KpiTile
          className="rounded-2xl p-4"
          label={`Gross Balance (${accountsSummary.includedCount} Accounts)`}
          value={fmt(accountsSummary.grossBalance)}
          sublabel={`Buffer kept: ${fmt(accountsSummary.emergencyReserve)}`}
        />
        <KpiTile
          className="rounded-2xl p-4"
          tone="primary"
          label="Usable Cash Ready"
          value={fmt(accountsSummary.usableCash)}
          sublabel="Checked accounts minus buffer"
        />
        <KpiTile
          className="rounded-2xl p-4"
          tone="success"
          label="Already Paid (Token)"
          value={fmt(accountsSummary.totalAlreadyPaid)}
          sublabel="Deducted from upfront needed"
        />
        <KpiTile
          variant="charcoal"
          label="Total Cash Power"
          value={fmt(accountsSummary.usableCash + accountsSummary.totalAlreadyPaid)}
          sublabel="Usable savings + paid advances"
        />
      </div>

      {/* Main Editable Accounts & Already Paid Section */}
      <FundingAccountsSection
        currency={currency}
        numberingSystem={numberingSystem}
        title="My Bank Accounts, Investments & Token"
      />

      {/* Offer-by-Offer Upfront Cash Readiness Check */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              — Deal Readiness Check
            </p>
            <h3 className="font-editorial text-xl sm:text-2xl text-[var(--text-primary)] mt-0.5 leading-tight inline-flex items-center gap-2">
              <Wallet className="h-5 w-5 text-[#4f5ce3] shrink-0" aria-hidden="true" />
              <span>
                Upfront Cash Check{' '}
                <em className="italic font-medium text-[var(--brand-primary)]">Per Property</em>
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
          <EmptyState description="No active property offers selected for comparison yet. Add or enable an offer in Compare Offers to see your upfront cash readiness per flat." />
        ) : (
          <div className={gridClass}>
            {offerCashRows.map((row) => (
              <OfferCashCheckCard
                key={row.id}
                row={row}
                isSingleOffer={isSingleOffer}
                usableCash={accountsSummary.usableCash}
                grossBalance={accountsSummary.grossBalance}
                totalAlreadyPaid={accountsSummary.totalAlreadyPaid}
                fmt={fmt}
                onChangeLtv={handlePropertyLtvChange}
              />
            ))}
          </div>
        )}
      </section>

      <AdSlot slotId="accounts_footer" />
    </div>
  );
}
