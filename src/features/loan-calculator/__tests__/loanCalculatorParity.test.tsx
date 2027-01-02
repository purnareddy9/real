import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  calculateHomeLoan,
  calculateHomeLoanTaxBenefits,
  calculatePropertyValuationProjection,
  compareLoanStrategies,
} from '@/engine/homeLoanEngine';
import {
  createDefaultLoanScenario,
  createEmptyExtraPayment,
  createEmptyLoanScenario,
} from '@/services/loanStorageService';
import { computeScenarioComparisons } from '@/features/loan-calculator/utils/scenarioComparisons';
import { formatDurationYearsMonths } from '@/features/loan-calculator/utils/loanFormatters';
import {
  AmortizationTables,
  BANK_COMPARISON_PROFILES,
  BankComparisonPlatformSection,
  BankRatesDirectorySection,
  DEFAULT_SCORECARD_WEIGHTS,
  LoanCalculatorView,
  LoanDocumentsChargesSection,
  LoanEligibilitySection,
  LoanInputsPanel,
  LoanScenariosCompare,
  LoanStrategiesCard,
  LoanSummaryDashboard,
  LoanTaxPlannerSection,
  PrepaymentManager,
  PropertyValuationCard,
  RepoRateSection,
  SbiCampaignRateCard,
  buildMonthlyHistoricalSeries,
  calculateBankWiseEligibilities,
  calculateLoanEligibility,
  calculateOverdraftInterestImpact,
  computeBankRepoTransmission,
  computeSbiEffectiveRate,
  computeWeightedBankScores,
  estimateBankLoanCharges,
  filterBanksBySector,
  lookupRepoRateOnDate,
  mapScoreToSbiSlab,
  resolveBankCibilRate,
} from '@/features/loan-calculator';
import { formatCurrency } from '@/utils/formatters';

