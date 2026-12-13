import * as React from 'react';
import {
  AlertTriangle,
  Banknote,
  Calendar,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  FileSpreadsheet,
  FileText,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import type {
  ExtraPaymentType,
  LoanScenario,
  PrepaymentImpactMode,
  ScheduledExtraPayment,
} from '@/types/loan';
import { createId } from '@/data/defaults';
import {
  calculateHomeLoan,
  compareLoanStrategies,
  resolveMonthNumberFromDate,
} from '@/engine/homeLoanEngine';
import {
  createDefaultLoanScenario,
  createEmptyExtraPayment,
  loadLoanState,
  saveLoanState,
} from '@/services/loanStorageService';
import {
  exportLoanToExcel,
  exportLoanToPdf,
} from '@/services/loanExportService';
import { formatCurrency } from '@/utils/formatters';
import { LoanChartsPanel } from '@/components/loan/LoanChartsPanel';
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
} from '@/components/ui/primitives';

interface LoanCalculatorViewProps {
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
}

export function LoanCalculatorView({
  currency,
  numberingSystem,
}: LoanCalculatorViewProps) {
  const initial = React.useMemo(() => loadLoanState(), []);
  const [scenarios, setScenarios] = React.useState<LoanScenario[]>(initial.scenarios);
  const [activeId, setActiveId] = React.useState<string>(initial.activeScenarioId);

  React.useEffect(() => {
    saveLoanState(scenarios, activeId);
  }, [scenarios, activeId]);

  const activeScenario = React.useMemo(
    () => scenarios.find((s) => s.id === activeId) ?? scenarios[0],
    [scenarios, activeId]
  );

  const updateActiveScenario = (updater: (prev: LoanScenario) => LoanScenario) => {
    setScenarios((prev) =>
      prev.map((s) =>
        s.id === activeScenario.id
          ? { ...updater(s), updatedAt: new Date().toISOString() }
          : s
      )
    );
  };

  const result = React.useMemo(
    () => calculateHomeLoan(activeScenario),
    [activeScenario]
  );

  const strategies = React.useMemo(
    () =>
      compareLoanStrategies({
        loanAmount: activeScenario.loanAmount,
        annualInterestRatePercent: activeScenario.annualInterestRatePercent,
        startDate: activeScenario.startDate,
        extraMonthlyForStrategyB: activeScenario.strategyExtraMonthly,
      }),
    [
      activeScenario.loanAmount,
      activeScenario.annualInterestRatePercent,
      activeScenario.startDate,
      activeScenario.strategyExtraMonthly,
    ]
  );

  const fmt = (val: number) =>
    formatCurrency(Math.round(val), currency, numberingSystem);

  // Additional Principal Payment Modal state
  const [prepayModalOpen, setPrepayModalOpen] = React.useState(false);
  const [editingPrepayId, setEditingPrepayId] = React.useState<string | null>(null);
  const [prepayDraft, setPrepayDraft] = React.useState<ScheduledExtraPayment>(() =>
    createEmptyExtraPayment({ amount: 600000, startMonth: 12 })
  );
  const prepayDialogRef = React.useRef<HTMLDialogElement>(null);

  React.useEffect(() => {
    const dialog = prepayDialogRef.current;
    if (!dialog) return;
    if (prepayModalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!prepayModalOpen && dialog.open) {
      dialog.close();
    }
  }, [prepayModalOpen]);

  const openAddPrepayment = () => {
    setEditingPrepayId(null);
    setPrepayDraft(
      createEmptyExtraPayment({
        amount: 600000,
        startMonth: 12,
        paymentDate: activeScenario.startDate,
      })
    );
    setPrepayModalOpen(true);
  };

  const openEditPrepayment = (item: ScheduledExtraPayment) => {
    setEditingPrepayId(item.id);
    setPrepayDraft({ ...item });
    setPrepayModalOpen(true);
  };

  const handleSavePrepayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (prepayDraft.amount <= 0) return;

    const normalized: ScheduledExtraPayment = {
      ...prepayDraft,
      startMonth:
        prepayDraft.inputMode === 'date'
          ? resolveMonthNumberFromDate(activeScenario.startDate, prepayDraft.paymentDate)
          : Math.max(1, Math.round(prepayDraft.startMonth || 1)),
    };

    updateActiveScenario((prev) => {
      const exists = prev.extraPayments.some((p) => p.id === normalized.id);
      return {
        ...prev,
        extraPayments: exists
          ? prev.extraPayments.map((p) => (p.id === normalized.id ? normalized : p))
          : [...prev.extraPayments, normalized],
      };
    });
    setPrepayModalOpen(false);
  };

  const handleDeletePrepayment = (id: string) => {
    updateActiveScenario((prev) => ({
      ...prev,
      extraPayments: prev.extraPayments.filter((p) => p.id !== id),
    }));
  };

  const handleTogglePrepayment = (id: string) => {
    updateActiveScenario((prev) => ({
      ...prev,
      extraPayments: prev.extraPayments.map((p) =>
        p.id === id ? { ...p, enabled: !p.enabled } : p
      ),
    }));
  };

  // Scenarios management
  const handleCreateScenario = () => {
    const nextNum = scenarios.length + 1;
    const next = createDefaultLoanScenario(`Home Loan Scenario ${nextNum}`);
    setScenarios((prev) => [...prev, next]);
    setActiveId(next.id);
  };

  const handleDuplicateScenario = () => {
    const now = new Date().toISOString();
    const copy: LoanScenario = {
      ...structuredClone(activeScenario),
      id: createId('loan'),
      name: `${activeScenario.name} (Copy)`,
      extraPayments: activeScenario.extraPayments.map((e) => ({
        ...e,
        id: createId('prepay'),
      })),
      createdAt: now,
      updatedAt: now,
    };
    setScenarios((prev) => [...prev, copy]);
    setActiveId(copy.id);
  };

  const handleDeleteScenario = () => {
    if (scenarios.length <= 1) return;
    const remaining = scenarios.filter((s) => s.id !== activeScenario.id);
    setScenarios(remaining);
    setActiveId(remaining[0].id);
  };

  const handleResetActive = () => {
    const fresh = createDefaultLoanScenario(activeScenario.name);
    fresh.id = activeScenario.id;
    setScenarios((prev) => prev.map((s) => (s.id === activeScenario.id ? fresh : s)));
  };

  // Schedules tab & expanded years
  const [scheduleTab, setScheduleTab] = React.useState<'yearly' | 'monthly'>('yearly');
  const [expandedYears, setExpandedYears] = React.useState<Record<number, boolean>>({
    1: true,
  });

  const toggleYear = (year: number) => {
    setExpandedYears((prev) => ({ ...prev, [year]: !prev[year] }));
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Scenario Management */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--brand-navy)]">
            Home Loan Calculator &amp; Prepayment Planner
          </h1>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Reducing-balance amortization schedule, prepayment impact, strategy comparison &amp; exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={result.monthlySchedule.length === 0}
            onClick={() =>
              exportLoanToExcel(activeScenario, result, strategies, currency, numberingSystem)
            }
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Excel
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={result.monthlySchedule.length === 0}
            onClick={() =>
              exportLoanToPdf(activeScenario, result, strategies, currency, numberingSystem)
            }
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            PDF
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={handleResetActive}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset
          </Button>
        </div>
      </div>

      {/* Scenario Switcher */}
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
                onChange={(e) => setActiveId(e.target.value)}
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
                  updateActiveScenario((prev) => ({ ...prev, name: e.target.value }))
                }
                className="min-h-9 py-1 text-xs"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <Button type="button" size="sm" onClick={handleCreateScenario}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              New Scenario
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={handleDuplicateScenario}>
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              Duplicate
            </Button>
            {scenarios.length > 1 && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                className="text-[var(--status-danger)]"
                onClick={handleDeleteScenario}
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                Delete
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* 1. Loan Details */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Banknote className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            1. Loan Details
          </CardTitle>
          <CardDescription className="text-xs">
            Enter loan principal, interest rate, tenure, start date, or override monthly EMI manually.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="space-y-1">
              <Label htmlFor="hl-amount">Loan Amount ({currency})</Label>
              <NumericTextInput
                id="hl-amount"
                value={activeScenario.loanAmount}
                onValueChange={(val) =>
                  updateActiveScenario((prev) => ({ ...prev, loanAmount: val }))
                }
                placeholder="e.g. 7500000"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="hl-rate">Annual Interest Rate (%)</Label>
              <NumericTextInput
                id="hl-rate"
                max={40}
                value={activeScenario.annualInterestRatePercent}
                onValueChange={(val) =>
                  updateActiveScenario((prev) => ({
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
                  updateActiveScenario((prev) => ({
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
                      updateActiveScenario((prev) => ({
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
                    updateActiveScenario((prev) => ({ ...prev, manualEmiAmount: val }))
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
                  updateActiveScenario((prev) => ({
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
                  updateActiveScenario((prev) => ({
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
                  updateActiveScenario((prev) => ({ ...prev, asOfMonth: val }))
                }
                placeholder="e.g. 12"
              />
            </div>
          </div>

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

      {/* 2. Loan Summary Dashboard */}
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
                {result.monthsSaved > 0
                  ? `${result.monthsSaved} month(s) earlier`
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
              <span className="text-[11px] text-[var(--text-muted)]">
                {result.actualTenureMonths} months ({(result.actualTenureMonths / 12).toFixed(1)} yrs)
              </span>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* 3. Additional Principal Payments */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Calendar className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                3. Additional Principal Payments
              </CardTitle>
              <CardDescription className="text-xs">
                Schedule one-time, recurring monthly, or recurring yearly principal prepayments to save interest immediately.
              </CardDescription>
            </div>
            <Button type="button" size="sm" onClick={openAddPrepayment}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Principal Payment
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {activeScenario.extraPayments.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-strong)] p-5 text-center text-xs sm:text-sm text-[var(--text-muted)]">
              No extra principal payments scheduled yet. Click <strong>&ldquo;+ Add Principal Payment&rdquo;</strong> to model prepayments (e.g. ₹6,00,000 after 12 months).
            </div>
          ) : (
            <div className="space-y-2">
              {activeScenario.extraPayments.map((item) => {
                const effectiveMonth =
                  item.inputMode === 'date'
                    ? resolveMonthNumberFromDate(activeScenario.startDate, item.paymentDate)
                    : item.startMonth;
                return (
                  <div
                    key={item.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 text-xs sm:text-sm ${
                      item.enabled
                        ? 'border-[var(--border-subtle)] bg-[var(--surface-elevated)]'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)] opacity-60'
                    }`}
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={item.enabled}
                        onChange={() => handleTogglePrepayment(item.id)}
                        aria-label={`Enable ${item.description || 'extra payment'}`}
                        className="mt-1 h-4 w-4 rounded border-[var(--border-strong)]"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold tabular-nums text-[var(--text-primary)]">
                            {fmt(item.amount)}
                          </span>
                          <Badge variant="primary">
                            {item.type === 'one_time'
                              ? 'One-time'
                              : item.type === 'recurring_monthly'
                              ? 'Monthly Recurring'
                              : 'Yearly Recurring'}
                          </Badge>
                          <span className="text-xs text-[var(--text-secondary)]">
                            {item.type === 'one_time' ? 'On' : 'Starting'}{' '}
                            {item.inputMode === 'date'
                              ? `${item.paymentDate} (Month #${effectiveMonth})`
                              : `Month #${effectiveMonth}`}
                          </span>
                        </div>
                        {item.description && (
                          <p className="text-xs text-[var(--text-muted)] mt-0.5">
                            {item.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => openEditPrepayment(item)}
                        aria-label="Edit payment"
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="text-[var(--status-danger)]"
                        onClick={() => handleDeletePrepayment(item.id)}
                        aria-label="Delete payment"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 4. Loan Strategy Comparison */}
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
                  updateActiveScenario((prev) => ({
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

      {/* 5. Interactive Charts */}
      <LoanChartsPanel
        result={result}
        strategies={strategies}
        currency={currency}
        numberingSystem={numberingSystem}
      />

      {/* 6. Year-Wise Summary & Monthly Amortization Schedule */}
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
              <table className="w-full min-w-[680px] text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-xs uppercase text-[var(--text-secondary)] bg-[var(--surface-elevated)]">
                    <th className="py-2.5 px-3 text-left font-semibold">Year</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Opening Balance</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Total EMI</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Interest Paid</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Principal Paid</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Extra Payments</th>
                    <th className="py-2.5 px-3 text-right font-semibold">Closing Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {result.yearlySummary.map((yr) => {
                    const isExpanded = Boolean(expandedYears[yr.year]);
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
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={7} className="bg-[var(--surface-elevated)]/60 p-2 sm:p-3">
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
                  {result.monthlySchedule.map((m) => (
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
          )}
        </CardContent>
      </Card>

      {/* Add / Edit Extra Principal Payment Modal */}
      <dialog
        ref={prepayDialogRef}
        onClose={() => setPrepayModalOpen(false)}
        closedby="closerequest"
      >
        <form onSubmit={handleSavePrepayment} className="p-5 sm:p-6 space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-base sm:text-lg font-semibold text-[var(--text-primary)]">
                {editingPrepayId ? 'Edit Principal Payment' : 'Add Principal Payment'}
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                Deducts directly from outstanding principal on the scheduled date/month.
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={() => setPrepayModalOpen(false)}
              aria-label="Close modal"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Button>
          </div>

          <div className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="prepay-amount">Payment Amount ({currency})</Label>
              <NumericTextInput
                id="prepay-amount"
                value={prepayDraft.amount}
                onValueChange={(val) =>
                  setPrepayDraft((prev) => ({ ...prev, amount: val }))
                }
                placeholder="e.g. 600000"
              />
            </div>

            <div className="space-y-1">
              <Label htmlFor="prepay-type">Payment Type</Label>
              <Select
                id="prepay-type"
                value={prepayDraft.type}
                onChange={(e) =>
                  setPrepayDraft((prev) => ({
                    ...prev,
                    type: e.target.value as ExtraPaymentType,
                  }))
                }
              >
                <option value="one_time">One-time payment</option>
                <option value="recurring_monthly">Recurring monthly payment</option>
                <option value="recurring_yearly">Recurring yearly payment</option>
              </Select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label htmlFor="prepay-timing-mode">Specify By</Label>
                <Select
                  id="prepay-timing-mode"
                  value={prepayDraft.inputMode}
                  onChange={(e) =>
                    setPrepayDraft((prev) => ({
                      ...prev,
                      inputMode: e.target.value as 'month' | 'date',
                    }))
                  }
                >
                  <option value="month">Month Number (e.g. Month 12)</option>
                  <option value="date">Specific Calendar Date</option>
                </Select>
              </div>

              {prepayDraft.inputMode === 'month' ? (
                <div className="space-y-1">
                  <Label htmlFor="prepay-month-num">
                    {prepayDraft.type === 'one_time' ? 'Payment Month #' : 'Starting Month #'}
                  </Label>
                  <NumericTextInput
                    id="prepay-month-num"
                    integer
                    min={1}
                    max={600}
                    value={prepayDraft.startMonth}
                    onValueChange={(val) =>
                      setPrepayDraft((prev) => ({ ...prev, startMonth: Math.max(1, val) }))
                    }
                  />
                </div>
              ) : (
                <div className="space-y-1">
                  <Label htmlFor="prepay-date">
                    {prepayDraft.type === 'one_time' ? 'Payment Date' : 'Starting Date'}
                  </Label>
                  <Input
                    id="prepay-date"
                    type="date"
                    value={prepayDraft.paymentDate}
                    onChange={(e) =>
                      setPrepayDraft((prev) => ({
                        ...prev,
                        paymentDate: e.target.value || prev.paymentDate,
                      }))
                    }
                  />
                </div>
              )}
            </div>

            <div className="space-y-1">
              <Label htmlFor="prepay-desc">Description (Optional)</Label>
              <Input
                id="prepay-desc"
                value={prepayDraft.description}
                onChange={(e) =>
                  setPrepayDraft((prev) => ({ ...prev, description: e.target.value }))
                }
                placeholder="e.g. Annual bonus prepayment"
              />
            </div>
          </div>

          <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setPrepayModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={prepayDraft.amount <= 0}>
              <Save className="h-4 w-4" aria-hidden="true" />
              Save Payment
            </Button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
