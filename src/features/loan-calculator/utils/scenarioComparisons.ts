import { calculateHomeLoan } from '@/engine/homeLoanEngine';
import type { LoanCalculationResult, LoanScenario } from '@/types/loan';

export interface ScenarioComparisonRow {
  scenario: LoanScenario;
  calc: LoanCalculationResult;
  extraCount: number;
  isValid: boolean;
  interestSavedVsHighest: number;
  totalSavedVsHighest: number;
  monthsSavedVsHighest: number;
}

export interface ScenarioComparisonSummary {
  rows: ScenarioComparisonRow[];
  validCount: number;
  lowestInterest: { scenario: LoanScenario; calc: LoanCalculationResult; extraCount: number } | null;
  highestInterest: { scenario: LoanScenario; calc: LoanCalculationResult; extraCount: number } | null;
  fastest: { scenario: LoanScenario; calc: LoanCalculationResult; extraCount: number } | null;
  maxInterestSpread: number;
}

export function computeScenarioComparisons(
  scenarios: LoanScenario[]
): ScenarioComparisonSummary {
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
}
