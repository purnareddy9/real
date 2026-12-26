import { TAX_RULE_PRESETS, evaluateTaxScenario } from '@/engine/indianTaxEngine';
import type {
  LoanCalculationResult,
  LoanScenario,
  LoanStrategyMetrics,
  LoanTaxBenefitConfig,
  LoanTaxBenefitSummary,
  MonthlyAmortizationRow,
  PropertyValuationSummary,
  ScheduledExtraPayment,
  YearlyAmortizationRow,
  YearlyPropertyValuationRow,
  YearlyTaxBenefitRow,
} from '@/types/loan';

const MONTH_NAMES = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

function parseYearMonth(dateStr: string): { year: number; month: number } {
  const match = dateStr.match(/^(\d{4})-(\d{1,2})/);
  if (match) {
    const year = Number(match[1]);
    const month = Math.min(12, Math.max(1, Number(match[2])));
    if (Number.isFinite(year) && year > 1900) {
      return { year, month };
    }
  }
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1 };
}

export function addMonthsToDateLabel(
  startDateStr: string,
  monthOffsetZeroBased: number
): { ym: string; display: string; calendarYear: number } {
  const { year, month } = parseYearMonth(startDateStr);
  const totalZeroBased = year * 12 + (month - 1) + monthOffsetZeroBased;
  const outYear = Math.floor(totalZeroBased / 12);
  const outMonthZero = ((totalZeroBased % 12) + 12) % 12;
  const ym = `${outYear}-${String(outMonthZero + 1).padStart(2, '0')}`;
  const display = `${MONTH_NAMES[outMonthZero]} ${outYear}`;
  return { ym, display, calendarYear: outYear };
}

export function resolveMonthNumberFromDate(
  loanStartDateStr: string,
  paymentDateStr: string
): number {
  const start = parseYearMonth(loanStartDateStr);
  const pay = parseYearMonth(paymentDateStr);
  const diffMonths = (pay.year - start.year) * 12 + (pay.month - start.month);
  // Month 1 corresponds to the first monthly EMI cycle
  return Math.max(1, diffMonths + 1);
}

/**
 * Computes exact unrounded monthly EMI using standard reducing-balance formula:
 * EMI = P * r * (1 + r)^n / ((1 + r)^n - 1)
 */
export function computeStandardEmi(
  principal: number,
  annualInterestRatePercent: number,
  tenureMonths: number
): number {
  const P = Math.max(0, Number.isFinite(principal) ? principal : 0);
  const n = Math.max(1, Math.round(Number.isFinite(tenureMonths) ? tenureMonths : 1));
  const monthlyRate = Math.max(0, Number.isFinite(annualInterestRatePercent) ? annualInterestRatePercent : 0) / 100 / 12;

  if (P === 0) return 0;
  if (monthlyRate === 0) return P / n;

  const factor = Math.pow(1 + monthlyRate, n);
  return (P * monthlyRate * factor) / (factor - 1);
}

function getExtraPaymentForMonth(
  monthNumber: number,
  loanStartDate: string,
  extraPayments: ScheduledExtraPayment[]
): number {
  let total = 0;
  for (const item of extraPayments) {
    if (!item.enabled) continue;
    const amt = Math.max(0, Number.isFinite(item.amount) ? item.amount : 0);
    if (amt <= 0) continue;

    const triggerMonth =
      item.inputMode === 'date'
        ? resolveMonthNumberFromDate(loanStartDate, item.paymentDate)
        : Math.max(1, Math.round(item.startMonth));

    if (item.type === 'one_time') {
      if (monthNumber === triggerMonth) {
        total += amt;
      }
    } else if (item.type === 'recurring_monthly') {
      if (monthNumber >= triggerMonth) {
        total += amt;
      }
    } else if (item.type === 'recurring_quarterly') {
      if (monthNumber >= triggerMonth && (monthNumber - triggerMonth) % 3 === 0) {
        total += amt;
      }
    } else if (item.type === 'recurring_half_yearly') {
      if (monthNumber >= triggerMonth && (monthNumber - triggerMonth) % 6 === 0) {
        total += amt;
      }
    } else if (item.type === 'recurring_yearly') {
      if (monthNumber >= triggerMonth && (monthNumber - triggerMonth) % 12 === 0) {
        total += amt;
      }
    }
  }
  return total;
}

