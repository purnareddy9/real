import { createEmptyExpense, createEmptyPropertyOffer } from '@/data/defaults';
import { calculatePropertyCost } from '@/engine/costCalculator';
import { computeStandardEmi } from '@/engine/homeLoanEngine';
import { computeOfferLoanEligibleBreakdown } from '@/engine/loanCalculator';
import { computeCashReadiness } from '@/services/fundingAccountsService';
import type { PropertyCostBreakdown, PropertyOffer } from '@/types/property';
import { roundCurrency } from '@/utils/formatters';

export type EstimatorTab = 'basics' | 'addons' | 'taxes' | 'loan';

export interface QuickExtraExpense {
  id: string;
  name: string;
  amount: number;
  section: 'section_c' | 'section_d';
}

export interface QuickEstimateInputs {
  flatSizeSft: number;
  baseRatePerSft: number;
  floorNumber: number;
  floorRiseStartsFromFloor: number;
  floorRisePerSftPerFloor: number;
  facingPerSft: number;
  amenitiesAndParking: number;
  corpusPerSft: number;
  maintenancePerSftPerMonth: number;
  maintenanceMonths: number;
  extraExpenses: QuickExtraExpense[];
  gstPercent: number;
  gstAppliesTo: 'base_only' | 'base_plus_amenities_rise';
  regPercent: number;
  ltvPercent: number;
  interestRatePercent: number;
  tenureYears: number;
}

export const DEFAULT_ESTIMATE: QuickEstimateInputs = {
  flatSizeSft: 1350,
  baseRatePerSft: 6800,
  floorNumber: 6,
  floorRiseStartsFromFloor: 5,
  floorRisePerSftPerFloor: 25,
  facingPerSft: 100,
  amenitiesAndParking: 600000,
  corpusPerSft: 50,
  maintenancePerSftPerMonth: 3,
  maintenanceMonths: 24,
  extraExpenses: [],
  gstPercent: 5,
  gstAppliesTo: 'base_plus_amenities_rise',
  regPercent: 7.5,
  ltvPercent: 80,
  interestRatePercent: 8.5,
  tenureYears: 20,
};

export const ZERO_ESTIMATE: QuickEstimateInputs = {
  flatSizeSft: 0,
  baseRatePerSft: 0,
  floorNumber: 0,
  floorRiseStartsFromFloor: 5,
  floorRisePerSftPerFloor: 0,
  facingPerSft: 0,
  amenitiesAndParking: 0,
  corpusPerSft: 0,
  maintenancePerSftPerMonth: 0,
  maintenanceMonths: 0,
  extraExpenses: [],
  gstPercent: 0,
  gstAppliesTo: 'base_plus_amenities_rise',
  regPercent: 0,
  ltvPercent: 80,
  interestRatePercent: 8.5,
  tenureYears: 20,
};

/**
 * Fixed ₹90L → ₹1.13 Cr benchmark derived from real statutory & handover math
 * (5% GST + 7.5% Reg on Package A, ₹6L amenities, ₹2.25L PLC/rise, ₹1.83L corpus/maint, ₹50k utilities).
 */
export const BENCHMARK_HOOK_GAP = {
  basePrice: 9000000,
  floorRiseRate: 25,
  facingRate: 100,
  floorRiseAndFacing: 225000,
  amenities: 600000,
  gstPercent: 5,
  gstAmount: 491250,
  regPercent: 7.5,
  regAmount: 736875,
  corpusRate: 50,
  maintenanceMonths: 24,
  corpusAndMaintenance: 183000,
  docWaterMeter: 50000,
  hiddenDelta: 2286125,
  grandTotal: 11286125,
} as const;

export interface QuickEstimateCalculated {
  sft: number;
  basicCost: number;
  chargeableFloors: number;
  floorRiseCost: number;
  facingCost: number;
  amenities: number;
  corpusAmount: number;
  maintenanceAmount: number;
  corpusAndMaintenanceTotal: number;
  extraSecD: number;
  handover: number;
  basicPackageA: number;
  gstAmount: number;
  regAmount: number;
  totalTaxes: number;
  grandTotal: number;
  effectivePerSft: number;
  hiddenDelta: number;
  hiddenMarkupPct: number;
  eligibleLoanBase: number;
  bankLoan: number;
  builderDownPayment: number;
  unfinancedCharges: number;
  totalUpfrontCashNeeded: number;
  balanceCashAfterPaid: number;
  extraCashNeeded: number;
  cashSurplus: number;
  monthlyEmi: number;
  pctBase: number;
  pctTaxes: number;
  pctAmenitiesHandover: number;
}

export interface QuickEstimateEvaluation {
  offer: PropertyOffer;
  breakdown: PropertyCostBreakdown;
  calc: QuickEstimateCalculated;
}

