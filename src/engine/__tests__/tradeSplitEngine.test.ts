import { describe, expect, it } from 'vitest';
import { calculateZerodhaCharges, ZERODHA_RATE_PRESETS } from '@/engine/zerodhaCalculator';
import { calculateIncrementalFnOTax, TAX_RULE_PRESETS } from '@/engine/indianTaxEngine';
import { calculateTradeSplitSummary } from '@/engine/tradeSplitEngine';
import { buildSampleTradeEntry } from '@/services/tradeSplitStorage';
import type { CommissionSplitConfig, TaxProfileConfig, TradeEntry } from '@/types/tradeSplit';

describe('zerodhaCalculator', () => {
  it('computes exact Zerodha NSE Options charges (Post-Apr 2026 STT & 18% GST on services)', () => {
    // Buy 750 qty @ ₹100 = ₹75,000; Sell 750 qty @ ₹160 = ₹1,20,000; Turnover = ₹1,95,000
    const res = calculateZerodhaCharges({
      instrument: 'NIFTY_OPTIONS',
      exchange: 'NSE',
      buyValue: 75000,
      sellValue: 120000,
      executedOrders: 2,
      ratePresetId: 'POST_APR_2026',
    });

    expect(res.grossPnl).toBe(45000);
    expect(res.brokerage).toBe(40); // ₹20 buy + ₹20 sell
    expect(res.stt).toBe(180); // 0.15% on sell ₹1,20,000
    expect(res.exchangeCharges).toBe(68.31); // 0.03503% on ₹1,95,000
    expect(res.stampDuty).toBe(2.25); // 0.003% on buy ₹75,000
    expect(res.gst).toBe(19.56); // 18% of (40 + 68.31 + 0.19 + 0.19)
    expect(res.totalCharges).toBeCloseTo(310.5, 1);
    expect(res.netBeforeIncomeTax).toBeCloseTo(44689.5, 1);
  });

  it('supports Pre-Apr 2026 STT preset and Equity Delivery rules accurately', () => {
    const preOpt = calculateZerodhaCharges({
      instrument: 'NIFTY_OPTIONS',
      buyValue: 75000,
      sellValue: 120000,
      ratePresetId: 'PRE_APR_2026',
    });
    expect(preOpt.stt).toBe(120); // 0.10% on ₹1,20,000

    const eqDel = calculateZerodhaCharges({
      instrument: 'EQUITY_DELIVERY',
      buyValue: 100000,
      sellValue: 110000,
      ratePresetId: 'POST_APR_2026',
    });
    expect(eqDel.brokerage).toBe(0);
    expect(eqDel.stt).toBe(210); // 0.1% on both sides (2,10,000)
    expect(eqDel.dpCharges).toBe(15.34);
  });
});

describe('indianTaxEngine', () => {
  it('computes incremental F&O tax in FY 2025-26/2026-27 New Regime at top 30% + 4% cess slab', () => {
    const profile: TaxProfileConfig = {
      financialYear: 'FY_2026_27',
      regime: 'new',
      ageBracket: 'below_60',
      annualSalaryIncome: 2575000, // 25,00,000 taxable after 75k std deduction (above 24L 30% slab)
      otherTaxableIncome: 0,
      deductionsUnderChapterVIA: 0,
      eligibleBusinessExpenses: 0,
      advanceTaxAndTdsPaid: 50000,
    };

    const res = calculateIncrementalFnOTax(profile, 500000);
    // 30% slab + 4% cess = 31.2% exact on ₹5,00,000 = ₹1,56,000
    expect(res.withoutTrading.netTaxableIncome).toBe(2500000);
    expect(res.withTrading.netTaxableIncome).toBe(3000000);
    expect(res.incrementalTaxAttributableToTrading).toBe(156000);
    expect(res.effectiveIncrementalTaxRatePercent).toBe(31.2);
    expect(res.balanceTaxProvisionNeeded).toBe(106000); // 1,56,000 - 50,000 advance tax
  });

  it('applies Section 87A rebate up to ₹12L under New Regime FY 2025-26 and detects F&O loss carry-forward', () => {
    const salaryOnlyCoveredBy87A: TaxProfileConfig = {
      financialYear: 'FY_2025_26',
      regime: 'new',
      ageBracket: 'below_60',
      annualSalaryIncome: 1275000, // ₹12L net taxable -> 0 tax due to 87A
      otherTaxableIncome: 0,
      deductionsUnderChapterVIA: 0,
      eligibleBusinessExpenses: 0,
      advanceTaxAndTdsPaid: 0,
    };
    const gainRes = calculateIncrementalFnOTax(salaryOnlyCoveredBy87A, 400000);
    expect(gainRes.withoutTrading.totalTaxLiability).toBe(0);
    expect(gainRes.incrementalTaxAttributableToTrading).toBeGreaterThan(0);

    // F&O loss cannot be offset against Salary
    const lossRes = calculateIncrementalFnOTax(salaryOnlyCoveredBy87A, -150000);
    expect(lossRes.incrementalTaxAttributableToTrading).toBe(0);
    expect(lossRes.lossCarriedForwardToFutureYears).toBe(150000);
  });

  it('uses configurable custom FY rules cleanly without hardcoding slabs', () => {
    const customRule = JSON.parse(JSON.stringify(TAX_RULE_PRESETS.FY_2025_26));
    customRule.id = 'CUSTOM';
    customRule.newRegime.slabs = [{ upTo: null, ratePercent: 10 }];
    customRule.newRegime.rebate87ALimit = 0;
    customRule.newRegime.cessPercent = 0;

    const profile: TaxProfileConfig = {
      financialYear: 'CUSTOM',
      regime: 'new',
      ageBracket: 'below_60',
      annualSalaryIncome: 0,
      otherTaxableIncome: 0,
      deductionsUnderChapterVIA: 0,
      eligibleBusinessExpenses: 0,
      advanceTaxAndTdsPaid: 0,
      customRuleSet: customRule,
    };

    const res = calculateIncrementalFnOTax(profile, 300000);
    expect(res.incrementalTaxAttributableToTrading).toBe(30000);
  });
});

