import { describe, expect, it } from 'vitest';
import {
  calculateHomeLoan,
  compareLoanStrategies,
  computeStandardEmi,
  resolveMonthNumberFromDate,
} from '@/engine/homeLoanEngine';
import {
  createDefaultLoanScenario,
  createEmptyExtraPayment,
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
});