function runAmortizationLoop(params: {
  principal: number;
  annualRatePercent: number;
  totalMonths: number;
  startDate: string;
  initialEmi: number;
  extraPayments: ScheduledExtraPayment[];
  impactMode: 'reduce_tenure' | 'reduce_emi';
}): {
  rows: MonthlyAmortizationRow[];
  totalInterest: number;
  totalPrincipalPaid: number;
  totalExtra: number;
  finalScheduledEmi: number;
  negativeAmortization: boolean;
} {
  const P = Math.max(0, params.principal);
  const n = Math.max(1, Math.round(params.totalMonths));
  const monthlyRate = Math.max(0, params.annualRatePercent) / 100 / 12;

  if (P <= 0) {
    return {
      rows: [],
      totalInterest: 0,
      totalPrincipalPaid: 0,
      totalExtra: 0,
      finalScheduledEmi: 0,
      negativeAmortization: false,
    };
  }

  let balance = P;
  let scheduledEmi = Math.max(0, params.initialEmi);
  let cumulativeInterest = 0;
  let cumulativePrincipal = 0;
  let cumulativeExtraPrincipal = 0;
  let negativeAmortization = false;
  const rows: MonthlyAmortizationRow[] = [];

  // Allow up to 600 months cap if manual EMI is smaller than calculated EMI, preventing infinite loops
  const maxIterations = Math.max(n, 600);

  for (let m = 1; m <= maxIterations && balance > 1e-6; m++) {
    const openingPrincipal = balance;
    const monthlyInterest = openingPrincipal * monthlyRate;

    if (scheduledEmi <= monthlyInterest && monthlyRate > 0) {
      // Check if an extra payment saves this month; otherwise negative amortization risk
      const potentialExtra = getExtraPaymentForMonth(
        m,
        params.startDate,
        params.extraPayments
      );
      if (potentialExtra === 0) {
        negativeAmortization = true;
      }
    }

    let emiPaid = scheduledEmi;
    let principalPaid = 0;
    let extraApplied = 0;

    if (openingPrincipal + monthlyInterest <= scheduledEmi + 1e-6) {
      // Final month: adjust final EMI so closing balance hits exact 0 without overpayment
      emiPaid = openingPrincipal + monthlyInterest;
      principalPaid = openingPrincipal;
      extraApplied = 0;
    } else {
      principalPaid = scheduledEmi - monthlyInterest;
      const rawExtra = getExtraPaymentForMonth(
        m,
        params.startDate,
        params.extraPayments
      );
      const remainingAfterRegularPrincipal = openingPrincipal - principalPaid;
      if (remainingAfterRegularPrincipal <= 0) {
        principalPaid = openingPrincipal;
        emiPaid = openingPrincipal + monthlyInterest;
        extraApplied = 0;
      } else {
        extraApplied = Math.min(rawExtra, remainingAfterRegularPrincipal);
      }
    }

    let closingPrincipal = openingPrincipal - principalPaid - extraApplied;
    if (closingPrincipal < 1e-4) {
      closingPrincipal = 0;
    }

    cumulativeInterest += monthlyInterest;
    cumulativePrincipal += principalPaid;
    cumulativeExtraPrincipal += extraApplied;

    const { ym, display } = addMonthsToDateLabel(params.startDate, m - 1);
    rows.push({
      month: m,
      calendarDate: ym,
      displayDate: display,
      yearIndex: Math.floor((m - 1) / 12) + 1,
      openingPrincipal,
      emi: emiPaid,
      interest: monthlyInterest,
      principalPaid,
      extraPrincipal: extraApplied,
      closingPrincipal,
      cumulativeInterest,
      cumulativePrincipal,
      cumulativeExtraPrincipal,
    });

    balance = closingPrincipal;

    // If user chose 'reduce_emi', recalculate remaining EMI after any extra payment when balance > 0
    if (
      params.impactMode === 'reduce_emi' &&
      extraApplied > 0 &&
      balance > 1e-4
    ) {
      const remainingOriginalMonths = Math.max(1, n - m);
      scheduledEmi = computeStandardEmi(
        balance,
        params.annualRatePercent,
        remainingOriginalMonths
      );
    }

    // If negative amortization (manual EMI < interest and no prepayments), cap at scheduled tenure
    if (negativeAmortization && m >= n) {
      break;
    }
  }

  return {
    rows,
    totalInterest: cumulativeInterest,
    totalPrincipalPaid: cumulativePrincipal,
    totalExtra: cumulativeExtraPrincipal,
    finalScheduledEmi: scheduledEmi,
    negativeAmortization,
  };
}

