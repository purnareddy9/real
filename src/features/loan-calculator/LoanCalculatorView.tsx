import * as React from 'react';
import { FileSpreadsheet, FileText, RotateCcw } from 'lucide-react';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import type { LoanScenario, LoanTaxBenefitConfig } from '@/types/loan';
import { createId } from '@/data/defaults';
import {
  calculateHomeLoan,
  calculateHomeLoanTaxBenefits,
  calculatePropertyValuationProjection,
  compareLoanStrategies,
} from '@/engine/homeLoanEngine';
import {
  createDefaultLoanScenario,
  createDefaultLoanTaxConfig,
  createEmptyLoanScenario,
  loadLoanState,
  saveLoanState,
} from '@/services/loanStorageService';
import { exportLoanToExcel, exportLoanToPdf } from '@/services/loanExportService';
import { formatCurrency } from '@/utils/formatters';
import { Button, LoadingFallback, Tabs } from '@/shared/ui';
import { LoanInputsPanel } from '@/features/loan-calculator/LoanInputsPanel';
import { PropertyValuationCard } from '@/features/loan-calculator/PropertyValuationCard';
import { LoanSummaryDashboard } from '@/features/loan-calculator/LoanSummaryDashboard';
import { PrepaymentManager } from '@/features/loan-calculator/PrepaymentManager';
import { LoanTaxPlannerSection } from '@/features/loan-calculator/LoanTaxPlannerSection';
import { LoanStrategiesCard } from '@/features/loan-calculator/LoanStrategiesCard';
import { AmortizationTables } from '@/features/loan-calculator/AmortizationTables';
import { LoanScenariosCompare } from '@/features/loan-calculator/LoanScenariosCompare';
import { BankRatesDirectorySection } from '@/features/loan-calculator/BankRatesDirectorySection';
import { LoanDocumentsChargesSection } from '@/features/loan-calculator/LoanDocumentsChargesSection';
import { LoanEligibilitySection } from '@/features/loan-calculator/LoanEligibilitySection';
import { AdSlot } from '@/features/ads';

type LoanSubView =
  | 'calculator'
  | 'bank_compare'
  | 'eligibility'
  | 'bank_rates'
  | 'repo_rate'
  | 'docs_charges';

const LazyBankComparisonPlatform = React.lazy(() =>
  import('@/features/loan-calculator/BankComparisonPlatformSection').then((m) => ({
    default: m.BankComparisonPlatformSection,
  }))
);

const LazyLoanChartsPanel = React.lazy(() =>
  import('@/features/loan-calculator/LoanChartsPanel').then((m) => ({
    default: m.LoanChartsPanel,
  }))
);

const LazyRepoRateSection = React.lazy(() =>
  import('@/features/loan-calculator/RepoRateSection').then((m) => ({
    default: m.RepoRateSection,
  }))
);

export interface LoanCalculatorViewProps {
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
  const [showScenariosComparison, setShowScenariosComparison] = React.useState(false);
  const [subView, setSubView] = React.useState<LoanSubView>('calculator');
  const [isClientMounted, setIsClientMounted] = React.useState(false);

  React.useEffect(() => {
    setIsClientMounted(true);
  }, []);

  React.useEffect(() => {
    saveLoanState(scenarios, activeId);
  }, [scenarios, activeId]);

  const activeScenario = React.useMemo(
    () => scenarios.find((s) => s.id === activeId) ?? scenarios[0],
    [scenarios, activeId]
  );

  const updateActiveScenario = React.useCallback(
    (updater: (prev: LoanScenario) => LoanScenario) => {
      setScenarios((prev) =>
        prev.map((s) =>
          s.id === activeScenario.id
            ? { ...updater(s), updatedAt: new Date().toISOString() }
            : s
        )
      );
    },
    [activeScenario.id]
  );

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

  const updateTaxCfg = React.useCallback(
    (patch: Partial<LoanTaxBenefitConfig>) => {
      updateActiveScenario((prev) => ({
        ...prev,
        taxConfig: {
          ...createDefaultLoanTaxConfig(),
          ...(prev.taxConfig ?? {}),
          ...patch,
        },
      }));
    },
    [updateActiveScenario]
  );

