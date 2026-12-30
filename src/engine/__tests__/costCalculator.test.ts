import { describe, expect, it } from 'vitest';
import { calculatePropertyCost } from '@/engine/costCalculator';
import { compareProperties, compareTwoOffersHeadToHead } from '@/engine/comparisonEngine';
import { buildCostSheetData } from '@/services/costSheetBuilder';
import {
  applyQuoteDiscountToOffer,
  decodeSharedQuote,
  encodeSharedQuote,
  type SharedQuotePayload,
} from '@/services/quoteShareService';
import {
  buildNegotiationScenarios,
  calculateAgreementNegotiationPlan,
  calculateAgreementTaxArbitrage,
  calculateLoanPlan,
  compareFullRegistrationVsWorkOrder,
  computeOfferLoanEligibleBreakdown,
  computeSection194IaTds,
} from '@/engine/loanCalculator';
import {
  createEmptyCustomTax,
  createEmptyExpense,
  createEmptyPropertyOffer,
  createSampleOffers,
} from '@/data/defaults';
import { formatCurrency } from '@/utils/formatters';

describe('calculatePropertyCost', () => {
  it('applies default 12.5% simplified tax (5% GST + 7.5% Registration) on basic price', () => {
    const offer = createEmptyPropertyOffer('Test A');
    offer.basicInfo.flatSizeSft = 1500;
    offer.basicPrice = {
      pricePerSft: 6000,
      totalBasicPrice: 0,
      lastEditedField: 'per_sft',
    };

    const result = calculatePropertyCost(offer);
    expect(result.basicPrice).toBe(9000000);
    expect(result.effectiveBasicPricePerSft).toBe(6000);
    expect(result.gst.amount).toBe(450000); // 5%
    expect(result.registration.registrationFee).toBe(675000); // 7.5%
    expect(result.totalEstimatedPurchaseCost).toBe(10125000);
    expect(result.allInclusivePricePerSft).toBe(6750);
    expect(result.isEstimated).toBe(true);
    expect(result.hasCriticalMissingData).toBe(false);
  });

  it('applies 5% GST and 7.5% Registration on Basic + Additional Amenities in simplified mode', () => {
    const offer = createEmptyPropertyOffer('Test GST & Reg Amenities');
    offer.basicInfo.flatSizeSft = 1350;
    offer.basicPrice = {
      pricePerSft: 6800,
      totalBasicPrice: 0,
      lastEditedField: 'per_sft',
    };
    offer.amenitiesAndParking.amenities = {
      inclusion: 'additional',
      amount: 600000,
    };

    const result = calculatePropertyCost(offer);
    expect(result.basicPrice).toBe(9180000);
    expect(result.amenities.totalAdded).toBe(600000);
    expect(result.gst.taxableBase).toBe(9780000);
    expect(result.gst.amount).toBe(489000); // 5% of (91,80,000 + 6,00,000)
    expect(result.registration.taxableBase).toBe(9780000);
    expect(result.registration.registrationFee).toBe(733500); // 7.5% of (91,80,000 + 6,00,000)
    expect(result.totalEstimatedPurchaseCost).toBe(9180000 + 600000 + 489000 + 733500);

    // All-Inclusive package with included amenities (₹6,00,000), GST (5%), Reg (7.5%)
    const pkgOffer = createEmptyPropertyOffer('Pkg GST & Reg Amenities');
    pkgOffer.basicInfo.flatSizeSft = 1350;
    pkgOffer.pricingMode = 'all_inclusive';
    pkgOffer.allInclusivePackage = {
      quotedPackagePrice: 11200000,
      includedComponents: {
        floorRise: false,
        facingCharges: false,
        amenities: true,
        parking: false,
        gst: true,
        registration: true,
        stampDuty: false,
      },
    };
    pkgOffer.amenitiesAndParking.amenities = {
      inclusion: 'included',
      amount: 600000,
    };

    const pkgResult = calculatePropertyCost(pkgOffer);
    // Fixed included = 6,00,000 + 12.5% * 6,00,000 (75,000) = 6,75,000
    // Implied base = (1,12,00,000 - 6,75,000) / 1.125 = 93,55,556
    expect(Math.round(pkgResult.impliedPackage?.impliedBasicPrice ?? 0)).toBe(9355556);
    expect(Math.round(pkgResult.impliedPackage?.includedGst ?? 0)).toBe(497778);
    expect(Math.round(pkgResult.impliedPackage?.includedRegistration ?? 0)).toBe(746667);
  });

  it('supports base price only, base + amenities, and base + amenities + floor rise + facing dropdown options for both GST and registration', () => {
    const offer = createEmptyPropertyOffer('Basis Switcher');
    offer.basicInfo.flatSizeSft = 1350;
    offer.basicPrice = { pricePerSft: 6800, totalBasicPrice: 9180000, lastEditedField: 'per_sft' };
    offer.amenitiesAndParking.amenities = { inclusion: 'additional', amount: 600000 };
    offer.floorRise = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'total_per_sft',
      startingFloor: 5,
      selectedFloor: 6,
      rate: 50, // 67,500
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    offer.facingCharges = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: 100, // 1,35,000
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };

    // 1. Base Price only for both
    offer.gst.calculationMethod = 'percentage_basic';
    offer.registration.calculationMethod = 'percentage_basic';
    let res = calculatePropertyCost(offer);
    expect(res.gst.taxableBase).toBe(9180000);
    expect(res.gst.amount).toBe(459000);
    expect(res.registration.taxableBase).toBe(9180000);
    expect(res.registration.registrationFee).toBe(688500);

    // 2. Base + Amenities for GST, Base + Amenities + Floor Rise & Facing for Registration
    offer.gst.calculationMethod = 'percentage_basic_amenities';
    offer.registration.calculationMethod = 'percentage_basic_amenities_floor_facing';
    res = calculatePropertyCost(offer);
    expect(res.gst.taxableBase).toBe(9780000);
    expect(res.gst.amount).toBe(489000);
    expect(res.registration.taxableBase).toBe(9982500); // 91,80,000 + 6,00,000 + 67,500 + 1,35,000
    expect(res.registration.registrationFee).toBe(748687.5);

    // 3. Base + Amenities + Floor Rise & Facing for GST too
    offer.gst.calculationMethod = 'percentage_basic_amenities_floor_facing';
    res = calculatePropertyCost(offer);
    expect(res.gst.taxableBase).toBe(9982500);
    expect(res.gst.amount).toBe(499125);
  });

  it('computes price per SFT from entered total basic price', () => {
    const offer = createEmptyPropertyOffer('Test B');
    offer.basicInfo.flatSizeSft = 1600;
    offer.basicPrice = {
      pricePerSft: 0,
      totalBasicPrice: 8800000,
      lastEditedField: 'total',
    };

    const result = calculatePropertyCost(offer);
    expect(result.basicPrice).toBe(8800000);
    expect(result.effectiveBasicPricePerSft).toBe(5500);
  });

  it('calculates floor rise across all 4 modes and supports manual override and included mode', () => {
    const offer = createEmptyPropertyOffer('Floor Test');
    offer.basicInfo.flatSizeSft = 1000;
    offer.basicPrice = { pricePerSft: 5000, totalBasicPrice: 5000000, lastEditedField: 'per_sft' };

    // 1. per_sft: floor 7, start 5 -> 3 chargeable floors * 20/sft * 1000 = 60,000
    offer.floorRise = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      startingFloor: 5,
      selectedFloor: 7,
      rate: 20,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    let res = calculatePropertyCost(offer);
    expect(res.floorRise.chargeableFloors).toBe(3);
    expect(res.floorRise.amount).toBe(60000);

    // 2. per_floor: 3 * 25000 = 75,000
    offer.floorRise.calculationType = 'per_floor';
    offer.floorRise.rate = 25000;
    res = calculatePropertyCost(offer);
    expect(res.floorRise.amount).toBe(75000);

    // 3. percentage_basic: 2% of 5,000,000 = 100,000
    offer.floorRise.calculationType = 'percentage_basic';
    offer.floorRise.rate = 2;
    res = calculatePropertyCost(offer);
    expect(res.floorRise.amount).toBe(100000);

    // 4. custom amount
    offer.floorRise.calculationType = 'custom';
    offer.floorRise.rate = 85000;
    res = calculatePropertyCost(offer);
    expect(res.floorRise.amount).toBe(85000);

    // 5. manual override
    offer.floorRise.manualOverrideEnabled = true;
    offer.floorRise.manualOverrideAmount = 50000;
    res = calculatePropertyCost(offer);
    expect(res.floorRise.amount).toBe(50000);
    expect(res.floorRise.isManualOverride).toBe(true);

    // 6. included in quoted price -> counted 0
    offer.floorRise.includedInQuotedPrice = true;
    res = calculatePropertyCost(offer);
    expect(res.floorRise.amount).toBe(0);
    expect(res.floorRise.includedInPackage).toBe(true);
  });

  it('never double-counts amenities, parking, GST, registration, or expenses marked included', () => {
    const offer = createEmptyPropertyOffer('No Double Count');
    offer.pricingMode = 'all_inclusive';
    offer.basicInfo.flatSizeSft = 1500;
    offer.basicPrice = { pricePerSft: 6000, totalBasicPrice: 9000000, lastEditedField: 'per_sft' };
    offer.allInclusivePackage = {
      quotedPackagePrice: 11200000,
      includedComponents: {
        floorRise: true,
        facingCharges: true,
        amenities: true,
        parking: true,
        gst: true,
        registration: true,
        stampDuty: true,
      },
    };

    // Even if user left amounts filled in these sections, they must NOT be added again
    offer.amenitiesAndParking.amenities = { inclusion: 'additional', amount: 300000 };
    offer.amenitiesAndParking.coveredCarParking = { inclusion: 'additional', amount: 250000 };
    offer.gst = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_basic',
      percentage: 5,
      customTaxableAmount: 0,
      manualAmount: 0,
    };
    offer.registration = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_agreement',
      registrationPercentage: 1.5,
      customTaxableAmount: 0,
      manualRegistrationAmount: 0,
      stampDutyUsePercentage: true,
      stampDutyPercentage: 5.5,
      stampDutyManualAmount: 0,
      transferDocumentationCharges: 20000,
    };
    offer.additionalExpenses = [
      createEmptyExpense({
        id: 'e1',
        name: 'Corpus',
        amount: 100000,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
      }),
      createEmptyExpense({
        id: 'e2',
        name: 'Maintenance',
        amount: 60000,
        includedInQuotedPrice: true, // already in quote
        requirement: 'mandatory',
      }),
    ];

    const res = calculatePropertyCost(offer);
    expect(res.amenities.totalAdded).toBe(0);
    expect(res.parking.totalAdded).toBe(0);
    expect(res.gst.amount).toBe(0);
    expect(res.registration.totalAdded).toBe(0);
    expect(res.otherExpenses.totalAdded).toBe(100000);
    expect(res.totalEstimatedPurchaseCost).toBe(11300000);
  });

  it('supports configurable GST & registration bases and optional expense toggle', () => {
    const offer = createEmptyPropertyOffer('Itemized Full');
    offer.taxMode = 'detailed';
    offer.basicInfo.flatSizeSft = 1000;
    offer.basicPrice = { pricePerSft: 5000, totalBasicPrice: 5000000, lastEditedField: 'per_sft' };
    offer.amenitiesAndParking.amenities = { inclusion: 'additional', amount: 200000 };
    offer.gst = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_basic_amenities',
      percentage: 5,
      customTaxableAmount: 0,
      manualAmount: 0,
    };
    offer.registration = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_agreement',
      registrationPercentage: 1,
      customTaxableAmount: 0,
      manualRegistrationAmount: 0,
      stampDutyUsePercentage: true,
      stampDutyPercentage: 5,
      stampDutyManualAmount: 0,
      transferDocumentationCharges: 10000,
    };
    offer.additionalExpenses = [
      createEmptyExpense({
        id: 'm1',
        name: 'Corpus',
        amount: 100000,
        requirement: 'mandatory',
      }),
      createEmptyExpense({
        id: 'o1',
        name: 'Legal',
        amount: 25000,
        requirement: 'optional',
      }),
    ];

    // Agreement value = 5,000,000 + 200,000 = 5,200,000
    // GST = 5% of 5,200,000 = 260,000
    // Reg = 1% of 5,200,000 = 52,000
    // Stamp duty = 5% of 5,200,000 = 260,000
    // Transfer = 10,000
    // Mandatory + Optional = 125,000
    const resWithOptional = calculatePropertyCost(offer, { includeOptionalExpensesInTotal: true });
    expect(resWithOptional.gst.amount).toBe(260000);
    expect(resWithOptional.registration.totalAdded).toBe(322000);
    expect(resWithOptional.totalEstimatedPurchaseCost).toBe(
      5000000 + 200000 + 260000 + 322000 + 125000
    );

    const resWithoutOptional = calculatePropertyCost(offer, {
      includeOptionalExpensesInTotal: false,
    });
    expect(resWithoutOptional.otherExpenses.totalAdded).toBe(100000);
    expect(resWithoutOptional.totalEstimatedPurchaseCost).toBe(
      5000000 + 200000 + 260000 + 322000 + 100000
    );
  });

  it('flags missing critical data and blocks Best Value recommendation', () => {
    const [offerA, offerB] = createSampleOffers();
    const incomplete = createEmptyPropertyOffer('Incomplete Offer');
    incomplete.basicInfo.builderOrSellerName = 'Seller X';

    const analysis = compareProperties([offerA, offerB, incomplete]);
    expect(analysis.canRecommendBestValue).toBe(false);
    expect(analysis.incompleteProperties).toHaveLength(1);
    expect(analysis.incompleteProperties[0].id).toBe(incomplete.id);
  });

  it('identifies cheapest offer and savings correctly across sample offers', () => {
    const samples = createSampleOffers();
    const analysis = compareProperties(samples);
    expect(analysis.canRecommendBestValue).toBe(true);
    expect(analysis.cheapestOption).not.toBeNull();
    expect(analysis.mostExpensiveOption).not.toBeNull();
    // Sample Offer A (Builder 6th fl = 1,12,79,700) beats Offer B (Investor 1.12Cr + 2.547L = 1,14,54,700)
    expect(analysis.cheapestOption?.offer.id).toBe('sample-offer-a');
    expect(analysis.cheapestOption?.breakdown.totalEstimatedPurchaseCost).toBe(11279700);
    expect(analysis.potentialSavings).toBeGreaterThan(0);
    expect(analysis.insights.length).toBeGreaterThan(0);
  });

  it('adds only excluded GST & registration in all-inclusive package when partially included', () => {
    const offer = createEmptyPropertyOffer('Partial Package');
    offer.pricingMode = 'all_inclusive';
    offer.taxMode = 'detailed';
    offer.basicInfo.flatSizeSft = 2000;
    offer.allInclusivePackage = {
      quotedPackagePrice: 10000000,
      includedComponents: {
        floorRise: true,
        facingCharges: true,
        amenities: true,
        parking: true,
        gst: false,
        registration: false,
        stampDuty: false,
      },
    };
    offer.gst = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_custom',
      percentage: 5,
      customTaxableAmount: 8000000,
      manualAmount: 0,
    };
    offer.registration = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_custom',
      registrationPercentage: 1,
      customTaxableAmount: 9000000,
      manualRegistrationAmount: 0,
      stampDutyUsePercentage: false,
      stampDutyPercentage: 0,
      stampDutyManualAmount: 450000,
      transferDocumentationCharges: 15000,
    };

    const res = calculatePropertyCost(offer);
    expect(res.gst.amount).toBe(400000);
    expect(res.registration.registrationFee).toBe(90000);
    expect(res.registration.stampDuty).toBe(450000);
    expect(res.registration.transferCharges).toBe(15000);
    expect(res.totalEstimatedPurchaseCost).toBe(10000000 + 400000 + 90000 + 450000 + 15000);
  });

  it('flags negative amounts with validation warnings and formats INR in Indian numbering', () => {
    const offer = createEmptyPropertyOffer('Negative Check');
    offer.basicInfo.flatSizeSft = 1000;
    offer.basicPrice = { pricePerSft: -500, totalBasicPrice: 0, lastEditedField: 'per_sft' };

    const res = calculatePropertyCost(offer);
    expect(res.hasCriticalMissingData).toBe(true);
    expect(res.warnings.some((w) => w.code === 'NEGATIVE_BASIC_PRICE')).toBe(true);
    expect(formatCurrency(11200000, 'INR', 'indian')).toBe('₹1,12,00,000');
  });

  it('compares up to 10 offers accurately and detects lower-base higher-final-cost traps', () => {
    const offers = Array.from({ length: 10 }, (_, idx) => {
      const o = createEmptyPropertyOffer(`Opt ${idx + 1}`);
      o.basicInfo.builderOrSellerName = `Seller ${idx + 1}`;
      o.basicInfo.flatSizeSft = 1500;
      o.basicPrice = {
        pricePerSft: 5000 + idx * 100,
        totalBasicPrice: (5000 + idx * 100) * 1500,
        lastEditedField: 'per_sft',
      };
      // Give Opt 1 huge additional expenses so it loses despite lowest basic price
      if (idx === 0) {
        o.additionalExpenses = [
          createEmptyExpense({
            id: 'huge',
            name: 'Extra Club & Infra',
            amount: 2500000,
            requirement: 'mandatory',
          }),
        ];
      }
      return o;
    });

    const analysis = compareProperties(offers);
    expect(analysis.comparedCount).toBe(10);
    expect(analysis.cheapestOption?.offer.label).toBe('Opt 2');
    expect(analysis.insights.some((i) => i.includes('has a lower base price'))).toBe(true);
  });

  it('calculates facing-wise charges (e.g. East facing ₹100/SFT) and includes them in agreement value', () => {
    const offer = createEmptyPropertyOffer('Builder Facing Test');
    offer.gst.applicable = false;
    offer.registration.applicable = false;
    offer.basicInfo.flatSizeSft = 1650;
    offer.basicInfo.facing = 'East';
    offer.basicPrice = { pricePerSft: 5800, totalBasicPrice: 9570000, lastEditedField: 'per_sft' };
    offer.facingCharges = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: 100,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };

    const res = calculatePropertyCost(offer);
    expect(res.facingCharges.amount).toBe(165000);
    expect(res.totalEstimatedPurchaseCost).toBe(9570000 + 165000);
  });

  it('reverse-calculates implied net base price out of an all-inclusive ₹1.12 Cr package', () => {
    const offer = createEmptyPropertyOffer('Investor 1.12Cr');
    offer.pricingMode = 'all_inclusive';
    offer.basicInfo.flatSizeSft = 1600;
    offer.allInclusivePackage = {
      quotedPackagePrice: 11200000,
      includedComponents: {
        floorRise: true,
        facingCharges: true,
        amenities: true,
        parking: true,
        gst: true,
        registration: true,
        stampDuty: true,
      },
    };
    offer.gst = {
      applicable: true,
      includedInQuotedPrice: true,
      calculationMethod: 'percentage_basic',
      percentage: 5,
      customTaxableAmount: 0,
      manualAmount: 0,
    };
    offer.registration = {
      applicable: true,
      includedInQuotedPrice: true,
      calculationMethod: 'percentage_agreement',
      registrationPercentage: 1.5,
      customTaxableAmount: 0,
      manualRegistrationAmount: 0,
      stampDutyUsePercentage: true,
      stampDutyPercentage: 5.5,
      stampDutyManualAmount: 0,
      transferDocumentationCharges: 0,
    };

    // 112% of B = 1,12,00,000 => Implied Base = 1,00,00,000 (₹6,250/SFT)
    const res = calculatePropertyCost(offer);
    expect(res.impliedPackage).not.toBeNull();
    expect(res.impliedPackage?.impliedBasicPrice).toBe(10000000);
    expect(res.impliedPackage?.impliedBasicPricePerSft).toBe(6250);
    expect(res.impliedPackage?.includedGst).toBe(500000);
    expect(res.impliedPackage?.includedRegistration).toBe(150000);
    expect(res.impliedPackage?.includedStampDuty).toBe(550000);
    expect(res.totalEstimatedPurchaseCost).toBe(11200000);
  });

  it('computes head-to-head savings from waived facing & floor-rise charges between Builder and Investor', () => {
    const [, investorOffer, builder8thWithFacing] = createSampleOffers();
    const analysis = compareProperties([builder8thWithFacing, investorOffer]);
    const h2h = compareTwoOffersHeadToHead(analysis.items[0], analysis.items[1]);

    expect(h2h.netSavings).toBeGreaterThan(0);
    expect(h2h.summaryHighlights.some((h) => h.includes('Facing charges'))).toBe(true);
    expect(h2h.summaryHighlights.some((h) => h.includes('Floor Rise charges'))).toBe(true);
  });

  it('reproduces exact ₹1.12 Cr implied base (₹93,95,556 / ₹6,960 SFT), negotiation targets, and loan shortfall', () => {
    const [builder6th, investor8th] = createSampleOffers();
    const builderBd = calculatePropertyCost(builder6th);
    const investorBd = calculatePropertyCost(investor8th);

    expect(builderBd.totalEstimatedPurchaseCost).toBe(11279700);
    expect(investorBd.totalEstimatedPurchaseCost).toBe(11454700);
    expect(investorBd.impliedPackage?.impliedBasicPrice).toBeCloseTo(9395555.56, 1);
    expect(Math.round(investorBd.impliedPackage?.impliedBasicPricePerSft ?? 0)).toBe(6960);

    const scenarios = buildNegotiationScenarios(
      investor8th,
      [11200000, 11000000, 10900000, 10800000, 10700000],
      builderBd
    );
    expect(scenarios.map((s) => s.savingsVsBenchmark)).toEqual([
      -175000,
      25000,
      125000,
      225000,
      325000,
    ]);

    const loan = calculateLoanPlan({
      eligiblePropertyValue: 10000000,
      nonFinancedCashExtras: 754700,
      maxLtvPercent: 75,
      totalSavingsAvailable: 2500000,
      emergencyReserveToKeep: 0,
      annualInterestRatePercent: 8.5,
      tenureYears: 25,
      monthlyNetIncome: 125000,
    });
    expect(loan.maxLoanAmount).toBe(7500000);
    expect(loan.totalCashRequiredUpfront).toBe(3254700);
    expect(loan.cashSurplusOrShortfall).toBe(-754700);
    expect(loan.monthlyEmi).toBeGreaterThan(0);
  });

  it('computes implied base price in all-inclusive mode from includedComponents checkboxes and nominal rates', () => {
    const offer = createEmptyPropertyOffer('Package Direct Entry');
    offer.pricingMode = 'all_inclusive';
    offer.taxMode = 'detailed';
    offer.basicInfo.flatSizeSft = 1650;
    offer.allInclusivePackage = {
      quotedPackagePrice: 11200000,
      includedComponents: {
        floorRise: true,
        facingCharges: true,
        amenities: true,
        parking: true,
        gst: true,
        registration: true,
        stampDuty: true,
      },
    };
    offer.amenitiesAndParking.amenities = { inclusion: 'included', amount: 250000 };
    offer.amenitiesAndParking.coveredCarParking = { inclusion: 'included', amount: 300000 };
    // Notice gst.applicable / registration.applicable left false as on a fresh offer
    offer.gst.percentage = 5;
    offer.gst.calculationMethod = 'percentage_basic_amenities';
    offer.registration.calculationMethod = 'percentage_basic';
    offer.registration.registrationPercentage = 1.5;
    offer.registration.stampDutyUsePercentage = true;
    offer.registration.stampDutyPercentage = 5.5;

    const res = calculatePropertyCost(offer);
    expect(res.impliedPackage).not.toBeNull();
    // Default registration basis is percentage_basic (base price only):
    // (11,200,000 - (250,000 + 300,000 + 12,500)) / 1.12 = 9,497,767.86
    expect(res.impliedPackage?.impliedBasicPrice).toBeCloseTo(9497767.86, 1);
    expect(res.impliedPackage?.includedAmenities).toBe(250000);
    expect(res.impliedPackage?.includedParking).toBe(300000);
  });

  it('ignores unchecked package items in implied base price even if stale included values remain', () => {
    const [, investor8th] = createSampleOffers();
    investor8th.allInclusivePackage.includedComponents.amenities = false;
    investor8th.allInclusivePackage.includedComponents.floorRise = false;
    investor8th.allInclusivePackage.includedComponents.facingCharges = false;
    investor8th.floorRise.applicable = true;
    investor8th.floorRise.rate = 50;

    const res = calculatePropertyCost(investor8th);
    expect(res.impliedPackage?.includedAmenities).toBe(0);
    expect(res.impliedPackage?.includedParking).toBe(250000);
    expect(res.impliedPackage?.impliedBasicPrice).toBeCloseTo(9722222.22, 1);
  });

  it('supports toggling GST/registration in simplified mode, custom taxes, and expense applicable flag', () => {
    const offer = createEmptyPropertyOffer('Custom Tax & Expense');
    offer.basicInfo.flatSizeSft = 1000;
    offer.basicPrice = { pricePerSft: 5000, totalBasicPrice: 5000000, lastEditedField: 'per_sft' };
    // Disable GST, keep 7.5% Registration
    offer.gst.applicable = false;
    offer.customTaxes = [
      createEmptyCustomTax({
        id: 'ct1',
        name: 'Municipal Cess',
        applicable: true,
        includedInQuotedPrice: false,
        calculationType: 'percentage_basic',
        value: 1,
        isConfirmed: true,
      }),
    ];
    offer.additionalExpenses = [
      createEmptyExpense({
        id: 'e-active',
        name: 'Corpus Fund',
        amount: 100000,
        applicable: true,
        requirement: 'mandatory',
        isConfirmed: true,
      }),
      createEmptyExpense({
        id: 'e-disabled',
        name: 'Water Connection',
        amount: 50000,
        applicable: false,
        requirement: 'mandatory',
      }),
    ];

    const res = calculatePropertyCost(offer);
    expect(res.gst.amount).toBe(0);
    expect(res.registration.registrationFee).toBe(375000); // 7.5% of 50L
    expect(res.customTaxes.totalAdded).toBe(50000); // 1% of 50L
    expect(res.otherExpenses.totalAdded).toBe(100000); // Water Connection marked not applicable
    expect(res.totalEstimatedPurchaseCost).toBe(5000000 + 375000 + 50000 + 100000);
  });

  it('subtracts floor rise (₹50/SFT) and east facing (₹100/SFT) cleanly from ₹93,55,556 (₹6,930/SFT) to ₹91,53,056 (₹6,780/SFT)', () => {
    const offer = createEmptyPropertyOffer('Investor Floor & Facing');
    offer.pricingMode = 'all_inclusive';
    offer.basicInfo.flatSizeSft = 1350;
    offer.allInclusivePackage = {
      quotedPackagePrice: 11200000,
      includedComponents: {
        floorRise: true,
        facingCharges: true,
        amenities: true,
        parking: true,
        gst: true,
        registration: true,
        stampDuty: false,
      },
    };
    offer.amenitiesAndParking.amenities = { inclusion: 'included', amount: 600000 };
    offer.floorRise = {
      applicable: true,
      includedInQuotedPrice: true,
      calculationType: 'total_per_sft',
      startingFloor: 5,
      selectedFloor: 6,
      rate: 50,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    offer.facingCharges = {
      applicable: true,
      includedInQuotedPrice: true,
      calculationType: 'per_sft',
      rate: 100,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };

    const res = calculatePropertyCost(offer);
    const imp = res.impliedPackage!;
    expect(imp.includedFloorRise).toBe(67500);
    expect(imp.includedFacingCharges).toBe(135000);
    // 12.5% (5% GST + 7.5% Reg) applies on Basic + Amenities (6,00,000) in simplified mode
    expect(Math.round(imp.impliedBasicPrice)).toBe(9153056);
    expect(Math.round(imp.impliedBasicPricePerSft)).toBe(6780);
    const inclFloorFacing = imp.impliedBasicPrice + imp.includedFloorRise + imp.includedFacingCharges;
    expect(Math.round(inclFloorFacing)).toBe(9355556);
    expect(Math.round(inclFloorFacing / 1350)).toBe(6930);
  });

  it('computes UDS area conversions, estimated land value, and net structure cost accurately', () => {
    const offer = createEmptyPropertyOffer('UDS Test');
    offer.basicInfo.flatSizeSft = 1350;
    offer.basicPrice = { pricePerSft: 6800, totalBasicPrice: 9180000, lastEditedField: 'per_sft' };
    offer.uds = {
      udsArea: 42,
      udsUnit: 'sq_yds',
      landRatePerUnit: 75000,
    };

    const res = calculatePropertyCost(offer);
    expect(res.uds.hasUdsData).toBe(true);
    expect(res.uds.udsSqYds).toBe(42);
    expect(res.uds.udsSft).toBe(378);
    expect(res.uds.landValue).toBe(3150000);
    expect(res.uds.effectiveStructureCost).toBe(res.totalEstimatedPurchaseCost - 3150000);
    expect(res.uds.landSharePercentOfTotal).toBeGreaterThan(0);

    // Also test SFT unit normalization (378 SFT = 42 Sq.Yds)
    offer.uds = {
      udsArea: 378,
      udsUnit: 'sft',
      landRatePerUnit: 10000,
    };
    const resSft = calculatePropertyCost(offer);
    expect(resSft.uds.udsSqYds).toBe(42);
    expect(resSft.uds.udsSft).toBe(378);
    expect(resSft.uds.landValue).toBe(3780000);
    expect(resSft.uds.landRatePerSqYd).toBe(90000);
  });

  it('identifies best valuation (/SFT) separately from lowest total amount when flat sizes differ', () => {
    const smallFlat = createEmptyPropertyOffer('Small Flat 1350');
    smallFlat.basicInfo.builderOrSellerName = 'Builder Small';
    smallFlat.basicInfo.flatSizeSft = 1350;
    smallFlat.basicPrice = { pricePerSft: 7200, totalBasicPrice: 0, lastEditedField: 'per_sft' };

    const bigFlat = createEmptyPropertyOffer('Bigger Flat 1650');
    bigFlat.basicInfo.builderOrSellerName = 'Builder Big';
    bigFlat.basicInfo.flatSizeSft = 1650;
    bigFlat.basicPrice = { pricePerSft: 6500, totalBasicPrice: 0, lastEditedField: 'per_sft' };

    const analysis = compareProperties([smallFlat, bigFlat]);

    // Total cost winner is the smaller flat
    expect(analysis.cheapestOption?.offer.id).toBe(smallFlat.id);
    // Valuation (/SFT) winner is the bigger flat!
    expect(analysis.cheapestPerSftOption?.offer.id).toBe(bigFlat.id);
    expect(analysis.valuationSpreadPerSft).toBeGreaterThan(0);

    const smallItem = analysis.items.find((i) => i.offer.id === smallFlat.id)!;
    const bigItem = analysis.items.find((i) => i.offer.id === bigFlat.id)!;
    expect(bigItem.perSftDiffFromBest).toBe(0);
    expect(smallItem.perSftDiffFromBest).toBeGreaterThan(0);
    expect(smallItem.sizeNormalizedCostDiff).toBeGreaterThan(0);
    expect(analysis.valuationInsights.some((msg) => msg.includes('Bigger Flat Value Winner'))).toBe(
      true
    );
  });

  it('solves negotiation target price with custom agreement value, registration savings, and seller margin', () => {
    const plan = calculateAgreementNegotiationPlan({
      quotedSellingPrice: 11200000,
      flatSizeSft: 1350,
      benchmarkTotalCost: 11279700,
      benchmarkTaxAndRegAmount: 1177500, // 4,89,000 GST + 6,88,500 Reg
      desiredNetSavings: 400000,
      useCustomAgreementValue: true,
      customAgreementValue: 5400000, // registered at ₹4,000/SFT
      registrationPercent: 7.5,
      registrationIncludedInPrice: false,
      gstPercent: 0,
      gstIncludedInPrice: false,
      excludedHandoverCharges: 254700,
      investorOriginalRatePerSft: 4000,
      investorEarlierTaxPercent: 10,
    });

    // Reg on 54L @ 7.5% = 4,05,000; full 1.12 Cr reg @ 7.5% = 8,40,000 -> saves 4,35,000
    expect(plan.buyerRegistrationOnAgreement).toBe(405000);
    expect(plan.registrationSavedViaCustomAgreement).toBe(435000);
    expect(plan.unregisteredBalanceOverAgreement).toBe(5800000);
    // Target Total = 11279700 - 400000 = 10879700; minus 405000 reg minus 254700 handover = 10220000
    expect(plan.recommendedAskSellingPrice).toBe(10220000);
    expect(plan.negotiationCutFromQuote).toBe(980000);
    // Investor earlier cost = 54,00,000 * 1.10 = 59,40,000; Profit at ask = 42,80,000
    expect(plan.investorEstimatedAllInCost).toBe(5940000);
    expect(plan.investorProfitAtRecommendedAsk).toBe(4280000);
  });

  it('audits lower-agreement GST & registration tax arbitrage vs seller package quote', () => {
    const arb = calculateAgreementTaxArbitrage({
      quotedPackagePrice: 11200000,
      referenceBasePrice: 9180000, // 1350 * ₹6,800
      referenceIncludedExtras: 600000,
      fullRateGstPercent: 5,
      fullRateGstIncludesExtras: true,
      fullRateRegPercent: 7.5,
      lowerAgreementValue: 5400000, // ₹4,000/SFT registered agreement
      actualGstPercentOnAgreement: 0,
      actualRegPercentOnAgreement: 7.5,
    });

    expect(arb.fullRateGstAmount).toBe(489000);
    expect(arb.fullRateRegAmount).toBe(688500);
    expect(arb.totalFullRateTaxes).toBe(1177500);
    expect(arb.actualRegOnAgreement).toBe(405000);
    expect(arb.totalTaxSavedByLowerAgreement).toBe(772500);
    // 91,80,000 + 6,00,000 + 4,05,000 = 1,01,85,000
    expect(arb.fairPackageAtSameBaseWithActualTax).toBe(10185000);
    // Investor quoting 1,12,00,000 pockets 10,15,000 over fair actual-tax price!
    expect(arb.excessPocketedBySeller).toBe(1015000);

    // Scenario B: 5% GST + 7.5% Reg paid on lower ₹54,00,000 agreement (₹2,70,000 + ₹4,05,000 = ₹6,75,000)
    const arb5Pct = calculateAgreementTaxArbitrage({
      quotedPackagePrice: 11200000,
      referenceBasePrice: 9180000,
      referenceIncludedExtras: 600000,
      fullRateGstPercent: 5,
      fullRateGstIncludesExtras: true,
      fullRateRegPercent: 7.5,
      lowerAgreementValue: 5400000,
      actualGstPercentOnAgreement: 5,
      actualRegPercentOnAgreement: 7.5,
    });
    expect(arb5Pct.actualGstOnAgreement).toBe(270000);
    expect(arb5Pct.totalActualTaxes).toBe(675000);
    expect(arb5Pct.gstSaved).toBe(219000);
    expect(arb5Pct.regSaved).toBe(283500);
    expect(arb5Pct.totalTaxSavedByLowerAgreement).toBe(502500);
    expect(arb5Pct.taxOnFullQuotedPackage).toBe(1400000);
    expect(arb5Pct.taxSavedVsFullQuotedPackage).toBe(725000);
    expect(arb5Pct.fairPackageAtSameBaseWithActualTax).toBe(10455000);
    expect(arb5Pct.negotiableReductionTotal).toBe(745000);

    // Scenario C: User's exact ₹1.12 Cr full-quote mode vs ₹45,00,000 lower agreement
    const arbFullQuote = calculateAgreementTaxArbitrage({
      quotedPackagePrice: 11200000,
      referenceBasePrice: 9395556,
      referenceIncludedExtras: 600000,
      fullRateGstPercent: 5,
      fullRateGstIncludesExtras: true,
      fullRateRegPercent: 7.5,
      lowerAgreementValue: 4500000,
      actualGstPercentOnAgreement: 5,
      actualRegPercentOnAgreement: 7.5,
      fullTaxBasisMode: 'full_quote',
    });
    expect(arbFullQuote.selectedFullTaxAmount).toBe(1400000);
    expect(arbFullQuote.totalActualTaxes).toBe(562500);
    expect(arbFullQuote.totalTaxSavedByLowerAgreement).toBe(837500);
    // Deduct ₹8,37,500 directly from ₹1,12,00,000 -> ₹1,03,62,500 (never ₹1,23,62,500!)
    expect(arbFullQuote.fairPackageDeductingTaxSavings).toBe(10362500);
    expect(arbFullQuote.negotiableReductionTotal).toBe(837500);

    // Scenario D: Custom claimed ₹12,00,000 tax minus ₹5,62,500 lower agreement tax -> ₹6,37,500 off ₹1.12 Cr
    const arbCustom = calculateAgreementTaxArbitrage({
      quotedPackagePrice: 11200000,
      referenceBasePrice: 9395556,
      referenceIncludedExtras: 600000,
      fullRateGstPercent: 5,
      fullRateGstIncludesExtras: true,
      fullRateRegPercent: 7.5,
      lowerAgreementValue: 4500000,
      actualGstPercentOnAgreement: 5,
      actualRegPercentOnAgreement: 7.5,
      fullTaxBasisMode: 'custom_tax',
      customClaimedFullTaxAmount: 1200000,
    });
    expect(arbCustom.totalTaxSavedByLowerAgreement).toBe(637500);
    expect(arbCustom.fairPackageDeductingTaxSavings).toBe(10562500);

    // Scenario E: Deduct amenities (₹6,00,000) & full implied taxes inside ₹1.12 Cr package
    const arbImplied = calculateAgreementTaxArbitrage({
      quotedPackagePrice: 11200000,
      referenceBasePrice: 1350 * 6600, // Builder ₹6,600/SFT = ₹89,10,000
      referenceIncludedExtras: 600000,
      fullRateGstPercent: 5,
      fullRateGstIncludesExtras: true,
      fullRateRegPercent: 7.5,
      lowerAgreementValue: 4500000,
      actualGstPercentOnAgreement: 5,
      actualRegPercentOnAgreement: 7.5,
      fullTaxBasisMode: 'implied_after_amenities',
    });
    expect(Math.round(arbImplied.impliedNetBaseAfterAmenitiesAndTax)).toBe(9395556);
    expect(Math.round(arbImplied.selectedFullTaxAmount)).toBe(1204444);
    expect(Math.round(arbImplied.totalTaxSavedByLowerAgreement)).toBe(641944);
    expect(Math.round(arbImplied.fairPackageDeductingTaxSavings)).toBe(10558056);
    expect(Math.round(arbImplied.baseDifferenceVsBenchmark)).toBe(9395556 - 8910000);

    // Scenario F: User's 6,800/SFT full rate vs 3,500/SFT lower agreement & Fair 0 / Fair 1 / Fair 2 / Fair 3 tiers
    const arbFairTiers = calculateAgreementTaxArbitrage({
      quotedPackagePrice: 11200000,
      referenceBasePrice: 1350 * 6800, // ₹91,80,000
      referenceIncludedExtras: 600000,
      fullRateGstPercent: 5,
      fullRateGstIncludesExtras: true,
      fullRateRegPercent: 7.5,
      lowerAgreementValue: 1350 * 3500, // ₹47,25,000
      actualGstPercentOnAgreement: 5,
      actualRegPercentOnAgreement: 7.5,
      fullTaxBasisMode: 'benchmark_base',
    });
    // Full tax = 11,77,500; Lower tax = 5,90,625; Tax saved = 5,86,875
    expect(arbFairTiers.selectedFullTaxAmount).toBe(1177500);
    expect(arbFairTiers.totalActualTaxes).toBe(590625);
    expect(arbFairTiers.totalTaxSavedByLowerAgreement).toBe(586875);
    expect(arbFairTiers.fairTiers.map((t) => Math.round(t.targetPackagePrice))).toEqual([
      11200000, // Fair 0 (0%)
      11053281, // Fair 1 (25%)
      10906563, // Fair 2 (50%)
      10613125, // Fair 3 (100%)
    ]);
  });

  it('builds structured Basic Cost (A), Total (B), Grand Total (A+B), and strike-through cost sheet matching builder sheet', () => {
    const offer = createEmptyPropertyOffer('2BHK Builder Sheet');
    offer.basicInfo = {
      ...offer.basicInfo,
      builderOrSellerName: 'Sample Builder',
      projectName: 'Sample Project',
      propertyType: 'Apartment',
      configuration: '2BHK',
      flatSizeSft: 1350,
      floorNumber: 6,
      facing: 'East',
    };
    offer.basicPrice = { pricePerSft: 7000, totalBasicPrice: 9450000, lastEditedField: 'per_sft' };
    offer.floorRise = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'total_per_sft',
      startingFloor: 5,
      selectedFloor: 6,
      rate: 50,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    offer.facingCharges = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: 100,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    offer.amenitiesAndParking.amenities = { inclusion: 'additional', amount: 600000 };
    offer.amenitiesAndParking.coveredCarParking = { inclusion: 'included', amount: 0 };
    offer.gst.calculationMethod = 'percentage_basic_amenities_floor_facing';
    offer.gst.percentage = 5;
    offer.registration.applicable = false;
    offer.additionalExpenses = [
      createEmptyExpense({ id: 'c', name: 'Corpus Fund', amount: 67500 }),
      createEmptyExpense({ id: 'm', name: 'Maintenance Charges', amount: 97200 }),
      createEmptyExpense({ id: 'd', name: 'Documentation Fee', amount: 20000 }),
    ];

    const breakdown = calculatePropertyCost(offer);
    const sheet = buildCostSheetData(offer, breakdown, 'INR', 'indian', {
      includeRegistrationInSheet: false,
      originalRackRatePerSft: 7600,
      validUntil: '17 December, 2026',
    });

    expect(sheet.unitDetails).toContain('2BHK');
    expect(sheet.unitDetails).toContain('6th Floor');
    expect(sheet.unitDetails).toContain('East Facing');
    expect(sheet.subtotalA).toBe(10252500); // 94,50,000 + 67,500 + 1,35,000 + 6,00,000
    expect(sheet.subtotalB).toBe(512625); // Taxes & Reg: 5,12,625 GST
    expect(sheet.totalBeforeHandover).toBe(10765125); // A + B before handover charges
    expect(sheet.subtotalC).toBe(184700); // Handover: 67,500 + 97,200 + 20,000
    expect(sheet.grandTotal).toBe(10949825);
    expect(sheet.grandTotalRow.strikeValueText).toBe('₹1,18,00,325');
    expect(sheet.termsLines.some((l) => l.includes('Registration charges and stamp duty'))).toBe(true);
  });

  it('auto-calculates per-SFT and per-SFT-per-month additional charges under Additional Charges', () => {
    const offer = createEmptyPropertyOffer('Auto Additional Charges');
    offer.basicInfo.flatSizeSft = 1350;
    offer.basicPrice = { pricePerSft: 6800, totalBasicPrice: 9180000, lastEditedField: 'per_sft' };
    offer.additionalExpenses = [
      createEmptyExpense({
        id: 'corpus',
        name: 'Corpus Fund',
        calculationType: 'per_sft',
        ratePerSft: 50,
        category: 'Corpus & Maintenance',
      }),
      createEmptyExpense({
        id: 'maint',
        name: 'Maintenance Advance',
        calculationType: 'per_sft_months',
        ratePerSft: 3,
        months: 24,
        category: 'Corpus & Maintenance',
      }),
      createEmptyExpense({
        id: 'doc',
        name: 'Documentation',
        calculationType: 'fixed',
        amount: 20000,
      }),
      createEmptyExpense({
        id: 'water',
        name: 'Water Charges',
        calculationType: 'fixed',
        amount: 70000,
      }),
    ];

    const breakdown = calculatePropertyCost(offer);
    expect(breakdown.otherExpenses.items[0].amount).toBe(67500); // 50 * 1350
    expect(breakdown.otherExpenses.items[1].amount).toBe(97200); // 3 * 24 * 1350
    expect(breakdown.otherExpenses.totalAdded).toBe(254700); // 67500 + 97200 + 20000 + 70000

    // Updating flat size recalculates Additional Charges automatically
    offer.basicInfo.flatSizeSft = 1500;
    const updatedBd = calculatePropertyCost(offer);
    expect(updatedBd.otherExpenses.items[0].amount).toBe(75000); // 50 * 1500
    expect(updatedBd.otherExpenses.items[1].amount).toBe(108000); // 3 * 24 * 1500
    expect(updatedBd.otherExpenses.totalAdded).toBe(273000);

    const sheet = buildCostSheetData(offer, updatedBd, 'INR', 'indian');
    expect(sheet.subtotalC).toBe(203000); // Corpus 75,000 + Maint 1,08,000 + Doc 20,000
    expect(sheet.subtotalCRow?.valueText).toBe('₹2,03,000');
    expect(sheet.subtotalD).toBe(70000); // Water Charges 70,000
    expect(sheet.subtotalDRow?.valueText).toBe('₹70,000');
    expect(sheet.totalBeforeHandover).toBe(
      updatedBd.totalEstimatedPurchaseCost - updatedBd.otherExpenses.totalAdded
    );
    expect(sheet.totalAfterC).toBe(sheet.totalBeforeHandover + 203000);
    expect(sheet.grandTotalRow.label).toBe('Grand Total (A + B + C + D)');
    expect(sheet.grandTotal).toBe(updatedBd.totalEstimatedPurchaseCost);
    // Default 20% Down Payment on Eligible Loan Cost (A + GST + Corpus + Maintenance) + Unfinanced Doc/D
    const eligibleProjectCost = sheet.subtotalA + updatedBd.gst.amount + 75000 + 108000;
    expect(sheet.downPaymentAmount).toBe(Math.round(eligibleProjectCost * 0.2 * 100) / 100);
    expect(sheet.remainingAmount).toBe(
      Math.round((eligibleProjectCost - sheet.downPaymentAmount) * 100) / 100
    );
    const totalCashRow = sheet.downPaymentRows.find((r) => r.key === 'dp-total-cash');
    expect(totalCashRow).toBeDefined();
    expect(sheet.downPaymentRows.length).toBeGreaterThanOrEqual(4);
  });

  it('calculates custom SFT base + amenities + floor rise + facing for work-order / lower agreement tax', () => {
    const offer = createEmptyPropertyOffer('Work Order Split');
    offer.basicInfo.flatSizeSft = 1350;
    offer.basicPrice = { pricePerSft: 6700, totalBasicPrice: 9045000, lastEditedField: 'per_sft' };
    offer.amenitiesAndParking.amenities = { inclusion: 'additional', amount: 600000 };
    offer.floorRise = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'total_per_sft',
      startingFloor: 5,
      selectedFloor: 6,
      rate: 50, // 67,500
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    offer.facingCharges = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: 100, // 1,35,000
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };

    // Custom agreement rate ₹3,200/SFT -> 43,20,000 + 6,00,000 + 67,500 + 1,35,000 = 51,22,500
    offer.gst.calculationMethod = 'percentage_custom';
    offer.gst.customRatePerSft = 3200;
    offer.gst.customIncludeExtras = true;
    offer.gst.percentage = 5;

    offer.registration.calculationMethod = 'percentage_custom';
    offer.registration.customRatePerSft = 3200;
    offer.registration.customIncludeExtras = true;
    offer.registration.registrationPercentage = 7.5;

    const bd = calculatePropertyCost(offer);
    expect(bd.gst.taxableBase).toBe(5122500);
    expect(bd.gst.amount).toBe(256125); // 5% of 51,22,500
    expect(bd.registration.taxableBase).toBe(5122500);
    expect(bd.registration.registrationFee).toBe(384187.5); // 7.5% of 51,22,500

    const sheet = buildCostSheetData(offer, bd, 'INR', 'indian');
    expect(sheet.subtotalA).toBe(9847500);
    expect(sheet.subtotalB).toBe(640312.5);
    expect(sheet.termsLines.some((l) => l.includes('Agreement / Work Order Split'))).toBe(true);
  });

  it('applies quotation discounts cleanly and roundtrips shareable quote tokens', () => {
    const offer = createEmptyPropertyOffer('Rack Unit');
    offer.basicInfo.builderOrSellerName = 'Sample Developer';
    offer.basicInfo.projectName = 'Skyline Heights';
    offer.basicInfo.flatSizeSft = 1350;
    offer.basicPrice = { pricePerSft: 7600, totalBasicPrice: 10260000, lastEditedField: 'per_sft' };

    const { discountedOffer, originalRackRatePerSft, totalDiscountOnBase } =
      applyQuoteDiscountToOffer(offer, 600, 100000);

    expect(originalRackRatePerSft).toBe(7600);
    expect(totalDiscountOnBase).toBe(910000); // 600 * 1350 + 1,00,000
    expect(discountedOffer.basicPrice.totalBasicPrice).toBe(9350000);
    expect(discountedOffer.basicPrice.pricePerSft).toBe(Math.round((9350000 / 1350) * 100) / 100);

    const payload: SharedQuotePayload = {
      v: 1,
      offer: discountedOffer,
      customerName: 'Ramesh Kumar',
      customerMobile: '9876543210',
      builderTagline: 'Exclusive Walk-In Offer',
      validUntil: '2026-12-31',
      originalRackRatePerSft,
      discountApplied: totalDiscountOnBase,
      currency: 'INR',
      numberingSystem: 'indian',
      createdAt: '2026-12-26T10:00:00.000Z',
    };

    const encoded = encodeSharedQuote(payload);
    const decoded = decodeSharedQuote(encoded);

    expect(decoded).not.toBeNull();
    expect(decoded?.customerName).toBe('Ramesh Kumar');
    expect(decoded?.customerMobile).toBe('9876543210');
    expect(decoded?.discountApplied).toBe(910000);
    expect(decoded?.offer.basicInfo.projectName).toBe('Skyline Heights');
  });

  it('compares Full Registration (100%) vs 51% Registration + 49% Work Order @ 18% GST and buyer-side compliance rules', () => {
    // 1) ₹1,00,00,000 flat: 5% GST + 7.5% Reg (12.5% = ₹12,50,000) vs 51% @ 12.5% + 49% @ 18% (15.195% = ₹15,19,500)
    const default18 = compareFullRegistrationVsWorkOrder({
      totalPropertyValue: 10000000,
      executionParty: 'buyer_side',
      fullRegGstPercent: 5,
      fullRegStampDutyPercent: 7.5,
      registrationSharePercent: 51,
      splitRegGstPercent: 5,
      splitRegStampDutyPercent: 7.5,
      workOrderGstPercent: 18,
      ltvPercent: 80,
    });

    expect(default18.fullRegTotalTaxes).toBe(1250000);
    expect(default18.splitRegBase).toBe(5100000);
    expect(default18.splitWorkOrderBase).toBe(4900000);
    expect(default18.splitRegGst).toBe(255000);
    expect(default18.splitRegStampDuty).toBe(382500);
    expect(default18.splitWorkOrderGst).toBe(882000);
    expect(default18.splitTotalDirectTaxes).toBe(1519500);
    expect(default18.taxDeltaWorkOrderMinusFull).toBe(269500); // Work order costs ₹2,69,500 MORE!
    expect(default18.recommendedApproach).toBe('full_registration');
    expect(default18.breakEvenWorkOrderTotalTaxPercent).toBe(12.5);
    expect(default18.lostLoanEligibility).toBe(3920000); // 80L vs 40.8L
    expect(default18.splitSection194MTds).toBe(0); // ₹49L <= ₹50L threshold

    // 2) Buyer-side on ₹1,10,00,000 where 49% = ₹53,90,000 (> ₹50L triggers Sec 194M 2% TDS) + SRO circle value gap triggers Sec 56(2)(x)
    const withSroAnd194M = compareFullRegistrationVsWorkOrder({
      totalPropertyValue: 11000000,
      executionParty: 'buyer_side',
      fullRegGstPercent: 5,
      fullRegStampDutyPercent: 7.5,
      registrationSharePercent: 51,
      splitRegGstPercent: 5,
      splitRegStampDutyPercent: 7.5,
      workOrderGstPercent: 18,
      sroGuidelineValue: 6500000, // > 110% of 56,10,000 (61,71,000)
      buyerMarginalTaxSlabPercent: 31.2,
    });

    expect(withSroAnd194M.splitSection194MTds).toBe(Math.round(5390000 * 0.02));
    expect(withSroAnd194M.section56ExposureBase).toBe(6500000 - 5610000);
    expect(withSroAnd194M.section56EstimatedTax).toBe(Math.round(890000 * 0.312));
    expect(withSroAnd194M.splitRegStampDuty).toBe(Math.round(6500000 * 0.075));

    // 3) If Work Order GST were 5% (< 12.5% break-even), Work Order saves ₹3,67,500 on ₹1 Cr
    const lowerRate5 = compareFullRegistrationVsWorkOrder({
      totalPropertyValue: 10000000,
      executionParty: 'builder_side',
      fullRegGstPercent: 5,
      fullRegStampDutyPercent: 7.5,
      registrationSharePercent: 51,
      splitRegGstPercent: 5,
      splitRegStampDutyPercent: 7.5,
      workOrderGstPercent: 5,
    });

    expect(lowerRate5.splitTotalDirectTaxes).toBe(255000 + 382500 + 245000); // 8,82,500
    expect(lowerRate5.taxDeltaWorkOrderMinusFull).toBe(-367500); // Saves ₹3,67,500
    expect(lowerRate5.recommendedApproach).toBe('work_order');
  });

  it('calculates loan percentage on Basic Cost (A) + GST + Corpus Fund + Maintenance (~₹1.06 Cr on Aravindam B6/603)', () => {
    const offer = createEmptyPropertyOffer('Aravindam/B6/603');
    offer.basicInfo.flatSizeSft = 1350;
    offer.basicPrice = { pricePerSft: 6760, totalBasicPrice: 9126000, lastEditedField: 'per_sft' };
    offer.floorRise = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      startingFloor: 6,
      selectedFloor: 6,
      rate: 50,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    offer.facingCharges = {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: 100,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    };
    offer.amenitiesAndParking.amenities = { inclusion: 'additional', amount: 600000 };
    offer.taxMode = 'simplified';
    offer.gst.applicable = true;
    offer.gst.percentage = 5;
    offer.gst.calculationMethod = 'percentage_basic_amenities_floor_facing';
    offer.registration.applicable = false;
    offer.additionalExpenses = [
      createEmptyExpense({
        id: 'corpus',
        name: 'Corpus Fund',
        category: 'Corpus & Maintenance',
        calculationType: 'per_sft',
        ratePerSft: 50,
        amount: 67500,
      }),
      createEmptyExpense({
        id: 'maint',
        name: 'Maintenance Charges',
        category: 'Corpus & Maintenance',
        calculationType: 'per_sft_months',
        ratePerSft: 3,
        months: 24,
        amount: 97200,
      }),
      createEmptyExpense({
        id: 'doc',
        name: 'Documentation Fee',
        category: 'Legal & Documentation',
        calculationType: 'fixed',
        amount: 20000,
      }),
    ];

    const bd = calculatePropertyCost(offer);
    expect(bd.gst.amount).toBe(496425); // 5% of 99,28,500
    expect(bd.totalEstimatedPurchaseCost).toBe(10609625); // Grand Total ₹1,06,09,625

    const elig = computeOfferLoanEligibleBreakdown(offer, bd);
    expect(elig.basicCostA).toBe(9928500);
    expect(elig.countedGst).toBe(496425);
    expect(elig.corpusFund).toBe(67500);
    expect(elig.maintenanceCharges).toBe(97200);
    expect(elig.eligibleLoanBase).toBe(10589625); // ₹1,05,89,625 (~₹1.06 Cr)
    expect(elig.nonFinancedExtras).toBe(20000); // Documentation Fee

    const sheet = buildCostSheetData(offer, bd, 'INR', 'indian', { downPaymentPercent: 20 });
    expect(sheet.downPaymentAmount).toBe(2117925); // 20% of 1,05,89,625
    expect(sheet.remainingAmount).toBe(8471700); // 80% Loan = ₹84,71,700

    // Compare Option A (80% LTV on A + GST + Corpus + Maint = ₹1,05,89,625)
    // vs Option B Work Order (75% recommended default LTV, with custom override allowed up to 100%)
    const woCap75 = compareFullRegistrationVsWorkOrder({
      totalPropertyValue: 9928500,
      executionParty: 'buyer_side',
      fullRegGstPercent: 5,
      fullRegStampDutyPercent: 7.5,
      registrationSharePercent: 51,
      splitRegGstPercent: 5,
      splitRegStampDutyPercent: 7.5,
      workOrderGstPercent: 18,
      ltvPercent: 80,
      additionalLoanEligibleCharges: 164700,
      includeGstAndExtrasInOptionALoan: true,
      workOrderIncludesCostInLoan: true,
      workOrderLtvPercent: 75,
    });

    expect(woCap75.fullRegLoanBase).toBe(10589625);
    expect(woCap75.fullRegEligibleLoan).toBe(8471700);
    // Option B Loan Base = 51% Reg (50,63,535) + 5% GST (2,53,176.75) + 49% WO (48,64,965) + 18% WO GST (8,75,693.70) + Corpus+Maint (1,64,700)
    expect(woCap75.splitLoanBase).toBe(11222070.45);
    expect(woCap75.splitAppliedLtvPercent).toBe(75);
    expect(woCap75.splitEligibleLoan).toBe(8416552.84); // 75% of 1,12,22,070.45
    expect(woCap75.lostLoanEligibility).toBe(55147.16);

    // Custom override above 75% (e.g. 85% budget planning with home loan team request) is honored
    const woOverride85 = compareFullRegistrationVsWorkOrder({
      totalPropertyValue: 9928500,
      executionParty: 'buyer_side',
      fullRegGstPercent: 5,
      fullRegStampDutyPercent: 7.5,
      registrationSharePercent: 51,
      splitRegGstPercent: 5,
      splitRegStampDutyPercent: 7.5,
      workOrderGstPercent: 18,
      ltvPercent: 80,
      additionalLoanEligibleCharges: 164700,
      includeGstAndExtrasInOptionALoan: true,
      workOrderIncludesCostInLoan: true,
      workOrderLtvPercent: 85,
    });
    expect(woOverride85.splitAppliedLtvPercent).toBe(85);
    expect(woOverride85.splitEligibleLoan).toBe(Math.round(11222070.45 * 0.85 * 100) / 100);

    // Optional full-cost-sheet sanction base for Option B matches Option A's loan base
    const woFullCostSheet = compareFullRegistrationVsWorkOrder({
      totalPropertyValue: 9928500,
      executionParty: 'buyer_side',
      fullRegGstPercent: 5,
      fullRegStampDutyPercent: 7.5,
      registrationSharePercent: 51,
      splitRegGstPercent: 5,
      splitRegStampDutyPercent: 7.5,
      workOrderGstPercent: 0,
      ltvPercent: 80,
      additionalLoanEligibleCharges: 164700,
      includeGstAndExtrasInOptionALoan: true,
      workOrderIncludesCostInLoan: true,
      workOrderLoanUsesFullCostSheet: true,
      workOrderLtvPercent: 75,
    });
    expect(woFullCostSheet.splitLoanBase).toBe(woFullCostSheet.fullRegLoanBase);
    expect(woFullCostSheet.splitEligibleLoan).toBe(Math.round(10589625 * 0.75 * 100) / 100);

    // 85% LTV case (15% Builder Down + 7.5% Reg & Stamp):
    const wo85 = compareFullRegistrationVsWorkOrder({
      totalPropertyValue: 9928500,
      executionParty: 'buyer_side',
      fullRegGstPercent: 5,
      fullRegStampDutyPercent: 7.5,
      registrationSharePercent: 51,
      splitRegGstPercent: 5,
      splitRegStampDutyPercent: 7.5,
      workOrderGstPercent: 18,
      ltvPercent: 85,
      additionalLoanEligibleCharges: 164700,
      includeGstAndExtrasInOptionALoan: true,
      workOrderIncludesCostInLoan: true,
      workOrderLtvPercent: 75,
    });
    expect(wo85.fullRegDownPaymentPercent).toBe(15);
    expect(wo85.fullRegEligibleLoan).toBe(Math.round(10589625 * 0.85 * 100) / 100); // ₹90,01,181.25
    expect(wo85.fullRegBuilderDownPayment).toBe(Math.round(10589625 * 0.15 * 100) / 100); // ₹15,88,443.75
    expect(wo85.fullRegUnfinancedTaxesAndExtras).toBe(Math.round(9928500 * 0.075 * 100) / 100); // ₹7,44,637.50
    expect(
      Math.round((wo85.fullRegBuilderDownPayment + wo85.fullRegUnfinancedTaxesAndExtras) * 100) /
        100
    ).toBe(wo85.fullRegUpfrontCash);
  });

  it('computes Section 194-IA 1% Property TDS cleanly for considerations >= ₹50L', () => {
    const below = computeSection194IaTds(4999999);
    expect(below.applicable).toBe(false);
    expect(below.tdsAmount).toBe(0);
    expect(below.netToSellerAfterTds).toBe(4999999);

    const exactThreshold = computeSection194IaTds(5000000);
    expect(exactThreshold.applicable).toBe(true);
    expect(exactThreshold.tdsAmount).toBe(50000);
    expect(exactThreshold.netToSellerAfterTds).toBe(4950000);

    const highValue = computeSection194IaTds(9000000);
    expect(highValue.applicable).toBe(true);
    expect(highValue.tdsAmount).toBe(90000);
    expect(highValue.netToSellerAfterTds).toBe(8910000);
  });
});
