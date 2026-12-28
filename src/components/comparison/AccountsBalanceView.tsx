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
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  NumericTextInput,
} from '@/components/ui/primitives';

interface AccountsBalanceViewProps {
  analysis: ComparisonAnalysis;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  onOpenComparison?: () => void;
}

export function AccountsBalanceView({
  analysis,
  currency,
  numberingSystem,
  onOpenComparison,
}: AccountsBalanceViewProps) {
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const { summary: accountsSummary } = useFundingAccountsState();
  const [ltvPercent, setLtvPercent] = React.useState<number>(80);

  const offerCashRows = React.useMemo(() => {
    const safeLtv = Math.min(100, Math.max(0, ltvPercent));
    return analysis.items.map((item) => {
      const elig = computeOfferLoanEligibleBreakdown(item.offer, item.breakdown);
      const bankLoan = roundCurrency(elig.eligibleLoanBase * (safeLtv / 100));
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
        totalCost: item.breakdown.totalEstimatedPurchaseCost,
        loanBase: elig.eligibleLoanBase,
        bankLoan,
        builderDown,
        unfinancedExtras: elig.nonFinancedExtras,
        totalUpfrontCash,
        readiness,
      };
    });
  }, [analysis.items, ltvPercent, accountsSummary.usableCash, accountsSummary.totalAlreadyPaid]);

  const downPct = roundCurrency(100 - Math.min(100, Math.max(0, ltvPercent)));

  return (
    <div className="space-y-5">
      {/* Top KPI Summary Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        <Card className="bg-[var(--surface-card)]">
          <CardContent className="p-4">
            <span className="text-xs font-medium text-[var(--text-secondary)] block">
              Total Balance ({accountsSummary.includedCount} Accounts)
            </span>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {fmt(accountsSummary.grossBalance)}
            </p>
            <span className="text-[11px] text-[var(--text-muted)]">
              Emergency buffer kept: {fmt(accountsSummary.emergencyReserve)}
            </span>
          </CardContent>
        </Card>

        <Card className="bg-[var(--surface-card)] border-indigo-200/70">
          <CardContent className="p-4">
            <span className="text-xs font-medium text-[#5564e8] block">
              Usable Cash Ready for Flat
            </span>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-[#5564e8]">
              {fmt(accountsSummary.usableCash)}
            </p>
            <span className="text-[11px] text-[var(--text-muted)]">
              Available across checked accounts minus buffer
            </span>
          </CardContent>
        </Card>

        <Card className="bg-[var(--surface-card)] border-emerald-200/70">
          <CardContent className="p-4">
            <span className="text-xs font-medium text-emerald-700 block">
              Already Paid (Token &amp; Advances)
            </span>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-emerald-700">
              {fmt(accountsSummary.totalAlreadyPaid)}
            </p>
            <span className="text-[11px] text-[var(--text-muted)]">
              Automatically subtracted from Upfront Cash Needed
            </span>
          </CardContent>
        </Card>

        <Card className="bg-[var(--surface-card)]">
          <CardContent className="p-4">
            <span className="text-xs font-medium text-[var(--text-secondary)] block">
              Total Cash Power (Ready + Paid)
            </span>
            <p className="mt-1 text-2xl font-extrabold tabular-nums text-[var(--text-primary)]">
              {fmt(accountsSummary.usableCash + accountsSummary.totalAlreadyPaid)}
            </p>
            <span className="text-[11px] text-[var(--text-muted)]">
              Synced live across Work Order, Loan Room &amp; Breakdown
            </span>
          </CardContent>
        </Card>
      </div>

      {/* Main Editable Accounts & Already Paid Section */}
      <FundingAccountsSection
        currency={currency}
        numberingSystem={numberingSystem}
        title="My Bank Accounts, Investments & Already Paid Token"
      />

      {/* Offer-by-Offer Upfront Cash Readiness Check */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Wallet className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                Upfront Cash Check Across Your Compared Property Offers
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                Shows {downPct}% Builder Down + Registration/Extras minus your Paid Token against your {fmt(accountsSummary.usableCash)} usable cash.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-2.5 py-1 text-xs">
                <Label htmlFor="acct-ltv-pct" className="text-xs whitespace-nowrap">
                  Bank Loan LTV %:
                </Label>
                <NumericTextInput
                  id="acct-ltv-pct"
                  max={100}
                  className="w-14 min-h-7 py-0.5 px-1.5 text-xs text-center bg-[var(--surface-card)]"
                  value={ltvPercent}
                  onValueChange={setLtvPercent}
                />
                <div className="flex gap-1">
                  {[75, 80, 85].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      onClick={() => setLtvPercent(pct)}
                      className={`rounded px-1.5 py-0.5 text-[10px] border cursor-pointer ${
                        ltvPercent === pct
                          ? 'border-[#5564e8] bg-indigo-50 text-[#5564e8] font-semibold'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-muted)]'
                      }`}
                    >
                      {pct}%
                    </button>
                  ))}
                </div>
              </div>
              {onOpenComparison && (
                <Button type="button" size="sm" variant="outline" onClick={onOpenComparison}>
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  Compare Offers
                </Button>
              )}
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {offerCashRows.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[var(--border-strong)] p-5 text-center text-xs text-[var(--text-muted)]">
              No active property offers selected for comparison yet. Add or enable an offer in Compare Offers to see your cash gap per flat.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5 text-xs">
              {offerCashRows.map((row) => {
                const hasEntries =
                  accountsSummary.grossBalance > 0 || accountsSummary.totalAlreadyPaid > 0;
                return (
                  <div
                    key={row.id}
                    className={`rounded-2xl border p-4 space-y-2.5 ${
                      !hasEntries
                        ? 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]/50'
                        : row.readiness.canManage
                        ? 'border-emerald-500/35 bg-emerald-50/45 dark:bg-emerald-950/15'
                        : 'border-amber-500/35 bg-amber-50/45 dark:bg-amber-950/15'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2">
                      <span className="font-bold text-sm text-[var(--text-primary)] leading-snug">
                        {row.name}
                      </span>
                      {accountsSummary.grossBalance > 0 && (
                        <Badge variant={row.readiness.canManage ? 'success' : 'warning'}>
                          {row.readiness.canManage ? (
                            <>
                              <CheckCircle2 className="h-3 w-3 mr-1" aria-hidden="true" />
                              Manageable
                            </>
                          ) : (
                            'Extra Needed'
                          )}
                        </Badge>
                      )}
                    </div>

                    <div className="space-y-1 tabular-nums">
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">Loan Base (A+GST+Corpus+Maint)</span>
                        <strong>{fmt(row.loanBase)}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">Bank Loan ({ltvPercent}% LTV)</span>
                        <strong className="text-[#5564e8]">{fmt(row.bankLoan)}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">{downPct}% Builder Down</span>
                        <strong>{fmt(row.builderDown)}</strong>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-[var(--text-secondary)]">+ Reg, Doc &amp; Unfinanced</span>
                        <strong>{fmt(row.unfinancedExtras)}</strong>
                      </div>
                      <div className="flex justify-between pt-1 border-t border-[var(--border-subtle)]">
                        <span className="font-semibold text-[var(--text-primary)]">Upfront Cash Needed</span>
                        <strong className="text-sm">{fmt(row.totalUpfrontCash)}</strong>
                      </div>
                      {row.readiness.alreadyPaid > 0 && (
                        <div className="flex justify-between text-[#5564e8]">
                          <span>Less Already Paid (Token/Adv.)</span>
                          <strong>−{fmt(row.readiness.alreadyPaid)}</strong>
                        </div>
                      )}
                      <div className="flex justify-between font-bold">
                        <span>Balance Still To Pay</span>
                        <span>{fmt(row.readiness.remainingCashToPay)}</span>
                      </div>
                    </div>

                    {accountsSummary.grossBalance > 0 && (
                      <div
                        className={`rounded-xl border px-3 py-2 flex items-center justify-between font-bold tabular-nums ${
                          row.readiness.canManage
                            ? 'border-emerald-300 bg-emerald-100/70 text-emerald-900'
                            : 'border-amber-300 bg-amber-100/70 text-amber-900'
                        }`}
                      >
                        <span>
                          {row.readiness.canManage ? 'Surplus Remaining' : 'Extra Cash Needed'}
                        </span>
                        <span>
                          {row.readiness.canManage
                            ? `+${fmt(row.readiness.surplus)}`
                            : fmt(row.readiness.extraNeeded)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
