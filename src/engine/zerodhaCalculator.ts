import type {
  ExchangeName,
  SegmentChargeRule,
  TradeInstrument,
  ZerodhaRatePresetId,
  ZerodhaRatesMap,
} from '@/types/tradeSplit';
import { roundCurrency } from '@/utils/formatters';

export const INSTRUMENT_LABELS: Record<TradeInstrument, string> = {
  NIFTY_OPTIONS: 'NIFTY Options',
  BANKNIFTY_OPTIONS: 'BANKNIFTY Options',
  FINNIFTY_OPTIONS: 'FINNIFTY Options',
  STOCK_OPTIONS: 'Stock Options',
  FUTURES: 'Futures (Index / Stock)',
  EQUITY_INTRADAY: 'Equity Intraday',
  EQUITY_DELIVERY: 'Equity Delivery',
};

export const DEFAULT_LOT_SIZES: Record<TradeInstrument, number> = {
  NIFTY_OPTIONS: 75,
  BANKNIFTY_OPTIONS: 30,
  FINNIFTY_OPTIONS: 65,
  STOCK_OPTIONS: 500,
  FUTURES: 75,
  EQUITY_INTRADAY: 1,
  EQUITY_DELIVERY: 1,
};

function makeOptionsRule(
  sttPercent: number,
  exchangeTxnPercent: number
): SegmentChargeRule {
  return {
    brokerageFlatPerOrder: 20,
    brokeragePercentCap: 0,
    brokerageIsFlatOnly: true,
    sttPercent,
    sttSide: 'sell_only',
    exchangeTxnPercent,
    sebiPercent: 0.0001, // ₹10 per crore
    ipftPercent: 0.0001, // configurable exchange IPFT
    stampDutyBuyPercent: 0.003,
    gstPercentOnServices: 18,
    dpChargePerSellOrder: 0,
  };
}

/**
 * Zerodha Brokerage & Statutory Charge Presets (NSE baseline; exchange & STT rates configurable).
 * Post-Apr 2026 reflects revised STT (0.15% Options sell premium, 0.05% Futures sell turnover)
 * alongside Oct 2024 true-to-label NSE flat transaction charges.
 */
export const ZERODHA_RATE_PRESETS: Record<
  Exclude<ZerodhaRatePresetId, 'CUSTOM'>,
  ZerodhaRatesMap