describe('tradeSplitEngine', () => {
  const defaultTaxProfile: TaxProfileConfig = {
    financialYear: 'FY_2026_27',
    regime: 'new',
    ageBracket: 'below_60',
    annualSalaryIncome: 2575000, // guarantees clean 31.2% marginal slab
    otherTaxableIncome: 0,
    deductionsUnderChapterVIA: 0,
    eligibleBusinessExpenses: 0,
    advanceTaxAndTdsPaid: 0,
  };

  it('executes 6-step profit, Zerodha charge deduction, incremental tax & exact 70:30 split with no rounding drift', () => {
    const t1 = buildSampleTradeEntry({
      date: '2026-04-10',
      instrument: 'NIFTY_OPTIONS',
      symbol: 'NIFTY 24500 CE',
      lots: 10,
      lotSize: 75,
      buyPrice: 100,
      sellPrice: 200,
    });

    const splitConfig: CommissionSplitConfig = {
      preset: '70_30',
      traderPercent: 70,
      providerPercent: 30,
      providerName: 'Alpha Calls',
      settlementMethod: 'cumulative_loss_recovery',
    };

    const summary = calculateTradeSplitSummary({
      entries: [t1],
      splitConfig,
      taxProfile: defaultTaxProfile,
      ratesMap: ZERODHA_RATE_PRESETS.POST_APR_2026,
      ratePresetId: 'POST_APR_2026',
      settlementOverrides: {},
    });

    expect(summary.grossTradingProfit).toBe(75000);
    expect(summary.netTradingProfitBeforeTax).toBeLessThan(75000);
    expect(summary.netTradingProfitBeforeTax).toBe(
      Math.round((summary.grossTradingProfit - summary.totalTradingExpenses) * 100) / 100
    );
    expect(summary.distributableProfit).toBe(
      Math.round(
        (summary.netTradingProfitBeforeTax - summary.estimatedIncrementalIncomeTax) * 100
      ) / 100
    );
    // Exact 70:30 split summing cleanly to Distributable Profit
    expect(Math.round((summary.traderShare + summary.providerShare) * 100) / 100).toBe(
      summary.distributableProfit
    );
    expect(summary.traderShare).toBeCloseTo(summary.distributableProfit * 0.7, 1);
    expect(summary.providerShare).toBeCloseTo(summary.distributableProfit * 0.3, 1);
  });

  it('never distributes losses and carries forward previous month deficit in cumulative_loss_recovery mode', () => {
    const month1Loss: TradeEntry = buildSampleTradeEntry({
      date: '2026-04-08',
      instrument: 'NIFTY_OPTIONS',
      symbol: 'NIFTY APR CE',
      lots: 10,
      lotSize: 75,
      buyPrice: 200,
      sellPrice: 100, // -75,000 gross loss
    });

    const month2Gain: TradeEntry = buildSampleTradeEntry({
      date: '2026-05-12',
      instrument: 'NIFTY_OPTIONS',
      symbol: 'NIFTY MAY CE',
      lots: 20,
      lotSize: 75,
      buyPrice: 100,
      sellPrice: 200, // +1,50,000 gross profit
    });

    const cumSummary = calculateTradeSplitSummary({
      entries: [month1Loss, month2Gain],
      splitConfig: {
        preset: '70_30',
        traderPercent: 70,
        providerPercent: 30,
        providerName: 'Research Desk',
        settlementMethod: 'cumulative_loss_recovery',
      },
      taxProfile: defaultTaxProfile,
      ratesMap: ZERODHA_RATE_PRESETS.POST_APR_2026,
      ratePresetId: 'POST_APR_2026',
      settlementOverrides: {
        '2026-05': {
          monthKey: '2026-05',
          commissionPaid: true,
          paidDate: '2026-06-01',
          manualAdjustment: 0,
        },
      },
    });

    const apr = cumSummary.monthlyRows[0];
    const may = cumSummary.monthlyRows[1];
    expect(apr.distributableProfit).toBe(0);
    expect(apr.providerShare).toBe(0);
    expect(apr.lossCarriedForwardOut).toBeGreaterThan(75000);

    expect(may.previousLossCarriedIn).toBe(apr.lossCarriedForwardOut);
    expect(may.adjustedResultAfterLossRecovery).toBeCloseTo(
      may.netTradingResultBeforeTax - apr.lossCarriedForwardOut,
      1
    );
    expect(may.commissionPaid).toBe(true);
    expect(cumSummary.totalCommissionPaid).toBe(may.providerShare);
    expect(cumSummary.totalCommissionUnpaid).toBe(0);

    // Compare with Monthly standalone mode (no deficit carried forward)
    const monthlyModeSummary = calculateTradeSplitSummary({
      entries: [month1Loss, month2Gain],
      splitConfig: {
        preset: '80_20',
        traderPercent: 80,
        providerPercent: 20,
        providerName: 'Research Desk',
        settlementMethod: 'monthly',
      },
      taxProfile: defaultTaxProfile,
      ratesMap: ZERODHA_RATE_PRESETS.POST_APR_2026,
      ratePresetId: 'POST_APR_2026',
      settlementOverrides: {},
    });
    expect(monthlyModeSummary.monthlyRows[1].previousLossCarriedIn).toBe(0);
    expect(monthlyModeSummary.monthlyRows[0].providerShare).toBe(0);
  });
});
