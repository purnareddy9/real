import type { PropertyCostBreakdown, PropertyOffer } from '@/types/property';
import { calculatePropertyCost, type CalculationOptions } from '@/engine/costCalculator';
import { roundCurrency } from '@/utils/formatters';

export interface OfferLoanEligibleBreakdown {
  basicCostA: number;
  countedGst: number;
  corpusFund: number;
  maintenanceCharges: number;
  corpusAndMaintenance: number;
  eligibleLoanBase: number; // Basic Cost (A) + GST + Corpus Fund + Maintenance Charges
  nonFinancedExtras: number; // Documentation fee, Reg/Stamp, Utilities & Other
}

function isCorpusExpense(item: { name?: string }): boolean {
  return /corpus/i.test(item.name || '');
}

function isMaintenanceExpense(item: { name?: string }): boolean {
  return /maint/i.test(item.name || '');
}

/**
 * Computes the bank-loan-eligible project base for an offer:
 * Basic Cost (A) + GST + Corpus Fund + Maintenance Charges,
 * keeping Documentation fees, Registration/Stamp Duty, and utility charges separate.
 */
export function computeOfferLoanEligibleBreakdown(
  offer: PropertyOffer,
  breakdown: PropertyCostBreakdown
): OfferLoanEligibleBreakdown {
  const basicCostA = roundCurrency(
    (offer.pricingMode === 'all_inclusive'
      ? breakdown.quotedPackagePrice
      : breakdown.basicPrice) +
      (breakdown.floorRise.includedInPackage ? 0 : breakdown.floorRise.amount) +
      (breakdown.facingCharges.includedInPackage ? 0 : breakdown.facingCharges.amount) +
      breakdown.amenities.totalAdded +
      breakdown.parking.totalAdded
  );

  const countedGst = breakdown.gst.includedInPackage ? 0 : breakdown.gst.amount;

  let corpusFund = 0;
  let maintenanceCharges = 0;
  for (const item of breakdown.otherExpenses.items) {
    if (!item.countedInTotal || item.includedInQuotedPrice) continue;
    if (isCorpusExpense(item)) {
      corpusFund += item.amount;
    } else if (isMaintenanceExpense(item) || item.category === 'Corpus & Maintenance') {
      maintenanceCharges += item.amount;
    }
  }
  corpusFund = roundCurrency(corpusFund);
  maintenanceCharges = roundCurrency(maintenanceCharges);
  const corpusAndMaintenance = roundCurrency(corpusFund + maintenanceCharges);

  const eligibleLoanBase = roundCurrency(basicCostA + countedGst + corpusAndMaintenance);
  const nonFinancedExtras = roundCurrency(
    Math.max(0, breakdown.totalEstimatedPurchaseCost - eligibleLoanBase)
  );

  return {
    basicCostA,
    countedGst,
    corpusFund,
    maintenanceCharges,
    corpusAndMaintenance,
    eligibleLoanBase,
    nonFinancedExtras,
  };
}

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

export type WorkOrderExecutionParty = 'builder_side' | 'buyer_side';

export interface Section194IaTdsInfo {
  applicable: boolean;
  thresholdInr: number;
  considerationAmount: number;
  tdsRatePercent: number;
  tdsAmount: number;
  netToSellerAfterTds: number;
}

/**
 * Indian Income Tax Section 194-IA (Form 26QB) 1% TDS helper.
 * Applies when property sale consideration / stamp duty value is ₹50,00,000+ (not loan amount alone).
 * TDS is deducted from the seller/builder payment rather than added on top of purchase price.
 */
export function computeSection194IaTds(considerationAmount: number): Section194IaTdsInfo {
  const safe = Math.max(0, roundCurrency(considerationAmount || 0));
  const applicable = safe >= 5000000;
  const tdsAmount = applicable ? roundCurrency(safe * 0.01) : 0;
  return {
    applicable,
    thresholdInr: 5000000,
    considerationAmount: safe,
    tdsRatePercent: 1,
    tdsAmount,
    netToSellerAfterTds: roundCurrency(safe - tdsAmount),
  };
}

