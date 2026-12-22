import { calculateIncrementalFnOTax } from '@/engine/indianTaxEngine';
import { calculateZerodhaCharges, INSTRUMENT_LABELS } from '@/engine/zerodhaCalculator';
import type {
  CommissionSplitConfig,
  DailyReportRow,
  MonthlySettlementOverride,
  MonthlySettlementRow,
  TaxProfileConfig,
  TradeEntry,
  TradeSplitSummary,
  WeeklyReportRow,
  ZerodhaRatePresetId,
  ZerodhaRatesMap,
} from '@/types/tradeSplit';
import { roundCurrency } from '@/utils/formatters';

function getMonthLabel(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  if (!y || !m) return monthKey;
  const d = new Date(y, m - 1, 1);
  return d.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

function getIsoWeekKeyAndLabel(dateStr: string): { key: string; label: string } {
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return { key: dateStr, label: dateStr };
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);

  // Monday & Sunday of that week
  const orig = new Date(Date.UTC(y, m - 1, d));
  const dow = orig.getUTCDay() || 7;
  const mon = new Date(orig);
  mon.setUTCDate(orig.getUTCDate() - (dow - 1));
  const sun = new Date(mon);
  sun.setUTCDate(mon.getUTCDate() + 6);

  const fmtD = (dt: Date) =>
    dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', timeZone: 'UTC' });

  return {
    key: `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`,
    label: `W${String(weekNo).padStart(2, '0')} (${fmtD(mon)} – ${fmtD(sun)})`,
  };
}

export function resolveNormalizedSplitPercents(config: CommissionSplitConfig): {
  traderPercent: number;
  providerPercent: number;
} {
  switch (config.preset) {
    case '70_30':
      return { traderPercent: 70, providerPercent: 30 };
    case '75_25':
      return { traderPercent: 75, providerPercent: 25 };
    case '80_20':
      return { traderPercent: 80, providerPercent: 20 };
    case '60_40':
      return { traderPercent: 60, providerPercent: 40 };
    case '50_50':
      return { traderPercent: 50, providerPercent: 50 };
    case 'custom': {
      const t = Math.min(100, Math.max(0, Number(config.traderPercent) || 0));
      const p = roundCurrency(100 - t);
      return { traderPercent: t, providerPercent: p };
    }
  }
}

export function resolveEntryWithCharges(
  entry: TradeEntry,
  ratesMap: ZerodhaRatesMap,
  presetId: ZerodhaRatePresetId
): TradeEntry {
  if (!entry.autoCalculateCharges) {
    return entry;
  }
  const res = calculateZerodhaCharges({
    instrument: entry.instrument,
    exchange: entry.exchange,
    buyValue: entry.buyValue,
    sellValue: entry.sellValue,
    executedOrders: entry.executedOrders,
    otherCharges: entry.otherCharges,
    rule: ratesMap[entry.instrument],
    ratePresetId: presetId,
  });
  return {
    ...entry,
    grossPnl: res.grossPnl,
    brokerage: res.brokerage,
    stt: res.stt,
    exchangeCharges: res.exchangeCharges,
    sebiCharges: res.sebiCharges,
    ipftCharges: res.ipftCharges,
    stampDuty: res.stampDuty,
    gst: res.gst,
  };
}

export function entryTotalCharges(e: TradeEntry): number {
  return roundCurrency(
    (e.brokerage || 0) +
      (e.stt || 0) +
      (e.exchangeCharges || 0) +
      (e.sebiCharges || 0) +
      (e.ipftCharges || 0) +
      (e.stampDuty || 0) +
      (e.gst || 0) +
      (e.otherCharges || 0)
  );
}

/**
 * Core TradeSplit 6-Step Calculation Engine + Monthly / Cumulative Loss Recovery Settlements.
 */
