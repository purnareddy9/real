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

export interface AgreementNegotiationInput {
  quotedSellingPrice: number;
  flatSizeSft: number;
  benchmarkTotalCost: number;
  benchmarkTaxAndRegAmount: number;
  desiredNetSavings: number;
  useCustomAgreementValue: boolean;
  customAgreementValue: number;
  registrationPercent: number;
  registrationIncludedInPrice: boolean;
  gstPercent: number;
  gstIncludedInPrice: boolean;
  excludedHandoverCharges: number;
  investorOriginalRatePerSft: number;
  investorEarlierTaxPercent: number;
}

export interface AgreementNegotiationResult {
  effectiveAgreementValue: number;
  unregisteredBalanceOverAgreement: number;
  buyerRegistrationOnAgreement: number;
  buyerRegistrationAtFullPrice: number;
  registrationSavedViaCustomAgreement: number;
  buyerGstAmount: number;
  totalTaxAndRegPayable: number;
  taxAdvantageVsBenchmark: number;
  allInCostAtCurrentQuote: number;
  savingsAtCurrentQuoteVsBenchmark: number;
  recommendedAskSellingPrice: number;
  recommendedAskPerSft: number;
  negotiationCutFromQuote: number;
  aggressiveOpeningAsk: number;
  breakEvenMaxSellingPrice: number;
  investorEstimatedAllInCost: number;
  investorProfitAtCurrentQuote: number;
  investorProfitAtRecommendedAsk: number;
  investorMarginPercentAtAsk: number;
}

