export type PaymentFrequency = 'monthly';

export type PrepaymentImpactMode = 'reduce_tenure' | 'reduce_emi';

export type ExtraPaymentType =
  | 'one_time'
  | 'recurring_monthly'
  | 'recurring_quarterly'
  | 'recurring_half_yearly'
  | 'recurring_yearly';

export interface ScheduledExtraPayment {
  id: string;
  amount: number;
  type: ExtraPaymentType;
  inputMode: 'month' | 'date';
  startMonth: number; // 1-based month number from loan start
  paymentDate: string; // YYYY-MM-DD
  description: string;
  enabled: boolean;
}

export interface LoanTaxBenefitConfig {
  taxRegime: 'old' | 'new';
  taxMethod?: 'flat_rate' | 'official_slabs';
  financialYear?: 'FY_2024_25' | 'FY_2025_26' | 'FY_2026_27';
  ageBracket?: 'below_60' | '60_80' | 'above_80';
  annualGrossSalary?: number;
  claimingHra?: boolean;
  annualRentPaid?: number;
  annualBasicSalary?: number;
  annualHraReceived?: number;
  hraMetroCity?: boolean;
  hraApplicableYears?: number; // 0 = all loan years, >0 = first N years
  extraOldRegimeDeductions?: number; // Sec 80D health insurance, 80CCD(1B) NPS 50k, 80E, etc. (Old only)
  employerNps80ccd2?: number; // Corporate NPS Sec 80CCD(2) (allowed in both Old & New regimes)
  occupancyType: 'self_occupied' | 'let_out';
  coBorrowersCount: number; // 1 = Single, 2 = Joint Co-Borrowers
  marginalTaxSlabPercent: number; // Editable tax rate % incl. cess (e.g. 31.2)
  section80CLimitPerBorrower: number; // User-editable (default 150000)
  section24bLimitPerBorrower: number; // User-editable (default 200000; 30000 if delayed/repair)
  includeStampDutyInCompletionYear: boolean;
  other80CDeductionsClaimed: number;
  underConstructionMode: boolean;
  constructionCompletedYear: number; // Loan year construction completes (e.g. 1..5)
}

export interface YearlyTaxBenefitRow {
  year: number;
  label: string;
  principalPaidTotal: number;
  stampDutyIncluded: number;
  interestPaidThisYear: number;
  preConstructionOneFifthAdded: number;
  eligible80cDeduction: number;
  eligible24bDeduction: number;
  hraExemptionApplied?: number;
  totalDeductionClaimed: number;
  estimatedTaxSaved: number;
  isPreConstructionYear: boolean;
}

export interface LoanTaxBenefitSummary {
  maxAnnual80cRoomTotal: number;
  maxAnnual24bCapTotal: number;
  preConstructionInterestPool: number;
  preConstructionAnnualOneFifth: number;
  total80cClaimed: number;
  total24bClaimed: number;
  year1HraExemption: number;
  totalHraExemptionClaimed: number;
  totalDeductionsClaimed: number;
  totalEstimatedTaxSaved: number;
  netInterestAfterTaxSaved: number;
  netEffectiveRepaymentAfterTax: number;
  year1OldRegimeTaxWithoutLoan: number;
  year1OldRegimeTaxWithLoan: number;
  year1NewRegimeTax: number;
  recommendedRegimeForYear1: 'old_with_loan' | 'new' | null;
  year1NetSavingsVsNewRegime: number;
  yearsWhereOldWins: number;
  yearsWhereNewWins: number;
  fullLoanOldTotalTax: number;
  fullLoanNewTotalTax: number;
  optimalMixTotalTax: number;
  yearlyRows: YearlyTaxBenefitRow[];
}

export type BankSectorFilter = 'all' | 'psu' | 'private';

export type CibilScoreTierId =
  | '800_plus'
  | '780_799'
  | '750_779'
  | '730_749'
  | '700_729'
  | 'below_700';

export type CibilScoreRangeId = CibilScoreTierId | 'custom';