/**
 * Translates Quick Estimator inputs into a canonical PropertyOffer for calculation,
 * PDF cost-sheet printing, and saving into Offer Comparison.
 */
export function buildOfferFromQuickEstimate(inputs: QuickEstimateInputs): PropertyOffer {
  const sft = Math.max(0, inputs.flatSizeSft || 0);
  const basicCost = roundCurrency(sft * Math.max(0, inputs.baseRatePerSft));
  const chargeableFloors =
    sft > 0 && inputs.floorNumber >= inputs.floorRiseStartsFromFloor
      ? Math.max(0, inputs.floorNumber - inputs.floorRiseStartsFromFloor + 1)
      : 0;
  const corpusAmount = roundCurrency(sft * Math.max(0, inputs.corpusPerSft));
  const maintenanceAmount = roundCurrency(
    sft * Math.max(0, inputs.maintenancePerSftPerMonth) * Math.max(0, inputs.maintenanceMonths)
  );

  const baseOffer = createEmptyPropertyOffer(
    `Quick Estimate (${sft} SFT · Floor ${inputs.floorNumber})`
  );

  return {
    ...baseOffer,
    pricingMode: 'itemized',
    taxMode: 'detailed',
    loanLtvPercent: Math.min(100, Math.max(0, inputs.ltvPercent)),
    basicInfo: {
      ...baseOffer.basicInfo,
      builderOrSellerName: 'Quick Estimate',
      projectName: `${sft} SFT · Floor ${inputs.floorNumber}`,
      propertyType: 'Apartment',
      configuration: '3 BHK',
      flatSizeSft: sft,
      floorNumber: inputs.floorNumber,
      totalFloors: Math.max(inputs.floorNumber + 4, 15),
      facing: inputs.facingPerSft > 0 ? 'East' : 'North',
      possessionDate: 'Dec 2027',
      saleType: 'New Property',
      notes: 'Created from Home Quick Estimator',
    },
    basicPrice: {
      pricePerSft: inputs.baseRatePerSft,
      totalBasicPrice: basicCost,
      lastEditedField: 'per_sft',
    },
    floorRise: {
      ...baseOffer.floorRise,
      applicable: inputs.floorRisePerSftPerFloor > 0 && chargeableFloors > 0,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      startingFloor: inputs.floorRiseStartsFromFloor,
      selectedFloor: inputs.floorNumber,
      rate: inputs.floorRisePerSftPerFloor,
    },
    facingCharges: {
      ...baseOffer.facingCharges,
      applicable: inputs.facingPerSft > 0,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: inputs.facingPerSft,
    },
    amenitiesAndParking: {
      ...baseOffer.amenitiesAndParking,
      amenities: {
        inclusion: inputs.amenitiesAndParking > 0 ? 'additional' : 'not_applicable',
        amount: Math.max(0, inputs.amenitiesAndParking),
      },
    },
    gst: {
      ...baseOffer.gst,
      applicable: inputs.gstPercent > 0,
      includedInQuotedPrice: false,
      calculationMethod:
        inputs.gstAppliesTo === 'base_only'
          ? 'percentage_basic'
          : 'percentage_basic_amenities_floor_facing',
      percentage: inputs.gstPercent,
    },
    registration: {
      ...baseOffer.registration,
      applicable: inputs.regPercent > 0,
      includedInQuotedPrice: false,
      calculationMethod:
        inputs.gstAppliesTo === 'base_only'
          ? 'percentage_basic'
          : 'percentage_basic_amenities_floor_facing',
      registrationPercentage: inputs.regPercent,
    },
    additionalExpenses: [
      createEmptyExpense({
        name: 'Corpus Fund',
        calculationType: 'per_sft',
        ratePerSft: inputs.corpusPerSft,
        amount: corpusAmount,
        category: 'Corpus & Maintenance',
        costSheetSection: 'section_c',
        requirement: 'mandatory',
        includedInQuotedPrice: false,
        applicable: corpusAmount > 0,
        isConfirmed: true,
      }),
      createEmptyExpense({
        name: `Maintenance (${inputs.maintenanceMonths} Months)`,
        calculationType: 'per_sft_months',
        ratePerSft: inputs.maintenancePerSftPerMonth,
        months: inputs.maintenanceMonths,
        amount: maintenanceAmount,
        category: 'Corpus & Maintenance',
        costSheetSection: 'section_c',
        requirement: 'mandatory',
        includedInQuotedPrice: false,
        applicable: maintenanceAmount > 0,
        isConfirmed: true,
      }),
      ...inputs.extraExpenses
        .filter((e) => e.name.trim().length > 0 || e.amount > 0)
        .map((e) =>
          createEmptyExpense({
            name: e.name.trim() || 'Additional Charge',
            amount: Math.max(0, e.amount || 0),
            category:
              e.section === 'section_c'
                ? 'Corpus & Maintenance'
                : 'Utilities & Connections',
            costSheetSection: e.section,
            requirement: 'mandatory',
            includedInQuotedPrice: false,
            applicable: true,
            isConfirmed: true,
          })
        ),
    ],
  };
}

