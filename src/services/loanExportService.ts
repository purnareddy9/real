import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import type {
  LoanCalculationResult,
  LoanScenario,
  LoanStrategyMetrics,
} from '@/types/loan';
import { formatCurrency, roundCurrency } from '@/utils/formatters';

import type {
  ComprehensiveBankProfile,
  RankedBankScorecardRow,
} from '@/features/loan-calculator/data/bankComparisonMatrix';

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'home-loan-schedule'
  );
}

export function exportLoanToExcel(
  scenario: LoanScenario,
  result: LoanCalculationResult,
  strategies: LoanStrategyMetrics[],
  currency: CurrencyCode,
  numberingSystem: NumberingSystem
): void {
  const fmt = (val: number) => formatCurrency(Math.round(val), currency, numberingSystem);

  const summaryRows = [
    { Metric: 'Scenario Name', Value: scenario.name },
    { Metric: 'Original Loan Amount', Value: fmt(result.originalLoanAmount) },
    { Metric: 'Annual Interest Rate (%)', Value: `${scenario.annualInterestRatePercent}%` },
    { Metric: 'Tenure (Years)', Value: scenario.tenureYears },
    { Metric: 'Loan Start Date', Value: scenario.startDate },
    { Metric: 'Monthly EMI (Initial)', Value: fmt(result.activeInitialEmi) },
    { Metric: 'Total Interest Payable', Value: fmt(result.totalInterestPayable) },
    { Metric: 'Total Extra Payments', Value: fmt(result.totalExtraPayments) },
    { Metric: 'Total Repayment', Value: fmt(result.totalRepayment) },
    { Metric: 'Interest Saved vs Regular EMI', Value: fmt(result.interestSaved) },
    { Metric: 'Months Saved', Value: result.monthsSaved },
    { Metric: 'Expected Loan Closure Date', Value: result.expectedClosureDate },
  ];

  const strategyRows = strategies.map((s) => ({
    Strategy: `${s.name} (${s.subtitle})`,
    Tenure_Years: s.tenureYears,
    Monthly_Outflow: roundCurrency(s.monthlyOutflow),
    Closure_Date: s.closureDate,
    Total_Months: s.actualMonths,
    Total_Interest: roundCurrency(s.totalInterest),
    Total_Repayment: roundCurrency(s.totalRepayment),
    Interest_Saved_vs_Strategy_A: roundCurrency(s.interestSavedVsA),
  }));

  const yearlyRows = result.yearlySummary.map((y) => ({
    Year: y.label,
    Opening_Balance: roundCurrency(y.openingBalance),
    Total_EMI: roundCurrency(y.totalEmi),
    Interest_Paid: roundCurrency(y.interestPaid),
    Principal_Paid: roundCurrency(y.principalPaid),
    Extra_Payments: roundCurrency(y.extraPayments),
    Closing_Balance: roundCurrency(y.closingBalance),
  }));

  const monthlyRows = result.monthlySchedule.map((m) => ({
    Month: m.month,
    Date: m.displayDate,
    Opening_Principal: roundCurrency(m.openingPrincipal),
    EMI: roundCurrency(m.emi),
    Interest: roundCurrency(m.interest),
    Principal_Paid: roundCurrency(m.principalPaid),
    Extra_Principal: roundCurrency(m.extraPrincipal),
    Closing_Principal: roundCurrency(m.closingPrincipal),
  }));

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryRows), 'Loan Summary');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(strategyRows),
    'Strategy Comparison'
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(yearlyRows), 'Year-Wise Summary');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(monthlyRows),
    'Monthly Schedule'
  );
  XLSX.writeFile(wb, `${slugify(scenario.name)}.xlsx`);
}