export type BorrowerProfileType = 'salaried_sep' | 'self_employed_non_prof' | 'nri';

export interface LoanScenario {
  id: string;
  name: string;
  loanAmount: number;
  annualInterestRatePercent: number;
  selectedBankId?: string;
  selectedCibilRange?: CibilScoreRangeId;
  customCibilScore?: number;
  tenureYears: number;
  manualEmiEnabled: boolean;
  manualEmiAmount: number;
  startDate: string; // YYYY-MM-DD
  asOfMonth: number; // 0 = at disbursement; > 0 = progress after N months
  paymentFrequency: PaymentFrequency;
  prepaymentImpactMode: PrepaymentImpactMode;
  extraPayments: ScheduledExtraPayment[];
  strategyExtraMonthly: number;
  totalPropertyValue?: number;
  registrationAndOtherCharges?: number;
  annualAppreciationPercent?: number;
  taxConfig?: LoanTaxBenefitConfig;
  createdAt: string;
  updatedAt: string;
}

export interface YearlyPropertyValuationRow {
  year: number;
  label: string;
  yearlyInterestPaid: number;
  cumulativeInterestPaid: number;
  totalOutlayAndInterest: number;
  projectedPropertyValue: number;
  netGainVsCost: number;
  homeEquity: number;
  closingLoanBalance: number;
}

export interface PropertyValuationSummary {
  basePropertyValue: number;
  registrationAndOtherCharges: number;
  totalAcquisitionCost: number;
  annualAppreciationPercent: number;
  breakEvenValueAtClosure: number;
  projectedValueAtClosure: number;
  netGainAtClosure: number;
  requiredCagrPercentToBreakEven: number;
  breakEvenYear: number | null;
  yearlyRows: YearlyPropertyValuationRow[];
}

export interface MonthlyAmortizationRow {
  month: number; // 1-based
  calendarDate: string; // YYYY-MM
  displayDate: string; // e.g. "Jan 2026"
  yearIndex: number; // 1-based loan year
  openingPrincipal: number;
  emi: number;
  interest: number;
  principalPaid: number;
  extraPrincipal: number;
  closingPrincipal: number;
  cumulativeInterest: number;
  cumulativePrincipal: number;
  cumulativeExtraPrincipal: number;
}

export interface YearlyAmortizationRow {
  year: number;
  label: string; // e.g. "Year 1 (2026)"
  openingBalance: number;
  totalEmi: number;
  interestPaid: number;
  principalPaid: number;
  extraPayments: number;
  closingBalance: number;
  months: MonthlyAmortizationRow[];
}

export interface LoanCalculationResult {
  originalLoanAmount: number;
  calculatedRegularEmi: number;
  activeInitialEmi: number;
  finalScheduledEmi: number;
  totalInterestPayable: number;
  totalPrincipalPaid: number;
  totalExtraPayments: number;
  totalRepayment: number;
  baselineTotalInterest: number;
  baselineTotalRepayment: number;
  baselineTenureMonths: number;
  actualTenureMonths: number;
  monthsSaved: number;
  interestSaved: number;
  expectedClosureDate: string;
  baselineClosureDate: string;
  outstandingPrincipalAsOf: number;
  principalAlreadyPaidAsOf: number;
  interestAlreadyPaidAsOf: number;
  negativeAmortizationWarning: boolean;
  monthlySchedule: MonthlyAmortizationRow[];
  baselineMonthlySchedule: MonthlyAmortizationRow[];
  yearlySummary: YearlyAmortizationRow[];
}

export interface LoanStrategyMetrics {
  id: 'A' | 'B' | 'C';
  name: string;
  subtitle: string;
  tenureYears: number;
  monthlyOutflow: number;
  scheduledEmi: number;
  extraMonthly: number;
  closureDate: string;
  actualMonths: number;
  totalInterest: number;
  totalRepayment: number;
  interestSavedVsA: number;
  monthsSavedVsA: number;
}
