import { computeSection194IaTds } from '@/engine/loanCalculator';
import type { LoanCalculationResult, LoanScenario } from '@/types/loan';
import { Card, CardContent } from '@/shared/ui';
import { formatDurationYearsMonths } from '@/features/loan-calculator/utils/loanFormatters';

interface LoanSummaryDashboardProps {
  activeScenario: LoanScenario;
  result: LoanCalculationResult;
  fmt: (val: number) => string;
}

export function LoanSummaryDashboard({
  activeScenario,
  result,
  fmt,
}: LoanSummaryDashboardProps) {
  return (
    <div className="space-y-2.5">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
          2. Loan Summary Dashboard
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--text-secondary)]">Original Loan Amount</span>
              <p className="mt-1 text-lg font-bold tabular-nums">{fmt(result.originalLoanAmount)}</p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--text-secondary)]">Monthly EMI</span>
              <p className="mt-1 text-lg font-bold tabular-nums text-[var(--brand-primary)]">
                {fmt(result.activeInitialEmi)}
              </p>
              {activeScenario.prepaymentImpactMode === 'reduce_emi' &&
                Math.round(result.finalScheduledEmi) !== Math.round(result.activeInitialEmi) && (
                  <span className="text-[11px] text-[var(--text-muted)]">
                    Drops to {fmt(result.finalScheduledEmi)}
                  </span>
                )}
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--text-secondary)]">Total Interest Payable</span>
              <p className="mt-1 text-lg font-bold tabular-nums text-[var(--status-warning)]">
                {fmt(result.totalInterestPayable)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--text-secondary)]">Total Repayment</span>
              <p className="mt-1 text-lg font-bold tabular-nums">{fmt(result.totalRepayment)}</p>
              {result.interestSaved > 0 && (
                <span className="block text-[11px] text-[var(--text-muted)] tabular-nums">
                  Earlier: <span className="line-through">{fmt(result.baselineTotalRepayment)}</span>
                </span>
              )}
            </CardContent>
          </Card>

          <Card className="border-emerald-500/35 bg-[var(--status-success-bg)]/50 col-span-2 sm:col-span-1">
            <CardContent className="p-4">
              <span className="text-xs font-medium text-[var(--status-success)]">
                Interest Saved
              </span>
              <p className="mt-1 text-lg font-bold tabular-nums text-[var(--status-success)]">
                {fmt(result.interestSaved)}
              </p>
              <span className="text-[11px] text-[var(--status-success)]">
                {result.monthsSaved > 0 || result.totalExtraPayments > 0
                  ? `By prepaying ${fmt(result.totalExtraPayments)} · ${formatDurationYearsMonths(result.monthsSaved)} (${result.monthsSaved}m) earlier`
                  : 'Add prepayments below'}
              </span>
            </CardContent>
          </Card>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--text-secondary)]">
                Outstanding Principal {activeScenario.asOfMonth > 0 ? `(After M${activeScenario.asOfMonth})` : '(Start)'}
              </span>
              <p className="mt-1 text-base font-bold tabular-nums">
                {fmt(result.outstandingPrincipalAsOf)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--text-secondary)]">
                Principal Already Paid {activeScenario.asOfMonth > 0 ? `(M1–M${activeScenario.asOfMonth})` : ''}
              </span>
              <p className="mt-1 text-base font-bold tabular-nums text-[var(--status-success)]">
                {fmt(result.principalAlreadyPaidAsOf)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--text-secondary)]">
                Interest Already Paid {activeScenario.asOfMonth > 0 ? `(M1–M${activeScenario.asOfMonth})` : ''}
              </span>
              <p className="mt-1 text-base font-bold tabular-nums text-[var(--status-warning)]">
                {fmt(result.interestAlreadyPaidAsOf)}
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-4">
              <span className="text-xs text-[var(--text-secondary)]">
                Expected Loan Closure Date
              </span>
              <p className="mt-1 text-base font-bold tabular-nums text-[var(--brand-primary)]">
                {result.expectedClosureDate}
              </p>
              <span className="block text-[11px] font-medium text-[var(--text-primary)]">
                {formatDurationYearsMonths(result.actualTenureMonths)} ({result.actualTenureMonths} mos)
              </span>
              {result.monthsSaved > 0 && (
                <span className="block text-[10px] text-[var(--status-success)] tabular-nums mt-0.5">
                  Init {formatDurationYearsMonths(result.baselineTenureMonths)} −{' '}
                  {formatDurationYearsMonths(result.monthsSaved)} ={' '}
                  {formatDurationYearsMonths(result.actualTenureMonths)}
                </span>
              )}
            </CardContent>
          </Card>
        </div>

        {((activeScenario.totalPropertyValue ?? 0) >= 5000000 || result.originalLoanAmount >= 5000000) && (() => {
          const propVal = activeScenario.totalPropertyValue ?? 0;
          const consideration = propVal > 0 ? propVal : result.originalLoanAmount;
          const tdsInfo = computeSection194IaTds(consideration);
          if (!tdsInfo.applicable) return null;
          return (
            <div className="rounded-xl border border-indigo-400/30 bg-indigo-50/70 dark:bg-indigo-950/25 px-3.5 py-2 text-xs text-[var(--text-secondary)] flex flex-wrap items-center justify-between gap-2">
              <span>
                <strong className="text-[var(--text-primary)]">Sec 194-IA 1% Property TDS (Form 26QB):</strong>{' '}
                For properties ≥ ₹50L, deduct 1% on {propVal > 0 ? 'property consideration' : 'disbursed value'} from seller/builder payments (banks disburse full loan unless instructed; not an extra cost).
              </span>
              <span className="font-mono-num font-bold text-[#4f5ce3]">
                {fmt(tdsInfo.tdsAmount)} (Net Seller: {fmt(tdsInfo.netToSellerAfterTds)})
              </span>
            </div>
          );
        })()}
      </div>
  );
}