export function buildYearlySummary(
  monthlyRows: MonthlyAmortizationRow[],
  startDate: string
): YearlyAmortizationRow[] {
  const byYear = new Map<number, MonthlyAmortizationRow[]>();
  for (const row of monthlyRows) {
    const list = byYear.get(row.yearIndex) ?? [];
    list.push(row);
    byYear.set(row.yearIndex, list);
  }

  const summaries: YearlyAmortizationRow[] = [];
  for (const [year, months] of [...byYear.entries()].sort((a, b) => a[0] - b[0])) {
    const first = months[0];
    const last = months[months.length - 1];
    const firstCal = addMonthsToDateLabel(startDate, first.month - 1).calendarYear;
    const lastCal = addMonthsToDateLabel(startDate, last.month - 1).calendarYear;
    const calSuffix = firstCal === lastCal ? `${firstCal}` : `${firstCal}–${lastCal}`;

    summaries.push({
      year,
      label: `Year ${year} (${calSuffix})`,
      openingBalance: first.openingPrincipal,
      totalEmi: months.reduce((s, r) => s + r.emi, 0),
      interestPaid: months.reduce((s, r) => s + r.interest, 0),
      principalPaid: months.reduce((s, r) => s + r.principalPaid, 0),
      extraPayments: months.reduce((s, r) => s + r.extraPrincipal, 0),
      closingBalance: last.closingPrincipal,
      months,
    });
  }

  return summaries;
}

export function calculateHomeLoan(scenario: LoanScenario): LoanCalculationResult {
  const P = Math.max(0, scenario.loanAmount);
  const rate = Math.max(0, scenario.annualInterestRatePercent);
  const tenureMonths = Math.max(1, Math.round(Math.max(1, scenario.tenureYears) * 12));

  const calculatedRegularEmi = computeStandardEmi(P, rate, tenureMonths);
  const activeInitialEmi =
    scenario.manualEmiEnabled && scenario.manualEmiAmount > 0
      ? scenario.manualEmiAmount
      : calculatedRegularEmi;

  // Baseline: same loan + same EMI without extra payments (so interest saved accurately measures extra payments)
  const baseline = runAmortizationLoop({
    principal: P,
    annualRatePercent: rate,
    totalMonths: tenureMonths,
    startDate: scenario.startDate,
    initialEmi: activeInitialEmi,
    extraPayments: [],
    impactMode: 'reduce_tenure',
  });

  // Actual schedule with scheduled prepayments
  const actual = runAmortizationLoop({
    principal: P,
    annualRatePercent: rate,
    totalMonths: tenureMonths,
    startDate: scenario.startDate,
    initialEmi: activeInitialEmi,
    extraPayments: scenario.extraPayments,
    impactMode: scenario.prepaymentImpactMode,
  });

  const baselineMonths = baseline.rows.length;
  const actualMonths = actual.rows.length;
  const monthsSaved = Math.max(0, baselineMonths - actualMonths);
  const interestSaved = Math.max(0, baseline.totalInterest - actual.totalInterest);

  const expectedClosureDate =
    actual.rows.length > 0
      ? actual.rows[actual.rows.length - 1].displayDate
      : '—';
  const baselineClosureDate =
    baseline.rows.length > 0
      ? baseline.rows[baseline.rows.length - 1].displayDate
      : '—';

  const asOfIdx = Math.min(
    actual.rows.length,
    Math.max(0, Math.round(scenario.asOfMonth || 0))
  );
  let outstandingPrincipalAsOf = P;
  let principalAlreadyPaidAsOf = 0;
  let interestAlreadyPaidAsOf = 0;

  if (asOfIdx > 0 && actual.rows.length > 0) {
    const rowAtAsOf = actual.rows[asOfIdx - 1];
    outstandingPrincipalAsOf = rowAtAsOf.closingPrincipal;
    principalAlreadyPaidAsOf =
      rowAtAsOf.cumulativePrincipal + rowAtAsOf.cumulativeExtraPrincipal;
    interestAlreadyPaidAsOf = rowAtAsOf.cumulativeInterest;
  }

  return {
    originalLoanAmount: P,
    calculatedRegularEmi,
    activeInitialEmi,
    finalScheduledEmi: actual.finalScheduledEmi,
    totalInterestPayable: actual.totalInterest,
    totalPrincipalPaid: actual.totalPrincipalPaid + actual.totalExtra,
    totalExtraPayments: actual.totalExtra,
    totalRepayment: actual.totalPrincipalPaid + actual.totalExtra + actual.totalInterest,
    baselineTotalInterest: baseline.totalInterest,
    baselineTotalRepayment: baseline.totalPrincipalPaid + baseline.totalInterest,
    baselineTenureMonths: baselineMonths,
    actualTenureMonths: actualMonths,
    monthsSaved,
    interestSaved,
    expectedClosureDate,
    baselineClosureDate,
    outstandingPrincipalAsOf,
    principalAlreadyPaidAsOf,
    interestAlreadyPaidAsOf,
    negativeAmortizationWarning: actual.negativeAmortization,
    monthlySchedule: actual.rows,
    baselineMonthlySchedule: baseline.rows,
    yearlySummary: buildYearlySummary(actual.rows, scenario.startDate),
  };
}

