import type { PropertyCostBreakdown, PropertyOffer } from '@/types/property';
import { calculatePropertyCost, type CalculationOptions } from '@/engine/costCalculator';
import { roundCurrency } from '@/utils/formatters';

export interface NegotiationScenarioRow {
  targetPackagePrice: number;
  totalPurchaseCost: number;
  impliedBasicPrice: number;
  impliedRatePerSft: number;
  savingsVsBenchmark: number; // positive = target is cheaper than benchmark
}

export function buildNegotiationScenarios(
  targetOffer: PropertyOffer,
  targetPrices: number[],
  benchmarkBreakdown: PropertyCostBreakdown | null,
  calcOptions: CalculationOptions = {}
): NegotiationScenarioRow[] {
  return targetPrices
    .filter((p) => Number.isFinite(p) && p > 0)
    .map((targetPrice) => {
      const simulated: PropertyOffer = {
        ...targetOffer,
        pricingMode: 'all_inclusive',
        allInclusivePackage: {
          ...targetOffer.allInclusivePackage,
          quotedPackagePrice: targetPrice,
        },
      };
      const bd = calculatePropertyCost(simulated, calcOptions);
      const impliedBasic = bd.impliedPackage?.impliedBasicPrice ?? bd.basicPrice;
      const impliedRate = bd.impliedPackage?.impliedBasicPricePerSft ?? bd.effectiveBasicPricePerSft;
      const savings = benchmarkBreakdown
        ? roundCurrency(benchmarkBreakdown.totalEstimatedPurchaseCost - bd.totalEstimatedPurchaseCost)
        : 0;

      return {
        targetPackagePrice: roundCurrency(targetPrice),
        totalPurchaseCost: bd.totalEstimatedPurchaseCost,
        impliedBasicPrice: impliedBasic,
        impliedRatePerSft: impliedRate,
        savingsVsBenchmark: savings,
      };
    });
}

export interface LoanPlanInput {
  eligiblePropertyValue: number; // Base / package value accepted by lender for LTV
  nonFinancedCashExtras: number; // Taxes, registration & handover charges paid from own funds
  maxLtvPercent: number; // e.g., 75, 80, 90 (user configurable)
  totalSavingsAvailable: number;
  emergencyReserveToKeep: number;
  annualInterestRatePercent: number;
  tenureYears: number;
  monthlyNetIncome: number;
}

export interface LoanPlanResult {
  usableOwnContribution: number;
  maxLoanAmount: number;
  minimumDownPayment: number;
  nonFinancedCashExtras: number;
  totalCashRequiredUpfront: number;
  cashSurplusOrShortfall: number; // negative = shortfall
  effectiveLoanToTake: number;
  monthlyEmi: number;
  totalInterestPayable: number;
  totalLoanRepayment: number;
  emiToIncomePercent: number;
}

export function calculateLoanPlan(input: LoanPlanInput): LoanPlanResult {
  const propVal = Math.max(0, input.eligiblePropertyValue);
  const extras = Math.max(0, input.nonFinancedCashExtras);
  const ltv = Math.min(100, Math.max(0, input.maxLtvPercent));
  const savings = Math.max(0, input.totalSavingsAvailable);
  const reserve = Math.min(savings, Math.max(0, input.emergencyReserveToKeep));
  const usableOwnContribution = roundCurrency(Math.max(0, savings - reserve));

  const maxLoanAmount = roundCurrency(propVal * (ltv / 100));
  const minimumDownPayment = roundCurrency(Math.max(0, propVal - maxLoanAmount));
  const totalCashRequiredUpfront = roundCurrency(minimumDownPayment + extras);
  const cashSurplusOrShortfall = roundCurrency(usableOwnContribution - totalCashRequiredUpfront);

  // If user has surplus cash beyond required down payment + extras, they could lower loan;
  // otherwise effective loan needed (capped by max LTV loan) is maxLoanAmount.
  const remainingOwnAfterExtras = Math.max(0, usableOwnContribution - extras);
  const effectiveLoanToTake =
    remainingOwnAfterExtras >= propVal
      ? 0
      : Math.min(maxLoanAmount, roundCurrency(Math.max(0, propVal - remainingOwnAfterExtras)));

  const months = Math.max(1, Math.round(Math.max(1, input.tenureYears) * 12));
  const monthlyRate = Math.max(0, input.annualInterestRatePercent) / 100 / 12;

  let monthlyEmi = 0;
  if (effectiveLoanToTake > 0) {
    if (monthlyRate === 0) {
      monthlyEmi = roundCurrency(effectiveLoanToTake / months);
    } else {
      const factor = Math.pow(1 + monthlyRate, months);
      monthlyEmi = roundCurrency((effectiveLoanToTake * monthlyRate * factor) / (factor - 1));
    }
  }

  const totalLoanRepayment = roundCurrency(monthlyEmi * months);
  const totalInterestPayable = roundCurrency(Math.max(0, totalLoanRepayment - effectiveLoanToTake));
  const emiToIncomePercent =
    input.monthlyNetIncome > 0
      ? roundCurrency((monthlyEmi / input.monthlyNetIncome) * 100)
      : 0;

  return {
    usableOwnContribution,
    maxLoanAmount,
    minimumDownPayment,
    nonFinancedCashExtras: extras,
    totalCashRequiredUpfront,
    cashSurplusOrShortfall,
    effectiveLoanToTake,
    monthlyEmi,
    totalInterestPayable,
    totalLoanRepayment,
    emiToIncomePercent,
  };
}