export interface WorkOrderComparisonInput {
  totalPropertyValue: number;
  executionParty: WorkOrderExecutionParty;
  fullRegGstPercent: number;
  fullRegStampDutyPercent: number;
  registrationSharePercent: number; // e.g. 51
  splitRegGstPercent: number; // e.g. 5
  splitRegStampDutyPercent: number; // e.g. 7.5
  workOrderGstPercent: number; // e.g. 18
  workOrderStampDutyPercent?: number; // e.g. 0 or 0.5
  sroGuidelineValue?: number; // Optional Govt circle value check
  ltvPercent?: number; // e.g. 80
  additionalLoanEligibleCharges?: number; // e.g. Corpus Fund + Maintenance Charges
  includeGstAndExtrasInOptionALoan?: boolean; // Bank LTV on Basic + GST + Corpus + Maint
  workOrderIncludesCostInLoan?: boolean; // Bank funds (Reg + Work Order Cost) when enabled
  workOrderLoanUsesFullCostSheet?: boolean; // Optional: sanction Option B loan on Option A's Full Cost Sheet Base
  workOrderLtvPercent?: number; // Default 75% recommended (override allowed up to 100%)
  bankFinancesBuilderWorkOrder?: boolean; // Legacy alias for builder_side composite loan
  buyerMarginalTaxSlabPercent?: number; // e.g. 31.2 for Sec 56(2)(x) risk
}

export interface WorkOrderComparisonResult {
  totalPropertyValue: number;
  registrationSharePercent: number;
  workOrderSharePercent: number;

  // Option A: Full 100% Registration
  fullRegBase: number;
  fullRegGst: number;
  fullRegStampDuty: number;
  fullRegTotalTaxes: number;
  fullRegEffectiveTaxPercent: number;
  fullRegGrandTotal: number;
  fullRegLoanBase: number;
  fullRegDownPaymentPercent: number;
  fullRegBuilderDownPayment: number;
  fullRegUnfinancedTaxesAndExtras: number;
  fullRegEligibleLoan: number;
  fullRegUpfrontCash: number;
  fullRegSection194IaTds: number;

  // Option B: Split Registration + Work Order
  splitRegBase: number;
  splitWorkOrderBase: number;
  stampDutyAssessmentBase: number;
  splitRegGst: number;
  splitRegStampDuty: number;
  splitWorkOrderGst: number;
  splitWorkOrderStampDuty: number;
  splitTotalDirectTaxes: number;
  section56ExposureBase: number;
  section56EstimatedTax: number;
  splitTotalTaxesInclRisk: number;
  splitEffectiveTaxPercent: number;
  splitGrandTotal: number;
  splitLoanBase: number;
  splitAppliedLtvPercent: number;
  splitDownPaymentPercent: number;
  splitLoanBaseDownPayment: number;
  splitUnfinancedTaxesAndExtras: number;
  splitEligibleLoan: number;
  splitUpfrontCash: number;
  splitSection194IaTds: number;
  splitSection194MTds: number;

  // Comparison & Break-even
  taxDeltaWorkOrderMinusFull: number; // >0 means Work Order costs MORE; <0 means Work Order SAVES
  directTaxDeltaOnly: number;
  extraCashRequiredForWorkOrder: number;
  lostLoanEligibility: number;
  breakEvenWorkOrderTotalTaxPercent: number;
  recommendedApproach: 'full_registration' | 'work_order' | 'tie';
  verdictHeadline: string;
  verdictReason: string;
}

/**
 * Compares 100% Full Registration vs a Split Registration + Work Order structure
 * (e.g., 51% Registration + 49% Work Order @ 18% GST), distributing all GST, Stamp Duty,
 * Section 56(2)(x) circle-rate income tax risk, Section 194-IA/194M TDS obligations, and
 * home loan LTV / upfront cash implications.
 */
