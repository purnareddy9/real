import * as React from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Copy,
  Plus,
  Scale,
  Trash2,
  Trophy,
} from 'lucide-react';
import type { LoanScenario } from '@/types/loan';
import { Badge, Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui';
import { formatDurationYearsMonths } from '@/features/loan-calculator/utils/loanFormatters';
import { computeScenarioComparisons } from '@/features/loan-calculator/utils/scenarioComparisons';

interface LoanScenariosCompareProps {
  scenarios: LoanScenario[];
  activeScenarioId: string;
  fmt: (val: number) => string;
  onCreateScenario: () => void;
  onBackToCalculator: () => void;
  onSelectScenario: (id: string) => void;
  onDuplicateScenarioById: (id: string) => void;
  onDeleteScenarioById: (id: string) => void;
}

export function LoanScenariosCompare({
  scenarios,
  activeScenarioId,
  fmt,
  onCreateScenario,
  onBackToCalculator,
  onSelectScenario,
  onDuplicateScenarioById,
  onDeleteScenarioById,
}: LoanScenariosCompareProps) {
  // Computes all scenario schedules ONLY when compare view is open
  const scenarioComparisons = React.useMemo(
    () => computeScenarioComparisons(scenarios),
    [scenarios]
  );

  return (
        <Card className="border-[#4f5ce3]/30 bg-[#4f5ce3]/5">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle className="flex items-center gap-2 text-base">
                  <Scale className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                  Saved Loan Scenarios — Side-by-Side Comparison ({scenarios.length})
                </CardTitle>
                <CardDescription className="text-xs">
                  Compare all saved loan scenarios side by side, see exact interest &amp; tenure savings, or select one to edit in the calculator.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button type="button" size="sm" onClick={onCreateScenario}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Scenario
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => onBackToCalculator()}
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back to Calculator
                </Button>
              </div>
            </div>

            {scenarioComparisons.lowestInterest &&
              scenarioComparisons.highestInterest &&
              scenarioComparisons.maxInterestSpread > 0 && (
                <div className="mt-2 rounded-xl border border-emerald-500/30 bg-[var(--status-success-bg)] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[var(--text-primary)]">
                    <strong className="text-[var(--status-success)]">Best Scenario Savings:</strong>{' '}
                    Choosing <strong>{scenarioComparisons.lowestInterest.scenario.name}</strong> instead of{' '}
                    <strong>{scenarioComparisons.highestInterest.scenario.name}</strong> saves{' '}
                    <strong className="text-[var(--status-success)] tabular-nums">
                      {fmt(scenarioComparisons.maxInterestSpread)}
                    </strong>{' '}
                    in interest
                    {(() => {
                      const diffM =
                        scenarioComparisons.lowestInterest.calc.actualTenureMonths <
                        scenarioComparisons.highestInterest.calc.actualTenureMonths
                          ? scenarioComparisons.highestInterest.calc.actualTenureMonths -
                            scenarioComparisons.lowestInterest.calc.actualTenureMonths
                          : 0;
                      return diffM > 0
                        ? ` and closes ${formatDurationYearsMonths(diffM)} (${diffM} months) earlier`
                        : '';
                    })()}
                    .
                  </span>
                </div>
              )}
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Side-by-Side Scenario Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {scenarioComparisons.rows.map((item) => {
                const { scenario, calc, isValid } = item;
                const isActive = scenario.id === activeScenarioId;
                const isLowestInterest =
                  scenarioComparisons.lowestInterest?.scenario.id === scenario.id &&
                  scenarioComparisons.maxInterestSpread > 0;
                const isFastest =
                  scenarioComparisons.fastest?.scenario.id === scenario.id &&
                  scenarioComparisons.validCount > 1;

                return (
                  <Card
                    key={scenario.id}
                    className={`p-4 flex flex-col justify-between gap-3 ${
                      isActive ? 'ring-2 ring-[#4f5ce3]/45 border-[#4f5ce3]' : ''
                    }`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center gap-1.5 min-h-6">
                        {isActive && <Badge variant="primary">Active</Badge>}
                        {isLowestInterest && (
                          <Badge variant="success">
                            <Trophy className="h-3 w-3" aria-hidden="true" />
                            Lowest Interest
                          </Badge>
                        )}
                        {isFastest && !isLowestInterest && (
                          <Badge variant="primary">Fastest Closure</Badge>
                        )}
                        {!isValid && <Badge variant="warning">Enter Amount</Badge>}
                        {isValid && !isActive && !isLowestInterest && !isFastest && (
                          <Badge variant="neutral">Saved</Badge>
                        )}
                      </div>

                      <div>
                        <h3 className="text-sm font-bold text-[var(--text-primary)] truncate">
                          {scenario.name || 'Untitled Scenario'}
                        </h3>
                        <p className="text-xs text-[var(--text-muted)] tabular-nums">
                          {isValid
                            ? `${fmt(scenario.loanAmount)} @ ${scenario.annualInterestRatePercent}% · ${scenario.tenureYears} yrs`
                            : 'Loan amount not entered yet'}
                        </p>
                      </div>

                      {isValid ? (
                        <>
                          <div className="grid grid-cols-2 gap-2 rounded-xl bg-[var(--surface-elevated)] p-3 text-xs">
                            <div>
                              <span className="block text-[11px] text-[var(--text-muted)]">Monthly EMI</span>
                              <span className="font-bold text-[var(--text-primary)] tabular-nums">
                                {fmt(calc.activeInitialEmi)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[11px] text-[var(--text-muted)]">Closure</span>
                              <span className="font-semibold text-[var(--text-primary)]">
                                {calc.expectedClosureDate}
                                <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                                  {formatDurationYearsMonths(calc.actualTenureMonths)} ({calc.actualTenureMonths}m)
                                </span>
                              </span>
                            </div>
                            <div>
                              <span className="block text-[11px] text-[var(--text-muted)]">Total Interest</span>
                              <span className="font-bold text-[var(--status-danger)] tabular-nums">
                                {fmt(calc.totalInterestPayable)}
                              </span>
                            </div>
                            <div>
                              <span className="block text-[11px] text-[var(--text-muted)]">Total Repayment</span>
                              <span className="font-semibold text-[var(--text-primary)] tabular-nums">
                                {fmt(calc.totalRepayment)}
                              </span>
                            </div>
                          </div>

                          {(calc.monthsSaved > 0 || calc.interestSaved > 0) && (
                            <div className="rounded-xl bg-[#4f5ce3]/10 border border-[#4f5ce3]/25 p-3 text-[11px] space-y-1.5 text-[var(--text-primary)]">
                              <div className="font-semibold text-[#4f5ce3]">
                                By paying {fmt(calc.totalExtraPayments)} in prepayments:
                              </div>
                              <div className="flex items-center justify-between gap-2 tabular-nums">
                                <span className="text-[var(--text-secondary)]">1. Original (No Prepay):</span>
                                <span className="font-medium">
                                  {formatDurationYearsMonths(calc.baselineTenureMonths)} ({calc.baselineTenureMonths}m) · {fmt(calc.baselineTotalRepayment)}
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 tabular-nums">
                                <span className="text-[var(--text-secondary)]">2. Total Prepaid Extra:</span>
                                <span className="font-bold text-[#4f5ce3]">
                                  {fmt(calc.totalExtraPayments)} paid extra
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 tabular-nums text-emerald-700 font-semibold">
                                <span>3. Saved by Prepay:</span>
                                <span>
                                  {formatDurationYearsMonths(calc.monthsSaved)} ({calc.monthsSaved}m) · {fmt(calc.interestSaved)} interest
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 tabular-nums pt-1 border-t border-[#4f5ce3]/25 font-bold">
                                <span>4. New Loan Closure:</span>
                                <span>
                                  {formatDurationYearsMonths(calc.actualTenureMonths)} ({calc.actualTenureMonths}m) · {fmt(calc.totalRepayment)}
                                </span>
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="rounded-xl border border-dashed border-[var(--border-subtle)] p-3 text-center text-xs text-[var(--text-muted)]">
                          Open this scenario and enter a loan amount to compare numbers.
                        </div>
                      )}

                      {item.interestSavedVsHighest > 0 && scenarioComparisons.highestInterest && (
                        <div className="rounded-xl bg-emerald-50/80 border border-emerald-200 px-3 py-1.5 text-[11px] font-semibold text-emerald-700 flex items-start gap-1.5">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
                          <span>
                            vs {scenarioComparisons.highestInterest.scenario.name}: Saves{' '}
                            {fmt(item.interestSavedVsHighest)} interest
                            {item.monthsSavedVsHighest > 0
                              ? ` · closes ${formatDurationYearsMonths(item.monthsSavedVsHighest)} (${item.monthsSavedVsHighest}m) earlier`
                              : ''}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                      <Button
                        type="button"
                        size="sm"
                        variant={isActive ? 'secondary' : 'default'}
                        onClick={() => {
                          onSelectScenario(scenario.id);
                          onBackToCalculator();
                        }}
                        className="text-xs min-h-8"
                      >
                        {isActive ? 'Edit Active Scenario' : 'Open in Calculator'}
                      </Button>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          className="min-h-8 px-2"
                          onClick={() => onDuplicateScenarioById(scenario.id)}
                          aria-label={`Duplicate ${scenario.name}`}
                          title="Duplicate scenario"
                        >
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        </Button>
                        {scenarios.length > 1 && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="min-h-8 px-2 text-[var(--status-danger)]"
                            onClick={() => onDeleteScenarioById(scenario.id)}
                            aria-label={`Delete ${scenario.name}`}
                            title="Delete scenario"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>

            {/* Side-by-Side Comparison Matrix Table */}
            {scenarioComparisons.rows.length > 1 && (
              <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]">
                <table className="w-full min-w-[640px] text-left text-xs">
                  <thead className="bg-[var(--surface-elevated)] border-b border-[var(--border-subtle)]">
                    <tr>
                      <th className="px-3.5 py-2.5 font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                        Comparison Metric
                      </th>
                      {scenarioComparisons.rows.map(({ scenario }) => (
                        <th
                          key={scenario.id}
                          className="px-3.5 py-2.5 font-bold text-[var(--text-primary)]"
                        >
                          {scenario.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">Loan Amount</td>
                      {scenarioComparisons.rows.map(({ scenario }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums font-semibold">
                          {scenario.loanAmount > 0 ? fmt(scenario.loanAmount) : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">Interest Rate &amp; Tenure</td>
                      {scenarioComparisons.rows.map(({ scenario }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums">
                          {scenario.annualInterestRatePercent}% · {scenario.tenureYears} yrs
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">Monthly EMI</td>
                      {scenarioComparisons.rows.map(({ scenario, calc, isValid }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums font-semibold">
                          {isValid ? fmt(calc.activeInitialEmi) : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">
                        Initial Tenure (Before Prepay)
                      </td>
                      {scenarioComparisons.rows.map(({ scenario, calc, isValid }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums">
                          {isValid
                            ? `${formatDurationYearsMonths(calc.baselineTenureMonths)} (${calc.baselineTenureMonths}m)`
                            : `${scenario.tenureYears} yrs`}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">
                        Extra Prepayment Paid
                      </td>
                      {scenarioComparisons.rows.map(({ scenario, calc, extraCount, isValid }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums font-semibold text-[#4f5ce3]">
                          {!isValid
                            ? '—'
                            : calc.totalExtraPayments > 0 || extraCount > 0
                            ? `${fmt(calc.totalExtraPayments)} (${extraCount} rule${extraCount > 1 ? 's' : ''})`
                            : 'None'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">
                        Time &amp; Interest Saved by Prepay
                      </td>
                      {scenarioComparisons.rows.map(({ scenario, calc, isValid }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums text-emerald-700 font-semibold">
                          {!isValid
                            ? '—'
                            : calc.monthsSaved > 0 || calc.interestSaved > 0
                            ? `−${formatDurationYearsMonths(calc.monthsSaved)} (${calc.monthsSaved}m) · ${fmt(calc.interestSaved)} interest`
                            : 'None'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">
                        Actual Closure (Remaining Tenure)
                      </td>
                      {scenarioComparisons.rows.map(({ scenario, calc, isValid }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums font-semibold">
                          {isValid
                            ? `${calc.expectedClosureDate} · ${formatDurationYearsMonths(calc.actualTenureMonths)} (${calc.actualTenureMonths}m)`
                            : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">
                        Earlier Total Repayment (Before Prepay)
                      </td>
                      {scenarioComparisons.rows.map(({ scenario, calc, isValid }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums text-[var(--text-muted)]">
                          {isValid ? fmt(calc.baselineTotalRepayment) : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">Total Interest Payable</td>
                      {scenarioComparisons.rows.map(({ scenario, calc, isValid }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums font-bold text-[var(--status-danger)]">
                          {isValid ? fmt(calc.totalInterestPayable) : '—'}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="px-3.5 py-2 text-[var(--text-secondary)] font-medium">
                        Actual Total Repayment (After Prepay)
                      </td>
                      {scenarioComparisons.rows.map(({ scenario, calc, isValid }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums font-semibold">
                          {isValid ? (
                            <div>
                              <span>{fmt(calc.totalRepayment)}</span>
                              {calc.interestSaved > 0 && (
                                <span className="block text-[10px] text-[var(--status-success)]">
                                  Saved {fmt(calc.interestSaved)} vs no prepay
                                </span>
                              )}
                            </div>
                          ) : (
                            '—'
                          )}
                        </td>
                      ))}
                    </tr>
                    <tr className="bg-[var(--status-success-bg)]/35">
                      <td className="px-3.5 py-2 text-[var(--status-success)] font-bold">
                        Savings vs {scenarioComparisons.highestInterest?.scenario.name ?? 'Highest Interest'}
                      </td>
                      {scenarioComparisons.rows.map(({ scenario, isValid, interestSavedVsHighest, monthsSavedVsHighest }) => (
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums font-bold text-[var(--status-success)]">
                          {!isValid
                            ? '—'
                            : interestSavedVsHighest > 0
                            ? `${fmt(interestSavedVsHighest)}${
                                monthsSavedVsHighest > 0
                                  ? ` (${formatDurationYearsMonths(monthsSavedVsHighest)} / ${monthsSavedVsHighest}m saved)`
                                  : ''
                              }`
                            : scenarioComparisons.validCount > 1
                            ? 'Highest baseline'
                            : 'Add 2+ scenarios'}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
  );
}