> = {
  POST_APR_2026: {
    NIFTY_OPTIONS: makeOptionsRule(0.15, 0.03503),
    BANKNIFTY_OPTIONS: makeOptionsRule(0.15, 0.03503),
    FINNIFTY_OPTIONS: makeOptionsRule(0.15, 0.03503),
    STOCK_OPTIONS: makeOptionsRule(0.15, 0.03503),
    FUTURES: {
      brokerageFlatPerOrder: 20,
      brokeragePercentCap: 0.03,
      brokerageIsFlatOnly: false,
      sttPercent: 0.05,
      sttSide: 'sell_only',
      exchangeTxnPercent: 0.00173,
      sebiPercent: 0.0001,
      ipftPercent: 0.0001,
      stampDutyBuyPercent: 0.002,
      gstPercentOnServices: 18,
      dpChargePerSellOrder: 0,
    },
    EQUITY_INTRADAY: {
      brokerageFlatPerOrder: 20,
      brokeragePercentCap: 0.03,
      brokerageIsFlatOnly: false,
      sttPercent: 0.025,
      sttSide: 'sell_only',
      exchangeTxnPercent: 0.00297,
      sebiPercent: 0.0001,
      ipftPercent: 0.0001,
      stampDutyBuyPercent: 0.003,
      gstPercentOnServices: 18,
      dpChargePerSellOrder: 0,
    },
    EQUITY_DELIVERY: {
      brokerageFlatPerOrder: 0,
      brokeragePercentCap: 0,
      brokerageIsFlatOnly: true,
      sttPercent: 0.1,
      sttSide: 'both_sides',
      exchangeTxnPercent: 0.00297,
      sebiPercent: 0.0001,
      ipftPercent: 0.0001,
      stampDutyBuyPercent: 0.015,
      gstPercentOnServices: 18,
      dpChargePerSellOrder: 15.34,
    },
  },
  PRE_APR_2026: {
    NIFTY_OPTIONS: makeOptionsRule(0.1, 0.03503),
    BANKNIFTY_OPTIONS: makeOptionsRule(0.1, 0.03503),
    FINNIFTY_OPTIONS: makeOptionsRule(0.1, 0.03503),
    STOCK_OPTIONS: makeOptionsRule(0.1, 0.03503),
    FUTURES: {
      brokerageFlatPerOrder: 20,
      brokeragePercentCap: 0.03,
      brokerageIsFlatOnly: false,
      sttPercent: 0.02,
      sttSide: 'sell_only',
      exchangeTxnPercent: 0.00173,
      sebiPercent: 0.0001,
      ipftPercent: 0.0001,
      stampDutyBuyPercent: 0.002,
      gstPercentOnServices: 18,
      dpChargePerSellOrder: 0,
    },
    EQUITY_INTRADAY: {
      brokerageFlatPerOrder: 20,
      brokeragePercentCap: 0.03,
      brokerageIsFlatOnly: false,
      sttPercent: 0.025,
      sttSide: 'sell_only',
      exchangeTxnPercent: 0.00297,
      sebiPercent: 0.0001,
      ipftPercent: 0.0001,
      stampDutyBuyPercent: 0.003,
      gstPercentOnServices: 18,
      dpChargePerSellOrder: 0,
    },
    EQUITY_DELIVERY: {
      brokerageFlatPerOrder: 0,
      brokeragePercentCap: 0,
      brokerageIsFlatOnly: true,
      sttPercent: 0.1,
      sttSide: 'both_sides',
      exchangeTxnPercent: 0.00297,
      sebiPercent: 0.0001,
      ipftPercent: 0.0001,
      stampDutyBuyPercent: 0.015,
      gstPercentOnServices: 18,
      dpChargePerSellOrder: 15.34,
    },
  },
};

export function cloneRatesMap(rates: ZerodhaRatesMap): ZerodhaRatesMap {
  return JSON.parse(JSON.stringify(rates)) as ZerodhaRatesMap;
}

export interface ZerodhaChargeInput {
  instrument: TradeInstrument;
  exchange?: ExchangeName;
  buyValue: number;
  sellValue: number;
  executedOrders?: number;
  otherCharges?: number;
  rule?: SegmentChargeRule;
  ratePresetId?: ZerodhaRatePresetId;
}

export interface ZerodhaChargeResult {
  turnover: number;
  brokerage: number;
  stt: number;
  exchangeCharges: number;
  sebiCharges: number;
  ipftCharges: number;
  stampDuty: number;
  gst: number;
  dpCharges: number;
  otherCharges: number;
  totalCharges: number;
  grossPnl: number;
  netBeforeIncomeTax: number;
  notes: string[];
}