export function compareFullRegistrationVsWorkOrder(
  input: WorkOrderComparisonInput
): WorkOrderComparisonResult {
  const totalVal = Math.max(0, roundCurrency(input.totalPropertyValue || 0));
  const regSharePct = Math.max(1, Math.min(99, Number(input.registrationSharePercent || 51)));
  const woSharePct = Math.round((100 - regSharePct) * 100) / 100;

  const fullGstPct = Math.max(0, Number(input.fullRegGstPercent || 0));
  const fullRegPct = Math.max(0, Number(input.fullRegStampDutyPercent || 0));
  const splitGstPct = Math.max(0, Number(input.splitRegGstPercent || 0));
  const splitRegPct = Math.max(0, Number(input.splitRegStampDutyPercent || 0));
  const woGstPct = Math.max(0, Number(input.workOrderGstPercent || 0));
  const woStampPct = Math.max(0, Number(input.workOrderStampDutyPercent || 0));
  const ltvPct = Math.max(0, Math.min(100, Number(input.ltvPercent ?? 80)));
  const sroVal = Math.max(0, roundCurrency(input.sroGuidelineValue || 0));
  const buyerSlabPct = Math.max(0, Math.min(60, Number(input.buyerMarginalTaxSlabPercent ?? 31.2)));

  // Option A: Full 100% Registration
  const fullRegGst = roundCurrency(totalVal * (fullGstPct / 100));
  const fullRegStampDuty = roundCurrency(totalVal * (fullRegPct / 100));
  const fullRegTotalTaxes = roundCurrency(fullRegGst + fullRegStampDuty);
  const fullRegEffectiveTaxPercent =
    totalVal > 0 ? Math.round((fullRegTotalTaxes / totalVal) * 100000) / 1000 : 0;
  const corpusAndMaint = Math.max(0, roundCurrency(input.additionalLoanEligibleCharges || 0));
  const fullRegGrandTotal = roundCurrency(totalVal + corpusAndMaint + fullRegTotalTaxes);
  const fullRegLoanBase = input.includeGstAndExtrasInOptionALoan
    ? roundCurrency(totalVal + fullRegGst + corpusAndMaint)
    : totalVal;
  const fullRegEligibleLoan = roundCurrency(fullRegLoanBase * (ltvPct / 100));
  const fullRegDownPaymentPercent = roundCurrency(100 - ltvPct);
  const fullRegBuilderDownPayment = roundCurrency(fullRegLoanBase - fullRegEligibleLoan);
  const fullRegUnfinancedTaxesAndExtras = roundCurrency(
    Math.max(0, fullRegGrandTotal - fullRegLoanBase)
  );
  const fullRegUpfrontCash = roundCurrency(
    fullRegBuilderDownPayment + fullRegUnfinancedTaxesAndExtras
  );
  const fullRegSection194IaTds = computeSection194IaTds(totalVal).tdsAmount;

  // Option B: Split Registration (e.g. 51%) + Work Order (e.g. 49%)
  const splitRegBase = roundCurrency(totalVal * (regSharePct / 100));
  const splitWorkOrderBase = roundCurrency(totalVal - splitRegBase);
  const stampDutyAssessmentBase = Math.max(splitRegBase, sroVal);

  const splitRegGst = roundCurrency(splitRegBase * (splitGstPct / 100));
  const splitRegStampDuty = roundCurrency(stampDutyAssessmentBase * (splitRegPct / 100));
  const splitWorkOrderGst = roundCurrency(splitWorkOrderBase * (woGstPct / 100));
  const splitWorkOrderStampDuty = roundCurrency(splitWorkOrderBase * (woStampPct / 100));
  const splitTotalDirectTaxes = roundCurrency(
    splitRegGst + splitRegStampDuty + splitWorkOrderGst + splitWorkOrderStampDuty
  );

  // Sec 56(2)(x) Income Tax trigger when SRO Guideline Value > 110% of Registered Price (diff > ₹50k)
  const safeHarborThreshold = roundCurrency(splitRegBase * 1.1);
  const section56ExposureBase =
    sroVal > 0 && sroVal > safeHarborThreshold && sroVal - splitRegBase > 50000
      ? roundCurrency(sroVal - splitRegBase)
      : 0;
  const section56EstimatedTax =
    section56ExposureBase > 0
      ? roundCurrency(section56ExposureBase * (buyerSlabPct / 100))
      : 0;

  const splitTotalTaxesInclRisk = roundCurrency(splitTotalDirectTaxes + section56EstimatedTax);
  const splitEffectiveTaxPercent =
    totalVal > 0 ? Math.round((splitTotalTaxesInclRisk / totalVal) * 100000) / 1000 : 0;
  const splitGrandTotal = roundCurrency(totalVal + corpusAndMaint + splitTotalTaxesInclRisk);

  const woLtvPct = Math.max(0, Math.min(100, Number(input.workOrderLtvPercent ?? 75)));
  const useFullCostSheetLoanBase = Boolean(input.workOrderLoanUsesFullCostSheet);
  const financeCompositeWo =
    useFullCostSheetLoanBase ||
    Boolean(input.workOrderIncludesCostInLoan) ||
    (input.executionParty === 'builder_side' && Boolean(input.bankFinancesBuilderWorkOrder));
  const splitLoanBase = useFullCostSheetLoanBase
    ? fullRegLoanBase
    : financeCompositeWo
    ? input.includeGstAndExtrasInOptionALoan
      ? roundCurrency(totalVal + splitRegGst + splitWorkOrderGst + corpusAndMaint)
      : totalVal
    : input.includeGstAndExtrasInOptionALoan
    ? roundCurrency(splitRegBase + splitRegGst + corpusAndMaint)
    : splitRegBase;
  const splitAppliedLtvPercent = financeCompositeWo ? woLtvPct : ltvPct;
  const splitEligibleLoan = roundCurrency(splitLoanBase * (splitAppliedLtvPercent / 100));
  const splitDownPaymentPercent = roundCurrency(100 - splitAppliedLtvPercent);
  const splitLoanBaseDownPayment = roundCurrency(splitLoanBase - splitEligibleLoan);
  const splitUnfinancedTaxesAndExtras = roundCurrency(
    Math.max(0, splitGrandTotal - splitLoanBase)
  );
  const splitUpfrontCash = roundCurrency(
    splitLoanBaseDownPayment + splitUnfinancedTaxesAndExtras
  );

  const splitSection194IaTds = computeSection194IaTds(splitRegBase).tdsAmount;
  // Sec 194M: 2% TDS when an individual/HUF pays > ₹50L in a FY to a contractor
  const splitSection194MTds =
    input.executionParty === 'buyer_side' && splitWorkOrderBase > 5000000
      ? roundCurrency(splitWorkOrderBase * 0.02)
      : 0;

  const directTaxDeltaOnly = roundCurrency(splitTotalDirectTaxes - fullRegTotalTaxes);
  const taxDeltaWorkOrderMinusFull = roundCurrency(splitTotalTaxesInclRisk - fullRegTotalTaxes);
  const extraCashRequiredForWorkOrder = roundCurrency(splitUpfrontCash - fullRegUpfrontCash);
  const lostLoanEligibility = roundCurrency(fullRegEligibleLoan - splitEligibleLoan);

  const fullCombinedPct = fullGstPct + fullRegPct;
  const splitRegCombinedPct = splitGstPct + splitRegPct;
  // Break-even Work Order total % where Option B tax == Option A tax
  const breakEvenWorkOrderTotalTaxPercent =
    woSharePct > 0
      ? Math.max(
          0,
          Math.round(
            ((fullCombinedPct - (regSharePct / 100) * splitRegCombinedPct) / (woSharePct / 100)) *
              100
          ) / 100
        )
      : 0;

  let recommendedApproach: WorkOrderComparisonResult['recommendedApproach'] = 'tie';
  let verdictHeadline = 'Both Options Have Identical Total Taxes';
  let verdictReason =
    'Direct taxes are equal across both structures; compare home loan eligibility and documentation safety.';

  const roundedDeltaText = `₹${Math.round(Math.abs(taxDeltaWorkOrderMinusFull)).toLocaleString('en-IN')}`;
  if (taxDeltaWorkOrderMinusFull > 0) {
    recommendedApproach = 'full_registration';
    verdictHeadline = 'Go With Full 100% Registration Value';
    verdictReason =
      input.executionParty === 'buyer_side'
        ? `Full registration saves you ${roundedDeltaText} in taxes vs buyer-side Work Order (${woGstPct}% works-contract GST exceeds ${fullCombinedPct}% combined GST+Reg), keeps higher bank loan eligibility, and avoids Sec 194M / 56(2)(x) compliance risk.`
        : `Full registration saves you ${roundedDeltaText} in direct taxes because ${woGstPct}% Work Order GST is higher than ${fullCombinedPct}% combined builder GST + Stamp Duty.`;
  } else if (taxDeltaWorkOrderMinusFull < 0) {
    recommendedApproach = 'work_order';
    verdictHeadline =
      input.executionParty === 'buyer_side'
        ? 'Work Order Saves Tax Only On Paper — Check Cash & Risk'
        : 'Work Order Split Saves Direct Taxes';
    verdictReason =
      input.executionParty === 'buyer_side'
        ? `At ${woGstPct}% Work Order rate (< ${breakEvenWorkOrderTotalTaxPercent}% break-even), taxes are lower by ${roundedDeltaText}, but a buyer-side work order still lowers bank loan eligibility (${splitAppliedLtvPercent}% cap / no GST-corpus funding), requires extra upfront cash, and mandates contractor GST invoices.`
        : `At ${woGstPct}% Work Order GST (< ${breakEvenWorkOrderTotalTaxPercent}% break-even), the ${regSharePct}/${woSharePct} split saves ${roundedDeltaText} in direct taxes.`;
  }

  return {
    totalPropertyValue: totalVal,
    registrationSharePercent: regSharePct,
    workOrderSharePercent: woSharePct,
    fullRegBase: totalVal,
    fullRegGst,
    fullRegStampDuty,
    fullRegTotalTaxes,
    fullRegEffectiveTaxPercent,
    fullRegGrandTotal,
    fullRegLoanBase,
    fullRegDownPaymentPercent,
    fullRegBuilderDownPayment,
    fullRegUnfinancedTaxesAndExtras,
    fullRegEligibleLoan,
    fullRegUpfrontCash,
    fullRegSection194IaTds,
    splitRegBase,
    splitWorkOrderBase,
    stampDutyAssessmentBase,
    splitRegGst,
    splitRegStampDuty,
    splitWorkOrderGst,
    splitWorkOrderStampDuty,
    splitTotalDirectTaxes,
    section56ExposureBase,
    section56EstimatedTax,
    splitTotalTaxesInclRisk,
    splitEffectiveTaxPercent,
    splitGrandTotal,
    splitLoanBase,
    splitAppliedLtvPercent,
    splitDownPaymentPercent,
    splitLoanBaseDownPayment,
    splitUnfinancedTaxesAndExtras,
    splitEligibleLoan,
    splitUpfrontCash,
    splitSection194IaTds,
    splitSection194MTds,
    taxDeltaWorkOrderMinusFull,
    directTaxDeltaOnly,
    extraCashRequiredForWorkOrder,
    lostLoanEligibility,
    breakEvenWorkOrderTotalTaxPercent,
    recommendedApproach,
    verdictHeadline,
    verdictReason,
  };
}
