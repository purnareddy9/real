import * as React from 'react';
import {
  AlertTriangle,
  Banknote,
  Copy,
  Landmark,
  Plus,
  Scale,
  Trash2,
} from 'lucide-react';
import type {
  BankSectorFilter,
  CibilScoreRangeId,
  LoanCalculationResult,
  LoanScenario,
  PrepaymentImpactMode,
} from '@/types/loan';
import type { CurrencyCode } from '@/types/property';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NumericTextInput,
  Select,
} from '@/shared/ui';
import {
  CIBIL_SCORE_RANGES,
  filterBanksBySector,
  getBankById,
  mapCustomCibilScoreToTier,
  resolveBankCibilRate,
} from '@/features/loan-calculator/data/indianBankRates';

interface LoanInputsPanelProps {
  scenarios: LoanScenario[];
  activeScenario: LoanScenario;
  result: LoanCalculationResult;
  currency: CurrencyCode;
  fmt: (val: number) => string;
  onSelectScenario: (id: string) => void;
  onUpdateScenario: (updater: (prev: LoanScenario) => LoanScenario) => void;
  onOpenScenariosCompare: () => void;
  onCreateScenario: () => void;
  onDuplicateScenario: () => void;
  onDeleteScenario: () => void;
  onOpenBankRates?: () => void;
  valuationSlot?: React.ReactNode;
}

