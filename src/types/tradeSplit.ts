export type TradeInstrument =
  | 'NIFTY_OPTIONS'
  | 'BANKNIFTY_OPTIONS'
  | 'FINNIFTY_OPTIONS'
  | 'STOCK_OPTIONS'
  | 'FUTURES'
  | 'EQUITY_INTRADAY'
  | 'EQUITY_DELIVERY';

export type ExchangeName = 'NSE' | 'BSE';

export type ZerodhaRatePresetId = 'POST_APR_2026' | 'PRE_APR_2026' | 'CUSTOM';

export interface SegmentChargeRule {
  brokerageFlatPerOrder: number;
  brokeragePercentCap: number; // e.g. 0.03% for futures/intraday; 0 for options flat/delivery
  brokerageIsFlatOnly: boolean;
  sttPercent: number;
  sttSide: 'sell_only' | 'both_sides';
  exchangeTxnPercent: number;
  sebiPercent: number; // ₹10 / crore = 0.0001%
  ipftPercent: number; // e.g. 0.0001% / 0.0005%
  stampDutyBuyPercent: number; // buy side only
  gstPercentOnServices: number; // 18% on Brokerage + Exchange + SEBI + IPFT
  dpChargePerSellOrder: number; // ₹15.34 (₹13 + 18% GST) for equity delivery sell
}

export type ZerodhaRatesMap = Record<TradeInstrument, SegmentChargeRule>;

export interface TradeEntry {
  id: string;
  date: string; // YYYY-MM-DD
  instrument: TradeInstrument;
  exchange: ExchangeName;
  symbol: string;
  lots: number;
  lotSize: number;
  buyPrice: number;
  sellPrice: number;
  buyValue: number;
  sellValue: number;
  grossPnl: number;
  executedOrders: number;
  autoCalculateCharges: boolean;
  brokerage: number;
  stt: number;
  exchangeCharges: number;
  sebiCharges: number;
  ipftCharges: number;
  stampDuty: number;
  gst: number;
  otherCharges: number;
  notes: string;
}

export type SplitPreset = '70_30' | '75_25' | '80_20' | '60_40' | '50_50' | 'custom';

export type SettlementMethod = 'monthly' | 'cumulative_loss_recovery';

export interface CommissionSplitConfig {
  preset: SplitPreset;
  traderPercent: number;
  providerPercent: number;
  providerName: string;
  settlementMethod: SettlementMethod;
}

export type FinancialYearId = 'FY_2024_25' | 'FY_2025_26' | 'FY_2026_27' | 'CUSTOM';

export type TaxRegimeType = 'new' | 'old';

export type AgeBracket = 'below_60' | '60_80' | 'above_80';

export interface TaxSlab {
  upTo: number | null; // null represents infinity
  ratePercent: number;
}

export interface SurchargeTier {
  threshold: number;
  ratePercent: number;
}

export interface RegimeRuleConfig {
  slabs: TaxSlab[];
  seniorSlabs?: TaxSlab[];
  superSeniorSlabs?: TaxSlab[];
  standardDeductionSalaried: number;
  rebate87ALimit: number;
  rebate87AMax: number;
  rebate87AMarginalRelief: boolean;
  surchargeTiers: SurchargeTier[];
  cessPercent: number;
}

export interface TaxRuleSet {
  id: FinancialYearId;
  label: string;
  newRegime: RegimeRuleConfig;
  oldRegime: RegimeRuleConfig;
}

export interface TaxProfileConfig {
  taxCalculationMode?: 'fy_slab' | 'direct_rate';
  directTaxRatePercent?: number;
  financialYear: FinancialYearId;
  regime: TaxRegimeType;
  ageBracket: AgeBracket;
  annualSalaryIncome: number;
  otherTaxableIncome: number;
  deductionsUnderChapterVIA: number;
  eligibleBusinessExpenses: number;
  advanceTaxAndTdsPaid: number;
  customRuleSet?: TaxRuleSet;
}

