import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import { resolveNormalizedSplitPercents } from '@/engine/tradeSplitEngine';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import type { CommissionSplitConfig, TradeSplitSummary } from '@/types/tradeSplit';
import { formatCurrency } from '@/utils/formatters';

export type TradeSplitReportKind =
  | 'all'
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'tax'
  | 'provider';

function pdfSafe(text: string): string {
  return text.replace(/₹/g, 'Rs. ');
}

export function exportTradeSplitToExcel(
  summary: TradeSplitSummary,
  splitConfig: CommissionSplitConfig,
  currency: CurrencyCode,
  numberingSystem: NumberingSystem
): void {
  const wb = XLSX.utils.book_new();
  const { traderPercent, providerPercent } = resolveNormalizedSplitPercents(splitConfig);
  const fmt = (n: number) => formatCurrency(n, currency, numberingSystem);

  const overviewSheet = XLSX.utils.json_to_sheet([
    { Metric: 'Gross Trading Profit / Loss', Amount: summary.grossTradingProfit, Formatted: fmt(summary.grossTradingProfit) },
    { Metric: 'Total Brokerage & Statutory Charges', Amount: summary.totalTradingExpenses, Formatted: fmt(summary.totalTradingExpenses) },
    { Metric: 'Net Trading Profit (Before Income Tax)', Amount: summary.netTradingProfitBeforeTax, Formatted: fmt(summary.netTradingProfitBeforeTax) },
    { Metric: 'Estimated Incremental Income Tax', Amount: summary.estimatedIncrementalIncomeTax, Formatted: fmt(summary.estimatedIncrementalIncomeTax) },
    { Metric: 'Distributable Profit', Amount: summary.distributableProfit, Formatted: fmt(summary.distributableProfit) },
    { Metric: `Trader Share (${traderPercent}%)`, Amount: summary.traderShare, Formatted: fmt(summary.traderShare) },
    { Metric: `${splitConfig.providerName || 'Call Provider'} Share (${providerPercent}%)`, Amount: summary.providerShare, Formatted: fmt(summary.providerShare) },
  ]);
  XLSX.utils.book_append_sheet(wb, overviewSheet, 'Summary');

  const dailySheet = XLSX.utils.json_to_sheet(
    summary.dailyRows.map((d) => ({
      Date: d.date,
      Trades: d.tradeCount,
      Instruments: d.instruments,
      GrossPnL: d.grossPnl,
      Charges: d.totalCharges,
      NetBeforeTax: d.netBeforeTax,
      EstTaxProvision: d.estimatedTaxProvision,
      DistributableProfit: d.distributableProfit,
      TraderShare: d.traderShare,
      ProviderShare: d.providerShare,
    }))
  );
  XLSX.utils.book_append_sheet(wb, dailySheet, 'Daily Trading Report');

  const weeklySheet = XLSX.utils.json_to_sheet(
    summary.weeklyRows.map((w) => ({
      Week: w.weekRangeLabel,
      Trades: w.tradeCount,
      GrossPnL: w.grossPnl,
      Charges: w.totalCharges,
      NetBeforeTax: w.netBeforeTax,
      EstTaxProvision: w.estimatedTaxProvision,
      DistributableProfit: w.distributableProfit,
      TraderShare: w.traderShare,
      ProviderShare: w.providerShare,
    }))
  );
  XLSX.utils.book_append_sheet(wb, weeklySheet, 'Weekly Profit Report');

  const monthlySheet = XLSX.utils.json_to_sheet(
    summary.monthlyRows.map((m) => ({
      Month: m.monthLabel,
      Trades: m.tradeCount,
      RealisedGains: m.totalRealisedProfit,
      RealisedLosses: m.totalRealisedLosses,
      GrossResult: m.grossTradingResult,
      Brokerage: m.brokerageTotal,
      STT: m.sttTotal,
      ExchangeAndSebiIpft: round2(m.exchangeChargesTotal + m.sebiChargesTotal + m.ipftChargesTotal),
      StampAndGstAndOther: round2(m.stampDutyTotal + m.gstTotal + m.otherChargesTotal),
      TotalExpenses: m.totalExpenses,
      NetBeforeTax: m.netTradingResultBeforeTax,
      PrevLossCarriedIn: m.previousLossCarriedIn,
      ManualAdjustment: m.manualAdjustment,
      EstTaxProvision: m.estimatedIncrementalTaxProvision,
      DistributableProfit: m.distributableProfit,
      TraderShare: m.traderShare,
      ProviderShare: m.providerShare,
      PaidStatus: m.commissionPaid ? 'Paid' : 'Unpaid',
    }))
  );
  XLSX.utils.book_append_sheet(wb, monthlySheet, 'Monthly Settlement');

  const tax = summary.taxResult;
  const taxSheet = XLSX.utils.json_to_sheet([
    { Item: 'Financial Year & Regime', Value: `${tax.financialYearLabel} (${tax.regime.toUpperCase()})` },
    { Item: 'Net F&O Trading Profit Before Extra Business Expenses', Value: tax.tradingIncomeGrossNetBeforeExtraExp },
    { Item: 'Extra Eligible Business Expenses', Value: tax.eligibleBusinessExpensesDeducted },
    { Item: 'Net F&O Business Income Considered', Value: tax.netFnOBusinessIncome },
    { Item: 'Tax Without Trading Income', Value: tax.withoutTrading.totalTaxLiability },
    { Item: 'Tax With F&O Trading Income', Value: tax.withTrading.totalTaxLiability },
    { Item: 'Estimated Incremental Tax Attributable to F&O', Value: tax.incrementalTaxAttributableToTrading },
    { Item: 'Advance Tax & TDS Paid', Value: tax.advanceTaxAndTdsPaid },
    { Item: 'Balance Tax Provision Needed', Value: tax.balanceTaxProvisionNeeded },
    { Item: 'Unabsorbed F&O Loss Carried Forward', Value: tax.lossCarriedForwardToFutureYears },
  ]);
  XLSX.utils.book_append_sheet(wb, taxSheet, 'Annual Tax Summary');

  const providerSheet = XLSX.utils.json_to_sheet(
    summary.monthlyRows.map((m) => ({
      Month: m.monthLabel,
      Provider: splitConfig.providerName || 'Call Provider',
      SplitRatio: `${traderPercent}:${providerPercent}`,
      DistributableProfit: m.distributableProfit,
      ProviderCommission: m.providerShare,
      Status: m.commissionPaid ? 'Paid' : 'Unpaid',
      PaidDate: m.paidDate || '-',
      Notes: m.notes || '-',
    }))
  );
  XLSX.utils.book_append_sheet(wb, providerSheet, 'Provider Statement');

  XLSX.writeFile(wb, `tradesplit-reports-${new Date().toISOString().slice(0, 10)}.xlsx`);
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

export function exportTradeSplitToPdf(
  reportKind: TradeSplitReportKind,
  summary: TradeSplitSummary,
  splitConfig: CommissionSplitConfig,
  currency: CurrencyCode,
  numberingSystem: NumberingSystem
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const fmt = (n: number) => pdfSafe(formatCurrency(n, currency, numberingSystem));
  const { traderPercent, providerPercent } = resolveNormalizedSplitPercents(splitConfig);

  const titles: Record<TradeSplitReportKind, string> = {
    all: 'TradeSplit Complete Statement (Monthly, Tax & Provider Split)',
    daily: 'TradeSplit Daily Trading Report',
    weekly: 'TradeSplit Weekly Profit Report',
    monthly: 'TradeSplit Monthly Settlement Statement',
    tax: 'TradeSplit Annual Incremental Tax Summary',
    provider: `Provider Commission Statement (${splitConfig.providerName || 'Call Provider'})`,
  };

  doc.setFontSize(15);
  doc.setTextColor(15, 41, 74);
  doc.text(pdfSafe(titles[reportKind]), 40, 38);

  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(
    pdfSafe(
      `Generated ${new Date().toLocaleDateString()} • Split ${traderPercent}:${providerPercent} • Gross ${fmt(
        summary.grossTradingProfit
      )} | Charges ${fmt(summary.totalTradingExpenses)} | Est. Tax ${fmt(
        summary.estimatedIncrementalIncomeTax
      )} | Distributable ${fmt(summary.distributableProfit)}`
    ),
    40,
    54
  );

  let startY = 72;

  if (reportKind === 'daily') {
    autoTable(doc, {
      startY,
      head: [['Date', 'Trades', 'Instruments', 'Gross P&L', 'Charges', 'Net Before Tax', 'Est. Tax', 'Distributable', `Trader (${traderPercent}%)`, `Provider (${providerPercent}%)`]],
      body: summary.dailyRows.map((d) => [
        d.date,
        String(d.tradeCount),
        pdfSafe(d.instruments),
        fmt(d.grossPnl),
        fmt(d.totalCharges),
        fmt(d.netBeforeTax),
        fmt(d.estimatedTaxProvision),
        fmt(d.distributableProfit),
        fmt(d.traderShare),
        fmt(d.providerShare),
      ]),
      styles: { fontSize: 8, cellPadding: 4 },
      headStyles: { fillColor: [15, 41, 74] },
    });
  } else if (reportKind === 'weekly') {
    autoTable(doc, {
      startY,
      head: [['Week', 'Trades', 'Gross P&L', 'Charges', 'Net Before Tax', 'Est. Tax', 'Distributable', `Trader (${traderPercent}%)`, `Provider (${providerPercent}%)`]],
      body: summary.weeklyRows.map((w) => [
        pdfSafe(w.weekRangeLabel),
        String(w.tradeCount),
        fmt(w.grossPnl),
        fmt(w.totalCharges),
        fmt(w.netBeforeTax),
        fmt(w.estimatedTaxProvision),
        fmt(w.distributableProfit),
        fmt(w.traderShare),
        fmt(w.providerShare),
      ]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [15, 41, 74] },
    });
  } else if (reportKind === 'monthly' || reportKind === 'all') {
    autoTable(doc, {
      startY,
      head: [['Month', 'Trades', 'Gains', 'Losses', 'Charges', 'Net Before Tax', 'Prev Deficit', 'Est. Tax', 'Distributable', `Trader (${traderPercent}%)`, `Provider (${providerPercent}%)`, 'Status']],
      body: summary.monthlyRows.map((m) => [
        pdfSafe(m.monthLabel),
        String(m.tradeCount),
        fmt(m.totalRealisedProfit),
        fmt(m.totalRealisedLosses),
        fmt(m.totalExpenses),
        fmt(m.netTradingResultBeforeTax),
        fmt(m.previousLossCarriedIn),
        fmt(m.estimatedIncrementalTaxProvision),
        fmt(m.distributableProfit),
        fmt(m.traderShare),
        fmt(m.providerShare),
        m.commissionPaid ? 'Paid' : 'Unpaid',
      ]),
      styles: { fontSize: 7.5, cellPadding: 4 },
      headStyles: { fillColor: [15, 41, 74] },
    });
    startY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 220) +
      20;
  }

  if (reportKind === 'tax' || reportKind === 'all') {
    const tax = summary.taxResult;
    autoTable(doc, {
      startY,
      head: [['Tax Calculation Component', 'Without Trading', 'With F&O Trading', 'Incremental / Provision']],
      body: [
        ['Salary After Std Deduction', fmt(tax.withoutTrading.salaryAfterStdDeduction), fmt(tax.withTrading.salaryAfterStdDeduction), fmt(0)],
        ['Other Taxable Income', fmt(tax.withoutTrading.otherTaxableIncome), fmt(tax.withTrading.otherTaxableIncome), fmt(0)],
        ['F&O Net Business Income', fmt(0), fmt(tax.netFnOBusinessIncome), fmt(tax.netFnOBusinessIncome)],
        ['Net Taxable Income', fmt(tax.withoutTrading.netTaxableIncome), fmt(tax.withTrading.netTaxableIncome), fmt(tax.withTrading.netTaxableIncome - tax.withoutTrading.netTaxableIncome)],
        ['Slab Tax (After 87A Rebate)', fmt(tax.withoutTrading.taxAfterRebate), fmt(tax.withTrading.taxAfterRebate), fmt(tax.withTrading.taxAfterRebate - tax.withoutTrading.taxAfterRebate)],
        ['Surcharge + 4% Cess', fmt(tax.withoutTrading.surcharge + tax.withoutTrading.healthAndEducationCess), fmt(tax.withTrading.surcharge + tax.withTrading.healthAndEducationCess), fmt((tax.withTrading.surcharge + tax.withTrading.healthAndEducationCess) - (tax.withoutTrading.surcharge + tax.withoutTrading.healthAndEducationCess))],
        ['Total Tax Liability', fmt(tax.withoutTrading.totalTaxLiability), fmt(tax.withTrading.totalTaxLiability), fmt(tax.incrementalTaxAttributableToTrading)],
      ],
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [29, 78, 216] },
    });
  }

  if (reportKind === 'provider') {
    autoTable(doc, {
      startY,
      head: [['Month', 'Net Result (Before Tax)', 'Tax Reserved', 'Distributable', `Provider Share (${providerPercent}%)`, 'Status', 'Paid Date']],
      body: summary.monthlyRows.map((m) => [
        pdfSafe(m.monthLabel),
        fmt(m.netTradingResultBeforeTax),
        fmt(m.estimatedIncrementalTaxProvision),
        fmt(m.distributableProfit),
        fmt(m.providerShare),
        m.commissionPaid ? 'Paid' : 'Unpaid',
        m.paidDate || '-',
      ]),
      styles: { fontSize: 8.5, cellPadding: 5 },
      headStyles: { fillColor: [4, 120, 87] },
    });
  }

  doc.save(`tradesplit-${reportKind}-${new Date().toISOString().slice(0, 10)}.pdf`);
}