export function calculateTradeSplitSummary(params: {
  entries: TradeEntry[];
  splitConfig: CommissionSplitConfig;
  taxProfile: TaxProfileConfig;
  ratesMap: ZerodhaRatesMap;
  ratePresetId: ZerodhaRatePresetId;
  settlementOverrides: Record<string, MonthlySettlementOverride>;
}): TradeSplitSummary {
  const { entries, splitConfig, taxProfile, ratesMap, ratePresetId, settlementOverrides } = params;
  const resolvedEntries = entries.map((e) => resolveEntryWithCharges(e, ratesMap, ratePresetId));
  const { traderPercent } = resolveNormalizedSplitPercents(splitConfig);

  let grossTradingProfit = 0;
  let totalRealisedGains = 0;
  let totalRealisedLosses = 0;
  let totalBrokerage = 0;
  let totalStt = 0;
  let totalExchangeCharges = 0;
  let totalSebiCharges = 0;
  let totalIpftCharges = 0;
  let totalStampDuty = 0;
  let totalGst = 0;
  let totalOtherCharges = 0;

  for (const e of resolvedEntries) {
    const pnl = e.grossPnl || 0;
    grossTradingProfit = roundCurrency(grossTradingProfit + pnl);
    if (pnl >= 0) {
      totalRealisedGains = roundCurrency(totalRealisedGains + pnl);
    } else {
      totalRealisedLosses = roundCurrency(totalRealisedLosses + Math.abs(pnl));
    }
    totalBrokerage = roundCurrency(totalBrokerage + (e.brokerage || 0));
    totalStt = roundCurrency(totalStt + (e.stt || 0));
    totalExchangeCharges = roundCurrency(totalExchangeCharges + (e.exchangeCharges || 0));
    totalSebiCharges = roundCurrency(totalSebiCharges + (e.sebiCharges || 0));
    totalIpftCharges = roundCurrency(totalIpftCharges + (e.ipftCharges || 0));
    totalStampDuty = roundCurrency(totalStampDuty + (e.stampDuty || 0));
    totalGst = roundCurrency(totalGst + (e.gst || 0));
    totalOtherCharges = roundCurrency(totalOtherCharges + (e.otherCharges || 0));
  }

  const totalTradingExpenses = roundCurrency(
    totalBrokerage +
      totalStt +
      totalExchangeCharges +
      totalSebiCharges +
      totalIpftCharges +
      totalStampDuty +
      totalGst +
      totalOtherCharges
  );

  // Step 3: Net Trading Profit Before Income Tax
  const netTradingProfitBeforeTax = roundCurrency(grossTradingProfit - totalTradingExpenses);

  // Step 4: Estimated Incremental Income Tax Provision (annual/period slab computation, never flat % per trade)
  const taxResult = calculateIncrementalFnOTax(taxProfile, netTradingProfitBeforeTax);
  const estimatedIncrementalIncomeTax = taxResult.incrementalTaxAttributableToTrading;

  // Step 5: Distributable Profit (never distribute negative loss)
  const rawPostTaxProfit = roundCurrency(netTradingProfitBeforeTax - estimatedIncrementalIncomeTax);
  const distributableProfit = Math.max(0, rawPostTaxProfit);

  // Step 6: Split Distributable Profit
  const traderShare = roundCurrency(distributableProfit * (traderPercent / 100));
  const providerShare = roundCurrency(distributableProfit - traderShare); // avoids 1-paise rounding mismatch
  const traderRetainedBeforeTaxReserve = roundCurrency(traderShare + estimatedIncrementalIncomeTax);

  // --- Monthly Settlement Grouping ---
  const monthBuckets = new Map<string, TradeEntry[]>();
  for (const e of resolvedEntries) {
    const mk = (e.date || '').slice(0, 7) || 'Unknown';
    const arr = monthBuckets.get(mk) ?? [];
    arr.push(e);
    monthBuckets.set(mk, arr);
  }
  // Include months that only have overrides if needed
  const sortedMonthKeys = Array.from(monthBuckets.keys()).sort();

  interface PreTaxMonth {
    monthKey: string;
    tradeCount: number;
    totalRealisedProfit: number;
    totalRealisedLosses: number;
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
    commissionPaid: boolean;
    paidDate?: string;
    notes?: string;
  }

  let runningLossDeficit = 0;
  const preTaxMonths: PreTaxMonth[] = sortedMonthKeys.map((mk) => {
    const list = monthBuckets.get(mk) ?? [];
    let posProfit = 0;
    let negLoss = 0;
    let brok = 0;
    let stt = 0;
    let exch = 0;
    let sebi = 0;
    let ipft = 0;
    let stamp = 0;
    let gst = 0;
    let other = 0;

    for (const e of list) {
      const p = e.grossPnl || 0;
      if (p >= 0) posProfit = roundCurrency(posProfit + p);
      else negLoss = roundCurrency(negLoss + Math.abs(p));
      brok = roundCurrency(brok + (e.brokerage || 0));
      stt = roundCurrency(stt + (e.stt || 0));
      exch = roundCurrency(exch + (e.exchangeCharges || 0));
      sebi = roundCurrency(sebi + (e.sebiCharges || 0));
      ipft = roundCurrency(ipft + (e.ipftCharges || 0));
      stamp = roundCurrency(stamp + (e.stampDuty || 0));
      gst = roundCurrency(gst + (e.gst || 0));
      other = roundCurrency(other + (e.otherCharges || 0));
    }

    const grossRes = roundCurrency(posProfit - negLoss);
    const totalExp = roundCurrency(brok + stt + exch + sebi + ipft + stamp + gst + other);
    const netBeforeTax = roundCurrency(grossRes - totalExp);

    const ov = settlementOverrides[mk];
    const manualAdj = roundCurrency(ov?.manualAdjustment || 0);
    const prevCarry =
      splitConfig.settlementMethod === 'cumulative_loss_recovery' ? runningLossDeficit : 0;

    // Adjusted result = month net + manual adjustment - carried-in deficit
    const rawAdjusted = roundCurrency(netBeforeTax + manualAdj - prevCarry);
    const carryOut = rawAdjusted >= 0 ? 0 : Math.abs(rawAdjusted);

    if (splitConfig.settlementMethod === 'cumulative_loss_recovery') {
      runningLossDeficit = carryOut;
    }

    return {
      monthKey: mk,
      tradeCount: list.length,
      totalRealisedProfit: posProfit,
      totalRealisedLosses: negLoss,
      grossTradingResult: grossRes,
      brokerageTotal: brok,
      sttTotal: stt,
      exchangeChargesTotal: exch,
      sebiChargesTotal: sebi,
      ipftChargesTotal: ipft,
      stampDutyTotal: stamp,
      gstTotal: gst,
      otherChargesTotal: other,
      totalExpenses: totalExp,
      netTradingResultBeforeTax: netBeforeTax,
      previousLossCarriedIn: prevCarry,
      manualAdjustment: manualAdj,
      adjustedResultAfterLossRecovery: rawAdjusted,
      lossCarriedForwardOut: carryOut,
      commissionPaid: Boolean(ov?.commissionPaid),
      paidDate: ov?.paidDate,
      notes: ov?.notes,
    };
  });

  // Allocate annual estimated incremental tax proportionally across profitable settled months
  // so that sum(monthly tax provisions) === total estimated incremental tax cleanly without flat-rate guesswork.
  const positiveAdjustedSum = preTaxMonths.reduce(
    (sum, m) => sum + Math.max(0, m.adjustedResultAfterLossRecovery),
    0
  );

  let allocatedTaxRemaining = estimatedIncrementalIncomeTax;
  const lastPositiveIdx = preTaxMonths.reduce(
    (acc, m, idx) => (m.adjustedResultAfterLossRecovery > 0 ? idx : acc),
    -1
  );

  const monthlyRows: MonthlySettlementRow[] = preTaxMonths.map((m, idx) => {
    let monthTax = 0;
    if (m.adjustedResultAfterLossRecovery > 0 && positiveAdjustedSum > 0 && estimatedIncrementalIncomeTax > 0) {
      if (idx === lastPositiveIdx) {
        monthTax = Math.max(0, roundCurrency(allocatedTaxRemaining));
      } else {
        monthTax = roundCurrency(
          estimatedIncrementalIncomeTax * (m.adjustedResultAfterLossRecovery / positiveAdjustedSum)
        );
        allocatedTaxRemaining = roundCurrency(allocatedTaxRemaining - monthTax);
      }
    }

    const monthDistributable = Math.max(
      0,
      roundCurrency(m.adjustedResultAfterLossRecovery - monthTax)
    );
    const mTrader = roundCurrency(monthDistributable * (traderPercent / 100));
    const mProvider = roundCurrency(monthDistributable - mTrader);

    return {
      monthKey: m.monthKey,
      monthLabel: getMonthLabel(m.monthKey),
      tradeCount: m.tradeCount,
      totalRealisedProfit: m.totalRealisedProfit,
      totalRealisedLosses: m.totalRealisedLosses,
      grossTradingResult: m.grossTradingResult,
      brokerageTotal: m.brokerageTotal,
      sttTotal: m.sttTotal,
      exchangeChargesTotal: m.exchangeChargesTotal,
      sebiChargesTotal: m.sebiChargesTotal,
      ipftChargesTotal: m.ipftChargesTotal,
      stampDutyTotal: m.stampDutyTotal,
      gstTotal: m.gstTotal,
      otherChargesTotal: m.otherChargesTotal,
      totalExpenses: m.totalExpenses,
      netTradingResultBeforeTax: m.netTradingResultBeforeTax,
      previousLossCarriedIn: m.previousLossCarriedIn,
      manualAdjustment: m.manualAdjustment,
      adjustedResultAfterLossRecovery: m.adjustedResultAfterLossRecovery,
      lossCarriedForwardOut: m.lossCarriedForwardOut,
      estimatedIncrementalTaxProvision: monthTax,
      distributableProfit: monthDistributable,
      traderShare: mTrader,
      providerShare: mProvider,
      commissionPaid: m.commissionPaid,
      paidDate: m.paidDate,
      notes: m.notes,
    };
  });

  const totalCommissionPaid = roundCurrency(
    monthlyRows.filter((r) => r.commissionPaid).reduce((s, r) => s + r.providerShare, 0)
  );
  const totalCommissionUnpaid = roundCurrency(
    monthlyRows.filter((r) => !r.commissionPaid).reduce((s, r) => s + r.providerShare, 0)
  );

  // Effective tax ratio applied ONLY to positive days/weeks (derived strictly from annual incremental tax, zero flat-tax on trades)
  const effectiveAnnualTaxRateOnPositiveMonths =
    positiveAdjustedSum > 0 ? estimatedIncrementalIncomeTax / positiveAdjustedSum : 0;

  // --- Daily Report ---
  const dailyBuckets = new Map<string, TradeEntry[]>();
  for (const e of resolvedEntries) {
    const key = e.date || 'Unknown';
    const arr = dailyBuckets.get(key) ?? [];
    arr.push(e);
    dailyBuckets.set(key, arr);
  }
  const dailyRows: DailyReportRow[] = Array.from(dailyBuckets.keys())
    .sort()
    .map((date) => {
      const list = dailyBuckets.get(date) ?? [];
      const grossPnl = roundCurrency(list.reduce((s, x) => s + (x.grossPnl || 0), 0));
      const totalCharges = roundCurrency(list.reduce((s, x) => s + entryTotalCharges(x), 0));
      const netBeforeTax = roundCurrency(grossPnl - totalCharges);
      const estTax =
        netBeforeTax > 0 ? roundCurrency(netBeforeTax * effectiveAnnualTaxRateOnPositiveMonths) : 0;
      const dist = Math.max(0, roundCurrency(netBeforeTax - estTax));
      const tShare = roundCurrency(dist * (traderPercent / 100));
      const pShare = roundCurrency(dist - tShare);
      const instruments = Array.from(
        new Set(list.map((x) => x.symbol || INSTRUMENT_LABELS[x.instrument]))
      ).join(', ');
      return {
        date,
        tradeCount: list.length,
        instruments,
        grossPnl,
        totalCharges,
        netBeforeTax,
        estimatedTaxProvision: estTax,
        distributableProfit: dist,
        traderShare: tShare,
        providerShare: pShare,
      };
    });

  // --- Weekly Report ---
  const weeklyBuckets = new Map<string, { label: string; list: TradeEntry[] }>();
  for (const e of resolvedEntries) {
    const { key, label } = getIsoWeekKeyAndLabel(e.date);
    const existing = weeklyBuckets.get(key) ?? { label, list: [] };
    existing.list.push(e);
    weeklyBuckets.set(key, existing);
  }
  const weeklyRows: WeeklyReportRow[] = Array.from(weeklyBuckets.keys())
    .sort()
    .map((weekKey) => {
      const bucket = weeklyBuckets.get(weekKey)!;
      const grossPnl = roundCurrency(bucket.list.reduce((s, x) => s + (x.grossPnl || 0), 0));
      const totalCharges = roundCurrency(bucket.list.reduce((s, x) => s + entryTotalCharges(x), 0));
      const netBeforeTax = roundCurrency(grossPnl - totalCharges);
      const estTax =
        netBeforeTax > 0 ? roundCurrency(netBeforeTax * effectiveAnnualTaxRateOnPositiveMonths) : 0;
      const dist = Math.max(0, roundCurrency(netBeforeTax - estTax));
      const tShare = roundCurrency(dist * (traderPercent / 100));
      const pShare = roundCurrency(dist - tShare);
      return {
        weekKey,
        weekRangeLabel: bucket.label,
        tradeCount: bucket.list.length,
        grossPnl,
        totalCharges,
        netBeforeTax,
        estimatedTaxProvision: estTax,
        distributableProfit: dist,
        traderShare: tShare,
        providerShare: pShare,
      };
    });

  return {
    grossTradingProfit,
    totalRealisedGains,
    totalRealisedLosses,
    totalBrokerage,
    totalStt,
    totalExchangeCharges,
    totalSebiCharges,
    totalIpftCharges,
    totalStampDuty,
    totalGst,
    totalOtherCharges,
    totalTradingExpenses,
    netTradingProfitBeforeTax,
    taxResult,
    estimatedIncrementalIncomeTax,
    distributableProfit,
    traderShare,
    providerShare,
    traderRetainedBeforeTaxReserve,
    monthlyRows,
    dailyRows,
    weeklyRows,
    totalCommissionPaid,
    totalCommissionUnpaid,
    carryForwardDeficitEnding:
      splitConfig.settlementMethod === 'cumulative_loss_recovery' ? runningLossDeficit : 0,
  };
}
