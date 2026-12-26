import { describe, expect, it } from 'vitest';
import {
  calculateHomeLoan,
  calculatePropertyValuationProjection,
  compareLoanStrategies,
  computeStandardEmi,
  resolveMonthNumberFromDate,
} from '@/engine/homeLoanEngine';
import {
  createDefaultLoanScenario,
  createEmptyExtraPayment,
  createEmptyLoanScenario,
} from '@/services/loanStorageService';

describe('homeLoanEngine', () => {
  it('passes Section 10 validation: ₹75L @ 8.5% for 30 yrs (~₹57,669 EMI) + ₹6L extra at Month 12', () => {
    const scenario = createDefaultLoanScenario('Validation Test');
    scenario.loanAmount = 7500000;
    scenario.annualInterestRatePercent = 8.5;
    scenario.tenureYears = 30;
    scenario.startDate = '2026-01-01';
    scenario.asOfMonth = 12;

    // 1. Baseline without prepayment
    const baseline = calculateHomeLoan(scenario);
    expect(Math.round(baseline.calculatedRegularEmi)).toBe(57669);
    expect(baseline.actualTenureMonths).toBe(360);
    expect(baseline.monthlySchedule[359].closingPrincipal).toBe(0);

    // 2. Add ₹6,00,000 one-time prepayment at Month 12
    const withPrepay = calculateHomeLoan({
      ...scenario,
      extraPayments: [
        createEmptyExtraPayment({
          amount: 600000,
          type: 'one_time',
          inputMode: 'month',
          startMonth: 12,
          description: 'Bonus prepayment after 12 months',
        }),
      ],
    });

    // Month 12 closing balance drops by exact ₹6,00,000 vs baseline Month 12
    const baseM12 = baseline.monthlySchedule[11];
    const prepayM12 = withPrepay.monthlySchedule[11];
    expect(prepayM12.extraPrincipal).toBe(600000);
    expect(baseM12.closingPrincipal - prepayM12.closingPrincipal).toBeCloseTo(600000, 2);

    // Month 13 opening principal and monthly interest decrease immediately
    const baseM13 = baseline.monthlySchedule[12];
    const prepayM13 = withPrepay.monthlySchedule[12];
    expect(baseM13.openingPrincipal - prepayM13.openingPrincipal).toBeCloseTo(600000, 2);
    expect(prepayM13.interest).toBeLessThan(baseM13.interest);
    expect(prepayM13.interest).toBeCloseTo(prepayM13.openingPrincipal * (0.085 / 12), 4);

    // As-of Month 12 outstanding principal decreased by ₹6,00,000
    expect(baseline.outstandingPrincipalAsOf - withPrepay.outstandingPrincipalAsOf).toBeCloseTo(
      600000,
      2
    );

    // Loan closes significantly earlier and total interest decreases substantially
    expect(withPrepay.actualTenureMonths).toBeLessThan(baseline.actualTenureMonths);
    expect(withPrepay.monthsSaved).toBeGreaterThan(50);
    expect(withPrepay.totalInterestPayable).toBeLessThan(baseline.totalInterestPayable);
    expect(withPrepay.interestSaved).toBeCloseTo(
      baseline.totalInterestPayable - withPrepay.totalInterestPayable,
      2
    );
    expect(withPrepay.interestSaved).toBeGreaterThan(2000000);

    // Closing balance never goes negative & final EMI adjusts to remaining balance + interest
    const lastRow = withPrepay.monthlySchedule[withPrepay.monthlySchedule.length - 1];
    expect(lastRow.closingPrincipal).toBe(0);
    expect(lastRow.emi).toBeCloseTo(lastRow.openingPrincipal + lastRow.interest, 4);
  });

  it('supports recurring monthly & yearly prepayments and reduce_emi mode without negative balance', () => {
    const scenario = createDefaultLoanScenario('Recurring & EMI Mode');
    scenario.loanAmount = 5000000;
    scenario.annualInterestRatePercent = 9;
    scenario.tenureYears = 20;
    scenario.prepaymentImpactMode = 'reduce_emi';
    scenario.extraPayments = [
      createEmptyExtraPayment({
        amount: 200000,
        type: 'recurring_yearly',
        inputMode: 'month',
        startMonth: 12,
      }),
    ];

    const res = calculateHomeLoan(scenario);
    // In reduce_emi mode, Month 13 scheduled EMI recalculates lower than initial EMI
    expect(res.monthlySchedule[12].emi).toBeLessThan(res.activeInitialEmi);
    expect(res.interestSaved).toBeGreaterThan(0);
    expect(res.monthlySchedule.every((r) => r.closingPrincipal >= 0)).toBe(true);
    expect(res.monthlySchedule[res.monthlySchedule.length - 1].closingPrincipal).toBe(0);
  });

  it('maps calendar payment dates accurately relative to loan start date', () => {
    expect(resolveMonthNumberFromDate('2026-01-01', '2026-01-15')).toBe(1);
    expect(resolveMonthNumberFromDate('2026-01-01', '2026-12-10')).toBe(12);
    expect(resolveMonthNumberFromDate('2026-01-01', '2027-01-05')).toBe(13);
  });

  it('compares Strategy A (30yr), Strategy B (30yr + ₹10,000/mo), and Strategy C (20yr) dynamically', () => {
    const strategies = compareLoanStrategies({
      loanAmount: 7500000,
      annualInterestRatePercent: 8.5,
      startDate: '2026-01-01',
      extraMonthlyForStrategyB: 10000,
    });

    expect(strategies).toHaveLength(3);
    const [stratA, stratB, stratC] = strategies;

    expect(stratA.actualMonths).toBe(360);
    expect(Math.round(stratA.monthlyOutflow)).toBe(57669);

    expect(Math.round(stratB.monthlyOutflow)).toBe(67669);
    expect(stratB.actualMonths).toBeLessThan(stratA.actualMonths);
    expect(stratB.interestSavedVsA).toBeGreaterThan(3500000);

    expect(stratC.actualMonths).toBe(240);
    expect(Math.round(stratC.monthlyOutflow)).toBe(Math.round(computeStandardEmi(7500000, 8.5, 240)));
    expect(stratC.interestSavedVsA).toBeGreaterThan(4000000);
  });

  it('creates an empty loan scenario with zero principal without NaN calculations', () => {
    const emptyScenario = createEmptyLoanScenario('Custom Empty Scenario');
    expect(emptyScenario.loanAmount).toBe(0);
    const calc = calculateHomeLoan(emptyScenario);
    expect(calc.calculatedRegularEmi).toBe(0);
    expect(calc.totalInterestPayable).toBe(0);
    expect(calc.totalRepayment).toBe(0);
  });

  it('calculates year-end property valuation vs acquisition cost plus cumulative interest', () => {
    const scenario = createDefaultLoanScenario('Valuation Growth');
    scenario.loanAmount = 9000000;
    scenario.annualInterestRatePercent = 8.5;
    scenario.tenureYears = 20;
    scenario.totalPropertyValue = 11200000;
    scenario.registrationAndOtherCharges = 850000;
    scenario.annualAppreciationPercent = 6;

    const loanRes = calculateHomeLoan(scenario);
    const proj = calculatePropertyValuationProjection(scenario, loanRes);

    expect(proj.totalAcquisitionCost).toBe(12050000);
    expect(proj.yearlyRows).toHaveLength(20);
    expect(proj.yearlyRows[0].yearlyInterestPaid).toBeCloseTo(
      loanRes.yearlySummary[0].interestPaid,
      2
    );
    expect(proj.yearlyRows[0].projectedPropertyValue).toBeCloseTo(11200000 * 1.06, 2);
    expect(proj.breakEvenValueAtClosure).toBeCloseTo(
      12050000 + loanRes.totalInterestPayable,
      2
    );
    expect(proj.requiredCagrPercentToBreakEven).toBeGreaterThan(0);
    expect(proj.breakEvenYear).not.toBeNull();
  });

  it('applies quarterly and half-yearly recurring prepayments at exact 3-month and 6-month intervals', () => {
    const qScenario = createDefaultLoanScenario('Quarterly Prepay');
    qScenario.loanAmount = 5000000;
    qScenario.annualInterestRatePercent = 8.5;
    qScenario.tenureYears = 20;
    qScenario.extraPayments = [
      createEmptyExtraPayment({
        amount: 50000,
        type: 'recurring_quarterly',
        inputMode: 'month',
        startMonth: 3,
      }),
    ];
    const qRes = calculateHomeLoan(qScenario);
    expect(qRes.monthlySchedule[0].extraPrincipal).toBe(0); // M1
    expect(qRes.monthlySchedule[2].extraPrincipal).toBe(50000); // M3
    expect(qRes.monthlySchedule[3].extraPrincipal).toBe(0); // M4
    expect(qRes.monthlySchedule[5].extraPrincipal).toBe(50000); // M6
    expect(qRes.interestSaved).toBeGreaterThan(0);

    const hScenario = createDefaultLoanScenario('Half-Yearly Prepay');
    hScenario.loanAmount = 5000000;
    hScenario.annualInterestRatePercent = 8.5;
    hScenario.tenureYears = 20;
    hScenario.extraPayments = [
      createEmptyExtraPayment({
        amount: 100000,
        type: 'recurring_half_yearly',
        inputMode: 'month',
        startMonth: 6,
      }),
    ];
    const hRes = calculateHomeLoan(hScenario);
    expect(hRes.monthlySchedule[2].extraPrincipal).toBe(0); // M3
    expect(hRes.monthlySchedule[5].extraPrincipal).toBe(100000); // M6
    expect(hRes.monthlySchedule[8].extraPrincipal).toBe(0); // M9
    expect(hRes.monthlySchedule[11].extraPrincipal).toBe(100000); // M12
    expect(hRes.interestSaved).toBeGreaterThan(0);
  });
});