export function calculateAgreementNegotiationPlan(
  input: AgreementNegotiationInput
): AgreementNegotiationResult {
  const quote = Math.max(0, input.quotedSellingPrice);
  const sft = Math.max(0, input.flatSizeSft);
  const benchTotal = Math.max(0, input.benchmarkTotalCost);
  const benchTaxes = Math.max(0, input.benchmarkTaxAndRegAmount);
  const desiredSavings = Math.max(0, input.desiredNetSavings);
  const regPct = input.registrationIncludedInPrice ? 0 : Math.max(0, input.registrationPercent);
  const gstPct = input.gstIncludedInPrice ? 0 : Math.max(0, input.gstPercent);
  const handover = Math.max(0, input.excludedHandoverCharges);

  const hasCustomAgreement =
    input.useCustomAgreementValue && input.customAgreementValue > 0;
  const effectiveAgreementValue = hasCustomAgreement
    ? roundCurrency(input.customAgreementValue)
    : quote;

  const unregisteredBalanceOverAgreement = hasCustomAgreement
    ? roundCurrency(Math.max(0, quote - effectiveAgreementValue))
    : 0;

  const buyerRegistrationOnAgreement = roundCurrency(
    effectiveAgreementValue * (regPct / 100)
  );
  const buyerRegistrationAtFullPrice = roundCurrency(quote * (regPct / 100));
  const registrationSavedViaCustomAgreement = roundCurrency(
    Math.max(0, buyerRegistrationAtFullPrice - buyerRegistrationOnAgreement)
  );

  const buyerGstAmount = roundCurrency(effectiveAgreementValue * (gstPct / 100));
  const totalTaxAndRegPayable = roundCurrency(
    buyerRegistrationOnAgreement + buyerGstAmount
  );
  const taxAdvantageVsBenchmark = roundCurrency(benchTaxes - totalTaxAndRegPayable);

  const allInCostAtCurrentQuote = roundCurrency(
    quote + totalTaxAndRegPayable + handover
  );
  const savingsAtCurrentQuoteVsBenchmark =
    benchTotal > 0 ? roundCurrency(benchTotal - allInCostAtCurrentQuote) : 0;

  // Target Ask Solver: solve SellingPrice where All-In Cost = benchTotal - desiredSavings
  let recommendedAskSellingPrice = 0;
  let breakEvenMaxSellingPrice = 0;

  if (benchTotal > 0) {
    if (hasCustomAgreement) {
      // Taxes are fixed on Custom Agreement Value
      recommendedAskSellingPrice = Math.max(
        0,
        roundCurrency(benchTotal - desiredSavings - totalTaxAndRegPayable - handover)
      );
      breakEvenMaxSellingPrice = Math.max(
        0,
        roundCurrency(benchTotal - totalTaxAndRegPayable - handover)
      );
    } else {
      // Taxes scale with Selling Price
      const multiplier = 1 + regPct / 100 + gstPct / 100;
      recommendedAskSellingPrice = Math.max(
        0,
        roundCurrency((benchTotal - desiredSavings - handover) / multiplier)
      );
      breakEvenMaxSellingPrice = Math.max(
        0,
        roundCurrency((benchTotal - handover) / multiplier)
      );
    }
  } else {
    recommendedAskSellingPrice = Math.max(0, roundCurrency(quote - desiredSavings));
    breakEvenMaxSellingPrice = quote;
  }

  const negotiationCutFromQuote = roundCurrency(quote - recommendedAskSellingPrice);
  const recommendedAskPerSft = sft > 0 ? roundCurrency(recommendedAskSellingPrice / sft) : 0;
  const openingBuffer = Math.max(200000, roundCurrency(desiredSavings * 0.4));
  const aggressiveOpeningAsk = Math.max(
    0,
    roundCurrency(recommendedAskSellingPrice - openingBuffer)
  );

  // Investor Earlier Acquisition Margin (optional)
  const origRate = Math.max(0, input.investorOriginalRatePerSft);
  const origTaxPct = Math.max(0, input.investorEarlierTaxPercent);
  const investorOrigBase = sft > 0 && origRate > 0 ? roundCurrency(origRate * sft) : 0;
  const investorEstimatedAllInCost =
    investorOrigBase > 0 ? roundCurrency(investorOrigBase * (1 + origTaxPct / 100)) : 0;
  const investorProfitAtCurrentQuote =
    investorEstimatedAllInCost > 0 ? roundCurrency(quote - investorEstimatedAllInCost) : 0;
  const investorProfitAtRecommendedAsk =
    investorEstimatedAllInCost > 0
      ? roundCurrency(recommendedAskSellingPrice - investorEstimatedAllInCost)
      : 0;
  const investorMarginPercentAtAsk =
    investorEstimatedAllInCost > 0
      ? Number(((investorProfitAtRecommendedAsk / investorEstimatedAllInCost) * 100).toFixed(1))
      : 0;

  return {
    effectiveAgreementValue,
    unregisteredBalanceOverAgreement,
    buyerRegistrationOnAgreement,
    buyerRegistrationAtFullPrice,
    registrationSavedViaCustomAgreement,
    buyerGstAmount,
    totalTaxAndRegPayable,
    taxAdvantageVsBenchmark,
    allInCostAtCurrentQuote,
    savingsAtCurrentQuoteVsBenchmark,
    recommendedAskSellingPrice,
    recommendedAskPerSft,
    negotiationCutFromQuote,
    aggressiveOpeningAsk,
    breakEvenMaxSellingPrice,
    investorEstimatedAllInCost,
    investorProfitAtCurrentQuote,
    investorProfitAtRecommendedAsk,
    investorMarginPercentAtAsk,
  };
}

export type FullTaxBasisMode =
  | 'implied_after_amenities'
  | 'benchmark_base'
  | 'full_quote'
  | 'custom_tax';

export interface AgreementTaxArbitrageInput {
  quotedPackagePrice: number;
  referenceBasePrice: number;
  referenceIncludedExtras: number; // e.g., amenities + parking + floor/facing included inside package
  fullRateGstPercent: number;
  fullRateGstIncludesExtras: boolean;
  fullRateRegPercent: number;
  lowerAgreementValue: number;
  actualGstPercentOnAgreement: number;
  actualRegPercentOnAgreement: number;
  fullTaxBasisMode?: FullTaxBasisMode;
  customClaimedFullTaxAmount?: number;
}

export interface FairTaxTier {
  tierCode: 'fair_0' | 'fair_1' | 'fair_2' | 'fair_3';
  title: string;
  sharePercentToBuyer: number;
  taxDiscountApplied: number;
  targetPackagePrice: number;
}