export function calculateZerodhaCharges(
  input: ZerodhaChargeInput
): ZerodhaChargeResult {
  const buyVal = Math.max(0, Number.isFinite(input.buyValue) ? input.buyValue : 0);
  const sellVal = Math.max(0, Number.isFinite(input.sellValue) ? input.sellValue : 0);
  const turnover = roundCurrency(buyVal + sellVal);
  const grossPnl = roundCurrency(sellVal - buyVal);
  const presetKey =
    input.ratePresetId && input.ratePresetId !== 'CUSTOM'
      ? input.ratePresetId
      : 'POST_APR_2026';
  const baseRule = input.rule ?? ZERODHA_RATE_PRESETS[presetKey][input.instrument];
  const exchange: ExchangeName = input.exchange ?? 'NSE';

  // Default order count: 1 if only buy or only sell, 2 for completed buy + sell round trip
  const defaultOrders = (buyVal > 0 ? 1 : 0) + (sellVal > 0 ? 1 : 0);
  const orders = Math.max(
    0,
    Math.round(
      typeof input.executedOrders === 'number' && Number.isFinite(input.executedOrders)
        ? input.executedOrders
        : defaultOrders
    )
  );

  // Brokerage: flat per order, or min(flat, % of leg turnover) for Futures & Equity Intraday
  let brokerage = 0;
  if (baseRule.brokerageFlatPerOrder > 0 && orders > 0) {
    if (baseRule.brokerageIsFlatOnly || baseRule.brokeragePercentCap <= 0) {
      brokerage = roundCurrency(baseRule.brokerageFlatPerOrder * orders);
    } else {
      const capFactor = baseRule.brokeragePercentCap / 100;
      const buyBrok = buyVal > 0 ? Math.min(baseRule.brokerageFlatPerOrder, buyVal * capFactor) : 0;
      const sellBrok = sellVal > 0 ? Math.min(baseRule.brokerageFlatPerOrder, sellVal * capFactor) : 0;
      const extraOrders = Math.max(0, orders - ((buyVal > 0 ? 1 : 0) + (sellVal > 0 ? 1 : 0)));
      brokerage = roundCurrency(buyBrok + sellBrok + extraOrders * baseRule.brokerageFlatPerOrder);
    }
  }

  // STT: segment-specific rate on sell side (or both sides for Equity Delivery)
  // Zerodha/exchange rounds STT to nearest rupee on contract note, here retain 2-decimal precision on individual trade or round cleanly:
  const sttBase = baseRule.sttSide === 'both_sides' ? turnover : sellVal;
  const stt = roundCurrency(sttBase * (Math.max(0, baseRule.sttPercent) / 100));

  // Exchange transaction charges on total turnover (adjusting BSE options slightly if no custom override provided)
  const effectiveExchangePct =
    !input.rule &&
    exchange === 'BSE' &&
    (input.instrument === 'NIFTY_OPTIONS' ||
      input.instrument === 'BANKNIFTY_OPTIONS' ||
      input.instrument === 'FINNIFTY_OPTIONS' ||
      input.instrument === 'STOCK_OPTIONS')
      ? 0.0325
      : baseRule.exchangeTxnPercent;
  const exchangeCharges = roundCurrency(turnover * (Math.max(0, effectiveExchangePct) / 100));

  const sebiCharges = roundCurrency(turnover * (Math.max(0, baseRule.sebiPercent) / 100));
  const ipftCharges = roundCurrency(turnover * (Math.max(0, baseRule.ipftPercent) / 100));
  const stampDuty = roundCurrency(buyVal * (Math.max(0, baseRule.stampDutyBuyPercent) / 100));

  // GST applies strictly to Brokerage + Exchange Transaction Charges + SEBI + IPFT (NOT on STT or Stamp Duty)
  const gstBase = brokerage + exchangeCharges + sebiCharges + ipftCharges;
  const gst = roundCurrency(gstBase * (Math.max(0, baseRule.gstPercentOnServices) / 100));

  const dpCharges =
    sellVal > 0 && baseRule.dpChargePerSellOrder > 0
      ? roundCurrency(baseRule.dpChargePerSellOrder)
      : 0;
  const extraOther = Math.max(0, roundCurrency(input.otherCharges ?? 0));
  const otherCharges = roundCurrency(dpCharges + extraOther);

  const totalCharges = roundCurrency(
    brokerage + stt + exchangeCharges + sebiCharges + ipftCharges + stampDuty + gst + otherCharges
  );
  const netBeforeIncomeTax = roundCurrency(grossPnl - totalCharges);

  const notes = [
    `Turnover: ${turnover.toLocaleString('en-IN')} (${orders} order${orders === 1 ? '' : 's'})`,
    `STT (${baseRule.sttPercent}% on ${baseRule.sttSide === 'both_sides' ? 'Buy + Sell' : 'Sell value'}): ${stt}`,
    `Exchange (${effectiveExchangePct}% on turnover) + SEBI + IPFT: ${roundCurrency(
      exchangeCharges + sebiCharges + ipftCharges
    )}`,
    `Stamp Duty (${baseRule.stampDutyBuyPercent}% on Buy value): ${stampDuty}`,
    `GST (${baseRule.gstPercentOnServices}% on Brokerage + Exchange + SEBI + IPFT): ${gst}`,
  ];

  return {
    turnover,
    brokerage,
    stt,
    exchangeCharges,
    sebiCharges,
    ipftCharges,
    stampDuty,
    gst,
    dpCharges,
    otherCharges,
    totalCharges,
    grossPnl,
    netBeforeIncomeTax,
    notes,
  };
}
