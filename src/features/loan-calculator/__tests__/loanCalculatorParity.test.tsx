import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  calculateHomeLoan,
  calculateHomeLoanTaxBenefits,
  calculatePropertyValuationProjection,
  compareLoanStrategies,
} from '@/engine/homeLoanEngine';
import {
  createDefaultLoanScenario,
  createEmptyExtraPayment,
  createEmptyLoanScenario,
} from '@/services/loanStorageService';
import { computeScenarioComparisons } from '@/features/loan-calculator/utils/scenarioComparisons';
import { formatDurationYearsMonths } from '@/features/loan-calculator/utils/loanFormatters';
import {
  AmortizationTables,
  LoanCalculatorView,
  LoanInputsPanel,
  LoanScenariosCompare,
  LoanStrategiesCard,
  LoanSummaryDashboard,
  LoanTaxPlannerSection,
  PrepaymentManager,
  PropertyValuationCard,
} from '@/features/loan-calculator';
import { formatCurrency } from '@/utils/formatters';

describe('Phase D: loan-calculator modularization & parity', () => {
  const fmt = (val: number) => formatCurrency(Math.round(val), 'INR', 'indian');

  it('computes identical EMI, amortization, prepayments, Strategy A/B/C, valuation and tax across modular sections', () => {
    const base = createDefaultLoanScenario('Parity Plan');
    base.loanAmount = 5000000;
    base.annualInterestRatePercent = 8.5;
    base.tenureYears = 30;
    base.totalPropertyValue = 11200000;
    base.registrationAndOtherCharges = 850000;
    base.annualAppreciationPercent = 6;
    base.taxConfig = {
      ...base.taxConfig!,
      taxMethod: 'official_slabs',
      financialYear: 'FY_2026_27',
      annualGrossSalary: 1762947,
      claimingHra: true,
      annualRentPaid: 360000,
      annualBasicSalary: 617031,
      annualHraReceived: 551097,
      hraMetroCity: false,
      other80CDeductionsClaimed: 74044,
      extraOldRegimeDeductions: 125000,
      employerNps80ccd2: 61703,
    };

    const withPrepay = {
      ...base,
      extraPayments: [
        createEmptyExtraPayment({ amount: 25000, type: 'recurring_monthly', startMonth: 1 }),
        createEmptyExtraPayment({ amount: 50000, type: 'recurring_quarterly', startMonth: 3 }),
        createEmptyExtraPayment({ amount: 100000, type: 'recurring_half_yearly', startMonth: 6 }),
        createEmptyExtraPayment({ amount: 200000, type: 'recurring_yearly', startMonth: 12 }),
      ],
    };

    const calc = calculateHomeLoan(withPrepay);
    expect(Math.round(calc.calculatedRegularEmi)).toBe(38446);
    expect(calc.monthsSaved).toBeGreaterThan(200);
    expect(calc.interestSaved).toBeGreaterThan(5000000);
    expect(calc.monthlySchedule[calc.monthlySchedule.length - 1].closingPrincipal).toBe(0);

    const strategies = compareLoanStrategies({
      loanAmount: base.loanAmount,
      annualInterestRatePercent: base.annualInterestRatePercent,
      startDate: base.startDate,
      extraMonthlyForStrategyB: 10000,
    });
    expect(strategies).toHaveLength(3);
    expect(Math.round(strategies[0].totalInterest)).toBe(8840443);
    expect(strategies[1].interestSavedVsA).toBeGreaterThan(3000000);
    expect(strategies[2].actualMonths).toBe(240);

    const valuation = calculatePropertyValuationProjection(base, calculateHomeLoan(base));
    expect(valuation.breakEvenYear).toBe(3);

    const tax = calculateHomeLoanTaxBenefits(base, calculateHomeLoan(base));
    expect(tax.recommendedRegimeForYear1).toBe('old_with_loan');
    expect(tax.year1HraExemption).toBe(246812);

    const empty = createEmptyLoanScenario('Empty');
    const summaryHtml = renderToString(
      <div>
        <LoanInputsPanel
          scenarios={[base, empty]}
          activeScenario={base}
          result={calc}
          currency="INR"
          fmt={fmt}
          onSelectScenario={() => {}}
          onUpdateScenario={() => {}}
          onOpenScenariosCompare={() => {}}
          onCreateScenario={() => {}}
          onDuplicateScenario={() => {}}
          onDeleteScenario={() => {}}
          valuationSlot={
            <PropertyValuationCard
              activeScenario={base}
              valuationSummary={valuation}
              currency="INR"
              fmt={fmt}
              onUpdateScenario={() => {}}
            />
          }
        />
        <LoanSummaryDashboard activeScenario={base} result={calc} fmt={fmt} />
        <PrepaymentManager
          activeScenario={withPrepay}
          currency="INR"
          fmt={fmt}
          onUpdateScenario={() => {}}
        />
        <LoanTaxPlannerSection
          activeTaxCfg={base.taxConfig!}
          taxSummary={tax}
          currency="INR"
          fmt={fmt}
          onUpdateTaxCfg={() => {}}
        />
        <LoanStrategiesCard
          activeScenario={base}
          strategies={strategies}
          currency="INR"
          fmt={fmt}
          onUpdateScenario={() => {}}
        />
        <AmortizationTables result={calc} valuationSummary={valuation} fmt={fmt} />
      </div>
    );

    expect(summaryHtml).toContain('38,446');
    expect(summaryHtml).toContain('Monthly Recurring');
    expect(summaryHtml).toContain('Quarterly (Every 3m)');
    expect(summaryHtml).toContain('Half-Yearly (Every 6m)');
    expect(summaryHtml).toContain('Yearly Recurring');
    expect(summaryHtml).toContain('Break-Even Reached in Year');
    expect(summaryHtml).toContain('Old Regime Suits You Better');
    expect(summaryHtml).toContain('Strategy C');
  });

  it('computes scenario comparisons lazily and formats durations accurately', () => {
    const s1 = createDefaultLoanScenario('Plan A');
    s1.loanAmount = 5000000;
    const s2 = {
      ...createDefaultLoanScenario('Plan B + Prepay'),
      loanAmount: 5000000,
      extraPayments: [createEmptyExtraPayment({ amount: 600000, startMonth: 12 })],
    };
    const s3 = createEmptyLoanScenario('Empty C');

    const comp = computeScenarioComparisons([s1, s2, s3]);
    expect(comp.validCount).toBe(2);
    expect(comp.lowestInterest?.scenario.id).toBe(s2.id);
    expect(comp.highestInterest?.scenario.id).toBe(s1.id);
    expect(comp.maxInterestSpread).toBeGreaterThan(2000000);
    expect(formatDurationYearsMonths(117)).toBe('9 yrs 9 mos');

    const compareHtml = renderToString(
      <LoanScenariosCompare
        scenarios={[s1, s2, s3]}
        activeScenarioId={s1.id}
        fmt={fmt}
        onCreateScenario={() => {}}
        onBackToCalculator={() => {}}
        onSelectScenario={() => {}}
        onDuplicateScenarioById={() => {}}
        onDeleteScenarioById={() => {}}
      />
    );
    expect(compareHtml).toContain('Best Scenario Savings');
    expect(compareHtml).toContain('Plan B + Prepay');
    expect(compareHtml).toContain('Enter Amount');
  });

  it('renders LoanCalculatorView wrapper cleanly', () => {
    const html = renderToString(<LoanCalculatorView currency="INR" numberingSystem="indian" />);
    expect(html).toContain('Home Loan Calculator');
    expect(html).toContain('2. Loan Summary Dashboard');
    expect(html).toContain('Amortization Schedule');
  });
});
