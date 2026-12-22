import type {
  AgeBracket,
  FinancialYearId,
  IncrementalTaxResult,
  RegimeRuleConfig,
  SurchargeTier,
  TaxProfileConfig,
  TaxRuleSet,
  TaxScenarioBreakdown,
  TaxSlab,
} from '@/types/tradeSplit';
import { roundCurrency } from '@/utils/formatters';

/**
 * Financial-year configurable Indian Income Tax rules (no slabs hardcoded inside calculation functions).
 */
export const TAX_RULE_PRESETS: Record<Exclude<FinancialYearId, 'CUSTOM'>, TaxRuleSet> = {
  FY_2024_25: {
    id: 'FY_2024_25',
    label: 'FY 2024-25 (AY 2025-26)',
    newRegime: {
      slabs: [
        { upTo: 300000, ratePercent: 0 },
        { upTo: 700000, ratePercent: 5 },
        { upTo: 1000000, ratePercent: 10 },
        { upTo: 1200000, ratePercent: 15 },
        { upTo: 1500000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      standardDeductionSalaried: 75000,
      rebate87ALimit: 700000,
      rebate87AMax: 25000,
      rebate87AMarginalRelief: true,
      surchargeTiers: [
        { threshold: 5000000, ratePercent: 10 },
        { threshold: 10000000, ratePercent: 15 },
        { threshold: 20000000, ratePercent: 25 },
      ],
      cessPercent: 4,
    },
    oldRegime: {
      slabs: [
        { upTo: 250000, ratePercent: 0 },
        { upTo: 500000, ratePercent: 5 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      seniorSlabs: [
        { upTo: 300000, ratePercent: 0 },
        { upTo: 500000, ratePercent: 5 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      superSeniorSlabs: [
        { upTo: 500000, ratePercent: 0 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      standardDeductionSalaried: 50000,
      rebate87ALimit: 500000,
      rebate87AMax: 12500,
      rebate87AMarginalRelief: false,
      surchargeTiers: [
        { threshold: 5000000, ratePercent: 10 },
        { threshold: 10000000, ratePercent: 15 },
        { threshold: 20000000, ratePercent: 25 },
        { threshold: 50000000, ratePercent: 37 },
      ],
      cessPercent: 4,
    },
  },
  FY_2025_26: {
    id: 'FY_2025_26',
    label: 'FY 2025-26 (AY 2026-27)',
    newRegime: {
      slabs: [
        { upTo: 400000, ratePercent: 0 },
        { upTo: 800000, ratePercent: 5 },
        { upTo: 1200000, ratePercent: 10 },
        { upTo: 1600000, ratePercent: 15 },
        { upTo: 2000000, ratePercent: 20 },
        { upTo: 2400000, ratePercent: 25 },
        { upTo: null, ratePercent: 30 },
      ],
      standardDeductionSalaried: 75000,
      rebate87ALimit: 1200000,
      rebate87AMax: 60000,
      rebate87AMarginalRelief: true,
      surchargeTiers: [
        { threshold: 5000000, ratePercent: 10 },
        { threshold: 10000000, ratePercent: 15 },
        { threshold: 20000000, ratePercent: 25 },
      ],
      cessPercent: 4,
    },
    oldRegime: {
      slabs: [
        { upTo: 250000, ratePercent: 0 },
        { upTo: 500000, ratePercent: 5 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      seniorSlabs: [
        { upTo: 300000, ratePercent: 0 },
        { upTo: 500000, ratePercent: 5 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      superSeniorSlabs: [
        { upTo: 500000, ratePercent: 0 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      standardDeductionSalaried: 50000,
      rebate87ALimit: 500000,
      rebate87AMax: 12500,
      rebate87AMarginalRelief: false,
      surchargeTiers: [
        { threshold: 5000000, ratePercent: 10 },
        { threshold: 10000000, ratePercent: 15 },
        { threshold: 20000000, ratePercent: 25 },
        { threshold: 50000000, ratePercent: 37 },
      ],
      cessPercent: 4,
    },
  },
  FY_2026_27: {
    id: 'FY_2026_27',
    label: 'FY 2026-27 (AY 2027-28)',
    newRegime: {
      slabs: [
        { upTo: 400000, ratePercent: 0 },
        { upTo: 800000, ratePercent: 5 },
        { upTo: 1200000, ratePercent: 10 },
        { upTo: 1600000, ratePercent: 15 },
        { upTo: 2000000, ratePercent: 20 },
        { upTo: 2400000, ratePercent: 25 },
        { upTo: null, ratePercent: 30 },
      ],
      standardDeductionSalaried: 75000,
      rebate87ALimit: 1200000,
      rebate87AMax: 60000,
      rebate87AMarginalRelief: true,
      surchargeTiers: [
        { threshold: 5000000, ratePercent: 10 },
        { threshold: 10000000, ratePercent: 15 },
        { threshold: 20000000, ratePercent: 25 },
      ],
      cessPercent: 4,
    },
    oldRegime: {
      slabs: [
        { upTo: 250000, ratePercent: 0 },
        { upTo: 500000, ratePercent: 5 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      seniorSlabs: [
        { upTo: 300000, ratePercent: 0 },
        { upTo: 500000, ratePercent: 5 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      superSeniorSlabs: [
        { upTo: 500000, ratePercent: 0 },
        { upTo: 1000000, ratePercent: 20 },
        { upTo: null, ratePercent: 30 },
      ],
      standardDeductionSalaried: 50000,
      rebate87ALimit: 500000,
      rebate87AMax: 12500,
      rebate87AMarginalRelief: false,
      surchargeTiers: [
        { threshold: 5000000, ratePercent: 10 },
        { threshold: 10000000, ratePercent: 15 },
        { threshold: 20000000, ratePercent: 25 },
        { threshold: 50000000, ratePercent: 37 },
      ],
      cessPercent: 4,
    },
  },
};

export function resolveTaxRuleSet(profile: TaxProfileConfig): TaxRuleSet {
  if (profile.financialYear === 'CUSTOM' && profile.customRuleSet) {
    return profile.customRuleSet;
  }
  const key = profile.financialYear === 'CUSTOM' ? 'FY_2025_26' : profile.financialYear;
  return TAX_RULE_PRESETS[key];
}

function getSlabsForAge(regimeRule: RegimeRuleConfig, ageBracket: AgeBracket): TaxSlab[] {
  if (ageBracket === 'above_80' && regimeRule.superSeniorSlabs) {
    return regimeRule.superSeniorSlabs;
  }
  if (ageBracket === '60_80' && regimeRule.seniorSlabs) {
    return regimeRule.seniorSlabs;
  }
  return regimeRule.slabs;
}

function computeSlabTax(
  taxableIncome: number,
  slabs: TaxSlab[]
): {
  total: number;
  details: Array<{
    rangeLabel: string;
    ratePercent: number;
    taxableInSlab: number;
    taxAmount: number;
  }>;
} {
  let prevLimit = 0;
  let total = 0;
  const details: Array<{
    rangeLabel: string;
    ratePercent: number;
    taxableInSlab: number;
    taxAmount: number;
  }> = [];

  for (const slab of slabs) {
    const upper = slab.upTo === null ? Infinity : slab.upTo;
    const width = Math.max(0, Math.min(taxableIncome, upper) - prevLimit);
    const taxAmount = roundCurrency(width * (slab.ratePercent / 100));
    total = roundCurrency(total + taxAmount);

    const rangeLabel =
      slab.upTo === null
        ? `Above ₹${prevLimit.toLocaleString('en-IN')}`
        : `₹${prevLimit.toLocaleString('en-IN')} – ₹${slab.upTo.toLocaleString('en-IN')}`;

    details.push({
      rangeLabel,
      ratePercent: slab.ratePercent,
      taxableInSlab: roundCurrency(width),
      taxAmount,
    });

    prevLimit = upper;
    if (slab.upTo === null) break;
  }

  return { total, details };
}

function computeSurchargeWithMarginalRelief(
  netTaxableIncome: number,
  baseTaxAfterRebate: number,
  tiers: SurchargeTier[],
  slabs: TaxSlab[]
): number {
  if (baseTaxAfterRebate <= 0 || tiers.length === 0) return 0;

  let activeTier: SurchargeTier | null = null;
  for (const tier of tiers) {
    if (netTaxableIncome > tier.threshold) {
      activeTier = tier;
    }
  }
  if (!activeTier) return 0;

  const rawSurcharge = roundCurrency(baseTaxAfterRebate * (activeTier.ratePercent / 100));

  // Marginal relief: (tax + surcharge) - tax at threshold <= excess income above threshold
  const taxAtThreshold = computeSlabTax(activeTier.threshold, slabs).total;
  const prevTier = tiers.find((t) => t.threshold < activeTier!.threshold);
  const surchargeRateAtPrev = prevTier ? prevTier.ratePercent / 100 : 0;
  const totalAtThreshold = roundCurrency(taxAtThreshold * (1 + surchargeRateAtPrev));
  const excessIncome = Math.max(0, netTaxableIncome - activeTier.threshold);
  const maxAllowedTotalBeforeCess = roundCurrency(totalAtThreshold + excessIncome);

  const actualBeforeCess = roundCurrency(baseTaxAfterRebate + rawSurcharge);
  if (actualBeforeCess > maxAllowedTotalBeforeCess) {
    return Math.max(0, roundCurrency(maxAllowedTotalBeforeCess - baseTaxAfterRebate));
  }
  return rawSurcharge;
}

export function evaluateTaxScenario(
  grossSalary: number,
  otherTaxableIncome: number,
  tradingIncomeConsidered: number,
  deductionsUnderChapterVIA: number,
  regimeRule: RegimeRuleConfig,
  ageBracket: AgeBracket
): TaxScenarioBreakdown {
  const safeSalary = Math.max(0, grossSalary);
  const stdDeduction =
    safeSalary > 0 ? Math.min(safeSalary, regimeRule.standardDeductionSalaried) : 0;
  const salaryAfterStdDeduction = roundCurrency(Math.max(0, safeSalary - stdDeduction));
  const safeOther = Math.max(0, otherTaxableIncome);

  // Under Indian Income Tax law, non-speculative F&O business loss CANNOT set off against Salary;
  // it can only set off against Other Income (non-salary) in the same year, with remaining loss carried forward.
  const combinedNonSalary = roundCurrency(safeOther + tradingIncomeConsidered);
  const effectiveNonSalary = Math.max(0, combinedNonSalary);

  const grossTotalIncome = roundCurrency(salaryAfterStdDeduction + effectiveNonSalary);
  const appliedDeductions = Math.min(grossTotalIncome, Math.max(0, deductionsUnderChapterVIA));
  const netTaxableIncome = roundCurrency(Math.max(0, grossTotalIncome - appliedDeductions));

  const slabs = getSlabsForAge(regimeRule, ageBracket);
  const { total: slabTaxBeforeRebate, details } = computeSlabTax(netTaxableIncome, slabs);

  let rebate87A = 0;
  if (netTaxableIncome <= regimeRule.rebate87ALimit) {
    rebate87A = Math.min(slabTaxBeforeRebate, regimeRule.rebate87AMax);
  } else if (regimeRule.rebate87AMarginalRelief) {
    // New Regime marginal relief just above ₹7L / ₹12L: tax cannot exceed excess over rebate limit
    const excessOverLimit = roundCurrency(netTaxableIncome - regimeRule.rebate87ALimit);
    if (slabTaxBeforeRebate > excessOverLimit) {
      rebate87A = roundCurrency(slabTaxBeforeRebate - excessOverLimit);
    }
  }

  const taxAfterRebate = roundCurrency(Math.max(0, slabTaxBeforeRebate - rebate87A));
  const surcharge = computeSurchargeWithMarginalRelief(
    netTaxableIncome,
    taxAfterRebate,
    regimeRule.surchargeTiers,
    slabs
  );
  const healthAndEducationCess = roundCurrency(
    (taxAfterRebate + surcharge) * (Math.max(0, regimeRule.cessPercent) / 100)
  );
  const totalTaxLiability = roundCurrency(taxAfterRebate + surcharge + healthAndEducationCess);

  return {
    grossSalary: safeSalary,
    salaryAfterStdDeduction,
    otherTaxableIncome: safeOther,
    tradingBusinessIncomeConsidered: tradingIncomeConsidered,
    chapterVIADeductionsApplied: appliedDeductions,
    netTaxableIncome,
    slabTaxBeforeRebate,
    rebate87A,
    taxAfterRebate,
    surcharge,
    healthAndEducationCess,
    totalTaxLiability,
    slabDetails: details,
  };
}

/**
 * Computes incremental income tax strictly attributable to non-speculative F&O business income:
 * Incremental Tax = Tax(Salary + Other + F&O Net Income) - Tax(Salary + Other)
 */
export function calculateIncrementalFnOTax(
  profile: TaxProfileConfig,
  netTradingProfitBeforeExtraBusinessExpenses: number
): IncrementalTaxResult {
  const ruleSet = resolveTaxRuleSet(profile);
  const regimeRule = profile.regime === 'old' ? ruleSet.oldRegime : ruleSet.newRegime;
  const extraExpenses = Math.max(0, profile.eligibleBusinessExpenses || 0);
  const netFnOBusinessIncome = roundCurrency(
    netTradingProfitBeforeExtraBusinessExpenses - extraExpenses
  );

  // Under New Tax Regime, Chapter VI-A deductions like 80C/80D are generally unavailable (except 80CCD(2)),
  // so respect deductions only if entered cleanly in Old Regime or explicitly allowed.
  const effectiveChapterVIA =
    profile.regime === 'old' ? Math.max(0, profile.deductionsUnderChapterVIA || 0) : 0;

  const withoutTrading = evaluateTaxScenario(
    profile.annualSalaryIncome,
    profile.otherTaxableIncome,
    0,
    effectiveChapterVIA,
    regimeRule,
    profile.ageBracket
  );

  // If user selected Direct Marginal / Capital Gains Rate (e.g. 31.2% for 30% slab+cess, 20.8% STCG, 15.6%)
  if (profile.taxCalculationMode === 'direct_rate') {
    const ratePct = Math.min(100, Math.max(0, Number(profile.directTaxRatePercent ?? 31.2)));
    const directTax =
      netFnOBusinessIncome > 0
        ? roundCurrency(netFnOBusinessIncome * (ratePct / 100))
        : 0;
    const unabsorbedLoss =
      netFnOBusinessIncome < 0
        ? Math.max(0, roundCurrency(Math.abs(netFnOBusinessIncome) - Math.max(0, profile.otherTaxableIncome)))
        : 0;
    const advPaid = Math.max(0, roundCurrency(profile.advanceTaxAndTdsPaid || 0));
    const adjustedWith = {
      ...withoutTrading,
      tradingBusinessIncomeConsidered: netFnOBusinessIncome,
      netTaxableIncome: roundCurrency(withoutTrading.netTaxableIncome + Math.max(0, netFnOBusinessIncome)),
      totalTaxLiability: roundCurrency(withoutTrading.totalTaxLiability + directTax),
    };
    return {
      financialYearLabel: `${ruleSet.label} (Direct ${ratePct}% Rate)`,
      regime: profile.regime,
      tradingIncomeGrossNetBeforeExtraExp: roundCurrency(netTradingProfitBeforeExtraBusinessExpenses),
      eligibleBusinessExpensesDeducted: roundCurrency(extraExpenses),
      netFnOBusinessIncome,
      lossCarriedForwardToFutureYears: unabsorbedLoss,
      withoutTrading,
      withTrading: adjustedWith,
      incrementalTaxAttributableToTrading: directTax,
      effectiveIncrementalTaxRatePercent: netFnOBusinessIncome > 0 ? ratePct : 0,
      advanceTaxAndTdsPaid: advPaid,
      balanceTaxProvisionNeeded: roundCurrency(directTax - advPaid),
      assumptions: [
        `Direct Tax Rate (${ratePct}%) applied strictly to positive annual net profit after trading charges and loss recovery (zero tax on losses).`,
        'Useful for quick flat estimation across 30% Income Slab (31.2% w/ cess), Equity Delivery STCG (20% + 4% cess = 20.8%), or Intraday.',
        'Brokerage, STT, Exchange, SEBI, IPFT, Stamp Duty, and GST are already deducted before tax; commission to the call provider is not automatically deductible.',
        'Final actual liability must be reconciled with your ITR at year end.',
      ],
    };
  }

  const withTrading = evaluateTaxScenario(
    profile.annualSalaryIncome,
    profile.otherTaxableIncome,
    netFnOBusinessIncome,
    effectiveChapterVIA,
    regimeRule,
    profile.ageBracket
  );

  // If F&O net result is negative, any unabsorbed loss beyond Other Taxable Income is carried forward up to 8 AYs
  const unabsorbedFnOLoss =
    netFnOBusinessIncome < 0
      ? Math.max(0, roundCurrency(Math.abs(netFnOBusinessIncome) - Math.max(0, profile.otherTaxableIncome)))
      : 0;

  const incrementalTaxAttributableToTrading = Math.max(
    0,
    roundCurrency(withTrading.totalTaxLiability - withoutTrading.totalTaxLiability)
  );

  const effectiveIncrementalTaxRatePercent =
    netFnOBusinessIncome > 0
      ? roundCurrency((incrementalTaxAttributableToTrading / netFnOBusinessIncome) * 100)
      : 0;

  const advancePaid = Math.max(0, roundCurrency(profile.advanceTaxAndTdsPaid || 0));
  const balanceTaxProvisionNeeded = roundCurrency(
    incrementalTaxAttributableToTrading - advancePaid
  );

  const assumptions: string[] = [
    `F&O trading profit is treated as non-speculative business income under ${ruleSet.label} (${
      profile.regime === 'new' ? 'New Tax Regime' : 'Old Tax Regime'
    }).`,
    'Brokerage, STT, Exchange, SEBI, IPFT, Stamp Duty, and GST are already deducted in Step 2 before tax (not double-counted). STT is NOT treated as income tax.',
    'Commission/profit share paid to the trading-call provider is NOT automatically deducted from taxable business income; settlement occurs on post-tax distributable profit.',
    profile.regime === 'new'
      ? `Standard deduction of up to ₹${regimeRule.standardDeductionSalaried.toLocaleString(
          'en-IN'
        )} applied on Salary; Chapter VI-A deductions (80C/80D) are excluded under New Regime.`
      : `Standard deduction of up to ₹${regimeRule.standardDeductionSalaried.toLocaleString(
          'en-IN'
        )} on Salary and ₹${effectiveChapterVIA.toLocaleString('en-IN')} Chapter VI-A deductions applied under Old Regime.`,
    'This is an estimated incremental tax provision for settlement purposes. Final tax liability must be reconciled when filing the annual Income Tax Return (ITR-3).',
  ];

  if (unabsorbedFnOLoss > 0) {
    assumptions.push(
      `F&O business loss cannot be set off against Salary income; ₹${unabsorbedFnOLoss.toLocaleString(
        'en-IN'
      )} unabsorbed loss can be carried forward for up to 8 assessment years (subject to timely ITR filing).`
    );
  }

  return {
    financialYearLabel: ruleSet.label,
    regime: profile.regime,
    tradingIncomeGrossNetBeforeExtraExp: roundCurrency(netTradingProfitBeforeExtraBusinessExpenses),
    eligibleBusinessExpensesDeducted: roundCurrency(extraExpenses),
    netFnOBusinessIncome,
    lossCarriedForwardToFutureYears: unabsorbedFnOLoss,
    withoutTrading,
    withTrading,
    incrementalTaxAttributableToTrading,
    effectiveIncrementalTaxRatePercent,
    advanceTaxAndTdsPaid: advancePaid,
    balanceTaxProvisionNeeded,
    assumptions,
  };
}
