import { TrendingUp } from 'lucide-react';
import type { CurrencyCode } from '@/types/property';
import type { LoanScenario, PropertyValuationSummary } from '@/types/loan';
import { Badge, Label, NumericTextInput } from '@/shared/ui';

interface PropertyValuationCardProps {
  activeScenario: LoanScenario;
  valuationSummary: PropertyValuationSummary;
  currency: CurrencyCode;
  fmt: (val: number) => string;
  onUpdateScenario: (updater: (prev: LoanScenario) => LoanScenario) => void;
}

export function PropertyValuationCard({
  activeScenario,
  valuationSummary,
  currency,
  fmt,
  onUpdateScenario,
}: PropertyValuationCardProps) {
  return (
    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/70 p-4 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <div>
                  <h3 className="text-xs sm:text-sm font-bold text-[var(--text-primary)]">
                    Property Value, Registration &amp; Year-End Valuation Projection (Optional)
                  </h3>
                  <p className="text-[11px] text-[var(--text-secondary)]">
                    Track how yearly loan interest adds to your total cost vs projected property value each year.
                  </p>
                </div>
              </div>
              {valuationSummary.basePropertyValue > 0 && valuationSummary.breakEvenYear !== null && (
                <Badge variant="success">
                  Break-Even Reached in Year {valuationSummary.breakEvenYear}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="hl-prop-val" className="text-xs">
                  Total Property Value ({currency})
                </Label>
                <NumericTextInput
                  id="hl-prop-val"
                  blankZero
                  value={activeScenario.totalPropertyValue ?? 0}
                  onValueChange={(val) =>
                    onUpdateScenario((prev) => ({ ...prev, totalPropertyValue: val }))
                  }
                  placeholder="Enter property price"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="hl-prop-reg" className="text-xs">
                  Registration &amp; Other Charges ({currency})
                </Label>
                <NumericTextInput
                  id="hl-prop-reg"
                  blankZero
                  value={activeScenario.registrationAndOtherCharges ?? 0}
                  onValueChange={(val) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      registrationAndOtherCharges: val,
                    }))
                  }
                  placeholder="Stamp duty & charges"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="hl-prop-app" className="text-xs">
                  Est. Annual Appreciation (%)
                </Label>
                <NumericTextInput
                  id="hl-prop-app"
                  max={30}
                  value={activeScenario.annualAppreciationPercent ?? 0}
                  onValueChange={(val) =>
                    onUpdateScenario((prev) => ({
                      ...prev,
                      annualAppreciationPercent: val,
                    }))
                  }
                  placeholder="e.g. 6"
                />
              </div>
            </div>

            {valuationSummary.basePropertyValue > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <div className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-2.5">
                  <span className="block text-[11px] text-[var(--text-muted)]">
                    Acquisition Cost (Prop + Reg)
                  </span>
                  <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                    {fmt(valuationSummary.totalAcquisitionCost)}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-2.5">
                  <span className="block text-[11px] text-[var(--text-muted)]">
                    Break-Even @ Closure (+ Interest)
                  </span>
                  <span className="text-sm font-bold tabular-nums text-[#4f5ce3]">
                    {fmt(valuationSummary.breakEvenValueAtClosure)}
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-2.5">
                  <span className="block text-[11px] text-[var(--text-muted)]">
                    Est. Property Value @ Closure
                  </span>
                  <span
                    className={`text-sm font-bold tabular-nums ${
                      valuationSummary.netGainAtClosure >= 0
                        ? 'text-[var(--status-success)]'
                        : 'text-[var(--status-danger)]'
                    }`}
                  >
                    {fmt(valuationSummary.projectedValueAtClosure)}
                    <span className="block text-[10px] font-medium">
                      {valuationSummary.netGainAtClosure >= 0 ? '+' : '−'}
                      {fmt(Math.abs(valuationSummary.netGainAtClosure))} vs all-in cost
                    </span>
                  </span>
                </div>
                <div className="rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-2.5">
                  <span className="block text-[11px] text-[var(--text-muted)]">
                    Required Growth to Break Even
                  </span>
                  <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                    {valuationSummary.requiredCagrPercentToBreakEven.toFixed(2)}% / yr
                  </span>
                </div>
              </div>
            )}
          </div>
  );
}