export function compareLoanStrategies(params: {
  loanAmount: number;
  annualInterestRatePercent: number;
  startDate: string;
  extraMonthlyForStrategyB: number;
}): LoanStrategyMetrics[] {
  const P = Math.max(0, params.loanAmount);
  const rate = Math.max(0, params.annualInterestRatePercent);
  const extraMonthly = Math.max(0, params.extraMonthlyForStrategyB);

  const buildBaseScenario = (
    tenureYears: number,
    extraPayments: ScheduledExtraPayment[]
  ): LoanScenario => ({
    id: `strategy-${tenureYears}`,
    name: '',
    loanAmount: P,
    annualInterestRatePercent: rate,
    tenureYears,
    manualEmiEnabled: false,
    manualEmiAmount: 0,
    startDate: params.startDate,
    asOfMonth: 0,
    paymentFrequency: 'monthly',
    prepaymentImpactMode: 'reduce_tenure',
    extraPayments,
    strategyExtraMonthly: extraMonthly,
    createdAt: '',
    updatedAt: '',
  });

  const resA = calculateHomeLoan(buildBaseScenario(30, []));
  const resB = calculateHomeLoan(
    buildBaseScenario(30, [
      {
        id: 'strat-b-extra',
        amount: extraMonthly,
        type: 'recurring_monthly',
        inputMode: 'month',
        startMonth: 1,
        paymentDate: params.startDate,
        description: 'Monthly extra principal',
        enabled: extraMonthly > 0,
      },
    ])
  );
  const resC = calculateHomeLoan(buildBaseScenario(20, []));

  return [
    {
      id: 'A',
      name: 'Strategy A',
      subtitle: '30-year tenure • Regular EMI only',
      tenureYears: 30,
      monthlyOutflow: resA.calculatedRegularEmi,
      scheduledEmi: resA.calculatedRegularEmi,
      extraMonthly: 0,
      closureDate: resA.expectedClosureDate,
      actualMonths: resA.actualTenureMonths,
      totalInterest: resA.totalInterestPayable,
      totalRepayment: resA.totalRepayment,
      interestSavedVsA: 0,
      monthsSavedVsA: 0,
    },
    {
      id: 'B',
      name: 'Strategy B',
      subtitle: `30-year tenure • Regular EMI + extra/month`,
      tenureYears: 30,
      monthlyOutflow: resB.calculatedRegularEmi + extraMonthly,
      scheduledEmi: resB.calculatedRegularEmi,
      extraMonthly,
      closureDate: resB.expectedClosureDate,
      actualMonths: resB.actualTenureMonths,
      totalInterest: resB.totalInterestPayable,
      totalRepayment: resB.totalRepayment,
      interestSavedVsA: Math.max(0, resA.totalInterestPayable - resB.totalInterestPayable),
      monthsSavedVsA: Math.max(0, resA.actualTenureMonths - resB.actualTenureMonths),
    },
    {
      id: 'C',
      name: 'Strategy C',
      subtitle: '20-year tenure • Regular EMI only',
      tenureYears: 20,
      monthlyOutflow: resC.calculatedRegularEmi,
      scheduledEmi: resC.calculatedRegularEmi,
      extraMonthly: 0,
      closureDate: resC.expectedClosureDate,
      actualMonths: resC.actualTenureMonths,
      totalInterest: resC.totalInterestPayable,
      totalRepayment: resC.totalRepayment,
      interestSavedVsA: Math.max(0, resA.totalInterestPayable - resC.totalInterestPayable),
      monthsSavedVsA: Math.max(0, resA.actualTenureMonths - resC.actualTenureMonths),
    },
  ];
}