  const fmt = React.useCallback(
    (val: number) => formatCurrency(Math.round(val), currency, numberingSystem),
    [currency, numberingSystem]
  );

  const handleCreateScenario = () => {
    const nextNum = scenarios.length + 1;
    const next = createEmptyLoanScenario(`Loan Scenario ${nextNum}`);
    setScenarios((prev) => [...prev, next]);
    setActiveId(next.id);
    setShowScenariosComparison(false);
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

  const handleDeleteScenarioById = (id: string) => {
    if (scenarios.length <= 1) return;
    const remaining = scenarios.filter((s) => s.id !== id);
    setScenarios(remaining);
    if (activeId === id) {
      setActiveId(remaining[0].id);
    }
  };

  const handleResetActive = () => {
    const fresh = createDefaultLoanScenario(activeScenario.name);
    fresh.id = activeScenario.id;
    setScenarios((prev) => prev.map((s) => (s.id === activeScenario.id ? fresh : s)));
  };

  return (
    <div className="space-y-6">
      {/* Page Title & Scenario Exports */}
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

      {/* Saved Scenarios Side-by-Side Comparison View (standalone, computes inactive scenarios only when open) */}
      {showScenariosComparison ? (
        <LoanScenariosCompare
          scenarios={scenarios}
          activeScenarioId={activeScenario.id}
          fmt={fmt}
          onCreateScenario={handleCreateScenario}
          onBackToCalculator={() => setShowScenariosComparison(false)}
          onSelectScenario={(id) => {
            setActiveId(id);
            setShowScenariosComparison(false);
          }}
          onDuplicateScenarioById={handleDuplicateScenarioById}
          onDeleteScenarioById={handleDeleteScenarioById}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Tabs
              variant="pills"
              ariaLabel="Home Loan Calculator Sections"
              activeTab={subView}
              onChange={(val) => setSubView(val as LoanSubView)}
              tabs={[
                { id: 'calculator', label: 'EMI & Tax Planner' },
                { id: 'bank_compare', label: 'Compare 10 Banks (Research Hub)' },
                { id: 'eligibility', label: 'Loan Eligibility' },
                { id: 'bank_rates', label: 'Bank-Wise Interest Rates (PSU & Private)' },
                { id: 'repo_rate', label: 'RBI Repo Rate & Forecast Chart' },
                { id: 'docs_charges', label: 'Loan Documents & Est. Charges' },
              ]}
            />
          </div>

          {subView === 'eligibility' ? (
            <LoanEligibilitySection
              defaultInterestRatePercent={activeScenario.annualInterestRatePercent}
              defaultTenureYears={activeScenario.tenureYears}
              defaultPropertyValue={activeScenario.totalPropertyValue}
              currentLoanAmount={activeScenario.loanAmount}
              selectedBankId={activeScenario.selectedBankId}
              selectedCibilRange={activeScenario.selectedCibilRange}
              customCibilScore={activeScenario.customCibilScore}
              currency={currency}
              fmt={fmt}
              onApplyEligibleLoan={(
                eligibleAmount,
                appliedRate,
                appliedTenure,
                appliedBankId,
                appliedCibilRange,
                appliedCustomScore
              ) => {
                updateActiveScenario((prev) => ({
                  ...prev,
                  loanAmount: eligibleAmount,
                  annualInterestRatePercent: appliedRate,
                  tenureYears: appliedTenure,
                  selectedBankId: appliedBankId ?? prev.selectedBankId,
                  selectedCibilRange: appliedCibilRange ?? prev.selectedCibilRange,
                  customCibilScore:
                    appliedCustomScore !== undefined ? appliedCustomScore : prev.customCibilScore,
                }));
                setSubView('calculator');
              }}
            />
          ) : subView === 'bank_rates' ? (
            <BankRatesDirectorySection
              loanAmount={activeScenario.loanAmount}
              tenureYears={activeScenario.tenureYears}
              selectedBankId={activeScenario.selectedBankId}
              selectedCibilRange={activeScenario.selectedCibilRange}
              customCibilScore={activeScenario.customCibilScore}
              activeRatePercent={activeScenario.annualInterestRatePercent}
              currency={currency}
              fmt={fmt}
              onApplyBankRate={(bank, cibilRange, ratePercent, customScore) => {
                updateActiveScenario((prev) => ({
                  ...prev,
                  selectedBankId: bank.id,
                  selectedCibilRange: cibilRange,
                  customCibilScore:
                    customScore !== undefined ? customScore : prev.customCibilScore,
                  annualInterestRatePercent: ratePercent,
                }));
                setSubView('calculator');
              }}
            />
          ) : subView === 'repo_rate' ? (
            <React.Suspense
              fallback={<LoadingFallback label="Loading interactive Repo Rate chart..." />}
            >
              <LazyRepoRateSection
                loanAmount={activeScenario.loanAmount}
                tenureYears={activeScenario.tenureYears}
                currency={currency}
                fmt={fmt}
                onSimulateRateInCalculator={(projectedRate, bankId) => {
                  updateActiveScenario((prev) => ({
                    ...prev,
                    annualInterestRatePercent: projectedRate,
                    selectedBankId: bankId ?? prev.selectedBankId,
                  }));
                  setSubView('calculator');
                }}
              />
            </React.Suspense>
          ) : subView === 'bank_compare' ? (
            <React.Suspense
              fallback={<LoadingFallback label="Loading 10-bank comparison platform..." />}
            >
              <LazyBankComparisonPlatform
                currency={currency}
                numberingSystem={numberingSystem}
                fmt={fmt}
                onApplyBankSelectionToMain={(bankId, ratePercent) => {
                  updateActiveScenario((prev) => ({
                    ...prev,
                    selectedBankId: bankId,
                    annualInterestRatePercent: ratePercent,
                  }));
                  setSubView('calculator');
                }}
              />
            </React.Suspense>
          ) : subView === 'docs_charges' ? (
            <LoanDocumentsChargesSection
              loanAmount={activeScenario.loanAmount}
              selectedBankId={activeScenario.selectedBankId}
              currency={currency}
              fmt={fmt}
            />
          ) : (
            <>
              <LoanInputsPanel
                scenarios={scenarios}
                activeScenario={activeScenario}
                result={result}
                currency={currency}
                fmt={fmt}
                onSelectScenario={setActiveId}
                onUpdateScenario={updateActiveScenario}
                onOpenScenariosCompare={() => setShowScenariosComparison(true)}
                onCreateScenario={handleCreateScenario}
                onDuplicateScenario={() => handleDuplicateScenarioById(activeScenario.id)}
                onDeleteScenario={() => handleDeleteScenarioById(activeScenario.id)}
                onOpenBankRates={() => setSubView('bank_rates')}
                valuationSlot={
                  <PropertyValuationCard
                    activeScenario={activeScenario}
                    valuationSummary={valuationSummary}
                    currency={currency}
                    fmt={fmt}
                    onUpdateScenario={updateActiveScenario}
                  />
                }
              />

              <LoanSummaryDashboard
                activeScenario={activeScenario}
                result={result}
                fmt={fmt}
              />

              <AdSlot slotId="loan_below_summary" />

              <PrepaymentManager
                activeScenario={activeScenario}
                currency={currency}
                fmt={fmt}
                onUpdateScenario={updateActiveScenario}
              />

              <LoanTaxPlannerSection
                activeTaxCfg={activeTaxCfg}
                taxSummary={taxSummary}
                currency={currency}
                fmt={fmt}
                onUpdateTaxCfg={updateTaxCfg}
              />

              <LoanStrategiesCard
                activeScenario={activeScenario}
                strategies={strategies}
                currency={currency}
                fmt={fmt}
                onUpdateScenario={updateActiveScenario}
              />

              {isClientMounted && (
                <React.Suspense fallback={<LoadingFallback label="Loading interactive loan charts..." />}>
                  <LazyLoanChartsPanel
                    result={result}
                    strategies={strategies}
                    valuationSummary={valuationSummary}
                    currency={currency}
                    numberingSystem={numberingSystem}
                  />
                </React.Suspense>
              )}

              <AmortizationTables
                result={result}
                valuationSummary={valuationSummary}
                fmt={fmt}
              />

              <AdSlot slotId="loan_results_footer" />
            </>
          )}
        </>
      )}
    </div>
  );
}