export interface AgreementTaxArbitrageResult {
  impliedNetBaseAfterAmenitiesAndTax: number;
  fullRateGstAmount: number;
  fullRateRegAmount: number;
  totalFullRateTaxes: number;
  taxOnFullQuotedPackage: number;
  selectedFullTaxAmount: number;
  actualGstOnAgreement: number;
  actualRegOnAgreement: number;
  totalActualTaxes: number;
  gstSaved: number;
  regSaved: number;
  totalTaxSavedByLowerAgreement: number;
  taxSavedVsFullQuotedPackage: number;
  baseDifferenceVsBenchmark: number;
  fairPackageDeductingTaxSavings: number;
  fairPackageAtSameBaseWithFullTax: number;
  fairPackageAtSameBaseWithActualTax: number;
  splitFiftyFiftyTargetPackage: number;
  excessPocketedBySeller: number;
  negotiableReductionFromTaxOnly: number;
  negotiableReductionTotal: number;
  fairTiers: FairTaxTier[];
}

export function calculateAgreementTaxArbitrage(
  input: AgreementTaxArbitrageInput
): AgreementTaxArbitrageResult {
  const pkg = Math.max(0, input.quotedPackagePrice);
  const refBase = Math.max(0, input.referenceBasePrice);
  const extras = Math.max(0, input.referenceIncludedExtras);
  const fullGstPct = Math.max(0, input.fullRateGstPercent);
  const fullRegPct = Math.max(0, input.fullRateRegPercent);
  const agrVal = Math.max(0, input.lowerAgreementValue);
  const actGstPct = Math.max(0, input.actualGstPercentOnAgreement);
  const actRegPct = Math.max(0, input.actualRegPercentOnAgreement);
  const mode: FullTaxBasisMode = input.fullTaxBasisMode ?? 'benchmark_base';

  // Implied net base inside quoted package after deducting included amenities & full taxes
  const extrasTaxFactor = input.fullRateGstIncludesExtras ? 1 + fullGstPct / 100 : 1;
  const impliedDivisor = 1 + fullGstPct / 100 + fullRegPct / 100;
  const impliedNetBaseAfterAmenitiesAndTax = Math.max(
    0,
    roundCurrency((pkg - extras * extrasTaxFactor) / impliedDivisor)
  );
  const impliedGstAmount = roundCurrency(
    (input.fullRateGstIncludesExtras
      ? impliedNetBaseAfterAmenitiesAndTax + extras
      : impliedNetBaseAfterAmenitiesAndTax) *
      (fullGstPct / 100)
  );
  const impliedRegAmount = roundCurrency(
    impliedNetBaseAfterAmenitiesAndTax * (fullRegPct / 100)
  );
  const totalImpliedTaxesAfterAmenities = roundCurrency(impliedGstAmount + impliedRegAmount);

  const gstBase = input.fullRateGstIncludesExtras ? refBase + extras : refBase;
  const benchGstAmount = roundCurrency(gstBase * (fullGstPct / 100));
  const benchRegAmount = roundCurrency(refBase * (fullRegPct / 100));
  const totalBenchmarkTaxes = roundCurrency(benchGstAmount + benchRegAmount);

  const fullQuoteGstAmount = roundCurrency(pkg * (fullGstPct / 100));
  const fullQuoteRegAmount = roundCurrency(pkg * (fullRegPct / 100));
  const taxOnFullQuotedPackage = roundCurrency(fullQuoteGstAmount + fullQuoteRegAmount);

  let fullRateGstAmount = benchGstAmount;
  let fullRateRegAmount = benchRegAmount;
  let selectedFullTaxAmount = totalBenchmarkTaxes;

  if (mode === 'implied_after_amenities') {
    fullRateGstAmount = impliedGstAmount;
    fullRateRegAmount = impliedRegAmount;
    selectedFullTaxAmount = totalImpliedTaxesAfterAmenities;
  } else if (mode === 'full_quote') {
    fullRateGstAmount = fullQuoteGstAmount;
    fullRateRegAmount = fullQuoteRegAmount;
    selectedFullTaxAmount = taxOnFullQuotedPackage;
  } else if (mode === 'custom_tax') {
    selectedFullTaxAmount = Math.max(0, roundCurrency(input.customClaimedFullTaxAmount ?? 0));
    const totalPct = fullGstPct + fullRegPct;
    if (totalPct > 0) {
      fullRateGstAmount = roundCurrency(selectedFullTaxAmount * (fullGstPct / totalPct));
      fullRateRegAmount = roundCurrency(selectedFullTaxAmount - fullRateGstAmount);
    } else {
      fullRateGstAmount = 0;
      fullRateRegAmount = selectedFullTaxAmount;
    }
  }

  const actualGstOnAgreement = roundCurrency(agrVal * (actGstPct / 100));
  const actualRegOnAgreement = roundCurrency(agrVal * (actRegPct / 100));
  const totalActualTaxes = roundCurrency(actualGstOnAgreement + actualRegOnAgreement);

  const gstSaved = roundCurrency(fullRateGstAmount - actualGstOnAgreement);
  const regSaved = roundCurrency(fullRateRegAmount - actualRegOnAgreement);
  const totalTaxSavedByLowerAgreement = roundCurrency(selectedFullTaxAmount - totalActualTaxes);
  const taxSavedVsFullQuotedPackage = roundCurrency(taxOnFullQuotedPackage - totalActualTaxes);

  // Direct Quote Deduction: Quote - (Full Tax Inside Quote - Actual Lower Agreement Tax)
  const fairPackageDeductingTaxSavings = Math.max(
    0,
    roundCurrency(pkg - Math.max(0, totalTaxSavedByLowerAgreement))
  );

  const fairPackageAtSameBaseWithFullTax = roundCurrency(refBase + extras + totalBenchmarkTaxes);
  const fairPackageAtSameBaseWithActualTax = roundCurrency(refBase + extras + totalActualTaxes);
  const baseDifferenceVsBenchmark = roundCurrency(
    impliedNetBaseAfterAmenitiesAndTax - refBase
  );

  const bestFairAnchor =
    mode === 'benchmark_base' && refBase > 0
      ? fairPackageAtSameBaseWithActualTax
      : fairPackageDeductingTaxSavings;

  const negotiableReductionFromTaxOnly = Math.max(0, totalTaxSavedByLowerAgreement);
  const excessPocketedBySeller = roundCurrency(pkg - bestFairAnchor);
  const negotiableReductionTotal = Math.max(0, excessPocketedBySeller);
  const splitFiftyFiftyTargetPackage = Math.max(
    0,
    roundCurrency(pkg - negotiableReductionTotal * 0.5)
  );

  const fairTiers: FairTaxTier[] = (
    [
      ['fair_0', 'Fair 0 (As Quoted · 0%)', 0],
      ['fair_1', 'Fair 1 (25% Tax Split)', 25],
      ['fair_2', 'Fair 2 (50/50 Tax Split)', 50],
      ['fair_3', 'Fair 3 (100% Tax Benefit)', 100],
    ] as const
  ).map(([tierCode, title, sharePercentToBuyer]) => {
    const taxDiscountApplied = roundCurrency(
      negotiableReductionFromTaxOnly * (sharePercentToBuyer / 100)
    );
    return {
      tierCode,
      title,
      sharePercentToBuyer,
      taxDiscountApplied,
      targetPackagePrice: Math.max(0, roundCurrency(pkg - taxDiscountApplied)),
    };
  });

  return {
    impliedNetBaseAfterAmenitiesAndTax,
    fullRateGstAmount,
    fullRateRegAmount,
    totalFullRateTaxes: selectedFullTaxAmount,
    taxOnFullQuotedPackage,
    selectedFullTaxAmount,
    actualGstOnAgreement,
    actualRegOnAgreement,
    totalActualTaxes,
    gstSaved,
    regSaved,
    totalTaxSavedByLowerAgreement,
    taxSavedVsFullQuotedPackage,
    baseDifferenceVsBenchmark,
    fairPackageDeductingTaxSavings,
    fairPackageAtSameBaseWithFullTax,
    fairPackageAtSameBaseWithActualTax,
    splitFiftyFiftyTargetPackage,
    excessPocketedBySeller,
    negotiableReductionFromTaxOnly,
    negotiableReductionTotal,
    fairTiers,
  };
}