export function exportLoanToPdf(
  scenario: LoanScenario,
  result: LoanCalculationResult,
  strategies: LoanStrategyMetrics[],
  currency: CurrencyCode,
  numberingSystem: NumberingSystem
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const fmt = (val: number) => formatCurrency(Math.round(val), currency, numberingSystem);

  doc.setFontSize(16);
  doc.setTextColor(15, 41, 74);
  doc.text(`Home Loan Amortization Report — ${scenario.name}`, 40, 40);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Loan: ${fmt(result.originalLoanAmount)} | Rate: ${scenario.annualInterestRatePercent}% | Tenure: ${scenario.tenureYears} yrs | EMI: ${fmt(
      result.activeInitialEmi
    )} | Closure: ${result.expectedClosureDate} | Interest Saved: ${fmt(result.interestSaved)}`,
    40,
    58
  );

  autoTable(doc, {
    startY: 74,
    head: [
      [
        'Strategy',
        'Monthly Outflow',
        'Closure Date',
        'Total Interest',
        'Total Repayment',
        'Interest Saved vs A',
      ],
    ],
    body: strategies.map((s) => [
      `${s.name} (${s.subtitle})`,
      fmt(s.monthlyOutflow),
      `${s.closureDate} (${s.actualMonths}m)`,
      fmt(s.totalInterest),
      fmt(s.totalRepayment),
      fmt(s.interestSavedVsA),
    ]),
    styles: { fontSize: 8.5, cellPadding: 4 },
    headStyles: { fillColor: [15, 41, 74], textColor: 255 },
  });

  const afterStratY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 180;

  autoTable(doc, {
    startY: afterStratY + 18,
    head: [
      [
        'Year',
        'Opening Balance',
        'Total EMI',
        'Interest Paid',
        'Principal Paid',
        'Extra Payments',
        'Closing Balance',
      ],
    ],
    body: result.yearlySummary.map((y) => [
      y.label,
      fmt(y.openingBalance),
      fmt(y.totalEmi),
      fmt(y.interestPaid),
      fmt(y.principalPaid),
      fmt(y.extraPayments),
      fmt(y.closingBalance),
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [29, 78, 216], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(`${slugify(scenario.name)}.pdf`);
}

export function exportBankComparisonToPdf(params: {
  profiles: ComprehensiveBankProfile[];
  rankedScores: RankedBankScorecardRow[];
  cibilLabel: string;
  cibilTierId: '800_plus' | '780_799' | '750_779' | '730_749' | 'below_700';
  loanAmount: number;
  tenureYears: number;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
}): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const fmt = (val: number) =>
    formatCurrency(Math.round(val), params.currency, params.numberingSystem);

  doc.setFontSize(15);
  doc.setTextColor(15, 41, 74);
  doc.text('PropValue — Indian Home Loan Bank Comparison & Scorecard Report', 40, 38);

  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(
    `Sample Benchmark: ${fmt(params.loanAmount)} | Tenure: ${params.tenureYears} yrs | CIBIL Filter: ${params.cibilLabel} | Sources: Bank KFS/MITC & Official Portals (Verified 2027-01-02)`,
    40,
    56
  );

  const scoreByBank = new Map(
    params.rankedScores.map((r) => [r.profile.core.id, r.weightedScoreOutOf100])
  );

  autoTable(doc, {
    startY: 72,
    head: [
      [
        'Bank',
        'Sector',
        'Advertised Range',
        `CIBIL (${params.cibilLabel})`,
        'Online Prepay',
        'Overdraft Facility',
        'Score (/100)',
      ],
    ],
    body: params.profiles.map((p) => [
      p.core.name,
      p.core.sector === 'psu' ? 'PSU' : 'Private',
      `${p.core.startingRatePercent.toFixed(2)}% – ${p.core.endingRatePercent.toFixed(2)}%`,
      `${p.core.ratesByCibil[params.cibilTierId].toFixed(2)}%`,
      p.prepayment.onlinePrepayment,
      p.overdraft.offered ? p.overdraft.productName : 'Not offered / Not confirmed',
      `${scoreByBank.get(p.core.id) ?? '-'}`,
    ]),
    styles: { fontSize: 8, cellPadding: 4 },
    headStyles: { fillColor: [15, 41, 74], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save('propvalue-home-loan-bank-comparison.pdf');
}
