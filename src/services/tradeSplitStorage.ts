import { createId } from '@/data/defaults';
import { calculateZerodhaCharges, cloneRatesMap, ZERODHA_RATE_PRESETS } from '@/engine/zerodhaCalculator';
import type {
  TradeEntry,
  TradeInstrument,
  TradeSplitState,
} from '@/types/tradeSplit';
import { roundCurrency } from '@/utils/formatters';

const TRADESPLIT_STORAGE_KEY = 'tradesplit_state_v1';

export function buildSampleTradeEntry(params: {
  date: string;
  instrument: TradeInstrument;
  symbol: string;
  lots: number;
  lotSize: number;
  buyPrice: number;
  sellPrice: number;
  executedOrders?: number;
  notes?: string;
}): TradeEntry {
  const qty = Math.max(0, params.lots * params.lotSize);
  const buyValue = roundCurrency(qty * params.buyPrice);
  const sellValue = roundCurrency(qty * params.sellPrice);
  const charges = calculateZerodhaCharges({
    instrument: params.instrument,
    exchange: 'NSE',
    buyValue,
    sellValue,
    executedOrders: params.executedOrders ?? 2,
    ratePresetId: 'POST_APR_2026',
  });

  return {
    id: createId('trade'),
    date: params.date,
    instrument: params.instrument,
    exchange: 'NSE',
    symbol: params.symbol,
    lots: params.lots,
    lotSize: params.lotSize,
    buyPrice: params.buyPrice,
    sellPrice: params.sellPrice,
    buyValue,
    sellValue,
    grossPnl: charges.grossPnl,
    executedOrders: params.executedOrders ?? 2,
    autoCalculateCharges: true,
    brokerage: charges.brokerage,
    stt: charges.stt,
    exchangeCharges: charges.exchangeCharges,
    sebiCharges: charges.sebiCharges,
    ipftCharges: charges.ipftCharges,
    stampDuty: charges.stampDuty,
    gst: charges.gst,
    otherCharges: 0,
    notes: params.notes ?? '',
  };
}

export function createSampleTradeSplitState(): TradeSplitState {
  const sampleEntries: TradeEntry[] = [
    buildSampleTradeEntry({
      date: '2026-04-06',
      instrument: 'NIFTY_OPTIONS',
      symbol: 'NIFTY 24200 CE',
      lots: 10,
      lotSize: 75,
      buyPrice: 120,
      sellPrice: 195,
      notes: 'Sample F&O momentum call',
    }),
    buildSampleTradeEntry({
      date: '2026-04-15',
      instrument: 'BANKNIFTY_OPTIONS',
      symbol: 'BANKNIFTY 51800 PE',
      lots: 8,
      lotSize: 30,
      buyPrice: 280,
      sellPrice: 390,
      notes: 'Sample expiry breakout call',
    }),
    buildSampleTradeEntry({
      date: '2026-04-22',
      instrument: 'NIFTY_OPTIONS',
      symbol: 'NIFTY 24500 PE',
      lots: 8,
      lotSize: 75,
      buyPrice: 145,
      sellPrice: 112,
      notes: 'Sample stop-loss hit',
    }),
    buildSampleTradeEntry({
      date: '2026-05-08',
      instrument: 'FUTURES',
      symbol: 'NIFTY MAY FUT',
      lots: 4,
      lotSize: 75,
      buyPrice: 24300,
      sellPrice: 24190,
      notes: 'Sample negative month futures trade (demonstrates loss recovery)',
    }),
    buildSampleTradeEntry({
      date: '2026-06-10',
      instrument: 'NIFTY_OPTIONS',
      symbol: 'NIFTY 24800 CE',
      lots: 12,
      lotSize: 75,
      buyPrice: 110,
      sellPrice: 215,
      notes: 'Sample trend continuation trade',
    }),
    buildSampleTradeEntry({
      date: '2026-06-19',
      instrument: 'BANKNIFTY_OPTIONS',
      symbol: 'BANKNIFTY 52500 CE',
      lots: 10,
      lotSize: 30,
      buyPrice: 240,
      sellPrice: 365,
      notes: 'Sample BankNifty expiry trade',
    }),
  ];

  return {
    entries: sampleEntries,
    splitConfig: {
      preset: '70_30',
      traderPercent: 70,
      providerPercent: 30,
      providerName: 'Research Call Provider (Sample)',
      settlementMethod: 'cumulative_loss_recovery',
    },
    taxProfile: {
      financialYear: 'FY_2026_27',
      regime: 'new',
      ageBracket: 'below_60',
      annualSalaryIncome: 1200000,
      otherTaxableIncome: 50000,
      deductionsUnderChapterVIA: 0,
      eligibleBusinessExpenses: 0,
      advanceTaxAndTdsPaid: 0,
    },
    ratePresetId: 'POST_APR_2026',
    customRates: cloneRatesMap(ZERODHA_RATE_PRESETS.POST_APR_2026),
    settlementOverrides: {
      '2026-04': {
        monthKey: '2026-04',
        commissionPaid: true,
        paidDate: '2026-05-02',
        manualAdjustment: 0,
        notes: 'Settled after April closing',
      },
    },
    isSampleData: true,
  };
}

export function createEmptyTradeSplitState(): TradeSplitState {
  return {
    entries: [],
    splitConfig: {
      preset: '70_30',
      traderPercent: 70,
      providerPercent: 30,
      providerName: 'Call Provider',
      settlementMethod: 'cumulative_loss_recovery',
    },
    taxProfile: {
      financialYear: 'FY_2026_27',
      regime: 'new',
      ageBracket: 'below_60',
      annualSalaryIncome: 0,
      otherTaxableIncome: 0,
      deductionsUnderChapterVIA: 0,
      eligibleBusinessExpenses: 0,
      advanceTaxAndTdsPaid: 0,
    },
    ratePresetId: 'POST_APR_2026',
    customRates: cloneRatesMap(ZERODHA_RATE_PRESETS.POST_APR_2026),
    settlementOverrides: {},
    isSampleData: false,
  };
}

export function loadTradeSplitState(): TradeSplitState {
  try {
    const raw = localStorage.getItem(TRADESPLIT_STORAGE_KEY);
    if (!raw) return createSampleTradeSplitState();
    const parsed = JSON.parse(raw) as Partial<TradeSplitState>;
    const empty = createEmptyTradeSplitState();
    return {
      entries: Array.isArray(parsed.entries) ? parsed.entries : empty.entries,
      splitConfig: { ...empty.splitConfig, ...(parsed.splitConfig ?? {}) },
      taxProfile: { ...empty.taxProfile, ...(parsed.taxProfile ?? {}) },
      ratePresetId: parsed.ratePresetId ?? empty.ratePresetId,
      customRates: parsed.customRates
        ? { ...cloneRatesMap(ZERODHA_RATE_PRESETS.POST_APR_2026), ...parsed.customRates }
        : empty.customRates,
      settlementOverrides: parsed.settlementOverrides ?? {},
      isSampleData: Boolean(parsed.isSampleData),
    };
  } catch {
    return createSampleTradeSplitState();
  }
}

export function saveTradeSplitState(state: TradeSplitState): void {
  try {
    localStorage.setItem(TRADESPLIT_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}
