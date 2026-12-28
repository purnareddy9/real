import { Layers } from 'lucide-react';
import type { CurrencyCode } from '@/types/property';
import type { LoanScenario, LoanStrategyMetrics } from '@/types/loan';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  NumericTextInput,
} from '@/shared/ui';

interface LoanStrategiesCardProps {
  activeScenario: LoanScenario;
  strategies: LoanStrategyMetrics[];
  currency: CurrencyCode;
  fmt: (val: number) => string;
  onUpdateScenario: (updater: (prev: LoanScenario) => LoanScenario) => void;
}

export function LoanStrategiesCard({
  activeScenario,
  strategies,
  currency,
  fmt,
  onUpdateScenario,
}: LoanStrategiesCardProps) {
  return (
    <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Layers className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                4. Loan Strategy Comparison (30-Yr vs 30-Yr + Extra vs 20-Yr)
              </CardTitle>
              <CardDescription className="text-xs">
                Compares 30-year regular EMI against adding monthly extra principal or switching to a 20-year tenure.
              </CardDescription>
            </div>
            <div className="space-y-1 w-full sm:w-56">
              <Label htmlFor="strategy-extra-monthly" className="text-xs">
                Strategy B Extra / Month ({currency})
              </Label>
              <NumericTextInput
                id="strategy-extra-monthly"
                className="min-h-9"
                value={activeScenario.strategyExtraMonthly}
                onValueChange={(val) =>
                  onUpdateScenario((prev) => ({
                    ...prev,
                    strategyExtraMonthly: val,
                  }))
                }
                placeholder="e.g. 10000"
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto -mx-1 px-1">
            <table className="w-full min-w-[600px] text-xs sm:text-sm border-collapse">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)]">
                  <th className="py-2.5 pr-3 text-left font-semibold">Metric</th>
                  {strategies.map((s) => (
                    <th key={s.id} className="py-2.5 px-3 text-right font-semibold">
                      <div>{s.name}</div>
                      <div className="text-[11px] font-normal normal-case text-[var(--text-muted)]">
                        {s.id === 'B'
                          ? `30-yr + ${fmt(s.extraMonthly)}/mo`
                          : s.subtitle}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                <tr>
                  <td className="py-2.5 pr-3 font-medium">Monthly Outflow</td>
                  {strategies.map((s) => (
                    <td key={s.id} className="py-2.5 px-3 text-right tabular-nums font-medium">
                      {fmt(s.monthlyOutflow)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium">Loan Closure Date</td>
                  {strategies.map((s) => (
                    <td key={s.id} className="py-2.5 px-3 text-right tabular-nums">
                      <div>{s.closureDate}</div>
                      <div className="text-[11px] text-[var(--text-muted)]">
                        {s.actualMonths} months ({(s.actualMonths / 12).toFixed(1)} yrs)
                      </div>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium">Total Interest</td>
                  {strategies.map((s) => (
                    <td key={s.id} className="py-2.5 px-3 text-right tabular-nums">
                      {fmt(s.totalInterest)}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="py-2.5 pr-3 font-medium">Total Repayment</td>
                  {strategies.map((s) => (
                    <td key={s.id} className="py-2.5 px-3 text-right tabular-nums">
                      {fmt(s.totalRepayment)}
                    </td>
                  ))}
                </tr>
                <tr className="bg-[var(--status-success-bg)]/40">
                  <td className="py-2.5 pr-3 font-semibold text-[var(--status-success)]">
                    Interest Saved (vs Strategy A)
                  </td>
                  {strategies.map((s) => (
                    <td
                      key={s.id}
                      className="py-2.5 px-3 text-right tabular-nums font-bold text-[var(--status-success)]"
                    >
                      {s.interestSavedVsA > 0 ? (
                        <div>
                          {fmt(s.interestSavedVsA)}
                          <span className="block text-[11px] font-normal">
                            {s.monthsSavedVsA} months saved
                          </span>
                        </div>
                      ) : (
                        '—'
                      )}
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
  );
}