export function LoanInputsPanel({
  scenarios,
  activeScenario,
  result,
  currency,
  fmt,
  onSelectScenario,
  onUpdateScenario,
  onOpenScenariosCompare,
  onCreateScenario,
  onDuplicateScenario,
  onDeleteScenario,
  onOpenBankRates,
  valuationSlot,
}: LoanInputsPanelProps) {
  const [sectorFilter, setSectorFilter] = React.useState<BankSectorFilter>('all');

  const activeBank = React.useMemo(
    () => getBankById(activeScenario.selectedBankId),
    [activeScenario.selectedBankId]
  );

  const banksForDropdown = React.useMemo(
    () => filterBanksBySector(sectorFilter, false),
    [sectorFilter]
  );

  const activeCibil: CibilScoreRangeId = activeScenario.selectedCibilRange ?? '750_779';
  const customScoreValue = activeScenario.customCibilScore ?? 760;

  const upperResolved = React.useMemo(
    () => resolveBankCibilRate(activeScenario.selectedBankId, activeCibil, customScoreValue),
    [activeScenario.selectedBankId, activeCibil, customScoreValue]
  );

  const handleSectorChange = (nextSector: BankSectorFilter) => {
    setSectorFilter(nextSector);
    if (activeBank && nextSector !== 'all' && activeBank.sector !== nextSector) {
      onUpdateScenario((prev) => ({
        ...prev,
        selectedBankId: undefined,
      }));
    }
  };

  const handleBankChange = (nextBankId: string) => {
    if (!nextBankId) {
      onUpdateScenario((prev) => ({
        ...prev,
        selectedBankId: undefined,
      }));
      return;
    }
    const resolved = resolveBankCibilRate(nextBankId, activeCibil, customScoreValue);
    if (!resolved) return;
    onUpdateScenario((prev) => ({
      ...prev,
      selectedBankId: resolved.bank.id,
      selectedCibilRange: activeCibil,
      annualInterestRatePercent: resolved.ratePercent,
    }));
  };

  const handleCibilChange = (nextCibil: CibilScoreRangeId) => {
    const scoreForCalc =
      nextCibil === 'custom' ? (activeScenario.customCibilScore ?? 760) : undefined;
    if (!activeScenario.selectedBankId) {
      onUpdateScenario((prev) => ({
        ...prev,
        selectedCibilRange: nextCibil,
        customCibilScore:
          nextCibil === 'custom' ? (prev.customCibilScore ?? 760) : prev.customCibilScore,
      }));
      return;
    }
    const resolved = resolveBankCibilRate(activeScenario.selectedBankId, nextCibil, scoreForCalc);
    onUpdateScenario((prev) => ({
      ...prev,
      selectedCibilRange: nextCibil,
      customCibilScore:
        nextCibil === 'custom' ? (prev.customCibilScore ?? 760) : prev.customCibilScore,
      annualInterestRatePercent: resolved ? resolved.ratePercent : prev.annualInterestRatePercent,
    }));
  };

  const handleCustomCibilScoreChange = (score: number) => {
    const clamped = score === -1 ? -1 : Math.min(900, Math.max(-1, score));
    if (!activeScenario.selectedBankId) {
      onUpdateScenario((prev) => ({
        ...prev,
        selectedCibilRange: 'custom',
        customCibilScore: clamped,
      }));
      return;
    }
    const resolved = resolveBankCibilRate(activeScenario.selectedBankId, 'custom', clamped);
    onUpdateScenario((prev) => ({
      ...prev,
      selectedCibilRange: 'custom',
      customCibilScore: clamped,
      annualInterestRatePercent: resolved ? resolved.ratePercent : prev.annualInterestRatePercent,
    }));
  };
  return (
    <>
      <Card>
        <CardContent className="p-3.5 flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[240px]">
            <div className="space-y-1 min-w-[200px] flex-1 max-w-xs">
              <Label htmlFor="loan-scenario-select" className="text-xs">
                Saved Loan Scenario
              </Label>
              <Select
                id="loan-scenario-select"
                value={activeScenario.id}
                onChange={(e) => onSelectScenario(e.target.value)}
                className="min-h-9 py-1 text-xs"
              >
                {scenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({fmt(s.loanAmount)} @ {s.annualInterestRatePercent}%)
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1 min-w-[180px] flex-1 max-w-xs">
              <Label htmlFor="loan-scenario-name" className="text-xs">
                Scenario Name
              </Label>
              <Input
                id="loan-scenario-name"
                value={activeScenario.name}
                onChange={(e) =>
                  onUpdateScenario((prev) => ({ ...prev, name: e.target.value }))
                }
                className="min-h-9 py-1 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onOpenScenariosCompare()}
            >
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              View Scenarios ({scenarios.length})
            </Button>
            <Button type="button" size="sm" onClick={onCreateScenario}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Scenario
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={onDuplicateScenario}>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Duplicate
            </Button>
            {scenarios.length > 1 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-[var(--status-danger)]"
                onClick={onDeleteScenario}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Banknote className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            1. Loan Details
          </CardTitle>
          <CardDescription className="text-xs">
            Optionally choose your Lender &amp; CIBIL tier above to auto-fill the interest rate below, or edit Annual Interest Rate (%) manually anytime.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Top Selector: Bank & CIBIL Score Rate Selector (drives manual rate below; below manual edits do NOT change upper selector) */}
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                  <Landmark className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                  Bank &amp; CIBIL Score Rate Selector
                </span>
                <Badge variant="neutral">India · Repo/EBLR Linked</Badge>
              </div>
              {onOpenBankRates && (
                <button
                  type="button"
                  onClick={onOpenBankRates}
                  className="text-xs font-semibold text-[var(--brand-primary)] hover:underline cursor-pointer"
                >
                  Compare All Bank Rates →
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <Label htmlFor="hl-bank-sector" className="text-xs">
                  Bank Type
                </Label>
                <Select
                  id="hl-bank-sector"
                  value={sectorFilter}
                  onChange={(e) => handleSectorChange(e.target.value as BankSectorFilter)}
                  className="min-h-9 py-1 text-xs"
                >
                  <option value="all">All Major Banks (PSU + Private)</option>
                  <option value="psu">Public Sector Banks (PSU)</option>
                  <option value="private">Private Sector Banks</option>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hl-bank-select" className="text-xs">
                  Select Lender
                </Label>
                <Select
                  id="hl-bank-select"
                  value={activeScenario.selectedBankId ?? ''}
                  onChange={(e) => handleBankChange(e.target.value)}
                  className="min-h-9 py-1 text-xs"
                >
                  <option value="">Custom / Manual Interest Rate</option>
                  {banksForDropdown.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.startingRatePercent.toFixed(2)}% – {b.endingRatePercent.toFixed(2)}%)
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="hl-cibil-range" className="text-xs">
                  Your CIBIL Score Range
                </Label>
                <Select
                  id="hl-cibil-range"
                  value={activeCibil}
                  onChange={(e) => handleCibilChange(e.target.value as CibilScoreRangeId)}
                  className="min-h-9 py-1 text-xs"
                >
                  {CIBIL_SCORE_RANGES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {activeCibil === 'custom' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <Label htmlFor="hl-custom-cibil-score" className="text-xs">
                    Custom CIBIL Score (300–900, or -1 for NTC)
                  </Label>
                  <NumericTextInput
                    id="hl-custom-cibil-score"
                    integer
                    min={-1}
                    max={900}
                    value={customScoreValue}
                    onValueChange={handleCustomCibilScoreChange}
                    placeholder="e.g. 765 or -1"
                    className="min-h-9 py-1 text-xs"
                  />
                </div>
                <div className="flex items-end">
                  <p className="text-[11px] text-[var(--text-secondary)] pb-1.5">
                    Maps to pricing grid tier:{' '}
                    <strong className="text-[var(--text-primary)]">
                      {
                        CIBIL_SCORE_RANGES.find(
                          (c) => c.id === mapCustomCibilScoreToTier(customScoreValue)
                        )?.shortLabel
                      }
                    </strong>
                    {customScoreValue === -1 ? ' (NTC treated cleanly in 750–779 & NTC band)' : ''}
                  </p>
                </div>
              </div>
            )}

            {upperResolved && (
              <p className="text-[11px] text-[var(--text-secondary)]">
                Lender grid rate for <strong className="text-[var(--text-primary)]">{upperResolved.bank.name}</strong>:{' '}
                <strong className="font-mono-num text-[var(--brand-primary)]">
                  {upperResolved.ratePercent.toFixed(2)}% p.a.
                </strong>{' '}
                (published range {upperResolved.bank.startingRatePercent.toFixed(2)}%–{upperResolved.bank.endingRatePercent.toFixed(2)}%) ·{' '}
                {upperResolved.bank.processingFeeSummary}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="space-y-1">
              <Label htmlFor="hl-amount">Loan Amount ({currency})</Label>
              <NumericTextInput
                id="hl-amount"
                blankZero
                value={activeScenario.loanAmount}
                onValueChange={(val) =>
                  onUpdateScenario((prev) => ({ ...prev, loanAmount: val }))
                }
                placeholder="Enter loan amount"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="hl-rate">Annual Interest Rate (%)</Label>
                {upperResolved ? (
                  Math.abs(activeScenario.annualInterestRatePercent - upperResolved.ratePercent) < 0.005 ? (
                    <span className="text-[10px] font-semibold text-[var(--brand-primary)]">
                      Synced · {upperResolved.bank.shortName}
                    </span>
                  ) : (
                    <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                      Manual override
                    </span>
                  )
                ) : (
                  <span className="text-[10px] text-[var(--text-muted)]">Manual rate</span>
                )}
              </div>
              <NumericTextInput
                id="hl-rate"
                max={40}
                value={activeScenario.annualInterestRatePercent}
                onValueChange={(val) =>
                  onUpdateScenario((prev) => ({
                    ...prev,
                    annualInterestRatePercent: val,
                  }))
                }
                placeholder="e.g. 8.5"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="hl-tenure">Loan Tenure (Years)</Label>
              <NumericTextInput
                id="hl-tenure"
                integer
                min={1}
                max={40}
                value={activeScenario.tenureYears}
                onValueChange={(val) =>
                  onUpdateScenario((prev) => ({
                    ...prev,
                    tenureYears: Math.max(1, val),
                  }))
                }
                placeholder="e.g. 30"
              />
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="hl-emi">Monthly EMI ({currency})</Label>
                <label className="inline-flex items-center gap-1 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={activeScenario.manualEmiEnabled}
                    onChange={(e) =>
                      onUpdateScenario((prev) => ({
                        ...prev,
                        manualEmiEnabled: e.target.checked,
                        manualEmiAmount:
                          e.target.checked && prev.manualEmiAmount <= 0
                            ? Math.round(result.calculatedRegularEmi)
                            : prev.manualEmiAmount,
                      }))
                    }
                  />
                  Manual EMI
                </label>
              </div>
              {activeScenario.manualEmiEnabled ? (
                <NumericTextInput
                  id="hl-emi"
                  value={activeScenario.manualEmiAmount}
                  onValueChange={(val) =>
                    onUpdateScenario((prev) => ({ ...prev, manualEmiAmount: val }))
                  }
                />
              ) : (
                <div
                  id="hl-emi"
                  className="flex min-h-11 items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 text-sm font-semibold tabular-nums text-[var(--text-primary)]"
                >
                  {fmt(result.calculatedRegularEmi)}
                  <span className="ml-1.5 text-[11px] font-normal text-[var(--text-muted)]">
                    (auto)
                  </span>
                </div>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="hl-start-date">Loan Start Date</Label>
              <Input
                id="hl-start-date"
                type="date"
                value={activeScenario.startDate}
                onChange={(e) =>
                  onUpdateScenario((prev) => ({
                    ...prev,
                    startDate: e.target.value || prev.startDate,
                  }))
                }
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="hl-freq">Payment Frequency</Label>
              <Select id="hl-freq" value={activeScenario.paymentFrequency} disabled>
                <option value="monthly">Monthly</option>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="hl-impact-mode">Extra Payment Reduces</Label>
              <Select
                id="hl-impact-mode"
                value={activeScenario.prepaymentImpactMode}
                onChange={(e) =>
                  onUpdateScenario((prev) => ({
                    ...prev,
                    prepaymentImpactMode: e.target.value as PrepaymentImpactMode,
                  }))
                }
              >
                <option value="reduce_tenure">Loan Tenure (Default — Max Interest Saved)</option>
                <option value="reduce_emi">Monthly EMI (Keep Original Tenure)</option>
              </Select>
            </div>

            <div className="space-y-1">
              <Label htmlFor="hl-as-of-month">Check Progress After Month #</Label>
              <NumericTextInput
                id="hl-as-of-month"
                integer
                max={result.actualTenureMonths || 600}
                value={activeScenario.asOfMonth}
                onValueChange={(val) =>
                  onUpdateScenario((prev) => ({ ...prev, asOfMonth: val }))
                }
                placeholder="e.g. 12"
              />
            </div>
          </div>
          {valuationSlot}
          {result.negativeAmortizationWarning && (
            <div className="flex items-start gap-2 rounded-lg border border-rose-300 bg-[var(--status-danger-bg)] p-3 text-xs text-[var(--status-danger)]">
              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Your manual EMI ({fmt(result.activeInitialEmi)}) is less than or equal to the first month&apos;s interest. Increase EMI so the principal amortizes down to zero.
              </span>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}