export interface TaxScenarioBreakdown {
  grossSalary: number;
  salaryAfterStdDeduction: number;
  otherTaxableIncome: number;
  tradingBusinessIncomeConsidered: number;
  chapterVIADeductionsApplied: number;
  netTaxableIncome: number;
  slabTaxBeforeRebate: number;
  rebate87A: number;
  taxAfterRebate: number;
  surcharge: number;
  healthAndEducationCess: number;
  totalTaxLiability: number;
  slabDetails: Array<{ rangeLabel: string; ratePercent: number; taxableInSlab: number; taxAmount: number }>;
}

export interface IncrementalTaxResult {
  financialYearLabel: string;
  regime: TaxRegimeType;
  tradingIncomeGrossNetBeforeExtraExp: number;
  eligibleBusinessExpensesDeducted: number;
  netFnOBusinessIncome: number;
  lossCarriedForwardToFutureYears: number;
  withoutTrading: TaxScenarioBreakdown;
  withTrading: TaxScenarioBreakdown;
  incrementalTaxAttributableToTrading: number;
  effectiveIncrementalTaxRatePercent: number;
  advanceTaxAndTdsPaid: number;
  balanceTaxProvisionNeeded: number;
  assumptions: string[];
}

export interface MonthlySettlementOverride {
  monthKey: string; // YYYY-MM
  commissionPaid: boolean;
  paidDate?: string;
  manualAdjustment: number;
  notes?: string;
}

export interface MonthlySettlementRow {
  monthKey: string;
  monthLabel: string;
  tradeCount: number;
  totalRealisedProfit: number; // sum of positive gross trades
  totalRealisedLosses: number; // positive magnitude of negative gross trades
  grossTradingResult: number;
  brokerageTotal: number;
  sttTotal: number;
  exchangeChargesTotal: number;
  sebiChargesTotal: number;
  ipftChargesTotal: number;
  stampDutyTotal: number;
  gstTotal: number;
  otherChargesTotal: number;
  totalExpenses: number;
  netTradingResultBeforeTax: number;
  previousLossCarriedIn: number;
  manualAdjustment: number;
  adjustedResultAfterLossRecovery: number;
  lossCarriedForwardOut: number;
  estimatedIncrementalTaxProvision: number;
  distributableProfit: number;
  traderShare: number;
  providerShare: number;
  commissionPaid: boolean;
  paidDate?: string;
  notes?: string;
}

export interface DailyReportRow {
  date: string;
  tradeCount: number;
  instruments: string;
  grossPnl: number;
  totalCharges: number;
  netBeforeTax: number;
  estimatedTaxProvision: number;
  distributableProfit: number;
  traderShare: number;
  providerShare: number;
}

export interface WeeklyReportRow {
  weekKey: string;
  weekRangeLabel: string;
  tradeCount: number;
  grossPnl: number;
  totalCharges: number;
  netBeforeTax: number;
  estimatedTaxProvision: number;
  distributableProfit: number;
  traderShare: number;
  providerShare: number;
}

export interface TradeSplitSummary {
  grossTradingProfit: number;
  totalRealisedGains: number;
  totalRealisedLosses: number;
  totalBrokerage: number;
  totalStt: number;
  totalExchangeCharges: number;
  totalSebiCharges: number;
  totalIpftCharges: number;
  totalStampDuty: number;
  totalGst: number;
  totalOtherCharges: number;
  totalTradingExpenses: number;
  netTradingProfitBeforeTax: number;
  taxResult: IncrementalTaxResult;
  estimatedIncrementalIncomeTax: number;
  distributableProfit: number;
  traderShare: number;
  providerShare: number;
  traderRetainedBeforeTaxReserve: number;
  monthlyRows: MonthlySettlementRow[];
  dailyRows: DailyReportRow[];
  weeklyRows: WeeklyReportRow[];
  totalCommissionPaid: number;
  totalCommissionUnpaid: number;
  carryForwardDeficitEnding: number;
}

export interface TradeSplitState {
  entries: TradeEntry[];
  splitConfig: CommissionSplitConfig;
  taxProfile: TaxProfileConfig;
  ratePresetId: ZerodhaRatePresetId;
  customRates: ZerodhaRatesMap;
  settlementOverrides: Record<string, MonthlySettlementOverride>;
  isSampleData?: boolean;
}
