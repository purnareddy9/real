import { describe, expect, it } from 'vitest';
import {
  calculateHomeLoan,
  calculateHomeLoanTaxBenefits,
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

  it('calculates Home Loan Tax Benefits (Sec 80C, Sec 24b, Joint 2x, 1/5th pre-construction, and Old vs New Regime)', () => {
    const scenario = createDefaultLoanScenario('Tax Test');
    scenario.loanAmount = 9000000;
    scenario.annualInterestRatePercent = 8.5;
    scenario.tenureYears = 20;
    scenario.registrationAndOtherCharges = 500000;

    const loanRes = calculateHomeLoan(scenario);

    // 1. Single borrower, Old Regime -> max 1.5L 80C + 2L 24(b) = 3.5L/yr
    const singleTax = calculateHomeLoanTaxBenefits(
      {
        ...scenario,
        taxConfig: {
          taxRegime: 'old',
          occupancyType: 'self_occupied',
          coBorrowersCount: 1,
          marginalTaxSlabPercent: 31.2,
          section80CLimitPerBorrower: 150000,
          section24bLimitPerBorrower: 200000,
          includeStampDutyInCompletionYear: true,
          other80CDeductionsClaimed: 0,
          underConstructionMode: false,
          constructionCompletedYear: 1,
        },
      },
      loanRes
    );
    expect(singleTax.yearlyRows[0].eligible80cDeduction).toBe(150000);
    expect(singleTax.yearlyRows[0].eligible24bDeduction).toBe(200000);
    expect(singleTax.yearlyRows[0].estimatedTaxSaved).toBeCloseTo(350000 * 0.312, 2);

    // 2. Joint borrowers (Section 26: 2 co-borrowers -> 3L 80C + 4L 24(b) = 7L/yr)
    const jointTax = calculateHomeLoanTaxBenefits(
      {
        ...scenario,
        taxConfig: {
          taxRegime: 'old',
          occupancyType: 'self_occupied',
          coBorrowersCount: 2,
          marginalTaxSlabPercent: 31.2,
          section80CLimitPerBorrower: 150000,
          section24bLimitPerBorrower: 200000,
          includeStampDutyInCompletionYear: true,
          other80CDeductionsClaimed: 0,
          underConstructionMode: false,
          constructionCompletedYear: 1,
        },
      },
      loanRes
    );
    expect(jointTax.yearlyRows[0].eligible80cDeduction).toBe(300000);
    expect(jointTax.yearlyRows[0].eligible24bDeduction).toBe(400000);
    expect(jointTax.totalEstimatedTaxSaved).toBeGreaterThan(singleTax.totalEstimatedTaxSaved);

    // 3. Under-construction with possession in Year 3: Y1 & Y2 claimed = 0; Y3 adds 1/5th pre-con pool
    const ucTax = calculateHomeLoanTaxBenefits(
      {
        ...scenario,
        taxConfig: {
          taxRegime: 'old',
          occupancyType: 'let_out',
          coBorrowersCount: 1,
          marginalTaxSlabPercent: 30,
          section80CLimitPerBorrower: 150000,
          section24bLimitPerBorrower: 200000,
          includeStampDutyInCompletionYear: true,
          other80CDeductionsClaimed: 0,
          underConstructionMode: true,
          constructionCompletedYear: 3,
        },
      },
      loanRes
    );
    expect(ucTax.yearlyRows[0].isPreConstructionYear).toBe(true);
    expect(ucTax.yearlyRows[0].totalDeductionClaimed).toBe(0);
    expect(ucTax.yearlyRows[1].totalDeductionClaimed).toBe(0);
    const expectedPool = loanRes.yearlySummary[0].interestPaid + loanRes.yearlySummary[1].interestPaid;
    expect(ucTax.preConstructionInterestPool).toBeCloseTo(expectedPool, 2);
    expect(ucTax.yearlyRows[2].preConstructionOneFifthAdded).toBeCloseTo(expectedPool / 5, 2);

    // 4. New Tax Regime self-occupied -> 0 deductions
    const newRegimeTax = calculateHomeLoanTaxBenefits(
      {
        ...scenario,
        taxConfig: {
          taxRegime: 'new',
          occupancyType: 'self_occupied',
          coBorrowersCount: 2,
          marginalTaxSlabPercent: 31.2,
          section80CLimitPerBorrower: 150000,
          section24bLimitPerBorrower: 200000,
          includeStampDutyInCompletionYear: true,
          other80CDeductionsClaimed: 0,
          underConstructionMode: false,
          constructionCompletedYear: 1,
        },
      },
      loanRes
    );
    expect(newRegimeTax.totalEstimatedTaxSaved).toBe(0);

    // 5. Official India Tax Slabs mode (FY 2025-26 @ ₹15,00,000 salary, single vs joint)
    const officialSingle = calculateHomeLoanTaxBenefits(
      {
        ...scenario,
        taxConfig: {
          taxRegime: 'old',
          taxMethod: 'official_slabs',
          financialYear: 'FY_2025_26',
          ageBracket: 'below_60',
          annualGrossSalary: 1500000,
          occupancyType: 'self_occupied',
          coBorrowersCount: 1,
          marginalTaxSlabPercent: 31.2,
          section80CLimitPerBorrower: 150000,
          section24bLimitPerBorrower: 200000,
          includeStampDutyInCompletionYear: true,
          other80CDeductionsClaimed: 0,
          underConstructionMode: false,
          constructionCompletedYear: 1,
        },
      },
      loanRes
    );
    // Old Regime 15L - 50k std ded = 14.5L taxable -> tax = 2,47,500 + 4% = 2,57,400
    // With 3.5L loan deduction -> 11.0L taxable -> tax = 1,42,500 + 4% = 1,48,200; saved = 1,09,200
    // New Regime FY 2025-26 15L - 75k = 14.25L -> tax = 93,750 + 4% = 97,500 -> New wins for single!
    expect(officialSingle.year1OldRegimeTaxWithoutLoan).toBe(257400);
    expect(officialSingle.year1OldRegimeTaxWithLoan).toBe(148200);
    expect(officialSingle.yearlyRows[0].estimatedTaxSaved).toBe(109200);
    expect(officialSingle.year1NewRegimeTax).toBe(97500);
    expect(officialSingle.recommendedRegimeForYear1).toBe('new');

    const officialJoint = calculateHomeLoanTaxBenefits(
      {
        ...scenario,
        taxConfig: {
          taxRegime: 'old',
          taxMethod: 'official_slabs',
          financialYear: 'FY_2025_26',
          ageBracket: 'below_60',
          annualGrossSalary: 1500000,
          occupancyType: 'self_occupied',
          coBorrowersCount: 2,
          marginalTaxSlabPercent: 31.2,
          section80CLimitPerBorrower: 150000,
          section24bLimitPerBorrower: 200000,
          includeStampDutyInCompletionYear: true,
          other80CDeductionsClaimed: 0,
          underConstructionMode: false,
          constructionCompletedYear: 1,
        },
      },
      loanRes
    );
    // With 7.0L joint loan deduction -> 7.5L taxable -> Old Regime tax = 62,500 + 4% = 65,000 -> beats New Regime!
    expect(officialJoint.year1OldRegimeTaxWithLoan).toBe(65000);
    expect(officialJoint.recommendedRegimeForYear1).toBe('old_with_loan');
    expect(officialJoint.year1NetSavingsVsNewRegime).toBe(32500);
    expect(officialJoint.yearsWhereOldWins).toBeGreaterThan(0);
    expect(officialJoint.yearsWhereNewWins).toBeGreaterThan(0);
    expect(officialJoint.optimalMixTotalTax).toBeLessThanOrEqual(officialJoint.fullLoanNewTotalTax);
  });

  it('computes Section 10(13A) HRA exemption alongside Home Loan deductions and updates Old vs New recommendation', () => {
    const scenario = createDefaultLoanScenario('HRA + Home Loan');
    scenario.loanAmount = 7500000;
    scenario.annualInterestRatePercent = 8.5;
    scenario.tenureYears = 20;
    const loanRes = calculateHomeLoan(scenario);

    // Salary ₹18,00,000, Basic ₹9,00,000 (₹75k/mo), HRA Received ₹4,50,000 (₹37.5k/mo), Rent Paid ₹4,20,000 (₹35k/mo), Metro (50% = ₹4,50,000)
    // HRA Exempt = Min(4,50,000, 4,20,000 - 90,000 = 3,30,000, 4,50,000) = 3,30,000
    // Old Regime taxable = 18,00,000 - 3,30,000 (HRA) - 50,000 (Std Ded) - 3,50,000 (80C+24b) = 10,70,000
    // Old tax = (12,500 + 1,00,000 + 30% * 70,000 = 1,33,500) * 1.04 = 1,38,840
    // New Regime (FY 2025-26): 18,00,000 - 75,000 = 17,25,000 -> no HRA/80C/24b -> 1,45,000 * 1.04 = 1,50,800
    const withHraSingle = calculateHomeLoanTaxBenefits(
      {
        ...scenario,
        taxConfig: {
          taxRegime: 'old',
          taxMethod: 'official_slabs',
          financialYear: 'FY_2025_26',
          ageBracket: 'below_60',
          annualGrossSalary: 1800000,
          claimingHra: true,
          annualRentPaid: 420000,
          annualBasicSalary: 900000,
          annualHraReceived: 450000,
          hraMetroCity: true,
          hraApplicableYears: 5,
          occupancyType: 'self_occupied',
          coBorrowersCount: 1,
          marginalTaxSlabPercent: 31.2,
          section80CLimitPerBorrower: 150000,
          section24bLimitPerBorrower: 200000,
          includeStampDutyInCompletionYear: true,
          other80CDeductionsClaimed: 0,
          underConstructionMode: false,
          constructionCompletedYear: 1,
        },
      },
      loanRes
    );

    // Year 1 principal on ₹75L 20yr @ 8.5% is ~₹1,49,267 (< ₹1.5L 80C cap), plus ₹2,00,000 24(b) = ~₹3,49,267
    // Old Regime taxable = 18,00,000 - 3,30,000 (HRA) - 50,000 (Std Ded) - 3,49,267.22 ≈ 10,70,732.78 -> ≈ ₹1,39,068.63
    expect(withHraSingle.year1HraExemption).toBe(330000);
    expect(withHraSingle.totalHraExemptionClaimed).toBe(330000 * 5);
    expect(withHraSingle.year1OldRegimeTaxWithLoan).toBeCloseTo(139068.63, 1);
    expect(withHraSingle.year1NewRegimeTax).toBe(150800);
    // Even for Single borrower, HRA + Home Loan flips Old Regime to beat New Regime!
    expect(withHraSingle.recommendedRegimeForYear1).toBe('old_with_loan');
    expect(withHraSingle.year1NetSavingsVsNewRegime).toBeCloseTo(150800 - withHraSingle.year1OldRegimeTaxWithLoan, 2);
    expect(withHraSingle.yearlyRows[0].hraExemptionApplied).toBe(330000);
    expect(withHraSingle.yearlyRows[5].hraExemptionApplied).toBe(0);
  });

  it('applies Section 80D health insurance, 80CCD(1B) NPS (Old only), and Employer NPS 80CCD(2) (both regimes)', () => {
    const scenario = createDefaultLoanScenario('Offer Base + Hyd HRA + 80D/NPS');
    scenario.loanAmount = 7500000;
    scenario.annualInterestRatePercent = 8.5;
    scenario.tenureYears = 30;
    const loanRes = calculateHomeLoan(scenario);

    const withoutExtras = calculateHomeLoanTaxBenefits(
      {
        ...scenario,
        taxConfig: {
          taxRegime: 'old',
          taxMethod: 'official_slabs',
          financialYear: 'FY_2026_27',
          ageBracket: 'below_60',
          annualGrossSalary: 1762947,
          claimingHra: true,
          annualRentPaid: 360000,
          annualBasicSalary: 617031,
          annualHraReceived: 551097,
          hraMetroCity: false, // Hyderabad 40% -> cap ₹2,46,812
          occupancyType: 'self_occupied',
          coBorrowersCount: 1,
          marginalTaxSlabPercent: 31.2,
          section80CLimitPerBorrower: 150000,
          section24bLimitPerBorrower: 200000,
          includeStampDutyInCompletionYear: true,
          other80CDeductionsClaimed: 74044,
          extraOldRegimeDeductions: 0,
          employerNps80ccd2: 0,
          underConstructionMode: false,
          constructionCompletedYear: 1,
        },
      },
      loanRes
    );

    expect(withoutExtras.year1HraExemption).toBe(246812);
    expect(withoutExtras.recommendedRegimeForYear1).toBe('new');

    const with80dAndNps = calculateHomeLoanTaxBenefits(
      {
        ...scenario,
        taxConfig: {
          taxRegime: 'old',
          taxMethod: 'official_slabs',
          financialYear: 'FY_2026_27',
          ageBracket: 'below_60',
          annualGrossSalary: 1762947,
          claimingHra: true,
          annualRentPaid: 360000,
          annualBasicSalary: 617031,
          annualHraReceived: 551097,
          hraMetroCity: false,
          occupancyType: 'self_occupied',
          coBorrowersCount: 1,
          marginalTaxSlabPercent: 31.2,
          section80CLimitPerBorrower: 150000,
          section24bLimitPerBorrower: 200000,
          includeStampDutyInCompletionYear: true,
          other80CDeductionsClaimed: 74044,
          extraOldRegimeDeductions: 125000, // ₹75k 80D + ₹50k NPS 80CCD(1B)
          employerNps80ccd2: 61703, // 10% Basic Employer NPS
          underConstructionMode: false,
          constructionCompletedYear: 1,
        },
      },
      loanRes
    );

    expect(with80dAndNps.year1NewRegimeTax).toBeLessThan(withoutExtras.year1NewRegimeTax);
    expect(with80dAndNps.year1OldRegimeTaxWithLoan).toBeLessThan(
      withoutExtras.year1OldRegimeTaxWithLoan
    );
    expect(with80dAndNps.recommendedRegimeForYear1).toBe('old_with_loan');
  });
});