/**
 * Calculates year-end property valuation growth alongside cumulative loan interest
 * and upfront registration/other charges to show all-in break-even and net wealth.
 */
export function calculatePropertyValuationProjection(
  scenario: LoanScenario,
  result: LoanCalculationResult
): PropertyValuationSummary {
  const basePropertyValue = Math.max(
    0,
    Number.isFinite(scenario.totalPropertyValue) ? Number(scenario.totalPropertyValue) : 0
  );
  const registrationAndOtherCharges = Math.max(
    0,
    Number.isFinite(scenario.registrationAndOtherCharges)
      ? Number(scenario.registrationAndOtherCharges)
      : 0
  );
  const annualAppreciationPercent = Math.max(
    0,
    Number.isFinite(scenario.annualAppreciationPercent)
      ? Number(scenario.annualAppreciationPercent)
      : 0
  );
  const totalAcquisitionCost = basePropertyValue + registrationAndOtherCharges;
  const rate = annualAppreciationPercent / 100;

  let cumulativeInterest = 0;
  let breakEvenYear: number | null = null;
  const yearlyRows: YearlyPropertyValuationRow[] = [];

  for (const yr of result.yearlySummary) {
    cumulativeInterest += yr.interestPaid;
    const totalOutlayAndInterest = totalAcquisitionCost + cumulativeInterest;
    const projectedPropertyValue =
      basePropertyValue > 0 ? basePropertyValue * Math.pow(1 + rate, yr.year) : 0;
    const netGainVsCost = projectedPropertyValue - totalOutlayAndInterest;
    const homeEquity = projectedPropertyValue - yr.closingBalance;

    if (
      breakEvenYear === null &&
      basePropertyValue > 0 &&
      projectedPropertyValue >= totalOutlayAndInterest
    ) {
      breakEvenYear = yr.year;
    }

    yearlyRows.push({
      year: yr.year,
      label: yr.label,
      yearlyInterestPaid: yr.interestPaid,
      cumulativeInterestPaid: cumulativeInterest,
      totalOutlayAndInterest,
      projectedPropertyValue,
      netGainVsCost,
      homeEquity,
      closingLoanBalance: yr.closingBalance,
    });
  }

  const totalYearsExact = Math.max(0.0833, result.actualTenureMonths / 12);
  const breakEvenValueAtClosure = totalAcquisitionCost + result.totalInterestPayable;
  const projectedValueAtClosure =
    basePropertyValue > 0 ? basePropertyValue * Math.pow(1 + rate, totalYearsExact) : 0;
  const netGainAtClosure = projectedValueAtClosure - breakEvenValueAtClosure;

  const requiredCagrPercentToBreakEven =
    basePropertyValue > 0 && result.actualTenureMonths > 0
      ? (Math.pow(breakEvenValueAtClosure / basePropertyValue, 1 / totalYearsExact) - 1) * 100
      : 0;

  return {
    basePropertyValue,
    registrationAndOtherCharges,
    totalAcquisitionCost,
    annualAppreciationPercent,
    breakEvenValueAtClosure,
    projectedValueAtClosure,
    netGainAtClosure,
    requiredCagrPercentToBreakEven,
    breakEvenYear,
    yearlyRows,
  };
}

const DEFAULT_TAX_CONFIG: LoanTaxBenefitConfig = {
  taxRegime: 'old',
  taxMethod: 'flat_rate',
  financialYear: 'FY_2025_26',
  ageBracket: 'below_60',
  annualGrossSalary: 0,
  claimingHra: false,
  annualRentPaid: 0,
  annualBasicSalary: 0,
  annualHraReceived: 0,
  hraMetroCity: true,
  hraApplicableYears: 0,
  extraOldRegimeDeductions: 0,
  employerNps80ccd2: 0,
  occupancyType: 'self_occupied',
  coBorrowersCount: 1,
  marginalTaxSlabPercent: 31.2,
  section80CLimitPerBorrower: 150000,
  section24bLimitPerBorrower: 200000,
  includeStampDutyInCompletionYear: true,
  other80CDeductionsClaimed: 0,
  underConstructionMode: false,
  constructionCompletedYear: 1,
};

