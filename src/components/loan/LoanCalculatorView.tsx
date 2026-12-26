import * as React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Calendar,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  Edit3,
  FileSpreadsheet,
  FileText,
  Landmark,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Scale,
  Trash2,
  TrendingUp,
  Trophy,
  X,
} from 'lucide-react';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import type {
  ExtraPaymentType,
  LoanScenario,
  LoanTaxBenefitConfig,
  PrepaymentImpactMode,
  ScheduledExtraPayment,
} from '@/types/loan';
import { createId } from '@/data/defaults';
import {
  calculateAnnualHraExemption,
  calculateHomeLoan,
  calculateHomeLoanTaxBenefits,
  calculatePropertyValuationProjection,
  compareLoanStrategies,
  resolveMonthNumberFromDate,
} from '@/engine/homeLoanEngine';
import { TAX_RULE_PRESETS } from '@/engine/indianTaxEngine';
import {
  createDefaultLoanScenario,
  createDefaultLoanTaxConfig,
  createEmptyExtraPayment,
  createEmptyLoanScenario,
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

function formatDurationYearsMonths(totalMonths: number): string {
  const m = Math.max(0, Math.round(totalMonths));
  const yrs = Math.floor(m / 12);
  const rem = m % 12;
  if (yrs > 0 && rem > 0) return `${yrs} yr${yrs > 1 ? 's' : ''} ${rem} mo${rem > 1 ? 's' : ''}`;
  if (yrs > 0) return `${yrs} yr${yrs > 1 ? 's' : ''}`;
  return `${rem} mo${rem !== 1 ? 's' : ''}`;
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

  const valuationSummary = React.useMemo(
    () => calculatePropertyValuationProjection(activeScenario, result),
    [activeScenario, result]
  );

  const valuationByYear = React.useMemo(
    () => new Map(valuationSummary.yearlyRows.map((r) => [r.year, r])),
    [valuationSummary.yearlyRows]
  );

  const taxSummary = React.useMemo(
    () => calculateHomeLoanTaxBenefits(activeScenario, result),
    [activeScenario, result]
  );

  const activeTaxCfg: LoanTaxBenefitConfig = React.useMemo(
    () => ({
      ...createDefaultLoanTaxConfig(),
      ...(activeScenario.taxConfig ?? {}),
    }),
    [activeScenario.taxConfig]
  );

  const updateTaxCfg = (patch: Partial<LoanTaxBenefitConfig>) => {
    updateActiveScenario((prev) => ({
      ...prev,
      taxConfig: {
        ...createDefaultLoanTaxConfig(),
        ...(prev.taxConfig ?? {}),
        ...patch,
      },
    }));
  };

  const [showTaxYearlyTable, setShowTaxYearlyTable] = React.useState(false);
  const [showSlabReference, setShowSlabReference] = React.useState(false);
  const [showAdvancedTaxRules, setShowAdvancedTaxRules] = React.useState(false);

  const fmt = (val: number) =>
    formatCurrency(Math.round(val), currency, numberingSystem);

  const [showScenariosComparison, setShowScenariosComparison] = React.useState(false);

  const scenarioComparisons = React.useMemo(() => {
    const calculated = scenarios.map((s) => ({
      scenario: s,
      calc: calculateHomeLoan(s),
      extraCount: s.extraPayments.filter((p) => p.enabled && p.amount > 0).length,
    }));
    const valid = calculated.filter(
      (x) => x.scenario.loanAmount > 0 && x.calc.monthlySchedule.length > 0
    );
    const highestInterest =
      valid.length > 1
        ? valid.reduce((a, b) =>
            b.calc.totalInterestPayable > a.calc.totalInterestPayable ? b : a
          )
        : null;
    const lowestInterest =
      valid.length > 1
        ? valid.reduce((a, b) =>
            b.calc.totalInterestPayable < a.calc.totalInterestPayable ? b : a
          )
        : null;
    const fastest =
      valid.length > 1
        ? valid.reduce((a, b) =>
            b.calc.actualTenureMonths < a.calc.actualTenureMonths ? b : a
          )
        : null;

    return {
      rows: calculated.map((item) => {
        const isValid =
          item.scenario.loanAmount > 0 && item.calc.monthlySchedule.length > 0;
        const interestSavedVsHighest =
          highestInterest && isValid
            ? Math.max(
                0,
                highestInterest.calc.totalInterestPayable - item.calc.totalInterestPayable
              )
            : 0;
        const totalSavedVsHighest =
          highestInterest && isValid
            ? Math.max(
                0,
                highestInterest.calc.totalRepayment - item.calc.totalRepayment
              )
            : 0;
        const monthsSavedVsHighest =
          highestInterest && isValid
            ? Math.max(
                0,
                highestInterest.calc.actualTenureMonths - item.calc.actualTenureMonths
              )
            : 0;
        return {
          ...item,
          isValid,
          interestSavedVsHighest,
          totalSavedVsHighest,
          monthsSavedVsHighest,
        };
      }),
      validCount: valid.length,
      lowestInterest,
      highestInterest,
      fastest,
      maxInterestSpread:
        highestInterest && lowestInterest
          ? Math.max(
              0,
              highestInterest.calc.totalInterestPayable -
                lowestInterest.calc.totalInterestPayable
            )
          : 0,
    };
  }, [scenarios]);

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
    const next = createEmptyLoanScenario(`Loan Scenario ${nextNum}`);
    setScenarios((prev) => [...prev, next]);
    setActiveId(next.id);
    setShowScenariosComparison(false);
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

  const handleDeleteScenarioById = (id: string) => {
    if (scenarios.length <= 1) return;
    const remaining = scenarios.filter((s) => s.id !== id);
    setScenarios(remaining);
    if (activeId === id) {
      setActiveId(remaining[0].id);
    }
  };

  const handleDuplicateScenarioById = (id: string) => {
    const src = scenarios.find((s) => s.id === id);
    if (!src) return;
    const now = new Date().toISOString();
    const copy: LoanScenario = {
      ...structuredClone(src),
      id: createId('loan'),
      name: `${src.name} (Copy)`,
      extraPayments: src.extraPayments.map((e) => ({
        ...e,
        id: createId('prepay'),
      })),
      createdAt: now,
      updatedAt: now,
    };
    setScenarios((prev) => [...prev, copy]);
    setActiveId(copy.id);
  };

  const handleDeleteScenario = () => handleDeleteScenarioById(activeScenario.id);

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

      {/* Scenario Switcher (hidden while viewing scenarios side-by-side) */}
      {!showScenariosComparison && (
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
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => setShowScenariosComparison(true)}
            >
              <Scale className="h-3.5 w-3.5" aria-hidden="true" />
              View Scenarios ({scenarios.length})
            </Button>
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
      )}

      {/* Saved Scenarios Side-by-Side Comparison View (standalone, no editing fields shown) */}
      {showScenariosComparison && (
        <Card className="border-[#5564e8]/30 bg-indigo-50/20">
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
                <Button type="button" size="sm" onClick={handleCreateScenario}>
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  New Scenario
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowScenariosComparison(false)}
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
                const isActive = scenario.id === activeScenario.id;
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
                      isActive ? 'ring-2 ring-[#5564e8]/45 border-[#5564e8]' : ''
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
                            <div className="rounded-xl bg-indigo-50/70 border border-indigo-200/80 p-3 text-[11px] space-y-1.5 text-[var(--text-primary)]">
                              <div className="font-semibold text-[#5564e8]">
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
                                <span className="font-bold text-[#5564e8]">
                                  {fmt(calc.totalExtraPayments)} paid extra
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 tabular-nums text-emerald-700 font-semibold">
                                <span>3. Saved by Prepay:</span>
                                <span>
                                  {formatDurationYearsMonths(calc.monthsSaved)} ({calc.monthsSaved}m) · {fmt(calc.interestSaved)} interest
                                </span>
                              </div>
                              <div className="flex items-center justify-between gap-2 tabular-nums pt-1 border-t border-indigo-200/60 font-bold">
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
                          setActiveId(scenario.id);
                          setShowScenariosComparison(false);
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
                          onClick={() => handleDuplicateScenarioById(scenario.id)}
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
                            onClick={() => handleDeleteScenarioById(scenario.id)}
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
                        <td key={scenario.id} className="px-3.5 py-2 tabular-nums font-semibold text-[#5564e8]">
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
      )}

      {/* Calculator Editing Sections (hidden when viewing scenarios side-by-side) */}
      {!showScenariosComparison && (
      <>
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
                blankZero
                value={activeScenario.loanAmount}
                onValueChange={(val) =>
                  updateActiveScenario((prev) => ({ ...prev, loanAmount: val }))
                }
                placeholder="Enter loan amount"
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

          {/* Property Value, Registration & Year-End Growth Tracker */}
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
                    updateActiveScenario((prev) => ({ ...prev, totalPropertyValue: val }))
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
                    updateActiveScenario((prev) => ({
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
                    updateActiveScenario((prev) => ({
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
                  <span className="text-sm font-bold tabular-nums text-[#5564e8]">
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
                Schedule one-time, monthly, quarterly, half-yearly, or yearly principal prepayments (ideal for bonuses &amp; variable pay).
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
                              : item.type === 'recurring_quarterly'
                              ? 'Quarterly (Every 3m)'
                              : item.type === 'recurring_half_yearly'
                              ? 'Half-Yearly (Every 6m)'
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

      {/* 3B. Home Loan Income Tax Calculator (Salary-First Yearly Tax View) */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Landmark className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                Yearly Income Tax Calculator (Based on Your Salary &amp; Home Loan)
              </CardTitle>
              <CardDescription className="text-xs">
                Enter your annual or monthly salary to see exactly how much tax you pay each year before and after this home loan.
              </CardDescription>
            </div>
            <div className="inline-flex rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-0.5">
              <button
                type="button"
                onClick={() => updateTaxCfg({ taxMethod: 'official_slabs' })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  (activeTaxCfg.taxMethod ?? 'official_slabs') === 'official_slabs'
                    ? 'bg-[#5564e8] text-white shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                By Salary (India Slabs)
              </button>
              <button
                type="button"
                onClick={() => updateTaxCfg({ taxMethod: 'flat_rate' })}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                  activeTaxCfg.taxMethod === 'flat_rate'
                    ? 'bg-[#5564e8] text-white shadow-xs'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Flat Slab %
              </button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Step 1: Salary & Loan Profile Card */}
          <fieldset className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Step 1 · Your Salary &amp; Loan Profile
              </legend>
              <span className="text-[11px] text-[var(--text-muted)]">
                Determines your exact tax slab, Standard Deduction, and co-borrower cap multiplier.
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-start">
              {(activeTaxCfg.taxMethod ?? 'official_slabs') === 'official_slabs' ? (
                <>
                  <div className="space-y-1">
                    <Label htmlFor="tax-salary" className="text-xs font-semibold block">
                      Annual Gross Salary ({currency})
                    </Label>
                    <p id="hint-tax-salary" className="text-[11px] leading-snug text-[var(--text-muted)]">
                      Fixed cash + bonus from offer card (exclude Employer PF &amp; Gratuity).
                    </p>
                    <NumericTextInput
                      id="tax-salary"
                      aria-describedby="hint-tax-salary"
                      blankZero
                      value={activeTaxCfg.annualGrossSalary ?? 0}
                      onValueChange={(val) => updateTaxCfg({ annualGrossSalary: val })}
                      placeholder="e.g. 1800000"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tax-monthly-salary" className="text-xs font-semibold block">
                      Or Monthly Gross Pay ({currency} × 12)
                    </Label>
                    <p id="hint-tax-monthly-salary" className="text-[11px] leading-snug text-[var(--text-muted)]">
                      Shortcut: enter monthly gross pay to auto-calculate annual salary.
                    </p>
                    <NumericTextInput
                      id="tax-monthly-salary"
                      aria-describedby="hint-tax-monthly-salary"
                      blankZero
                      value={
                        (activeTaxCfg.annualGrossSalary ?? 0) > 0
                          ? Math.round((activeTaxCfg.annualGrossSalary ?? 0) / 12)
                          : 0
                      }
                      onValueChange={(monthly) =>
                        updateTaxCfg({ annualGrossSalary: Math.round(monthly * 12) })
                      }
                      placeholder="e.g. 150000"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tax-fy" className="text-xs font-semibold block">
                      Financial Year
                    </Label>
                    <p id="hint-tax-fy" className="text-[11px] leading-snug text-[var(--text-muted)]">
                      Select assessment period; FY 25–27 offers ₹12L New Regime tax-free rebate.
                    </p>
                    <Select
                      id="tax-fy"
                      aria-describedby="hint-tax-fy"
                      value={activeTaxCfg.financialYear ?? 'FY_2025_26'}
                      onChange={(e) =>
                        updateTaxCfg({
                          financialYear: e.target.value as LoanTaxBenefitConfig['financialYear'],
                        })
                      }
                    >
                      <option value="FY_2024_25">{TAX_RULE_PRESETS.FY_2024_25.label}</option>
                      <option value="FY_2025_26">{TAX_RULE_PRESETS.FY_2025_26.label}</option>
                      <option value="FY_2026_27">{TAX_RULE_PRESETS.FY_2026_27.label}</option>
                    </Select>
                  </div>
                </>
              ) : (
                <div className="space-y-1">
                  <Label htmlFor="tax-slab-pct" className="text-xs font-semibold block">
                    Your Tax Slab % (incl. 4% Cess)
                  </Label>
                  <p id="hint-tax-slab" className="text-[11px] leading-snug text-[var(--text-muted)]">
                    Effective marginal tax rate applied to deductions (e.g. 31.2% = 30% + 4% cess).
                  </p>
                  <NumericTextInput
                    id="tax-slab-pct"
                    aria-describedby="hint-tax-slab"
                    max={60}
                    value={activeTaxCfg.marginalTaxSlabPercent}
                    onValueChange={(val) => updateTaxCfg({ marginalTaxSlabPercent: val })}
                    placeholder="e.g. 31.2"
                  />
                </div>
              )}

              <div className="space-y-1">
                <Label className="text-xs font-semibold block">Loan Ownership (Sec 26)</Label>
                <p id="hint-tax-applicants" className="text-[11px] leading-snug text-[var(--text-muted)]">
                  Joint co-owners paying EMI double Old-Regime 80C &amp; 24(b) caps (2×).
                </p>
                <div
                  role="group"
                  aria-describedby="hint-tax-applicants"
                  aria-label="Loan Ownership"
                  className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-1 min-h-11"
                >
                  {(
                    [
                      [1, 'Single (1×)'],
                      [2, 'Joint (2×)'],
                    ] as const
                  ).map(([cnt, label]) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => updateTaxCfg({ coBorrowersCount: cnt })}
                      aria-pressed={activeTaxCfg.coBorrowersCount === cnt}
                      className={`rounded-lg px-2 text-xs font-semibold transition-all cursor-pointer ${
                        activeTaxCfg.coBorrowersCount === cnt
                          ? 'bg-[#5564e8] text-white shadow-xs'
                          : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </fieldset>

          {/* Step 2: Side-by-Side Regime Comparison & Deduction Segments Cards */}
          {(activeTaxCfg.taxMethod ?? 'official_slabs') === 'official_slabs' && (() => {
            const yr1RowPreview =
              taxSummary.yearlyRows.find((r) => !r.isPreConstructionYear) ??
              taxSummary.yearlyRows[0];
            const activeRuleSet =
              TAX_RULE_PRESETS[activeTaxCfg.financialYear ?? 'FY_2025_26'];
            const annualRent = Math.max(0, activeTaxCfg.annualRentPaid ?? 0);
            const annualBasic = Math.max(0, activeTaxCfg.annualBasicSalary ?? 0);
            const annualHra = Math.max(0, activeTaxCfg.annualHraReceived ?? 0);
            const isMetro = activeTaxCfg.hraMetroCity !== false;
            const metroCap = Math.round(annualBasic * (isMetro ? 0.5 : 0.4));
            const rentExcess = Math.round(Math.max(0, annualRent - annualBasic * 0.1));
            const annualHraExempt = calculateAnnualHraExemption(activeTaxCfg);
            const gross = Math.max(0, Number(activeTaxCfg.annualGrossSalary ?? 0));
            const empNpsBasicBase = annualBasic > 0 ? annualBasic : Math.round(gross * 0.5);
            const oldTotalSeg =
              activeRuleSet.oldRegime.standardDeductionSalaried +
              (yr1RowPreview?.eligible24bDeduction ?? 0) +
              (yr1RowPreview?.eligible80cDeduction ?? 0) +
              Math.max(0, activeTaxCfg.other80CDeductionsClaimed ?? 0) +
              annualHraExempt +
              Math.max(0, activeTaxCfg.extraOldRegimeDeductions ?? 0) +
              Math.max(0, activeTaxCfg.employerNps80ccd2 ?? 0);
            const newTotalSeg =
              activeRuleSet.newRegime.standardDeductionSalaried +
              Math.max(0, activeTaxCfg.employerNps80ccd2 ?? 0) +
              (activeTaxCfg.occupancyType === 'let_out'
                ? yr1RowPreview?.eligible24bDeduction ?? 0
                : 0);

            return (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                      Step 2 · What Applies in Old vs. New Regime? (Add Your Segments)
                    </h4>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Each card shows why a segment exists and whether it lowers tax under that regime.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
                  {/* LEFT CARD: OLD TAX REGIME SEGMENTS */}
                  <div className="rounded-2xl border border-emerald-500/30 bg-[var(--surface-card)] p-4 flex flex-col justify-between space-y-3.5 shadow-2xs">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                        <div>
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-800">
                            <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                            Old Tax Regime · Claimable Segments
                          </span>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            Higher base slab rates, but rewards you with multiple tax-saving deductions:
                          </p>
                        </div>
                        <Badge variant="success">Std. Ded {fmt(activeRuleSet.oldRegime.standardDeductionSalaried)}</Badge>
                      </div>

                      {/* Segment 1: Auto-Linked Home Loan */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            1. Home Loan Interest (24b) &amp; Principal (80C)
                          </span>
                          <span className="text-xs font-bold tabular-nums text-[#5564e8]">
                            {fmt((yr1RowPreview?.eligible24bDeduction ?? 0) + (yr1RowPreview?.eligible80cDeduction ?? 0))} / yr
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Auto-calculated from your loan: Interest cuts tax up to ₹2L/yr (₹4L Joint; full if Let-Out). Principal + stamp duty share the ₹1.5L/yr (₹3L Joint) 80C pool.
                        </p>
                        <div className="flex flex-wrap gap-3 text-[11px] text-[var(--text-secondary)] tabular-nums">
                          <span>Sec 24(b) Yr 1: <strong>{fmt(yr1RowPreview?.eligible24bDeduction ?? 0)}</strong></span>
                          <span>Sec 80C Loan Room Yr 1: <strong>{fmt(yr1RowPreview?.eligible80cDeduction ?? 0)}</strong></span>
                        </div>
                      </div>

                      {/* Segment 2: Other 80C (PF/PPF/LIC/ELSS) */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label htmlFor="tax-other-80c" className="text-xs font-semibold">
                            2. Other Sec 80C Investments (Employee PF, PPF, LIC, ELSS)
                          </Label>
                          <span className="text-[11px] text-[var(--text-muted)]">
                            Cap: {fmt(activeTaxCfg.section80CLimitPerBorrower * activeTaxCfg.coBorrowersCount)} total
                          </span>
                        </div>
                        <p id="hint-tax-other-80c" className="text-[11px] text-[var(--text-muted)]">
                          Why we ask: Your monthly PF (e.g. from payslip) shares the same 80C cap as Home Loan Principal—entering it prevents double-counting.
                        </p>
                        <NumericTextInput
                          id="tax-other-80c"
                          aria-describedby="hint-tax-other-80c"
                          blankZero
                          value={activeTaxCfg.other80CDeductionsClaimed}
                          onValueChange={(val) => updateTaxCfg({ other80CDeductionsClaimed: val })}
                          placeholder="e.g. Annual Employee PF (74044)"
                        />
                      </div>

                      {/* Segment 3: HRA Exemption */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <span className="text-xs font-semibold text-[var(--text-primary)] block">
                              3. House Rent Allowance (HRA · Sec 10(13A))
                            </span>
                            <span className="text-[11px] text-[var(--text-muted)] block">
                              Staying on rent while paying EMI or awaiting handover? Claim both HRA &amp; Loan.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              const next = !activeTaxCfg.claimingHra;
                              if (next) {
                                const hasBasic = (activeTaxCfg.annualBasicSalary ?? 0) > 0;
                                const hasHra = (activeTaxCfg.annualHraReceived ?? 0) > 0;
                                updateTaxCfg({
                                  claimingHra: true,
                                  annualBasicSalary: hasBasic
                                    ? activeTaxCfg.annualBasicSalary
                                    : Math.round(gross * 0.5),
                                  annualHraReceived: hasHra
                                    ? activeTaxCfg.annualHraReceived
                                    : Math.round(gross * 0.5 * (isMetro ? 0.5 : 0.4)),
                                });
                              } else {
                                updateTaxCfg({ claimingHra: false });
                              }
                            }}
                            aria-pressed={Boolean(activeTaxCfg.claimingHra)}
                            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer shrink-0 ${
                              activeTaxCfg.claimingHra
                                ? 'border-emerald-500 bg-emerald-50 text-emerald-800'
                                : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                            }`}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            {activeTaxCfg.claimingHra ? `HRA: ${fmt(annualHraExempt)}/yr` : 'Include Rent / HRA'}
                          </button>
                        </div>

                        {activeTaxCfg.claimingHra && (
                          <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2.5 space-y-2.5">
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 items-start">
                              <div className="space-y-1">
                                <Label htmlFor="tax-monthly-rent" className="text-[11px] font-semibold block">
                                  Monthly Rent Paid ({currency})
                                </Label>
                                <span id="hint-hra-rent" className="block text-[10px] text-[var(--text-muted)]">
                                  Actual rent paid monthly ({fmt(annualRent)}/yr).
                                </span>
                                <NumericTextInput
                                  id="tax-monthly-rent"
                                  aria-describedby="hint-hra-rent"
                                  blankZero
                                  value={annualRent > 0 ? Math.round(annualRent / 12) : 0}
                                  onValueChange={(m) => updateTaxCfg({ annualRentPaid: Math.round(m * 12) })}
                                  placeholder="e.g. 25000"
                                />
                              </div>

                              <div className="space-y-1">
                                <Label htmlFor="tax-monthly-basic" className="text-[11px] font-semibold block">
                                  Monthly Basic ({currency})
                                </Label>
                                <span id="hint-hra-basic" className="block text-[10px] text-[var(--text-muted)]">
                                  From offer/payslip; caps HRA at 40%/50% ({fmt(annualBasic)}/yr).
                                </span>
                                <NumericTextInput
                                  id="tax-monthly-basic"
                                  aria-describedby="hint-hra-basic"
                                  blankZero
                                  value={annualBasic > 0 ? Math.round(annualBasic / 12) : 0}
                                  onValueChange={(m) =>
                                    updateTaxCfg({ annualBasicSalary: Math.round(m * 12) })
                                  }
                                  placeholder="e.g. 51419"
                                />
                              </div>

                              <div className="space-y-1">
                                <Label htmlFor="tax-monthly-hra" className="text-[11px] font-semibold block">
                                  Monthly HRA Received ({currency})
                                </Label>
                                <span id="hint-hra-recd" className="block text-[10px] text-[var(--text-muted)]">
                                  HRA allowance on payslip ({fmt(annualHra)}/yr).
                                </span>
                                <NumericTextInput
                                  id="tax-monthly-hra"
                                  aria-describedby="hint-hra-recd"
                                  blankZero
                                  value={annualHra > 0 ? Math.round(annualHra / 12) : 0}
                                  onValueChange={(m) =>
                                    updateTaxCfg({ annualHraReceived: Math.round(m * 12) })
                                  }
                                  placeholder="e.g. 45925"
                                />
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-start">
                              <div className="space-y-1">
                                <Label className="text-[11px] font-semibold block">Rental City (Rule 2A)</Label>
                                <span className="block text-[10px] text-[var(--text-muted)]">
                                  50%: Mum/Del/Kol/Che · 40%: Hyd/Blr/Pune &amp; others.
                                </span>
                                <div className="grid grid-cols-2 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1 min-h-11">
                                  {[
                                    [true, 'Metro 50%'],
                                    [false, 'Other 40%'],
                                  ].map(([metroFlag, label]) => (
                                    <button
                                      key={String(metroFlag)}
                                      type="button"
                                      onClick={() => updateTaxCfg({ hraMetroCity: Boolean(metroFlag) })}
                                      aria-pressed={isMetro === Boolean(metroFlag)}
                                      className={`rounded-lg px-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
                                        isMetro === Boolean(metroFlag)
                                          ? 'bg-[#5564e8] text-white shadow-xs'
                                          : 'text-[var(--text-secondary)]'
                                      }`}
                                    >
                                      {label}
                                    </button>
                                  ))}
                                </div>
                              </div>

                              <div className="space-y-1">
                                <Label htmlFor="tax-hra-years" className="text-[11px] font-semibold block">
                                  Claim HRA For (Duration)
                                </Label>
                                <span className="block text-[10px] text-[var(--text-muted)]">
                                  Pick &ldquo;N Yrs&rdquo; if only renting before handover.
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <Select
                                    id="tax-hra-years"
                                    className="flex-1 min-w-0 h-11 min-h-11 py-0 text-xs whitespace-nowrap"
                                    value={(activeTaxCfg.hraApplicableYears ?? 0) > 0 ? 'limited' : 'all'}
                                    onChange={(e) =>
                                      updateTaxCfg({
                                        hraApplicableYears: e.target.value === 'limited' ? 5 : 0,
                                      })
                                    }
                                  >
                                    <option value="all">All Yrs</option>
                                    <option value="limited">N Yrs</option>
                                  </Select>
                                  {(activeTaxCfg.hraApplicableYears ?? 0) > 0 && (
                                    <NumericTextInput
                                      id="tax-hra-years-count"
                                      integer
                                      min={1}
                                      max={40}
                                      className="w-14 shrink-0 min-h-11 px-1.5 text-xs text-center"
                                      value={activeTaxCfg.hraApplicableYears ?? 5}
                                      onValueChange={(v) =>
                                        updateTaxCfg({ hraApplicableYears: Math.max(1, v) })
                                      }
                                    />
                                  )}
                                </div>
                              </div>
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)]">
                              <span className="tabular-nums">
                                Rule 2A Exempt = Min(HRA {fmt(annualHra)} · Rent−10% Basic {fmt(rentExcess)} ·{' '}
                                {isMetro ? '50%' : '40%'} Basic {fmt(metroCap)}) ={' '}
                                <strong className="text-emerald-700">{fmt(annualHraExempt)}/yr</strong>
                              </span>
                              {gross > 0 && (annualBasic === 0 || annualHra === 0) && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    updateTaxCfg({
                                      annualBasicSalary: Math.round(gross * 0.5),
                                      annualHraReceived: Math.round(gross * 0.5 * (isMetro ? 0.5 : 0.4)),
                                    })
                                  }
                                  className="text-[11px] font-semibold text-[#5564e8] hover:underline cursor-pointer"
                                >
                                  Auto-fill 50% Basic &amp; HRA
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Segment 4: Health Insurance (80D) + Personal NPS + LTA/80E */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label htmlFor="tax-extra-old-ded" className="text-xs font-semibold">
                            4. Health Insurance (80D), NPS (80CCD(1B)) &amp; Other Old Segments
                          </Label>
                          <span className="text-xs font-bold tabular-nums text-emerald-700">
                            {fmt(activeTaxCfg.extraOldRegimeDeductions ?? 0)} / yr
                          </span>
                        </div>
                        <p id="hint-tax-extra-old" className="text-[11px] text-[var(--text-muted)]">
                          Why it helps: Gives EXTRA deductions on top of Home Loan 80C &amp; 24(b). Includes Medical Insurance (80D), Extra NPS (₹50k), Education Loan Interest (80E), LTA &amp; Donations (80G).
                        </p>
                        <NumericTextInput
                          id="tax-extra-old-ded"
                          aria-describedby="hint-tax-extra-old"
                          blankZero
                          value={activeTaxCfg.extraOldRegimeDeductions ?? 0}
                          onValueChange={(val) =>
                            updateTaxCfg({ extraOldRegimeDeductions: Math.max(0, val) })
                          }
                          placeholder="e.g. 75000 (80D) or 125000 (80D + NPS)"
                        />
                        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                          <button
                            type="button"
                            onClick={() =>
                              updateTaxCfg({
                                extraOldRegimeDeductions:
                                  (activeTaxCfg.extraOldRegimeDeductions ?? 0) + 25000,
                              })
                            }
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#5564e8] hover:border-[#5564e8] cursor-pointer"
                          >
                            +₹25k Self 80D
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTaxCfg({
                                extraOldRegimeDeductions:
                                  (activeTaxCfg.extraOldRegimeDeductions ?? 0) + 50000,
                              })
                            }
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#5564e8] hover:border-[#5564e8] cursor-pointer"
                          >
                            +₹50k Sr. Parents 80D
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateTaxCfg({
                                extraOldRegimeDeductions:
                                  (activeTaxCfg.extraOldRegimeDeductions ?? 0) + 50000,
                              })
                            }
                            className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#5564e8] hover:border-[#5564e8] cursor-pointer"
                          >
                            +₹50k NPS 80CCD(1B)
                          </button>
                          {(activeTaxCfg.extraOldRegimeDeductions ?? 0) > 0 && (
                            <button
                              type="button"
                              onClick={() => updateTaxCfg({ extraOldRegimeDeductions: 0 })}
                              className="text-[var(--text-muted)] hover:text-[var(--status-danger)] font-medium ml-1 cursor-pointer"
                            >
                              Clear
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl bg-emerald-50/75 border border-emerald-200 px-3 py-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-emerald-900">
                        Total Old Regime Tax Cuts (Yr 1):
                      </span>
                      <span className="font-extrabold tabular-nums text-emerald-800">
                        {fmt(oldTotalSeg)} / yr
                      </span>
                    </div>
                  </div>

                  {/* RIGHT CARD: NEW TAX REGIME FACTORS & EXCLUSIONS */}
                  <div className="rounded-2xl border border-[#5564e8]/30 bg-[var(--surface-card)] p-4 flex flex-col justify-between space-y-3.5 shadow-2xs">
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                        <div>
                          <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[#5564e8]">
                            <Landmark className="h-4 w-4" aria-hidden="true" />
                            New Tax Regime (Default) · Eligible Factors
                          </span>
                          <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                            Lower tax slabs &amp; 87A tax-free up to ₹12L (FY 25–27), but restricts deductions to:
                          </p>
                        </div>
                        <Badge variant="primary">
                          Std. Ded {fmt(activeRuleSet.newRegime.standardDeductionSalaried)}
                        </Badge>
                      </div>

                      {/* Factor 1: Higher Standard Deduction */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            1. Salaried Standard Deduction (Automatic)
                          </span>
                          <span className="text-xs font-bold tabular-nums text-[#5564e8]">
                            {fmt(activeRuleSet.newRegime.standardDeductionSalaried)} / yr
                          </span>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Applied automatically by your employer—₹25,000 higher than Old Regime&apos;s ₹50,000 (FY 2024–27).
                        </p>
                      </div>

                      {/* Factor 2: Corporate Employer NPS (80CCD(2)) */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <Label htmlFor="tax-employer-nps" className="text-xs font-semibold">
                            2. Employer Corporate NPS (Sec 80CCD(2))
                          </Label>
                          <span className="text-[11px] font-semibold text-emerald-700">
                            Allowed in BOTH Regimes
                          </span>
                        </div>
                        <p id="hint-tax-emp-nps" className="text-[11px] text-[var(--text-muted)]">
                          Why we ask: Only salary restructuring perk allowed in New Regime (up to 14% of Basic in New vs 10% in Old). Cuts taxable pay directly via HR payroll.
                        </p>
                        <NumericTextInput
                          id="tax-employer-nps"
                          aria-describedby="hint-tax-emp-nps"
                          blankZero
                          value={activeTaxCfg.employerNps80ccd2 ?? 0}
                          onValueChange={(val) =>
                            updateTaxCfg({ employerNps80ccd2: Math.max(0, val) })
                          }
                          placeholder="e.g. 61703 (10% Basic) or 86384 (14% Basic)"
                        />
                        {empNpsBasicBase > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                            <button
                              type="button"
                              onClick={() =>
                                updateTaxCfg({ employerNps80ccd2: Math.round(empNpsBasicBase * 0.1) })
                              }
                              className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#5564e8] hover:border-[#5564e8] cursor-pointer"
                            >
                              10% Basic ({fmt(empNpsBasicBase * 0.1)})
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                updateTaxCfg({ employerNps80ccd2: Math.round(empNpsBasicBase * 0.14) })
                              }
                              className="rounded-md border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 font-semibold text-[#5564e8] hover:border-[#5564e8] cursor-pointer"
                            >
                              14% New Cap ({fmt(empNpsBasicBase * 0.14)})
                            </button>
                            {(activeTaxCfg.employerNps80ccd2 ?? 0) > 0 && (
                              <button
                                type="button"
                                onClick={() => updateTaxCfg({ employerNps80ccd2: 0 })}
                                className="text-[var(--text-muted)] hover:text-[var(--status-danger)] font-medium ml-1 cursor-pointer"
                              >
                                Clear
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Factor 3: Let-Out Interest Only */}
                      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[var(--text-primary)]">
                            3. Rented-Out Property Interest (Sec 24b Let-Out)
                          </span>
                          <Badge variant={activeTaxCfg.occupancyType === 'let_out' ? 'success' : 'neutral'}>
                            {activeTaxCfg.occupancyType === 'let_out' ? 'Active (Let-Out)' : 'Not Applicable (Self-Occupied)'}
                          </Badge>
                        </div>
                        <p className="text-[11px] text-[var(--text-muted)]">
                          Home loan interest is ONLY allowed in New Regime if the property is rented out (switchable under Customize Caps below).
                        </p>
                      </div>

                      {/* Factor 4: Blocked Deductions Differentiator List */}
                      <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--surface-elevated)]/35 p-3 space-y-1.5">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] block">
                          Not Allowed in New Regime (₹0 Benefit):
                        </span>
                        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1 text-[11px] text-[var(--text-muted)]">
                          {[
                            'HRA Rent Exemption (Sec 10(13A))',
                            'Home Loan Principal & Stamp Duty (80C)',
                            'Self-Occupied Home Interest (24b)',
                            'Employee PF / PPF / LIC / ELSS (80C)',
                            'Medical Insurance (Sec 80D)',
                            'Personal NPS (80CCD(1B)) & LTA / 80E',
                          ].map((item) => (
                            <li key={item} className="flex items-center gap-1.5">
                              <X className="h-3 w-3 shrink-0 text-[var(--status-danger)]" aria-hidden="true" />
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="rounded-xl bg-indigo-50/75 border border-indigo-200 px-3 py-2 flex items-center justify-between text-xs">
                      <span className="font-semibold text-[#5564e8]">
                        Total New Regime Tax Cuts (Yr 1):
                      </span>
                      <span className="font-extrabold tabular-nums text-[#5564e8]">
                        {fmt(newTotalSeg)} / yr
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Step 2: Plain-English "How Much Tax Will I Pay This Year?" 3-Card Answer */}
          {(activeTaxCfg.taxMethod ?? 'official_slabs') === 'official_slabs' ? (
            (activeTaxCfg.annualGrossSalary ?? 0) <= 0 ? (
              <div className="rounded-2xl border border-dashed border-[var(--border-strong)] p-5 text-center text-xs sm:text-sm text-[var(--text-muted)]">
                Enter your <strong>Annual Gross Salary</strong> or <strong>Monthly Pay</strong> above to calculate your exact yearly &amp; monthly tax payable with and without this home loan.
              </div>
            ) : (
              (() => {
                const yr1Row =
                  taxSummary.yearlyRows.find((r) => !r.isPreConstructionYear) ??
                  taxSummary.yearlyRows[0];
                const yr1SavedOld = yr1Row?.estimatedTaxSaved ?? 0;
                const oldWins = taxSummary.recommendedRegimeForYear1 === 'old_with_loan';
                const bestYearlyTax = oldWins
                  ? taxSummary.year1OldRegimeTaxWithLoan
                  : taxSummary.year1NewRegimeTax;

                return (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 text-xs">
                    {/* Card 1: Yearly Tax Without Home Loan */}
                    <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-4 space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                        1. Tax Without Home Loan (1 Yr)
                      </span>
                      <div>
                        <div className="text-lg font-extrabold tabular-nums text-[var(--text-primary)]">
                          {fmt(taxSummary.year1NewRegimeTax)} / yr
                        </div>
                        <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                          New Regime ({fmt(taxSummary.year1NewRegimeTax / 12)}/mo TDS)
                        </span>
                      </div>
                      <div className="pt-1.5 border-t border-[var(--border-subtle)] text-[11px] text-[var(--text-secondary)] tabular-nums">
                        Old Regime (No Loan{taxSummary.year1HraExemption > 0 ? ', incl. HRA' : ''}):{' '}
                        <strong>{fmt(taxSummary.year1OldRegimeTaxWithoutLoan)}/yr</strong>
                      </div>
                    </div>

                    {/* Card 2: Yearly Tax With Home Loan (Old Regime) */}
                    <div className="rounded-2xl border border-[#5564e8]/30 bg-indigo-50/40 p-4 space-y-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[#5564e8]">
                        2. Tax With Home Loan (Old Regime)
                      </span>
                      <div>
                        <div className="text-lg font-extrabold tabular-nums text-[#5564e8]">
                          {fmt(taxSummary.year1OldRegimeTaxWithLoan)} / yr
                        </div>
                        <span className="text-[11px] text-[var(--text-secondary)] tabular-nums">
                          {fmt(taxSummary.year1OldRegimeTaxWithLoan / 12)}/mo TDS · Loan cuts Old tax by{' '}
                          <strong className="text-emerald-700">{fmt(yr1SavedOld)}/yr</strong>
                        </span>
                      </div>
                      {yr1Row && (
                        <div className="pt-1.5 border-t border-indigo-200/70 text-[11px] text-[var(--text-secondary)] tabular-nums">
                          Claimed Year 1: 80C <strong>{fmt(yr1Row.eligible80cDeduction)}</strong> + 24(b){' '}
                          <strong>{fmt(yr1Row.eligible24bDeduction)}</strong>
                          {taxSummary.year1HraExemption > 0 && (
                            <>
                              {' '}+ HRA <strong>{fmt(taxSummary.year1HraExemption)}</strong>
                            </>
                          )}
                          {(activeTaxCfg.extraOldRegimeDeductions ?? 0) > 0 && (
                            <>
                              {' '}+ 80D/NPS <strong>{fmt(activeTaxCfg.extraOldRegimeDeductions ?? 0)}</strong>
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Card 3: Verdict — Which Regime Suits You Best */}
                    <div
                      className={`rounded-2xl border p-4 space-y-2 ${
                        oldWins
                          ? 'border-emerald-300 bg-emerald-50/75'
                          : 'border-amber-300 bg-amber-50/70'
                      }`}
                    >
                      <span
                        className={`text-[11px] font-semibold uppercase tracking-wider ${
                          oldWins ? 'text-emerald-700' : 'text-amber-800'
                        }`}
                      >
                        3. Best Choice for Your Income &amp; Loan
                      </span>
                      <div>
                        <div
                          className={`text-base font-extrabold ${
                            oldWins ? 'text-emerald-800' : 'text-amber-900'
                          }`}
                        >
                          {oldWins ? 'Old Regime Suits You Better' : 'New Regime Suits You Better'}
                        </div>
                        <div className="text-sm font-bold tabular-nums text-[var(--text-primary)] mt-0.5">
                          You Pay: {fmt(bestYearlyTax)} / yr ({fmt(bestYearlyTax / 12)}/mo)
                        </div>
                      </div>
                      <div
                        className={`pt-1.5 border-t text-[11px] font-semibold tabular-nums ${
                          oldWins
                            ? 'border-emerald-200 text-emerald-700'
                            : 'border-amber-200 text-amber-800'
                        }`}
                      >
                        {oldWins
                          ? `Saves ${fmt(taxSummary.year1NetSavingsVsNewRegime)}/yr vs New Regime`
                          : `New Regime saves ${fmt(
                              Math.abs(taxSummary.year1NetSavingsVsNewRegime)
                            )}/yr vs Old + Loan`}
                      </div>
                    </div>

                    {/* Multi-Year Regime Switch Insight */}
                    {taxSummary.yearlyRows.length > 1 && (
                      <div className="md:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3.5 py-2.5 text-xs flex flex-wrap items-center justify-between gap-2">
                        <span>
                          <strong>Across All {taxSummary.yearlyRows.length} Loan Years:</strong>{' '}
                          {taxSummary.yearsWhereOldWins > 0 && taxSummary.yearsWhereNewWins > 0 ? (
                            <>
                              <strong>Old Regime + Home Loan</strong> is cheaper in{' '}
                              <strong className="text-[#5564e8]">{taxSummary.yearsWhereOldWins} yrs</strong> (early high-interest years), and{' '}
                              <strong>New Regime</strong> is cheaper in{' '}
                              <strong className="text-emerald-700">{taxSummary.yearsWhereNewWins} yrs</strong> as interest tapers.
                            </>
                          ) : taxSummary.yearsWhereOldWins > 0 ? (
                            <>
                              <strong>Old Regime + Home Loan</strong> stays lower in all{' '}
                              <strong>{taxSummary.yearsWhereOldWins} years</strong>.
                            </>
                          ) : (
                            <>
                              <strong>New Regime</strong> stays lower in all{' '}
                              <strong>{taxSummary.yearsWhereNewWins} years</strong> for this salary &amp; loan.
                            </>
                          )}
                        </span>
                        <span className="tabular-nums text-[11px] text-[var(--text-secondary)]">
                          Full Tenure Total Tax: Old {fmt(taxSummary.fullLoanOldTotalTax)} vs New{' '}
                          {fmt(taxSummary.fullLoanNewTotalTax)}
                        </span>
                      </div>
                    )}
                  </div>
                );
              })()
            )
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-3.5">
                <span className="block text-[11px] text-[var(--text-muted)]">
                  Year 1 Deduction Eligible
                </span>
                <span className="mt-0.5 block text-base font-bold tabular-nums text-[var(--text-primary)]">
                  {fmt(
                    (taxSummary.yearlyRows.find((r) => !r.isPreConstructionYear) ?? taxSummary.yearlyRows[0])
                      ?.totalDeductionClaimed ?? 0
                  )}
                </span>
              </div>
              <div className="rounded-2xl bg-emerald-50/70 border border-emerald-200 p-3.5">
                <span className="block text-[11px] font-medium text-emerald-700">
                  Est. Tax Saved (Year 1 / Full Loan)
                </span>
                <span className="mt-0.5 block text-base font-extrabold tabular-nums text-emerald-700">
                  {fmt(
                    (taxSummary.yearlyRows.find((r) => !r.isPreConstructionYear) ?? taxSummary.yearlyRows[0])
                      ?.estimatedTaxSaved ?? 0
                  )}
                  <span className="text-[11px] font-semibold"> / yr</span>
                </span>
                <span className="block text-[10px] text-emerald-700">
                  Full Tenure: {fmt(taxSummary.totalEstimatedTaxSaved)} saved
                </span>
              </div>
              <div className="rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-3.5">
                <span className="block text-[11px] text-[var(--text-muted)]">
                  Net Interest After Tax
                </span>
                <span className="mt-0.5 block text-base font-bold tabular-nums text-[var(--text-primary)]">
                  {fmt(taxSummary.netInterestAfterTaxSaved)}
                </span>
              </div>
            </div>
          )}

          {/* Action / Toggle Strip for Advanced Rules, Year-by-Year Schedule & Official Slabs */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowTaxYearlyTable((v) => !v)}
                aria-expanded={showTaxYearlyTable}
              >
                {showTaxYearlyTable ? (
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                ) : (
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                {showTaxYearlyTable ? 'Hide' : 'View'} Year-by-Year Tax Schedule ({taxSummary.yearlyRows.length} yrs)
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowAdvancedTaxRules((v) => !v)}
                aria-expanded={showAdvancedTaxRules}
              >
                {showAdvancedTaxRules ? 'Hide' : 'Customize'} Caps &amp; Construction Rules
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowSlabReference((v) => !v)}
                aria-expanded={showSlabReference}
              >
                {showSlabReference ? 'Hide' : 'View'} Official Tax Slabs
              </Button>
            </div>
            <span className="text-[11px] text-[var(--text-muted)]">
              Full-tenure Old Regime tax benefit: <strong>{fmt(taxSummary.totalEstimatedTaxSaved)}</strong> · Net Interest: <strong>{fmt(taxSummary.netInterestAfterTaxSaved)}</strong>
            </span>
          </div>

          {showAdvancedTaxRules && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 p-3.5 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="space-y-1">
                  <Label htmlFor="tax-occupancy" className="text-xs">Property Occupancy</Label>
                  <Select
                    id="tax-occupancy"
                    value={activeTaxCfg.occupancyType}
                    onChange={(e) =>
                      updateTaxCfg({
                        occupancyType: e.target.value as LoanTaxBenefitConfig['occupancyType'],
                      })
                    }
                  >
                    <option value="self_occupied">Self-Occupied</option>
                    <option value="let_out">Let-Out (Rented Out)</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tax-age" className="text-xs">
                    Age Category
                  </Label>
                  <Select
                    id="tax-age"
                    value={activeTaxCfg.ageBracket ?? 'below_60'}
                    onChange={(e) =>
                      updateTaxCfg({
                        ageBracket: e.target.value as LoanTaxBenefitConfig['ageBracket'],
                      })
                    }
                  >
                    <option value="below_60">Below 60 Years</option>
                    <option value="60_80">Senior (60–80 yrs)</option>
                    <option value="above_80">Super Senior (80+)</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tax-80c-cap" className="text-xs">
                    Sec 80C Limit / Borrower
                  </Label>
                  <NumericTextInput
                    id="tax-80c-cap"
                    value={activeTaxCfg.section80CLimitPerBorrower}
                    onValueChange={(val) => updateTaxCfg({ section80CLimitPerBorrower: val })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="tax-24b-cap" className="text-xs">
                    Sec 24(b) Limit / Borrower
                  </Label>
                  <NumericTextInput
                    id="tax-24b-cap"
                    value={activeTaxCfg.section24bLimitPerBorrower}
                    onValueChange={(val) => updateTaxCfg({ section24bLimitPerBorrower: val })}
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() =>
                    updateTaxCfg({
                      includeStampDutyInCompletionYear: !activeTaxCfg.includeStampDutyInCompletionYear,
                    })
                  }
                  aria-pressed={activeTaxCfg.includeStampDutyInCompletionYear}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    activeTaxCfg.includeStampDutyInCompletionYear
                      ? 'border-[#5564e8] bg-indigo-50/70 text-[#5564e8]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Claim Stamp Duty &amp; Reg u/s 80C (Completion Yr)
                </button>

                <button
                  type="button"
                  onClick={() =>
                    updateTaxCfg({
                      underConstructionMode: !activeTaxCfg.underConstructionMode,
                      constructionCompletedYear:
                        !activeTaxCfg.underConstructionMode && activeTaxCfg.constructionCompletedYear < 2
                          ? 2
                          : activeTaxCfg.constructionCompletedYear,
                    })
                  }
                  aria-pressed={activeTaxCfg.underConstructionMode}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                    activeTaxCfg.underConstructionMode
                      ? 'border-[#5564e8] bg-indigo-50/70 text-[#5564e8]'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Under-Construction (1/5th Pre-Construction Interest Rule)
                </button>

                {activeTaxCfg.underConstructionMode && (
                  <div className="flex items-center gap-2">
                    <Label htmlFor="tax-comp-yr" className="text-xs whitespace-nowrap">
                      Possession Year #:
                    </Label>
                    <NumericTextInput
                      id="tax-comp-yr"
                      integer
                      min={1}
                      max={10}
                      className="w-16 min-h-8 py-1 px-2 text-xs"
                      value={activeTaxCfg.constructionCompletedYear}
                      onValueChange={(val) =>
                        updateTaxCfg({ constructionCompletedYear: Math.max(1, val) })
                      }
                    />
                  </div>
                )}
              </div>
            </div>
          )}

          {showSlabReference && (() => {
            const refSet =
              TAX_RULE_PRESETS[activeTaxCfg.financialYear ?? 'FY_2025_26'];
            const renderSlabRows = (
              slabs: Array<{ upTo: number | null; ratePercent: number }>
            ) => {
              let prev = 0;
              return slabs.map((s, idx) => {
                const label =
                  s.upTo === null
                    ? `Above ${fmt(prev)}`
                    : `${fmt(prev)} – ${fmt(s.upTo)}`;
                prev = s.upTo ?? prev;
                return (
                  <tr key={idx}>
                    <td className="py-1.5 px-2.5">{label}</td>
                    <td className="py-1.5 px-2.5 text-right font-semibold tabular-nums">
                      {s.ratePercent === 0 ? 'Nil' : `${s.ratePercent}%`}
                    </td>
                  </tr>
                );
              });
            };
            return (
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <strong className="text-[var(--text-primary)]">
                    {refSet.label} — Official Individual Income Tax Slabs (+4% Cess)
                  </strong>
                  <span className="text-[11px] text-[var(--text-muted)]">
                    New Std Ded: {fmt(refSet.newRegime.standardDeductionSalaried)} (87A up to{' '}
                    {fmt(refSet.newRegime.rebate87ALimit)}) · Old Std Ded:{' '}
                    {fmt(refSet.oldRegime.standardDeductionSalaried)}
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
                    <div className="px-2.5 py-1.5 font-semibold bg-indigo-50/70 text-[#5564e8] border-b border-[var(--border-subtle)]">
                      New Tax Regime (u/s 115BAC Default)
                    </div>
                    <table className="w-full">
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {renderSlabRows(refSet.newRegime.slabs)}
                      </tbody>
                    </table>
                  </div>
                  <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] overflow-hidden">
                    <div className="px-2.5 py-1.5 font-semibold bg-emerald-50/70 text-emerald-700 border-b border-[var(--border-subtle)]">
                      Old Tax Regime (Home Loan Sec 80C + 24(b) Eligible)
                    </div>
                    <table className="w-full">
                      <tbody className="divide-y divide-[var(--border-subtle)]">
                        {renderSlabRows(refSet.oldRegime.slabs)}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            );
          })()}

          {showTaxYearlyTable && taxSummary.yearlyRows.length > 0 && (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)] max-h-80">
              <table className="w-full min-w-[760px] text-xs border-collapse">
                <thead className="sticky top-0 bg-[var(--surface-elevated)] border-b border-[var(--border-subtle)] text-[11px] uppercase text-[var(--text-secondary)]">
                  <tr>
                    <th className="py-2 px-3 text-left">Year</th>
                    <th className="py-2 px-3 text-right">Principal + Stamp Duty</th>
                    <th className="py-2 px-3 text-right">Eligible Sec 80C</th>
                    <th className="py-2 px-3 text-right">Interest (+1/5th Pre-Con)</th>
                    <th className="py-2 px-3 text-right">Eligible Sec 24(b)</th>
                    {taxSummary.totalHraExemptionClaimed > 0 && (
                      <th className="py-2 px-3 text-right">HRA Exempt (10(13A))</th>
                    )}
                    <th className="py-2 px-3 text-right">Total Claimed</th>
                    <th className="py-2 px-3 text-right">Est. Tax Saved</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {taxSummary.yearlyRows.map((row) => (
                    <tr
                      key={row.year}
                      className={row.isPreConstructionYear ? 'bg-amber-50/40 text-[var(--text-muted)]' : ''}
                    >
                      <td className="py-2 px-3 font-medium whitespace-nowrap">
                        {row.label}
                        {row.isPreConstructionYear && (
                          <span className="ml-1.5 text-[10px] text-amber-700 font-semibold">
                            (Under Const.)
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {fmt(row.principalPaidTotal + row.stampDutyIncluded)}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-medium">
                        {fmt(row.eligible80cDeduction)}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums">
                        {fmt(row.interestPaidThisYear)}
                        {row.preConstructionOneFifthAdded > 0 && (
                          <span className="block text-[10px] text-[#5564e8]">
                            +{fmt(row.preConstructionOneFifthAdded)} (1/5th)
                          </span>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-medium">
                        {fmt(row.eligible24bDeduction)}
                      </td>
                      {taxSummary.totalHraExemptionClaimed > 0 && (
                        <td className="py-2 px-3 text-right tabular-nums font-medium text-emerald-700">
                          {fmt(row.hraExemptionApplied ?? 0)}
                        </td>
                      )}
                      <td className="py-2 px-3 text-right tabular-nums font-semibold">
                        {fmt(row.totalDeductionClaimed + (row.hraExemptionApplied ?? 0))}
                      </td>
                      <td className="py-2 px-3 text-right tabular-nums font-bold text-[var(--status-success)]">
                        {fmt(row.estimatedTaxSaved)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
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
        valuationSummary={valuationSummary}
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
                              <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#5564e8]">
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
      </>
      )}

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
                blankZero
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
                <option value="recurring_monthly">Recurring monthly payment (Every 1 month)</option>
                <option value="recurring_quarterly">Recurring quarterly payment (Every 3 months)</option>
                <option value="recurring_half_yearly">Recurring half-yearly payment (Every 6 months)</option>
                <option value="recurring_yearly">Recurring yearly payment (Every 12 months)</option>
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
                placeholder="e.g. Quarterly variable pay / bonus"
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