/**
 * Evaluates Quick Estimator figures by delegating cost, tax, loan eligibility,
 * EMI, and cash readiness math directly to PropValue's core engines.
 */
export function evaluateQuickEstimate(
  inputs: QuickEstimateInputs,
  usableCash: number,
  totalAlreadyPaid: number
): QuickEstimateEvaluation {
  const offer = buildOfferFromQuickEstimate(inputs);
  const breakdown = calculatePropertyCost(offer, { includeOptionalExpensesInTotal: true });
  const loanElig = computeOfferLoanEligibleBreakdown(offer, breakdown);

  const sft = Math.max(0, inputs.flatSizeSft || 0);
  const basicCost = roundCurrency(breakdown.basicPrice);
  const chargeableFloors =
    sft > 0 && inputs.floorNumber >= inputs.floorRiseStartsFromFloor
      ? Math.max(0, inputs.floorNumber - inputs.floorRiseStartsFromFloor + 1)
      : 0;
  const floorRiseCost = roundCurrency(breakdown.floorRise.amount);
  const facingCost = roundCurrency(breakdown.facingCharges.amount);
  const amenities = roundCurrency(breakdown.amenities.totalAdded + breakdown.parking.totalAdded);

  const corpusAmount = roundCurrency(sft * Math.max(0, inputs.corpusPerSft));
  const maintenanceAmount = roundCurrency(
    sft * Math.max(0, inputs.maintenancePerSftPerMonth) * Math.max(0, inputs.maintenanceMonths)
  );
  const corpusAndMaintenanceTotal = roundCurrency(corpusAmount + maintenanceAmount);

  const extraSecD = roundCurrency(
    inputs.extraExpenses
      .filter((e) => e.section === 'section_d')
      .reduce((sum, e) => sum + Math.max(0, e.amount || 0), 0)
  );
  const handover = roundCurrency(breakdown.otherExpenses.totalAdded);

  const basicPackageA = roundCurrency(basicCost + floorRiseCost + facingCost + amenities);
  const gstAmount = roundCurrency(breakdown.gst.amount);
  const regAmount = roundCurrency(breakdown.registration.totalAdded);
  const totalTaxes = roundCurrency(gstAmount + regAmount);

  const grandTotal = roundCurrency(breakdown.totalEstimatedPurchaseCost);
  const effectivePerSft = sft > 0 ? roundCurrency(grandTotal / sft) : 0;
  const hiddenDelta = roundCurrency(grandTotal - basicCost);
  const hiddenMarkupPct = basicCost > 0 ? (hiddenDelta / basicCost) * 100 : 0;

  const eligibleLoanBase = loanElig.eligibleLoanBase;
  const bankLoan = roundCurrency(
    (eligibleLoanBase * Math.min(90, Math.max(0, inputs.ltvPercent))) / 100
  );
  const builderDownPayment = roundCurrency(eligibleLoanBase - bankLoan);
  const unfinancedCharges = loanElig.nonFinancedExtras;
  const totalUpfrontCashNeeded = roundCurrency(builderDownPayment + unfinancedCharges);

  const readiness = computeCashReadiness(
    totalUpfrontCashNeeded,
    usableCash,
    totalAlreadyPaid
  );
  const monthlyEmi = roundCurrency(
    computeStandardEmi(bankLoan, inputs.interestRatePercent, Math.max(1, inputs.tenureYears) * 12)
  );

  const safeTotal = Math.max(1, grandTotal);
  const pctBase = (roundCurrency(basicCost + floorRiseCost + facingCost) / safeTotal) * 100;
  const pctTaxes = (totalTaxes / safeTotal) * 100;
  const pctAmenitiesHandover = ((amenities + handover) / safeTotal) * 100;

  return {
    offer,
    breakdown,
    calc: {
      sft,
      basicCost,
      chargeableFloors,
      floorRiseCost,
      facingCost,
      amenities,
      corpusAmount,
      maintenanceAmount,
      corpusAndMaintenanceTotal,
      extraSecD,
      handover,
      basicPackageA,
      gstAmount,
      regAmount,
      totalTaxes,
      grandTotal,
      effectivePerSft,
      hiddenDelta,
      hiddenMarkupPct,
      eligibleLoanBase,
      bankLoan,
      builderDownPayment,
      unfinancedCharges,
      totalUpfrontCashNeeded,
      balanceCashAfterPaid: readiness.remainingCashToPay,
      extraCashNeeded: readiness.extraNeeded,
      cashSurplus: readiness.surplus,
      monthlyEmi,
      pctBase,
      pctTaxes,
      pctAmenitiesHandover,
    },
  };
}