/**
 * Calculates annual HRA exemption under Section 10(13A) read with Rule 2A (Old Tax Regime only):
 * Min(Actual HRA Received, Actual Rent Paid - 10% of Basic+DA, 50% Metro / 40% Non-Metro Basic+DA).
 */
export function calculateAnnualHraExemption(cfg: LoanTaxBenefitConfig): number {
  if (!cfg.claimingHra) return 0;
  const grossSalary = Math.max(0, Number(cfg.annualGrossSalary ?? 0));
  const rentPaid = Math.max(0, Number(cfg.annualRentPaid ?? 0));
  const basicSalary = Math.max(0, Number(cfg.annualBasicSalary ?? 0));
  const hraReceived = Math.max(0, Number(cfg.annualHraReceived ?? 0));
  if (grossSalary <= 0 || rentPaid <= 0 || basicSalary <= 0 || hraReceived <= 0) {
    return 0;
  }
  const metroCap = basicSalary * (cfg.hraMetroCity !== false ? 0.5 : 0.4);
  const rentExcessOverTenPercentBasic = Math.max(0, rentPaid - basicSalary * 0.1);
  return Math.round(Math.max(0, Math.min(hraReceived, rentExcessOverTenPercentBasic, metroCap)));
}

/**
 * Estimates annual and cumulative income-tax deductions and tax savings on a home loan
 * under Section 80C (principal + stamp duty), Section 24(b) (interest + 1/5th pre-construction),
 * Section 10(13A) HRA (if living on rent), and Section 26 (joint co-borrower multiplier),
 * using either flat slab % or official India tax slabs.
 */
