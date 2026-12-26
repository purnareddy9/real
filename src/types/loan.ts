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

export interface LoanScenario {
  id: string;
  name: string;
  loanAmount: number;
  annualInterestRatePercent: number;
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