describe('Phase D: loan-calculator modularization & parity', () => {
  const fmt = (val: number) => formatCurrency(Math.round(val), 'INR', 'indian');

  it('computes identical EMI, amortization, prepayments, Strategy A/B/C, valuation and tax across modular sections', () => {
    const base = createDefaultLoanScenario('Parity Plan');
    base.loanAmount = 5000000;
    base.annualInterestRatePercent = 8.5;
    base.tenureYears = 30;
    base.totalPropertyValue = 11200000;
    base.registrationAndOtherCharges = 850000;
    base.annualAppreciationPercent = 6;
    base.taxConfig = {
      ...base.taxConfig!,
      taxMethod: 'official_slabs',
      financialYear: 'FY_2026_27',
      annualGrossSalary: 1762947,
      claimingHra: true,
      annualRentPaid: 360000,
      annualBasicSalary: 617031,
      annualHraReceived: 551097,
      hraMetroCity: false,
      other80CDeductionsClaimed: 74044,
      extraOldRegimeDeductions: 125000,
      employerNps80ccd2: 61703,
    };

    const withPrepay = {
      ...base,
      extraPayments: [
        createEmptyExtraPayment({ amount: 25000, type: 'recurring_monthly', startMonth: 1 }),
        createEmptyExtraPayment({ amount: 50000, type: 'recurring_quarterly', startMonth: 3 }),
        createEmptyExtraPayment({ amount: 100000, type: 'recurring_half_yearly', startMonth: 6 }),
        createEmptyExtraPayment({ amount: 200000, type: 'recurring_yearly', startMonth: 12 }),
      ],
    };

    const calc = calculateHomeLoan(withPrepay);
    expect(Math.round(calc.calculatedRegularEmi)).toBe(38446);
    expect(calc.monthsSaved).toBeGreaterThan(200);
    expect(calc.interestSaved).toBeGreaterThan(5000000);
    expect(calc.monthlySchedule[calc.monthlySchedule.length - 1].closingPrincipal).toBe(0);

    const strategies = compareLoanStrategies({
      loanAmount: base.loanAmount,
      annualInterestRatePercent: base.annualInterestRatePercent,
      startDate: base.startDate,
      extraMonthlyForStrategyB: 10000,
    });
    expect(strategies).toHaveLength(3);
    expect(Math.round(strategies[0].totalInterest)).toBe(8840443);
    expect(strategies[1].interestSavedVsA).toBeGreaterThan(3000000);
    expect(strategies[2].actualMonths).toBe(240);

    const valuation = calculatePropertyValuationProjection(base, calculateHomeLoan(base));
    expect(valuation.breakEvenYear).toBe(3);

    const tax = calculateHomeLoanTaxBenefits(base, calculateHomeLoan(base));
    expect(tax.recommendedRegimeForYear1).toBe('old_with_loan');
    expect(tax.year1HraExemption).toBe(246812);

    const empty = createEmptyLoanScenario('Empty');
    const summaryHtml = renderToString(
      <div>
        <LoanInputsPanel
          scenarios={[base, empty]}
          activeScenario={base}
          result={calc}
          currency="INR"
          fmt={fmt}
          onSelectScenario={() => {}}
          onUpdateScenario={() => {}}
          onOpenScenariosCompare={() => {}}
          onCreateScenario={() => {}}
          onDuplicateScenario={() => {}}
          onDeleteScenario={() => {}}
          valuationSlot={
            <PropertyValuationCard
              activeScenario={base}
              valuationSummary={valuation}
              currency="INR"
              fmt={fmt}
              onUpdateScenario={() => {}}
            />
          }
        />
        <LoanSummaryDashboard activeScenario={base} result={calc} fmt={fmt} />
        <PrepaymentManager
          activeScenario={withPrepay}
          currency="INR"
          fmt={fmt}
          onUpdateScenario={() => {}}
        />
        <LoanTaxPlannerSection
          activeTaxCfg={base.taxConfig!}
          taxSummary={tax}
          currency="INR"
          fmt={fmt}
          onUpdateTaxCfg={() => {}}
        />
        <LoanStrategiesCard
          activeScenario={base}
          strategies={strategies}
          currency="INR"
          fmt={fmt}
          onUpdateScenario={() => {}}
        />
        <AmortizationTables result={calc} valuationSummary={valuation} fmt={fmt} />
      </div>
    );

    expect(summaryHtml).toContain('38,446');
    expect(summaryHtml).toContain('Monthly Recurring');
    expect(summaryHtml).toContain('Quarterly (Every 3m)');
    expect(summaryHtml).toContain('Half-Yearly (Every 6m)');
    expect(summaryHtml).toContain('Yearly Recurring');
    expect(summaryHtml).toContain('Break-Even Reached in Year');
    expect(summaryHtml).toContain('Old Regime Suits You Better');
    expect(summaryHtml).toContain('Strategy C');
  });

  it('computes scenario comparisons lazily and formats durations accurately', () => {
    const s1 = createDefaultLoanScenario('Plan A');
    s1.loanAmount = 5000000;
    const s2 = {
      ...createDefaultLoanScenario('Plan B + Prepay'),
      loanAmount: 5000000,
      extraPayments: [createEmptyExtraPayment({ amount: 600000, startMonth: 12 })],
    };
    const s3 = createEmptyLoanScenario('Empty C');

    const comp = computeScenarioComparisons([s1, s2, s3]);
    expect(comp.validCount).toBe(2);
    expect(comp.lowestInterest?.scenario.id).toBe(s2.id);
    expect(comp.highestInterest?.scenario.id).toBe(s1.id);
    expect(comp.maxInterestSpread).toBeGreaterThan(2000000);
    expect(formatDurationYearsMonths(117)).toBe('9 yrs 9 mos');

    const compareHtml = renderToString(
      <LoanScenariosCompare
        scenarios={[s1, s2, s3]}
        activeScenarioId={s1.id}
        fmt={fmt}
        onCreateScenario={() => {}}
        onBackToCalculator={() => {}}
        onSelectScenario={() => {}}
        onDuplicateScenarioById={() => {}}
        onDeleteScenarioById={() => {}}
      />
    );
    expect(compareHtml).toContain('Best Scenario Savings');
    expect(compareHtml).toContain('Plan B + Prepay');
    expect(compareHtml).toContain('Enter Amount');
  });

  it('renders LoanCalculatorView wrapper cleanly', () => {
    const html = renderToString(<LoanCalculatorView currency="INR" numberingSystem="indian" />);
    expect(html).toContain('Home Loan Calculator');
    expect(html).toContain('Compare 10 Banks');
    expect(html).toContain('Loan Eligibility');
    expect(html).toContain('Bank-Wise Interest Rates');
    expect(html).toContain('RBI Repo Rate');
    expect(html).toContain('Loan Documents');
    expect(html).toContain('2. Loan Summary Dashboard');
    expect(html).toContain('Amortization Schedule');
  });

  it('filters PSU vs Private banks, resolves granular & custom CIBIL tier rates, calculates eligibility, and estimates charges', () => {
    const psuBanks = filterBanksBySector('psu');
    const privateBanks = filterBanksBySector('private');
    expect(psuBanks.length).toBeGreaterThanOrEqual(5);
    expect(privateBanks.length).toBeGreaterThanOrEqual(5);
    expect(psuBanks.every((b) => b.sector === 'psu')).toBe(true);
    expect(privateBanks.every((b) => b.sector === 'private')).toBe(true);

    const hdfcBest = resolveBankCibilRate('hdfc', '800_plus');
    const hdfcMid = resolveBankCibilRate('hdfc', '780_799');
    const hdfcCustomNtc = resolveBankCibilRate('hdfc', 'custom', -1);
    const hdfcLow = resolveBankCibilRate('hdfc', 'below_700');
    expect(hdfcBest?.ratePercent).toBe(8.6);
    expect(hdfcMid?.ratePercent).toBe(8.7);
    expect(hdfcCustomNtc?.ratePercent).toBe(8.8);
    expect(hdfcLow?.ratePercent).toBe(10.25);
    expect(hdfcLow!.ratePercent).toBeGreaterThan(hdfcBest!.ratePercent);

    // Eligibility FOIR + RBI LTV cap checks
    const incomeOnlyElig = calculateLoanEligibility({
      monthlyNetIncome: 200000,
      coApplicantMonthlyIncome: 0,
      existingMonthlyEmis: 10000,
      foirPercent: 55,
      annualInterestRatePercent: 8.5,
      tenureYears: 20,
      propertyValue: 0,
    });
    expect(incomeOnlyElig.netAvailableEmi).toBe(100000);
    expect(incomeOnlyElig.foirMaxLoanAmount).toBeGreaterThan(11000000);
    expect(incomeOnlyElig.limitingFactor).toBe('income_foir');

    const ltvCappedElig = calculateLoanEligibility({
      monthlyNetIncome: 300000,
      coApplicantMonthlyIncome: 0,
      existingMonthlyEmis: 0,
      foirPercent: 55,
      annualInterestRatePercent: 8.5,
      tenureYears: 20,
      propertyValue: 10000000, // 75% RBI LTV cap = ₹75,00,000
    });
    expect(ltvCappedElig.rbiLtvMaxPercent).toBe(75);
    expect(ltvCappedElig.maxEligibleLoanAmount).toBe(7500000);
    expect(ltvCappedElig.requiredOwnContribution).toBe(2500000);
    expect(ltvCappedElig.limitingFactor).toBe('property_ltv');

    // HDFC 0.50% salaried processing fee + 18% GST + ₹100 CERSAI + 18% GST + ₹6,000 legal/tech + 0.2% MODT on ₹50L
    const hdfcCharges = estimateBankLoanCharges({
      bankId: 'hdfc',
      loanAmountInr: 5000000,
      borrowerProfile: 'salaried_sep',
      legalAndTechnicalInr: 6000,
      modtStampPercent: 0.2,
    });
    expect(hdfcCharges.processingFeeExGst).toBe(25000);
    expect(hdfcCharges.processingFeeGst).toBe(4500);
    expect(hdfcCharges.cersaiExGst).toBe(100);
    expect(hdfcCharges.cersaiGst).toBe(18);
    expect(hdfcCharges.modtStampDutyInr).toBe(10000);
    expect(hdfcCharges.totalEstimatedChargesInr).toBe(45618);

    // Standard SBI 0.35% capped at ₹12,000 ex-GST by default (no campaign auto-applied)
    const sbiCharges = estimateBankLoanCharges({
      bankId: 'sbi',
      loanAmountInr: 7500000,
      borrowerProfile: 'salaried_sep',
      legalAndTechnicalInr: 5000,
      modtStampPercent: 0,
    });
    expect(sbiCharges.processingFeeExGst).toBe(12000);
    expect(sbiCharges.processingFeeGst).toBe(2160);

    // Optional offer-waiver only applies when explicitly enabled
    const sbiWaiverCharges = estimateBankLoanCharges({
      bankId: 'sbi',
      loanAmountInr: 7500000,
      borrowerProfile: 'self_employed_non_prof',
      legalAndTechnicalInr: 5000,
      modtStampPercent: 0,
      applySbiOfferWaiver: true,
    });
    expect(sbiWaiverCharges.processingFeeExGst).toBe(9000);

    // Actual Card Rates resolved by default (NOT festive offer); custom offer applies only when opted in
    expect(resolveBankCibilRate('sbi', '780_799')?.ratePercent).toBe(8.35);
    expect(resolveBankCibilRate('sbi', 'custom', 790)?.ratePercent).toBe(8.35);
    expect(resolveBankCibilRate('sbi', 'custom', 760)?.ratePercent).toBe(8.45);
    expect(mapScoreToSbiSlab(830).regularSalariedRate).toBe(8.0);
    expect(mapScoreToSbiSlab(125).regularSalariedRate).toBe(9.1);
    expect(mapScoreToSbiSlab(-1).regularSalariedRate).toBe(8.65);

    // By default (no festive / offer-letter toggle): 780-824 actual 8.35% - Women 0.05% - Takeover 0.05% = 8.25%
    expect(
      computeSbiEffectiveRate({
        slabId: '780_824',
        womenBorrower: true,
        takeoverOrReadyToMoveOrResale: true,
      })
    ).toBe(8.25);

    // Explicitly opting into an offer-letter discount (10 bps) lowers 8.35% -> 8.15%
    expect(
      computeSbiEffectiveRate({
        slabId: '780_824',
        offerLetterDiscountBps: 10,
        womenBorrower: true,
        takeoverOrReadyToMoveOrResale: true,
      })
    ).toBe(8.15);

    // 750-779 Card 8.45% + Non-Salaried 0.10% + Maxgain OD 0.50% + CRE Non-Salaried 1.00% = 10.05%
    expect(
      computeSbiEffectiveRate({
        slabId: '750_779',
        nonSalaried: true,
        maxgainOd: true,
        isCreProperty: true,
      })
    ).toBe(10.05);

    const sbiCardHtml = renderToString(
      <SbiCampaignRateCard loanAmount={7500000} tenureYears={20} fmt={fmt} onApplyBankRate={() => {}} />
    );
    expect(sbiCardHtml).toContain('Actual Card Rates (No Auto Offer)');
    expect(sbiCardHtml).toContain('8.35');
    expect(sbiCardHtml).not.toContain('Festive Offer');

    // Bank-wise eligibility comparison using Gross Annual Income
    const bankWiseAll = calculateBankWiseEligibilities({
      sector: 'all',
      cibilRange: '780_799',
      employmentType: 'salaried',
      grossAnnualIncome: 2400000, // ₹2L/mo equivalent
      coApplicantGrossAnnualIncome: 0,
      existingMonthlyEmis: 0,
      tenureYears: 20,
      propertyValue: 0,
    });
    expect(bankWiseAll.length).toBeGreaterThanOrEqual(10);
    const sbiRow = bankWiseAll.find((r) => r.bank.id === 'sbi')!;
    const hdfcRow = bankWiseAll.find((r) => r.bank.id === 'hdfc')!;
    expect(sbiRow.foirUsedPercent).toBe(60);
    expect(hdfcRow.foirUsedPercent).toBe(55);
    expect(sbiRow.eligibility.maxEligibleLoanAmount).toBeGreaterThan(
      hdfcRow.eligibility.maxEligibleLoanAmount
    );

    const eligHtml = renderToString(
      <LoanEligibilitySection
        defaultInterestRatePercent={8.5}
        defaultTenureYears={20}
        currentLoanAmount={7500000}
        currency="INR"
        fmt={fmt}
        onApplyEligibleLoan={() => {}}
      />
    );
    expect(eligHtml).toContain('Home Loan Eligibility Calculator');
    expect(eligHtml).toContain('Primary Gross Annual Income');
    expect(eligHtml).toContain('Bank-Wise Loan Eligibility Comparison');

    const bankDirHtml = renderToString(
      <BankRatesDirectorySection
        loanAmount={7500000}
        tenureYears={20}
        selectedBankId="hdfc"
        selectedCibilRange="750_779"
        activeRatePercent={8.8}
        currency="INR"
        fmt={fmt}
        onApplyBankRate={() => {}}
      />
    );
    expect(bankDirHtml).toContain('HDFC Bank');
    expect(bankDirHtml).toContain('State Bank of India');
    expect(bankDirHtml).toContain('Public Sector PSU');
    expect(bankDirHtml).toContain('Private Sector');

    const docsHtml = renderToString(
      <LoanDocumentsChargesSection
        loanAmount={7500000}
        selectedBankId="hdfc"
        currency="INR"
        fmt={fmt}
      />
    );
    expect(docsHtml).toContain('HDFC Bank Official Charges Guide');
    expect(docsHtml).toContain('Required Home Loan Document Checklist');
    expect(docsHtml).toContain('homeloans.hdfc.bank.in');
  });

  it('provides 36-year RBI repo rate history, specific-date forecast lookup, EBLR transmission, and SSR-safe chart section', () => {
    const monthlyHistory = buildMonthlyHistoricalSeries();
    expect(monthlyHistory.length).toBeGreaterThanOrEqual(440); // 1990-2026 = 444 months
    expect(monthlyHistory[0].time).toBe('1990-01-01');
    expect(monthlyHistory[0].value).toBe(10.0);

    // Exact historical lookup checks
    expect(lookupRepoRateOnDate('1992-01-01').ratePercent).toBe(12.0);
    expect(lookupRepoRateOnDate('2020-06-01').ratePercent).toBe(4.0);
    expect(lookupRepoRateOnDate('2023-03-01').ratePercent).toBe(6.5);
    expect(lookupRepoRateOnDate('2026-12-15').ratePercent).toBe(6.0);
    expect(lookupRepoRateOnDate('2026-12-15').isForecast).toBe(false);

    // Specific future forecast date checks
    const nextOneYearBaseline = lookupRepoRateOnDate('2028-01-01', 'baseline');
    const nextOneYearEasing = lookupRepoRateOnDate('2028-01-01', 'easing');
    const nextOneYearTightening = lookupRepoRateOnDate('2028-01-01', 'tightening');
    expect(nextOneYearBaseline.isForecast).toBe(true);
    expect(nextOneYearEasing.ratePercent).toBeLessThan(nextOneYearBaseline.ratePercent);
    expect(nextOneYearTightening.ratePercent).toBeGreaterThan(nextOneYearBaseline.ratePercent);

    // Bank transmission math (+50 bps repo change lifts SBI starting 8.00% -> 8.50%)
    const transmission = computeBankRepoTransmission({
      projectedRepoRate: 6.5,
      loanAmount: 7500000,
      tenureYears: 20,
    });
    const sbiRow = transmission.find((r) => r.bankId === 'sbi')!;
    expect(sbiRow.currentStartingRate).toBe(8.0);
    expect(sbiRow.projectedStartingRate).toBe(8.5);
    expect(sbiRow.monthlyEmiDelta).toBeGreaterThan(0);

    const repoHtml = renderToString(
      <RepoRateSection
        loanAmount={7500000}
        tenureYears={20}
        currency="INR"
        fmt={fmt}
        onSimulateRateInCalculator={() => {}}
      />
    );
    expect(repoHtml).toContain('RBI Repo Rate Terminal');
    expect(repoHtml).toContain('Specific Date Repo Rate');
    expect(repoHtml).toContain('Bank-Wise EBLR Home Loan Impact');
  });

  it('covers all 10 required Indian banks, OD ₹90L/8.30%/₹5L math, ₹90L/30y EMI & custom Scorecard', () => {
    const ids = BANK_COMPARISON_PROFILES.map((p) => p.core.id);
    expect(ids).toEqual([
      'sbi',
      'hdfc',
      'icici',
      'axis',
      'bob',
      'union',
      'canara',
      'pnb',
      'boi',
      'central',
    ]);

    // Overdraft ₹90L @ 8.30% with ₹5L surplus -> effective ₹85L
    const od = calculateOverdraftInterestImpact({
      loanOutstanding: 9000000,
      annualRatePercent: 8.3,
      surplusDeposited: 500000,
    });
    expect(od.effectiveInterestBearingBalance).toBe(8500000);
    expect(od.monthlyInterestSaved).toBe(3458);
    expect(od.annualizedInterestSaved).toBe(41500);

    // Default ₹90,00,000 / 30y / 8.30% using homeLoanEngine
    const sc = createDefaultLoanScenario('₹90L @ 8.30%');
    sc.loanAmount = 9000000;
    sc.annualInterestRatePercent = 8.3;
    sc.tenureYears = 30;
    const baseline90L = calculateHomeLoan(sc);
    expect(Math.round(baseline90L.calculatedRegularEmi)).toBe(67931);

    // Custom Scorecard weight sensitivity: maximizing Overdraft weight rewards OD banks over non-OD banks
    const defaultRank = computeWeightedBankScores(DEFAULT_SCORECARD_WEIGHTS);
    expect(defaultRank).toHaveLength(10);

    const odFocusedRank = computeWeightedBankScores({
      lowestInterestRate: 5,
      prepaymentFlexibility: 5,
      chargeTransparency: 5,
      digitalServicing: 5,
      overdraftFacility: 70,
      loanProcessingExperience: 5,
      customerSupport: 5,
    });
    expect(odFocusedRank[0].profile.overdraft.offered).toBe(true);
    expect(odFocusedRank[0].profile.core.id).toBe('sbi');

    const platformHtml = renderToString(
      <BankComparisonPlatformSection
        currency="INR"
        numberingSystem="indian"
        fmt={fmt}
        onApplyBankSelectionToMain={() => {}}
      />
    );
    expect(platformHtml).toContain('Home Loan Comparison');
    expect(platformHtml).toContain('State Bank of India (SBI)');
    expect(platformHtml).toContain('Central Bank of India');
    expect(platformHtml).toContain('Bank of India (BOI)');
  });
});
