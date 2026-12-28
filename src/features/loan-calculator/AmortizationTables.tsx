import * as React from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type {
  LoanCalculationResult,
  PropertyValuationSummary,
} from '@/types/loan';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui';

interface AmortizationTablesProps {
  result: LoanCalculationResult;
  valuationSummary: PropertyValuationSummary;
  fmt: (val: number) => string;
}

const MONTHLY_PAGE_SIZE = 60;

export function AmortizationTables({
  result,
  valuationSummary,
  fmt,
}: AmortizationTablesProps) {
  const [scheduleTab, setScheduleTab] = React.useState<'yearly' | 'monthly'>('yearly');
  const [expandedYears, setExpandedYears] = React.useState<Record<number, boolean>>({
    1: true,
  });
  const [visibleMonthsCount, setVisibleMonthsCount] = React.useState(MONTHLY_PAGE_SIZE);

  React.useEffect(() => {
    setVisibleMonthsCount(MONTHLY_PAGE_SIZE);
  }, [result.originalLoanAmount, result.monthlySchedule.length]);

  const valuationByYear = React.useMemo(
    () => new Map(valuationSummary.yearlyRows.map((r) => [r.year, r])),
    [valuationSummary.yearlyRows]
  );

  const visibleMonthlyRows = React.useMemo(
    () =>
      scheduleTab === 'monthly'
        ? result.monthlySchedule.slice(0, visibleMonthsCount)
        : [],
    [scheduleTab, result.monthlySchedule, visibleMonthsCount]
  );

  const toggleYear = (year: number) => {
    setExpandedYears((prev) => ({ ...prev, [year]: !prev[year] }));
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base">Amortization Schedule</CardTitle>
            <CardDescription className="text-xs">
              Inspect year-wise summaries (click any year to expand monthly transactions) or view the full month-by-month table.
            </CardDescription>
          </div>
          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-0.5">
            <button
              type="button"
              onClick={() => setScheduleTab('yearly')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                scheduleTab === 'yearly'
                  ? 'bg-[var(--surface-card)] text-[var(--brand-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Year-wise Summary ({result.yearlySummary.length})
            </button>
            <button
              type="button"
              onClick={() => setScheduleTab('monthly')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                scheduleTab === 'monthly'
                  ? 'bg-[var(--surface-card)] text-[var(--brand-primary)] shadow-xs'
                  : 'text-[var(--text-secondary)]'
              }`}
            >
              Monthly Schedule ({result.monthlySchedule.length})
            </button>
          </div>
        </div>
      </CardHeader>
      <CardContent>
        {result.monthlySchedule.length === 0 ? (
          <p className="py-6 text-center text-sm text-[var(--text-muted)]">
            Enter a positive loan amount to generate the amortization schedule.
          </p>
        ) : scheduleTab === 'yearly' ? (
          <div className="overflow-x-auto -mx-1 px-1">
            <table className={`w-full ${valuationSummary.basePropertyValue > 0 ? 'min-w-[1060px]' : 'min-w-[680px]'} text-xs sm:text-sm border-collapse`}>
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)] bg-[var(--surface-elevated)]">
                  <th className="py-2.5 px-3 text-left font-semibold">Year</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Opening Balance</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Total EMI</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Interest Paid</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Principal Paid</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Extra Payments</th>
                  <th className="py-2.5 px-3 text-right font-semibold">Closing Balance</th>
                  {valuationSummary.basePropertyValue > 0 && (
                    <>
                      <th className="py-2.5 px-3 text-right font-semibold">Cum. Interest</th>
                      <th className="py-2.5 px-3 text-right font-semibold">All-In Cost (Prop+Reg+Int)</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Property Value (Yr-End)</th>
                      <th className="py-2.5 px-3 text-right font-semibold">Net vs Cost</th>
                    </>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {result.yearlySummary.map((yr) => {
                  const isExpanded = Boolean(expandedYears[yr.year]);
                  const valRow = valuationByYear.get(yr.year);
                  return (
                    <React.Fragment key={yr.year}>
                      <tr
                        onClick={() => toggleYear(yr.year)}
                        className="cursor-pointer hover:bg-[var(--surface-elevated)] font-medium"
                      >
                        <td className="py-2.5 px-3 text-left whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5">
                            {isExpanded ? (
                              <ChevronDown className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
                            ) : (
                              <ChevronRight className="h-3.5 w-3.5 text-[var(--text-muted)]" />
                            )}
                            {yr.label}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {fmt(yr.openingBalance)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums">
                          {fmt(yr.totalEmi)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[var(--status-warning)]">
                          {fmt(yr.interestPaid)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums text-[var(--status-success)]">
                          {fmt(yr.principalPaid)}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[var(--brand-primary)]">
                          {yr.extraPayments > 0 ? fmt(yr.extraPayments) : '—'}
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold">
                          {fmt(yr.closingBalance)}
                        </td>
                        {valuationSummary.basePropertyValue > 0 && valRow && (
                          <>
                            <td className="py-2.5 px-3 text-right tabular-nums text-[var(--text-secondary)]">
                              {fmt(valRow.cumulativeInterestPaid)}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#4f5ce3]">
                              {fmt(valRow.totalOutlayAndInterest)}
                            </td>
                            <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[var(--text-primary)]">
                              {fmt(valRow.projectedPropertyValue)}
                            </td>
                            <td
                              className={`py-2.5 px-3 text-right tabular-nums font-bold ${
                                valRow.netGainVsCost >= 0
                                  ? 'text-[var(--status-success)]'
                                  : 'text-[var(--status-danger)]'
                              }`}
                            >
                              {valRow.netGainVsCost >= 0 ? '+' : '−'}
                              {fmt(Math.abs(valRow.netGainVsCost))}
                            </td>
                          </>
                        )}
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td
                            colSpan={valuationSummary.basePropertyValue > 0 ? 11 : 7}
                            className="bg-[var(--surface-elevated)]/60 p-2 sm:p-3"
                          >
                            <div className="overflow-x-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                              <table className="w-full min-w-[620px] text-xs border-collapse">
                                <thead>
                                  <tr className="border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-muted)]">
                                    <th className="py-2 px-2.5 text-left">Month</th>
                                    <th className="py-2 px-2.5 text-right">Opening Principal</th>
                                    <th className="py-2 px-2.5 text-right">EMI</th>
                                    <th className="py-2 px-2.5 text-right">Interest</th>
                                    <th className="py-2 px-2.5 text-right">Principal Paid</th>
                                    <th className="py-2 px-2.5 text-right">Extra Principal</th>
                                    <th className="py-2 px-2.5 text-right">Closing Principal</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-[var(--border-subtle)]">
                                  {yr.months.map((m) => (
                                    <tr
                                      key={m.month}
                                      className={
                                        m.extraPrincipal > 0
                                          ? 'bg-blue-50/50 dark:bg-blue-950/20'
                                          : ''
                                      }
                                    >
                                      <td className="py-1.5 px-2.5 whitespace-nowrap">
                                        M{m.month} ({m.displayDate})
                                      </td>
                                      <td className="py-1.5 px-2.5 text-right tabular-nums">
                                        {fmt(m.openingPrincipal)}
                                      </td>
                                      <td className="py-1.5 px-2.5 text-right tabular-nums">
                                        {fmt(m.emi)}
                                      </td>
                                      <td className="py-1.5 px-2.5 text-right tabular-nums text-[var(--status-warning)]">
                                        {fmt(m.interest)}
                                      </td>
                                      <td className="py-1.5 px-2.5 text-right tabular-nums text-[var(--status-success)]">
                                        {fmt(m.principalPaid)}
                                      </td>
                                      <td className="py-1.5 px-2.5 text-right tabular-nums font-semibold text-[var(--brand-primary)]">
                                        {m.extraPrincipal > 0 ? fmt(m.extraPrincipal) : '—'}
                                      </td>
                                      <td className="py-1.5 px-2.5 text-right tabular-nums font-medium">
                                        {fmt(m.closingPrincipal)}
                                      </td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="overflow-x-auto max-h-[520px] overflow-y-auto rounded-lg border border-[var(--border-subtle)]">
              <table className="w-full min-w-[680px] text-xs sm:text-sm border-collapse">
                <thead className="sticky top-0 z-10 bg-[var(--surface-elevated)] border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2.5 px-3 text-left font-semibold">Month</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Opening Principal</th>
                    <th className="py-2.5 px-3 text-right font-semibold">EMI</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Interest</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Principal Paid</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Extra Principal</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Closing Principal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visibleMonthlyRows.map((m) => (
                    <tr
                      key={m.month}
                      className={
                        m.extraPrincipal > 0
                          ? 'bg-blue-50/50 dark:bg-blue-950/20'
                          : 'hover:bg-[var(--surface-elevated)]/60'
                      }
                    >
                      <td className="py-2 px-3 whitespace-nowrap font-medium">
                        M{m.month} · {m.displayDate}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {fmt(m.openingPrincipal)}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">{fmt(m.emi)}</td>
                      <td className="py-2 px-3 text-right tabular-nums text-[var(--status-warning)]">
                        {fmt(m.interest)}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums text-[var(--status-success)]">
                        {fmt(m.principalPaid)}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-semibold text-[var(--brand-primary)]">
                        {m.extraPrincipal > 0 ? fmt(m.extraPrincipal) : '—'}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-semibold">
                        {fmt(m.closingPrincipal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {visibleMonthsCount < result.monthlySchedule.length && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--text-secondary)]">
                <span>
                  Showing 1–{visibleMonthlyRows.length} of {result.monthlySchedule.length} months
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setVisibleMonthsCount((c) => c + MONTHLY_PAGE_SIZE)}
                  >
                    Show Next {Math.min(MONTHLY_PAGE_SIZE, result.monthlySchedule.length - visibleMonthlyRows.length)} Months
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setVisibleMonthsCount(result.monthlySchedule.length)}
                  >
                    Show All ({result.monthlySchedule.length})
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