export function calculateHomeLoanTaxBenefits(
  scenario: LoanScenario,
  result: LoanCalculationResult
): LoanTaxBenefitSummary {
  const cfg: LoanTaxBenefitConfig = {
    ...DEFAULT_TAX_CONFIG,
    ...(scenario.taxConfig ?? {}),
  };

  const coBorrowers = Math.max(1, Math.min(4, Math.round(cfg.coBorrowersCount || 1)));
  const slabRate = Math.max(0, Math.min(60, Number(cfg.marginalTaxSlabPercent || 0))) / 100;
  const useOfficialSlabs = cfg.taxMethod === 'official_slabs';
  const fyKey = cfg.financialYear ?? 'FY_2025_26';
  const ageBracket = cfg.ageBracket ?? 'below_60';
  const grossSalary = Math.max(0, Number(cfg.annualGrossSalary ?? 0));
  const ruleSet = TAX_RULE_PRESETS[fyKey] ?? TAX_RULE_PRESETS.FY_2025_26;

  const baseAnnualHraExemption = calculateAnnualHraExemption(cfg);
  const hraApplicableLimitYears =
    cfg.hraApplicableYears && cfg.hraApplicableYears > 0
      ? Math.round(cfg.hraApplicableYears)
      : Infinity;
  const getYearHraExemption = (yearNum: number) =>
    yearNum <= hraApplicableLimitYears ? baseAnnualHraExemption : 0;

  const max80cCap = Math.max(0, Number(cfg.section80CLimitPerBorrower || 0)) * coBorrowers;
  const other80cUsed = Math.max(0, Number(cfg.other80CDeductionsClaimed || 0));
  const maxAnnual80cRoomTotal =
    cfg.taxRegime === 'old' ? Math.max(0, max80cCap - other80cUsed) : 0;

  const perBorrower24b = Math.max(0, Number(cfg.section24bLimitPerBorrower || 0));
  const maxAnnual24bCapTotal =
    cfg.taxRegime === 'new' && cfg.occupancyType === 'self_occupied'
      ? 0
      : cfg.occupancyType === 'let_out'
      ? Infinity
      : perBorrower24b * coBorrowers;

  const completionYear = cfg.underConstructionMode
    ? Math.max(1, Math.round(cfg.constructionCompletedYear || 1))
    : 1;

  const preConstructionInterestPool = cfg.underConstructionMode
    ? result.yearlySummary
        .filter((yr) => yr.year < completionYear)
        .reduce((s, yr) => s + yr.interestPaid, 0)
    : 0;

  const preConstructionAnnualOneFifth =
    cfg.underConstructionMode && preConstructionInterestPool > 0
      ? preConstructionInterestPool / 5
      : 0;

  const stampDutyTotal = Math.max(0, Number(scenario.registrationAndOtherCharges ?? 0));
  const extraOldDeductions = Math.max(0, Number(cfg.extraOldRegimeDeductions ?? 0));
  const employerNps = Math.max(0, Number(cfg.employerNps80ccd2 ?? 0));

  const computeOldRegimeBaseline = (yearHra: number) =>
    useOfficialSlabs && grossSalary > 0
      ? evaluateTaxScenario(
          Math.max(0, grossSalary - yearHra),
          0,
          0,
          other80cUsed + extraOldDeductions + employerNps,
          ruleSet.oldRegime,
          ageBracket
        ).totalTaxLiability
      : 0;

  const year1NewRegimeTax =
    useOfficialSlabs && grossSalary > 0
      ? evaluateTaxScenario(
          grossSalary,
          0,
          0,
          employerNps,
          ruleSet.newRegime,
          ageBracket
        ).totalTaxLiability
      : 0;

  let total80cClaimed = 0;
  let total24bClaimed = 0;
  let totalHraExemptionClaimed = 0;
  let totalEstimatedTaxSaved = 0;
  let yearsWhereOldWins = 0;
  let yearsWhereNewWins = 0;
  let fullLoanOldTotalTax = 0;
  let fullLoanNewTotalTax = 0;
  let optimalMixTotalTax = 0;
  const yearlyRows: YearlyTaxBenefitRow[] = [];

  for (const yr of result.yearlySummary) {
    const isPreConstructionYear = cfg.underConstructionMode && yr.year < completionYear;
    const principalPaidTotal = yr.principalPaid + yr.extraPayments;
    const stampDutyIncluded =
      cfg.includeStampDutyInCompletionYear && yr.year === completionYear ? stampDutyTotal : 0;
    const yearHraExemption = getYearHraExemption(yr.year);
    const oldSalaryAfterHra = Math.max(0, grossSalary - yearHraExemption);
    totalHraExemptionClaimed += yearHraExemption;

    if (isPreConstructionYear) {
      if (useOfficialSlabs && grossSalary > 0) {
        const yearOldPreConTax = computeOldRegimeBaseline(yearHraExemption);
        fullLoanOldTotalTax += yearOldPreConTax;
        fullLoanNewTotalTax += year1NewRegimeTax;
        optimalMixTotalTax += Math.min(yearOldPreConTax, year1NewRegimeTax);
        if (yearOldPreConTax < year1NewRegimeTax) {
          yearsWhereOldWins += 1;
        } else {
          yearsWhereNewWins += 1;
        }
      }
      yearlyRows.push({
        year: yr.year,
        label: yr.label,
        principalPaidTotal,
        stampDutyIncluded: 0,
        interestPaidThisYear: yr.interestPaid,
        preConstructionOneFifthAdded: 0,
        eligible80cDeduction: 0,
        eligible24bDeduction: 0,
        hraExemptionApplied: yearHraExemption,
        totalDeductionClaimed: 0,
        estimatedTaxSaved: 0,
        isPreConstructionYear: true,
      });
      continue;
    }

    const inFiveYearPreConWindow =
      cfg.underConstructionMode &&
      yr.year >= completionYear &&
      yr.year < completionYear + 5;
    const preConstructionOneFifthAdded = inFiveYearPreConWindow
      ? preConstructionAnnualOneFifth
      : 0;

    const eligible80cDeduction =
      cfg.taxRegime === 'old'
        ? Math.min(principalPaidTotal + stampDutyIncluded, maxAnnual80cRoomTotal)
        : 0;

    const rawInterestEligible = yr.interestPaid + preConstructionOneFifthAdded;
    const eligible24bDeduction =
      cfg.taxRegime === 'new' && cfg.occupancyType === 'self_occupied'
        ? 0
        : cfg.occupancyType === 'let_out'
        ? rawInterestEligible
        : Math.min(rawInterestEligible, maxAnnual24bCapTotal);

    const totalDeductionClaimed = eligible80cDeduction + eligible24bDeduction;
    let estimatedTaxSaved = 0;
    if (useOfficialSlabs && grossSalary > 0) {
      const yearOldBaseline = computeOldRegimeBaseline(yearHraExemption);
      const yearOldDeductions =
        other80cUsed +
        extraOldDeductions +
        employerNps +
        (cfg.taxRegime === 'old'
          ? totalDeductionClaimed
          : Math.min(principalPaidTotal + stampDutyIncluded, Math.max(0, max80cCap - other80cUsed)) +
            (cfg.occupancyType === 'let_out'
              ? rawInterestEligible
              : Math.min(rawInterestEligible, perBorrower24b * coBorrowers)));
      const yearOldTaxWithLoan = evaluateTaxScenario(
        oldSalaryAfterHra,
        0,
        0,
        yearOldDeductions,
        ruleSet.oldRegime,
        ageBracket
      ).totalTaxLiability;
      const yearNewTax =
        cfg.occupancyType === 'let_out'
          ? evaluateTaxScenario(
              grossSalary,
              0,
              0,
              employerNps + eligible24bDeduction,
              ruleSet.newRegime,
              ageBracket
            ).totalTaxLiability
          : year1NewRegimeTax;

      fullLoanOldTotalTax += yearOldTaxWithLoan;
      fullLoanNewTotalTax += yearNewTax;
      optimalMixTotalTax += Math.min(yearOldTaxWithLoan, yearNewTax);
      if (yearOldTaxWithLoan < yearNewTax) {
        yearsWhereOldWins += 1;
      } else {
        yearsWhereNewWins += 1;
      }

      if (cfg.taxRegime === 'old') {
        estimatedTaxSaved = Math.max(0, yearOldBaseline - yearOldTaxWithLoan);
      } else if (cfg.occupancyType === 'let_out') {
        estimatedTaxSaved = Math.max(0, year1NewRegimeTax - yearNewTax);
      }
    } else {
      estimatedTaxSaved = totalDeductionClaimed * slabRate;
    }

    total80cClaimed += eligible80cDeduction;
    total24bClaimed += eligible24bDeduction;
    totalEstimatedTaxSaved += estimatedTaxSaved;

    yearlyRows.push({
      year: yr.year,
      label: yr.label,
      principalPaidTotal,
      stampDutyIncluded,
      interestPaidThisYear: yr.interestPaid,
      preConstructionOneFifthAdded,
      eligible80cDeduction,
      eligible24bDeduction,
      hraExemptionApplied: yearHraExemption,
      totalDeductionClaimed,
      estimatedTaxSaved,
      isPreConstructionYear: false,
    });
  }

  const firstActiveRow = yearlyRows.find((r) => !r.isPreConstructionYear) ?? yearlyRows[0];
  const refHraExemption = getYearHraExemption(firstActiveRow?.year ?? 1);
  const oldTaxBaseline = computeOldRegimeBaseline(refHraExemption);
  const year1OldRegimeTaxWithLoan =
    useOfficialSlabs && grossSalary > 0
      ? evaluateTaxScenario(
          Math.max(0, grossSalary - refHraExemption),
          0,
          0,
          other80cUsed + extraOldDeductions + employerNps + (firstActiveRow?.totalDeductionClaimed ?? 0),
          ruleSet.oldRegime,
          ageBracket
        ).totalTaxLiability
      : 0;
  const year1NetSavingsVsNewRegime =
    useOfficialSlabs && grossSalary > 0
      ? year1NewRegimeTax - year1OldRegimeTaxWithLoan
      : 0;
  const recommendedRegimeForYear1 =
    useOfficialSlabs && grossSalary > 0
      ? year1OldRegimeTaxWithLoan <= year1NewRegimeTax
        ? 'old_with_loan'
        : 'new'
      : null;

  return {
    maxAnnual80cRoomTotal,
    maxAnnual24bCapTotal: Number.isFinite(maxAnnual24bCapTotal) ? maxAnnual24bCapTotal : 0,
    preConstructionInterestPool,
    preConstructionAnnualOneFifth,
    total80cClaimed,
    total24bClaimed,
    year1HraExemption: refHraExemption,
    totalHraExemptionClaimed,
    totalDeductionsClaimed: total80cClaimed + total24bClaimed,
    totalEstimatedTaxSaved,
    netInterestAfterTaxSaved: Math.max(0, result.totalInterestPayable - totalEstimatedTaxSaved),
    netEffectiveRepaymentAfterTax: Math.max(0, result.totalRepayment - totalEstimatedTaxSaved),
    year1OldRegimeTaxWithoutLoan: oldTaxBaseline,
    year1OldRegimeTaxWithLoan,
    year1NewRegimeTax,
    recommendedRegimeForYear1,
    year1NetSavingsVsNewRegime,
    yearsWhereOldWins,
    yearsWhereNewWins,
    fullLoanOldTotalTax,
    fullLoanNewTotalTax,
    optimalMixTotalTax,
    yearlyRows,
  };
}
