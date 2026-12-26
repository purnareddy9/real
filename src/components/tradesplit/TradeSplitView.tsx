import * as React from 'react';
import {
  AlertTriangle,
  Calculator,
  Calendar,
  CheckCircle2,
  Edit3,
  FileSpreadsheet,
  FileText,
  Landmark,
  Layers,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import type {
  AgeBracket,
  ExchangeName,
  FinancialYearId,
  SettlementMethod,
  SplitPreset,
  TaxRegimeType,
  TradeEntry,
  TradeInstrument,
  TradeSplitState,
  ZerodhaRatePresetId,
} from '@/types/tradeSplit';
import { createId } from '@/data/defaults';
import {
  calculateZerodhaCharges,
  cloneRatesMap,
  DEFAULT_LOT_SIZES,
  INSTRUMENT_LABELS,
  ZERODHA_RATE_PRESETS,
} from '@/engine/zerodhaCalculator';
import { TAX_RULE_PRESETS } from '@/engine/indianTaxEngine';
import {
  calculateTradeSplitSummary,
  entryTotalCharges,
  resolveEntryWithCharges,
  resolveNormalizedSplitPercents,
} from '@/engine/tradeSplitEngine';
import {
  createEmptyTradeSplitState,
  createSampleTradeSplitState,
  loadTradeSplitState,
  saveTradeSplitState,
} from '@/services/tradeSplitStorage';
import {
  exportTradeSplitToExcel,
  exportTradeSplitToPdf,
  type TradeSplitReportKind,
} from '@/services/tradeSplitExportService';
import { formatCurrency, formatNumber, roundCurrency } from '@/utils/formatters';
import { TradeSplitChartsPanel } from '@/components/tradesplit/TradeSplitChartsPanel';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NumericTextInput,
  Select,
} from '@/components/ui/primitives';

interface TradeSplitViewProps {
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
}

type TradeSplitSubTab = 'overview' | 'trades' | 'settlements' | 'tax';

export function TradeSplitView({ currency, numberingSystem }: TradeSplitViewProps) {
  const [state, setState] = React.useState<TradeSplitState>(() => loadTradeSplitState());
  const [subTab, setSubTab] = React.useState<TradeSplitSubTab>('overview');
  const [reportView, setReportView] = React.useState<'monthly' | 'daily' | 'weekly' | 'provider'>('monthly');

  // Quick Zerodha Charge Calculator / Trade Entry Form State
  const [editingTradeId, setEditingTradeId] = React.useState<string | null>(null);
  const [draftDate, setDraftDate] = React.useState(() => new Date().toISOString().slice(0, 10));
  const [draftInstrument, setDraftInstrument] = React.useState<TradeInstrument>('NIFTY_OPTIONS');
  const [draftExchange, setDraftExchange] = React.useState<ExchangeName>('NSE');
  const [draftSymbol, setDraftSymbol] = React.useState('NIFTY 24500 CE');
  const [draftLots, setDraftLots] = React.useState<number>(10);
  const [draftLotSize, setDraftLotSize] = React.useState<number>(DEFAULT_LOT_SIZES.NIFTY_OPTIONS);
  const [draftBuyPrice, setDraftBuyPrice] = React.useState<number>(120);
  const [draftSellPrice, setDraftSellPrice] = React.useState<number>(185);
  const [draftOrders, setDraftOrders] = React.useState<number>(2);
  const [draftAutoCharges, setDraftAutoCharges] = React.useState<boolean>(true);
  const [draftManualBrok, setDraftManualBrok] = React.useState<number>(40);
  const [draftManualStt, setDraftManualStt] = React.useState<number>(0);
  const [draftManualExch, setDraftManualExch] = React.useState<number>(0);
  const [draftManualGst, setDraftManualGst] = React.useState<number>(0);
  const [draftOtherExp, setDraftOtherExp] = React.useState<number>(0);
  const [draftNotes, setDraftNotes] = React.useState<string>('');
  const [showCustomRatesEditor, setShowCustomRatesEditor] = React.useState(false);

  React.useEffect(() => {
    saveTradeSplitState(state);
  }, [state]);

  const fmt = (v: number) => formatCurrency(v, currency, numberingSystem);
  const activeRatesMap =
    state.ratePresetId === 'CUSTOM'
      ? state.customRates
      : ZERODHA_RATE_PRESETS[state.ratePresetId];

  const summary = React.useMemo(
    () =>
      calculateTradeSplitSummary({
        entries: state.entries,
        splitConfig: state.splitConfig,
        taxProfile: state.taxProfile,
        ratesMap: activeRatesMap,
        ratePresetId: state.ratePresetId,
        settlementOverrides: state.settlementOverrides,
      }),
    [state, activeRatesMap]
  );

  const { traderPercent, providerPercent } = resolveNormalizedSplitPercents(state.splitConfig);

  // Live Zerodha Calculator calculation on draft fields
  const draftQty = Math.max(0, roundCurrency(draftLots * draftLotSize));
  const draftBuyVal = roundCurrency(draftQty * Math.max(0, draftBuyPrice));
  const draftSellVal = roundCurrency(draftQty * Math.max(0, draftSellPrice));
  const liveZerodha = React.useMemo(
    () =>
      calculateZerodhaCharges({
        instrument: draftInstrument,
        exchange: draftExchange,
        buyValue: draftBuyVal,
        sellValue: draftSellVal,
        executedOrders: draftOrders,
        otherCharges: draftOtherExp,
        rule: activeRatesMap[draftInstrument],
        ratePresetId: state.ratePresetId,
      }),
    [
      draftInstrument,
      draftExchange,
      draftBuyVal,
      draftSellVal,
      draftOrders,
      draftOtherExp,
      activeRatesMap,
      state.ratePresetId,
    ]
  );

  const handleInstrumentChange = (inst: TradeInstrument) => {
    setDraftInstrument(inst);
    setDraftLotSize(DEFAULT_LOT_SIZES[inst]);
    if (inst === 'BANKNIFTY_OPTIONS') setDraftSymbol('BANKNIFTY 52000 CE');
    else if (inst === 'NIFTY_OPTIONS') setDraftSymbol('NIFTY 24500 CE');
    else if (inst === 'FINNIFTY_OPTIONS') setDraftSymbol('FINNIFTY 23000 CE');
    else if (inst === 'FUTURES') setDraftSymbol('NIFTY FUT');
    else if (inst === 'EQUITY_INTRADAY' || inst === 'EQUITY_DELIVERY') setDraftSymbol('RELIANCE');
  };

  const handleSaveTradeEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const newEntry: TradeEntry = {
      id: editingTradeId ?? createId('trade'),
      date: draftDate,
      instrument: draftInstrument,
      exchange: draftExchange,
      symbol: draftSymbol.trim() || INSTRUMENT_LABELS[draftInstrument],
      lots: Math.max(0, draftLots),
      lotSize: Math.max(1, draftLotSize),
      buyPrice: Math.max(0, draftBuyPrice),
      sellPrice: Math.max(0, draftSellPrice),
      buyValue: draftBuyVal,
      sellValue: draftSellVal,
      grossPnl: roundCurrency(draftSellVal - draftBuyVal),
      executedOrders: Math.max(0, draftOrders),
      autoCalculateCharges: draftAutoCharges,
      brokerage: draftAutoCharges ? liveZerodha.brokerage : draftManualBrok,
      stt: draftAutoCharges ? liveZerodha.stt : draftManualStt,
      exchangeCharges: draftAutoCharges ? liveZerodha.exchangeCharges : draftManualExch,
      sebiCharges: draftAutoCharges ? liveZerodha.sebiCharges : 0,
      ipftCharges: draftAutoCharges ? liveZerodha.ipftCharges : 0,
      stampDuty: draftAutoCharges ? liveZerodha.stampDuty : 0,
      gst: draftAutoCharges ? liveZerodha.gst : draftManualGst,
      otherCharges: draftOtherExp,
      notes: draftNotes.trim(),
    };

    setState((prev) => {
      const exists = prev.entries.some((item) => item.id === newEntry.id);
      return {
        ...prev,
        isSampleData: false,
        entries: exists
          ? prev.entries.map((item) => (item.id === newEntry.id ? newEntry : item))
          : [...prev.entries, newEntry],
      };
    });
    setEditingTradeId(null);
    setDraftNotes('');
  };

  const handleStartEditTrade = (entry: TradeEntry) => {
    const resolved = resolveEntryWithCharges(entry, activeRatesMap, state.ratePresetId);
    setEditingTradeId(entry.id);
    setDraftDate(entry.date);
    setDraftInstrument(entry.instrument);
    setDraftExchange(entry.exchange);
    setDraftSymbol(entry.symbol);
    setDraftLots(entry.lots);
    setDraftLotSize(entry.lotSize);
    setDraftBuyPrice(entry.buyPrice);
    setDraftSellPrice(entry.sellPrice);
    setDraftOrders(entry.executedOrders);
    setDraftAutoCharges(entry.autoCalculateCharges);
    setDraftManualBrok(resolved.brokerage);
    setDraftManualStt(resolved.stt);
    setDraftManualExch(resolved.exchangeCharges);
    setDraftManualGst(resolved.gst);
    setDraftOtherExp(resolved.otherCharges);
    setDraftNotes(entry.notes);
    setSubTab('trades');
  };

  const handleDeleteTrade = (id: string) => {
    setState((prev) => ({
      ...prev,
      entries: prev.entries.filter((e) => e.id !== id),
    }));
    if (editingTradeId === id) setEditingTradeId(null);
  };

  const handleToggleMonthPaid = (monthKey: string) => {
    setState((prev) => {
      const existing = prev.settlementOverrides[monthKey] ?? {
        monthKey,
        commissionPaid: false,
        manualAdjustment: 0,
      };
      const nextPaid = !existing.commissionPaid;
      return {
        ...prev,
        settlementOverrides: {
          ...prev.settlementOverrides,
          [monthKey]: {
            ...existing,
            commissionPaid: nextPaid,
            paidDate: nextPaid ? new Date().toISOString().slice(0, 10) : undefined,
          },
        },
      };
    });
  };

  const handleMonthAdjustment = (monthKey: string, manualAdjustment: number) => {
    setState((prev) => {
      const existing = prev.settlementOverrides[monthKey] ?? {
        monthKey,
        commissionPaid: false,
        manualAdjustment: 0,
      };
      return {
        ...prev,
        settlementOverrides: {
          ...prev.settlementOverrides,
          [monthKey]: {
            ...existing,
            manualAdjustment,
          },
        },
      };
    });
  };

  const handleSelectSplitPreset = (preset: SplitPreset) => {
    const map: Record<Exclude<SplitPreset, 'custom'>, [number, number]> = {
      '70_30': [70, 30],
      '75_25': [75, 25],
      '80_20': [80, 20],
      '60_40': [60, 40],
      '50_50': [50, 50],
    };
    setState((prev) => ({
      ...prev,
      splitConfig: {
        ...prev.splitConfig,
        preset,
        traderPercent: preset === 'custom' ? prev.splitConfig.traderPercent : map[preset][0],
        providerPercent: preset === 'custom' ? prev.splitConfig.providerPercent : map[preset][1],
      },
    }));
  };

  const activeRuleSet = React.useMemo(
    () =>
      state.taxProfile.financialYear === 'CUSTOM' && state.taxProfile.customRuleSet
        ? state.taxProfile.customRuleSet
        : TAX_RULE_PRESETS[
            state.taxProfile.financialYear === 'CUSTOM'
              ? 'FY_2025_26'
              : state.taxProfile.financialYear
          ],
    [state.taxProfile]
  );

  const exportKind = (kind: TradeSplitReportKind) =>
    exportTradeSplitToPdf(kind, summary, state.splitConfig, currency, numberingSystem);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[var(--brand-navy)]">
              TradeSplit — F&amp;O Profit, Zerodha Charges, Tax &amp; Commission Split
            </h1>
            {state.isSampleData && <Badge variant="warning">Sample Trades Loaded</Badge>}
          </div>
          <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
            Gross P&amp;L − Zerodha Brokerage &amp; Statutory Charges − Estimated Incremental Income Tax = Distributable Profit ({traderPercent}:{providerPercent} Split)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => exportTradeSplitToExcel(summary, state.splitConfig, currency, numberingSystem)}
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Export All Excel
          </Button>
          <Button type="button" variant="outline" size="sm" onClick={() => exportKind('all')}>
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            Export Full PDF
          </Button>
          {state.entries.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setState(createEmptyTradeSplitState())}
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Trades
            </Button>
          )}
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => setState(createSampleTradeSplitState())}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Load Sample
          </Button>
        </div>
      </div>

      {/* Sub-navigation inside TradeSplit */}
      <nav aria-label="TradeSplit sections" className="flex flex-wrap gap-1.5 border-b border-[var(--border-subtle)] pb-2.5">
        {(
          [
            { id: 'overview', label: 'Overview & Split Dashboard', icon: TrendingUp },
            { id: 'trades', label: `Zerodha Calc & Trades (${state.entries.length})`, icon: Calculator },
            { id: 'settlements', label: `Monthly Settlement & Reports (${summary.monthlyRows.length})`, icon: Calendar },
            { id: 'tax', label: 'Income Tax & Rules Dashboard', icon: Landmark },
          ] as Array<{ id: TradeSplitSubTab; label: string; icon: React.ComponentType<{ className?: string }> }>
        ).map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-medium cursor-pointer transition-all ${
                active
                  ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                  : 'bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* ==================== 1. OVERVIEW & SPLIT DASHBOARD ==================== */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          {/* 7 Required Financial Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Card>
              <CardContent className="p-4">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  1. Gross Trading Profit
                </span>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    summary.grossTradingProfit >= 0
                      ? 'text-[var(--status-success)]'
                      : 'text-[var(--status-danger)]'
                  }`}
                >
                  {fmt(summary.grossTradingProfit)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Gains {fmt(summary.totalRealisedGains)} · Losses {fmt(summary.totalRealisedLosses)}
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  2. Brokerage &amp; Statutory Charges
                </span>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--status-warning)]">
                  −{fmt(summary.totalTradingExpenses)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Brok {fmt(summary.totalBrokerage)} · STT {fmt(summary.totalStt)} · GST{' '}
                  {fmt(summary.totalGst)}
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  3. Net Trading Profit (Before Tax)
                </span>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    summary.netTradingProfitBeforeTax >= 0
                      ? 'text-[var(--text-primary)]'
                      : 'text-[var(--status-danger)]'
                  }`}
                >
                  {fmt(summary.netTradingProfitBeforeTax)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Step 3 = Gross − Total Expenses
                </span>
              </CardContent>
            </Card>

            <Card className="border-blue-500/35 bg-blue-50/45 dark:bg-blue-950/20">
              <CardContent className="p-4">
                <span className="text-xs font-semibold text-[var(--brand-primary)]">
                  4. Est. Incremental Income Tax
                </span>
                <p className="mt-1 text-xl font-bold tabular-nums text-[var(--brand-primary)]">
                  −{fmt(summary.estimatedIncrementalIncomeTax)}
                </p>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  {summary.taxResult.financialYearLabel} ({summary.taxResult.regime.toUpperCase()}) · Eff.{' '}
                  {summary.taxResult.effectiveIncrementalTaxRatePercent}%
                </span>
              </CardContent>
            </Card>

            <Card className="border-emerald-500/35 bg-emerald-50/45 dark:bg-emerald-950/20">
              <CardContent className="p-4">
                <span className="text-xs font-semibold text-[var(--status-success)]">
                  5. Distributable Profit
                </span>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--status-success)]">
                  {fmt(summary.distributableProfit)}
                </p>
                <span className="text-[11px] text-[var(--text-secondary)]">
                  Net Profit − Est. Incremental Tax
                </span>
              </CardContent>
            </Card>

            <Card className="border-emerald-600/35">
              <CardContent className="p-4">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  6. Trader&apos;s {traderPercent}% Share
                </span>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[var(--status-success)]">
                  {fmt(summary.traderShare)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Account retains {fmt(summary.traderRetainedBeforeTaxReserve)} (incl. tax reserve)
                </span>
              </CardContent>
            </Card>

            <Card className="border-indigo-500/35">
              <CardContent className="p-4">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  7. {state.splitConfig.providerName || 'Provider'}&apos;s {providerPercent}% Share
                </span>
                <p className="mt-1 text-2xl font-bold tabular-nums text-indigo-700 dark:text-indigo-300">
                  {fmt(summary.providerShare)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  Paid: {fmt(summary.totalCommissionPaid)} · Unpaid: {fmt(summary.totalCommissionUnpaid)}
                </span>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="p-4">
                <span className="text-xs font-medium text-[var(--text-secondary)]">
                  Carry-Forward Deficit Balance
                </span>
                <p
                  className={`mt-1 text-xl font-bold tabular-nums ${
                    summary.carryForwardDeficitEnding > 0
                      ? 'text-[var(--status-danger)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {fmt(summary.carryForwardDeficitEnding)}
                </p>
                <span className="text-[11px] text-[var(--text-muted)]">
                  {state.splitConfig.settlementMethod === 'cumulative_loss_recovery'
                    ? 'Recovered before future payouts'
                    : 'Monthly standalone settlement'}
                </span>
              </CardContent>
            </Card>
          </div>

          {/* Commission Ratio & Settlement Agreement Controls */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm flex items-center gap-2">
                <Users className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                Commission Distribution &amp; Settlement Agreement
              </CardTitle>
              <CardDescription className="text-xs">
                Only net profit after all Zerodha expenses and incremental tax provision is split. Losses are never distributed as profits.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
              <div className="md:col-span-4 space-y-1">
                <Label className="text-xs">Commission Split Ratio</Label>
                <div className="flex flex-wrap gap-1.5">
                  {(
                    [
                      ['70_30', '70 : 30'],
                      ['75_25', '75 : 25'],
                      ['80_20', '80 : 20'],
                      ['60_40', '60 : 40'],
                      ['50_50', '50 : 50 (Equal)'],
                      ['custom', 'Custom'],
                    ] as Array<[SplitPreset, string]>
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => handleSelectSplitPreset(key)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors ${
                        state.splitConfig.preset === key
                          ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white shadow-xs'
                          : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {state.splitConfig.preset === 'custom' && (
                <div className="md:col-span-2 space-y-1">
                  <Label htmlFor="ts-custom-trader-pct" className="text-xs">
                    Trader % (Provider {providerPercent}%)
                  </Label>
                  <NumericTextInput
                    id="ts-custom-trader-pct"
                    max={100}
                    className="min-h-9"
                    value={state.splitConfig.traderPercent}
                    onValueChange={(val) =>
                      setState((prev) => ({
                        ...prev,
                        splitConfig: {
                          ...prev.splitConfig,
                          traderPercent: val,
                          providerPercent: roundCurrency(100 - Math.min(100, Math.max(0, val))),
                        },
                      }))
                    }
                  />
                </div>
              )}

              <div className="md:col-span-3 space-y-1">
                <Label htmlFor="ts-provider-name" className="text-xs">
                  Call Provider / Research Entity
                </Label>
                <Input
                  id="ts-provider-name"
                  className="min-h-9"
                  value={state.splitConfig.providerName}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      splitConfig: { ...prev.splitConfig, providerName: e.target.value },
                    }))
                  }
                />
              </div>

              <div className="md:col-span-3 space-y-1">
                <Label htmlFor="ts-settlement-method" className="text-xs">
                  Settlement Method
                </Label>
                <Select
                  id="ts-settlement-method"
                  className="min-h-9"
                  value={state.splitConfig.settlementMethod}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      splitConfig: {
                        ...prev.splitConfig,
                        settlementMethod: e.target.value as SettlementMethod,
                      },
                    }))
                  }
                >
                  <option value="cumulative_loss_recovery">
                    Cumulative (Recover Previous Losses First)
                  </option>
                  <option value="monthly">Monthly Standalone Settlement</option>
                </Select>
              </div>

              {/* Quick Tax Calculation Mode on Overview */}
              <div className="md:col-span-12 border-t border-[var(--border-subtle)] pt-3 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                <div className="sm:col-span-4 space-y-1">
                  <Label htmlFor="ov-tax-mode" className="text-xs">
                    Tax Deduction Method (Before Splitting)
                  </Label>
                  <Select
                    id="ov-tax-mode"
                    className="min-h-9 text-xs"
                    value={state.taxProfile.taxCalculationMode ?? 'fy_slab'}
                    onChange={(e) =>
                      setState((prev) => ({
                        ...prev,
                        taxProfile: {
                          ...prev.taxProfile,
                          taxCalculationMode: e.target.value as 'fy_slab' | 'direct_rate',
                          directTaxRatePercent: prev.taxProfile.directTaxRatePercent ?? 31.2,
                        },
                      }))
                    }
                  >
                    <option value="fy_slab">
                      FY Income Tax Slabs (Salary + Other + F&amp;O)
                    </option>
                    <option value="direct_rate">
                      Direct Marginal Slab / Capital Gains Rate (%)
                    </option>
                  </Select>
                </div>
                {state.taxProfile.taxCalculationMode === 'direct_rate' ? (
                  <>
                    <div className="sm:col-span-3 space-y-1">
                      <Label htmlFor="ov-direct-tax-pct" className="text-xs">
                        Direct Tax Rate (%)
                      </Label>
                      <NumericTextInput
                        id="ov-direct-tax-pct"
                        max={100}
                        className="min-h-9"
                        value={state.taxProfile.directTaxRatePercent ?? 31.2}
                        onValueChange={(val) =>
                          setState((prev) => ({
                            ...prev,
                            taxProfile: { ...prev.taxProfile, directTaxRatePercent: val },
                          }))
                        }
                      />
                    </div>
                    <div className="sm:col-span-5 flex flex-wrap gap-1.5 pb-0.5">
                      {(
                        [
                          [31.2, '31.2% (30% Slab + Cess)'],
                          [20.8, '20.8% (20% STCG + Cess)'],
                          [15.6, '15.6% (15% + Cess)'],
                        ] as const
                      ).map(([rate, lbl]) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() =>
                            setState((prev) => ({
                              ...prev,
                              taxProfile: {
                                ...prev.taxProfile,
                                taxCalculationMode: 'direct_rate',
                                directTaxRatePercent: rate,
                              },
                            }))
                          }
                          className={`rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                            state.taxProfile.directTaxRatePercent === rate
                              ? 'border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)] dark:bg-blue-950/40'
                              : 'border-[var(--border-subtle)] text-[var(--text-secondary)]'
                          }`}
                        >
                          {lbl}
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="sm:col-span-8 text-xs text-[var(--text-secondary)] pb-2">
                    Using <strong>{summary.taxResult.financialYearLabel}</strong> ({summary.taxResult.regime.toUpperCase()}) with Salary{' '}
                    <strong>{fmt(state.taxProfile.annualSalaryIncome)}</strong> → Incremental Rate{' '}
                    <strong>{summary.taxResult.effectiveIncrementalTaxRatePercent}%</strong>.{' '}
                    <button
                      type="button"
                      onClick={() => setSubTab('tax')}
                      className="text-[var(--brand-primary)] font-medium hover:underline cursor-pointer"
                    >
                      Edit Salary &amp; Slabs →
                    </button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Post-Tax Protection Check */}
          {summary.netTradingProfitBeforeTax > 0 && summary.estimatedIncrementalIncomeTax > 0 && (() => {
            const preTaxProvider = roundCurrency(summary.netTradingProfitBeforeTax * (providerPercent / 100));
            const preTaxTraderAfterPayingTaxAlone = roundCurrency(
              summary.netTradingProfitBeforeTax - preTaxProvider - summary.estimatedIncrementalIncomeTax
            );
            const savedByDeductingTaxFirst = roundCurrency(
              summary.traderShare - preTaxTraderAfterPayingTaxAlone
            );
            return (
              <Card className="border-emerald-500/30 bg-emerald-50/35 dark:bg-emerald-950/15">
                <CardContent className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                  <div>
                    <span className="font-semibold text-[var(--status-danger)] block">
                      If Split BEFORE Tax (Risk to Trader)
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      Paying {providerPercent}% ({fmt(preTaxProvider)}) before tax leaves you only{' '}
                      <strong>{fmt(preTaxTraderAfterPayingTaxAlone)}</strong> after bearing {fmt(summary.estimatedIncrementalIncomeTax)} tax alone.
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--status-success)] block">
                      Our Post-Tax {traderPercent}:{providerPercent} Split
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      Reserving {fmt(summary.estimatedIncrementalIncomeTax)} tax first gives you{' '}
                      <strong>{fmt(summary.traderShare)}</strong> net and provider{' '}
                      <strong>{fmt(summary.providerShare)}</strong>.
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold text-[var(--brand-primary)] block">
                      Tax Burden Protected
                    </span>
                    <span className="text-[var(--text-secondary)]">
                      Deducting tax before payout prevents you from overpaying{' '}
                      <strong className="text-[var(--status-success)]">{fmt(savedByDeductingTaxFirst)}</strong> out of your pocket.
                    </span>
                  </div>
                </CardContent>
              </Card>
            );
          })()}

          {/* Transparency Flow Banner */}
          <Card>
            <CardContent className="p-4 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <p className="font-semibold text-[var(--text-primary)] mb-1">
                  Exact 6-Step Calculation Formula
                </p>
                <ul className="space-y-1 text-[var(--text-secondary)]">
                  <li>1. Gross Trading P&amp;L: <strong className="text-[var(--text-primary)]">{fmt(summary.grossTradingProfit)}</strong></li>
                  <li>2. Less Zerodha Expenses: <strong className="text-[var(--status-warning)]">−{fmt(summary.totalTradingExpenses)}</strong></li>
                  <li>3. Net Business Profit: <strong className="text-[var(--text-primary)]">{fmt(summary.netTradingProfitBeforeTax)}</strong></li>
                  <li>4. Less Incremental Tax Provision: <strong className="text-[var(--brand-primary)]">−{fmt(summary.estimatedIncrementalIncomeTax)}</strong></li>
                  <li>5. Distributable Profit: <strong className="text-[var(--status-success)]">{fmt(summary.distributableProfit)}</strong></li>
                  <li>6. Split {traderPercent}:{providerPercent} → <strong>{fmt(summary.traderShare)}</strong> / <strong>{fmt(summary.providerShare)}</strong></li>
                </ul>
              </div>
              <div>
                <p className="font-semibold text-[var(--text-primary)] mb-1">
                  Detailed Zerodha Expenses Breakdown
                </p>
                <ul className="space-y-1 text-[var(--text-secondary)]">
                  <li>Brokerage: <strong>{fmt(summary.totalBrokerage)}</strong></li>
                  <li>STT / CTT: <strong>{fmt(summary.totalStt)}</strong></li>
                  <li>Exchange Txn Charges: <strong>{fmt(summary.totalExchangeCharges)}</strong></li>
                  <li>SEBI + IPFT Charges: <strong>{fmt(summary.totalSebiCharges + summary.totalIpftCharges)}</strong></li>
                  <li>Stamp Duty + Other: <strong>{fmt(summary.totalStampDuty + summary.totalOtherCharges)}</strong></li>
                  <li>GST (18% on Services): <strong>{fmt(summary.totalGst)}</strong></li>
                </ul>
              </div>
              <div>
                <p className="font-semibold text-[var(--text-primary)] mb-1">
                  Account Cash &amp; Tax Custody Summary
                </p>
                <ul className="space-y-1 text-[var(--text-secondary)]">
                  <li>Retained by Trader (Net): <strong className="text-[var(--status-success)]">{fmt(summary.traderShare)}</strong></li>
                  <li>Reserved in Account for Income Tax: <strong className="text-[var(--brand-primary)]">{fmt(summary.estimatedIncrementalIncomeTax)}</strong></li>
                  <li>Total Expenses Paid to Broker/Govt: <strong>{fmt(summary.totalTradingExpenses)}</strong></li>
                  <li>Payable to Provider ({providerPercent}%): <strong className="text-indigo-700 dark:text-indigo-300">{fmt(summary.providerShare)}</strong></li>
                  <li>Unpaid Provider Balance: <strong className="text-[var(--status-warning)]">{fmt(summary.totalCommissionUnpaid)}</strong></li>
                </ul>
              </div>
            </CardContent>
          </Card>

          <TradeSplitChartsPanel
            summary={summary}
            splitConfig={state.splitConfig}
            currency={currency}
            numberingSystem={numberingSystem}
          />
        </div>
      )}

      {/* ==================== 2. ZERODHA CALCULATOR & TRADE ENTRIES ==================== */}
      {subTab === 'trades' && (
        <div className="space-y-5">
          {/* Interactive Zerodha Brokerage & Trade Entry Form */}
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    {editingTradeId
                      ? 'Edit Trade Entry'
                      : 'Zerodha Brokerage Calculator & Add Trade Entry'}
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Calculates Zerodha Brokerage, STT, NSE/BSE Exchange Txn, SEBI, IPFT, Stamp Duty &amp; 18% GST automatically — then save directly to your trade log.
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Label htmlFor="zerodha-preset" className="text-xs">
                    Charge Rules:
                  </Label>
                  <Select
                    id="zerodha-preset"
                    className="min-h-8 py-1 text-xs"
                    value={state.ratePresetId}
                    onChange={(e) => {
                      const nextPreset = e.target.value as ZerodhaRatePresetId;
                      setState((prev) => ({
                        ...prev,
                        ratePresetId: nextPreset,
                        customRates:
                          nextPreset === 'CUSTOM'
                            ? prev.customRates
                            : cloneRatesMap(ZERODHA_RATE_PRESETS[nextPreset]),
                      }));
                    }}
                  >
                    <option value="POST_APR_2026">Zerodha Post-Apr 2026 STT (0.15% Opt / 0.05% Fut)</option>
                    <option value="PRE_APR_2026">Zerodha Pre-Apr 2026 STT (0.10% Opt / 0.02% Fut)</option>
                    <option value="CUSTOM">Custom Editable Segment Rates</option>
                  </Select>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setShowCustomRatesEditor((v) => !v)}
                  >
                    {showCustomRatesEditor ? 'Hide Rates' : 'Edit Rates'}
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {showCustomRatesEditor && (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold">
                      Configurable Zerodha Charge Rates for {INSTRUMENT_LABELS[draftInstrument]}
                    </span>
                    <Badge variant="neutral">Changes switch rules to Custom</Badge>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
                    {(
                      [
                        ['brokerageFlatPerOrder', 'Brok / Order (₹)'],
                        ['sttPercent', 'STT (%)'],
                        ['exchangeTxnPercent', 'Exch Txn (%)'],
                        ['sebiPercent', 'SEBI (%)'],
                        ['ipftPercent', 'IPFT (%)'],
                        ['stampDutyBuyPercent', 'Stamp Buy (%)'],
                        ['gstPercentOnServices', 'GST (%)'],
                      ] as const
                    ).map(([fieldKey, label]) => (
                      <div key={fieldKey} className="space-y-1">
                        <Label className="text-[11px]">{label}</Label>
                        <NumericTextInput
                          className="min-h-8 text-xs"
                          value={activeRatesMap[draftInstrument][fieldKey]}
                          onValueChange={(val) =>
                            setState((prev) => {
                              const base = cloneRatesMap(activeRatesMap);
                              base[draftInstrument] = {
                                ...base[draftInstrument],
                                [fieldKey]: val,
                              };
                              return {
                                ...prev,
                                ratePresetId: 'CUSTOM',
                                customRates: base,
                              };
                            })
                          }
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <form onSubmit={handleSaveTradeEntry} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="tr-date" className="text-xs">Trading Date</Label>
                    <Input
                      id="tr-date"
                      type="date"
                      value={draftDate}
                      onChange={(e) => setDraftDate(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tr-inst" className="text-xs">Instrument</Label>
                    <Select
                      id="tr-inst"
                      value={draftInstrument}
                      onChange={(e) => handleInstrumentChange(e.target.value as TradeInstrument)}
                    >
                      {Object.entries(INSTRUMENT_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tr-exch" className="text-xs">Exchange</Label>
                    <Select
                      id="tr-exch"
                      value={draftExchange}
                      onChange={(e) => setDraftExchange(e.target.value as ExchangeName)}
                    >
                      <option value="NSE">NSE</option>
                      <option value="BSE">BSE</option>
                    </Select>
                  </div>
                  <div className="space-y-1 lg:col-span-2">
                    <Label htmlFor="tr-sym" className="text-xs">Index / Stock / Contract Name</Label>
                    <Input
                      id="tr-sym"
                      placeholder="e.g. NIFTY 24500 CE"
                      value={draftSymbol}
                      onChange={(e) => setDraftSymbol(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="tr-lots" className="text-xs">Lots / Trades</Label>
                    <NumericTextInput
                      id="tr-lots"
                      value={draftLots}
                      onValueChange={setDraftLots}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tr-lotsize" className="text-xs">Lot Size (Qty/Lot)</Label>
                    <NumericTextInput
                      id="tr-lotsize"
                      integer
                      value={draftLotSize}
                      onValueChange={setDraftLotSize}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tr-buy" className="text-xs">Buy Price ({currency})</Label>
                    <NumericTextInput
                      id="tr-buy"
                      value={draftBuyPrice}
                      onValueChange={setDraftBuyPrice}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tr-sell" className="text-xs">Sell Price ({currency})</Label>
                    <NumericTextInput
                      id="tr-sell"
                      value={draftSellPrice}
                      onValueChange={setDraftSellPrice}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="tr-orders" className="text-xs">Executed Orders</Label>
                    <NumericTextInput
                      id="tr-orders"
                      integer
                      value={draftOrders}
                      onValueChange={setDraftOrders}
                    />
                  </div>
                </div>

                {/* Live Zerodha Charge Preview Strip */}
                <div className="rounded-lg border border-blue-500/25 bg-blue-50/45 dark:bg-blue-950/20 p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-3">
                      <span>
                        Qty: <strong>{formatNumber(draftQty, numberingSystem)}</strong>
                      </span>
                      <span>
                        Buy Value: <strong>{fmt(draftBuyVal)}</strong>
                      </span>
                      <span>
                        Sell Value: <strong>{fmt(draftSellVal)}</strong>
                      </span>
                      <span>
                        Turnover: <strong>{fmt(liveZerodha.turnover)}</strong>
                      </span>
                    </div>
                    <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                      <input
                        type="checkbox"
                        checked={draftAutoCharges}
                        onChange={(e) => setDraftAutoCharges(e.target.checked)}
                      />
                      <span>Auto-Calculate Zerodha Charges</span>
                    </label>
                  </div>

                  {draftAutoCharges ? (
                    <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-[11px] pt-1">
                      <div>
                        <span className="text-[var(--text-secondary)] block">Brokerage</span>
                        <strong className="tabular-nums">{fmt(liveZerodha.brokerage)}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">STT / CTT</span>
                        <strong className="tabular-nums">{fmt(liveZerodha.stt)}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">Exchange Txn</span>
                        <strong className="tabular-nums">{fmt(liveZerodha.exchangeCharges)}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">SEBI + IPFT</span>
                        <strong className="tabular-nums">
                          {fmt(liveZerodha.sebiCharges + liveZerodha.ipftCharges)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">Stamp Duty</span>
                        <strong className="tabular-nums">{fmt(liveZerodha.stampDuty)}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">GST (18%)</span>
                        <strong className="tabular-nums">{fmt(liveZerodha.gst)}</strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">Total Charges</span>
                        <strong className="tabular-nums text-[var(--status-warning)]">
                          {fmt(liveZerodha.totalCharges)}
                        </strong>
                      </div>
                      <div>
                        <span className="text-[var(--text-secondary)] block">Net P&amp;L (Pre-Tax)</span>
                        <strong
                          className={`tabular-nums ${
                            liveZerodha.netBeforeIncomeTax >= 0
                              ? 'text-[var(--status-success)]'
                              : 'text-[var(--status-danger)]'
                          }`}
                        >
                          {fmt(liveZerodha.netBeforeIncomeTax)}
                        </strong>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
                      <div className="space-y-1">
                        <Label className="text-[11px]">Brokerage</Label>
                        <NumericTextInput
                          className="min-h-8 text-xs"
                          value={draftManualBrok}
                          onValueChange={setDraftManualBrok}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">STT</Label>
                        <NumericTextInput
                          className="min-h-8 text-xs"
                          value={draftManualStt}
                          onValueChange={setDraftManualStt}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">Exchange</Label>
                        <NumericTextInput
                          className="min-h-8 text-xs"
                          value={draftManualExch}
                          onValueChange={setDraftManualExch}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">GST</Label>
                        <NumericTextInput
                          className="min-h-8 text-xs"
                          value={draftManualGst}
                          onValueChange={setDraftManualGst}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[11px]">Other Charges</Label>
                        <NumericTextInput
                          className="min-h-8 text-xs"
                          value={draftOtherExp}
                          onValueChange={setDraftOtherExp}
                        />
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-3 space-y-1">
                    <Label htmlFor="tr-other" className="text-xs">Other Expenses ({currency})</Label>
                    <NumericTextInput
                      id="tr-other"
                      value={draftOtherExp}
                      onValueChange={setDraftOtherExp}
                    />
                  </div>
                  <div className="sm:col-span-6 space-y-1">
                    <Label htmlFor="tr-notes" className="text-xs">Trade Notes (Optional)</Label>
                    <Input
                      id="tr-notes"
                      placeholder="Call setup, stop-loss note, or slip"
                      value={draftNotes}
                      onChange={(e) => setDraftNotes(e.target.value)}
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-center justify-end gap-2">
                    {editingTradeId && (
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setEditingTradeId(null)}
                      >
                        Cancel
                      </Button>
                    )}
                    <Button type="submit">
                      {editingTradeId ? <Save className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
                      {editingTradeId ? 'Update Trade' : 'Add Trade'}
                    </Button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Trade Log Table */}
          <Card className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">Recorded Trades ({state.entries.length})</CardTitle>
              <CardDescription className="text-xs">
                Supports multiple trades per day. Tax is aggregated across the financial year—never applied flatly per trade.
              </CardDescription>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[980px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--surface-elevated)] border-y border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="px-3 py-2 font-semibold">Date</th>
                    <th className="px-3 py-2 font-semibold">Symbol / Instrument</th>
                    <th className="px-3 py-2 font-semibold text-right">Qty</th>
                    <th className="px-3 py-2 font-semibold text-right">Buy Val</th>
                    <th className="px-3 py-2 font-semibold text-right">Sell Val</th>
                    <th className="px-3 py-2 font-semibold text-right">Gross P&amp;L</th>
                    <th className="px-3 py-2 font-semibold text-right">Brok + Statutory</th>
                    <th className="px-3 py-2 font-semibold text-right">Net (Pre-Tax)</th>
                    <th className="px-3 py-2 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {state.entries.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-[var(--text-muted)]">
                        No trades recorded yet. Use the Zerodha calculator form above to log your first trade.
                      </td>
                    </tr>
                  ) : (
                    state.entries.map((raw) => {
                      const e = resolveEntryWithCharges(raw, activeRatesMap, state.ratePresetId);
                      const totCharges = entryTotalCharges(e);
                      const net = roundCurrency(e.grossPnl - totCharges);
                      return (
                        <tr key={e.id} className="hover:bg-[var(--surface-elevated)]/60">
                          <td className="px-3 py-2 whitespace-nowrap tabular-nums">{e.date}</td>
                          <td className="px-3 py-2">
                            <span className="font-semibold text-[var(--text-primary)]">{e.symbol}</span>
                            <span className="block text-[11px] text-[var(--text-muted)]">
                              {INSTRUMENT_LABELS[e.instrument]} ({e.exchange})
                            </span>
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">
                            {formatNumber(e.lots * e.lotSize, numberingSystem)}
                          </td>
                          <td className="px-3 py-2 text-right tabular-nums">{fmt(e.buyValue)}</td>
                          <td className="px-3 py-2 text-right tabular-nums">{fmt(e.sellValue)}</td>
                          <td
                            className={`px-3 py-2 text-right tabular-nums font-semibold ${
                              e.grossPnl >= 0
                                ? 'text-[var(--status-success)]'
                                : 'text-[var(--status-danger)]'
                            }`}
                          >
                            {fmt(e.grossPnl)}
                          </td>
                          <td
                            className="px-3 py-2 text-right tabular-nums text-[var(--status-warning)]"
                            title={`Brok ${e.brokerage}, STT ${e.stt}, Exch ${e.exchangeCharges}, GST ${e.gst}`}
                          >
                            {fmt(totCharges)}
                          </td>
                          <td
                            className={`px-3 py-2 text-right tabular-nums font-bold ${
                              net >= 0 ? 'text-[var(--text-primary)]' : 'text-[var(--status-danger)]'
                            }`}
                          >
                            {fmt(net)}
                          </td>
                          <td className="px-3 py-2 text-right whitespace-nowrap">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7"
                              onClick={() => handleStartEditTrade(e)}
                              aria-label={`Edit trade ${e.symbol}`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 text-[var(--status-danger)]"
                              onClick={() => handleDeleteTrade(e.id)}
                              aria-label={`Delete trade ${e.symbol}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* ==================== 3. MONTHLY SETTLEMENT & REPORTS ==================== */}
      {subTab === 'settlements' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  ['monthly', 'Monthly Settlement'],
                  ['daily', 'Daily Trading Report'],
                  ['weekly', 'Weekly Profit Report'],
                  ['provider', 'Provider Statement'],
                ] as const
              ).map(([key, lbl]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setReportView(key)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    reportView === key
                      ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                  }`}
                >
                  {lbl}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap gap-1.5">
              <Button type="button" variant="outline" size="sm" onClick={() => exportKind(reportView)}>
                <FileText className="h-3.5 w-3.5" />
                Export {reportView.charAt(0).toUpperCase() + reportView.slice(1)} PDF
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => exportTradeSplitToExcel(summary, state.splitConfig, currency, numberingSystem)}
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                Export Excel (.xlsx)
              </Button>
            </div>
          </div>

          {reportView === 'monthly' && (
            <Card className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[var(--brand-primary)]" />
                  Monthly Settlement Statement ({state.splitConfig.settlementMethod === 'cumulative_loss_recovery' ? 'Cumulative Loss Recovery' : 'Monthly Standalone'})
                </CardTitle>
                <CardDescription className="text-xs">
                  Losses carry forward without commission payouts when Cumulative Loss Recovery is active. Mark settled months Paid/Unpaid.
                </CardDescription>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1180px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-elevated)] border-y border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      <th className="px-3 py-2 font-semibold">Month</th>
                      <th className="px-3 py-2 font-semibold text-right">Gains</th>
                      <th className="px-3 py-2 font-semibold text-right">Losses</th>
                      <th className="px-3 py-2 font-semibold text-right">Expenses</th>
                      <th className="px-3 py-2 font-semibold text-right">Net (Pre-Tax)</th>
                      <th className="px-3 py-2 font-semibold text-right">Prev Deficit</th>
                      <th className="px-3 py-2 font-semibold text-right">Adj. (+/-)</th>
                      <th className="px-3 py-2 font-semibold text-right">Est. Tax</th>
                      <th className="px-3 py-2 font-semibold text-right">Distributable</th>
                      <th className="px-3 py-2 font-semibold text-right">Trader ({traderPercent}%)</th>
                      <th className="px-3 py-2 font-semibold text-right">Provider ({providerPercent}%)</th>
                      <th className="px-3 py-2 font-semibold text-right">Settlement</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {summary.monthlyRows.map((m) => (
                      <tr key={m.monthKey}>
                        <td className="px-3 py-2 font-semibold whitespace-nowrap">
                          {m.monthLabel}
                          <span className="block text-[10px] font-normal text-[var(--text-muted)]">
                            {m.tradeCount} trades
                          </span>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--status-success)]">
                          {fmt(m.totalRealisedProfit)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--status-danger)]">
                          {fmt(m.totalRealisedLosses)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--status-warning)]">
                          {fmt(m.totalExpenses)}
                        </td>
                        <td
                          className={`px-3 py-2 text-right tabular-nums font-semibold ${
                            m.netTradingResultBeforeTax >= 0
                              ? 'text-[var(--text-primary)]'
                              : 'text-[var(--status-danger)]'
                          }`}
                        >
                          {fmt(m.netTradingResultBeforeTax)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--status-danger)]">
                          {m.previousLossCarriedIn > 0 ? `−${fmt(m.previousLossCarriedIn)}` : '₹0'}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <NumericTextInput
                            className="w-24 min-h-7 py-0.5 px-2 text-xs text-right"
                            allowNegative
                            value={m.manualAdjustment}
                            onValueChange={(val) => handleMonthAdjustment(m.monthKey, val)}
                          />
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--brand-primary)]">
                          {fmt(m.estimatedIncrementalTaxProvision)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums font-bold text-[var(--status-success)]">
                          {fmt(m.distributableProfit)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(m.traderShare)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold text-indigo-700 dark:text-indigo-300">
                          {fmt(m.providerShare)}
                        </td>
                        <td className="px-3 py-2 text-right whitespace-nowrap">
                          {m.providerShare <= 0 ? (
                            <Badge variant="neutral">Loss / Zero Split</Badge>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleToggleMonthPaid(m.monthKey)}
                              className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium cursor-pointer ${
                                m.commissionPaid
                                  ? 'border-emerald-500/40 bg-[var(--status-success-bg)] text-[var(--status-success)]'
                                  : 'border-amber-500/40 bg-[var(--status-warning-bg)] text-[var(--status-warning)]'
                              }`}
                            >
                              {m.commissionPaid ? (
                                <>
                                  <CheckCircle2 className="h-3 w-3" /> Paid
                                </>
                              ) : (
                                'Mark Paid'
                              )}
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {reportView === 'daily' && (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-elevated)] border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      <th className="px-3 py-2 font-semibold">Date</th>
                      <th className="px-3 py-2 font-semibold">Trades &amp; Symbols</th>
                      <th className="px-3 py-2 font-semibold text-right">Gross P&amp;L</th>
                      <th className="px-3 py-2 font-semibold text-right">Charges</th>
                      <th className="px-3 py-2 font-semibold text-right">Net Before Tax</th>
                      <th className="px-3 py-2 font-semibold text-right">Est. Tax Prop.</th>
                      <th className="px-3 py-2 font-semibold text-right">Distributable</th>
                      <th className="px-3 py-2 font-semibold text-right">Trader / Provider</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {summary.dailyRows.map((d) => (
                      <tr key={d.date}>
                        <td className="px-3 py-2 font-medium tabular-nums">{d.date}</td>
                        <td className="px-3 py-2">{d.tradeCount} ({d.instruments})</td>
                        <td className={`px-3 py-2 text-right tabular-nums ${d.grossPnl >= 0 ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}`}>
                          {fmt(d.grossPnl)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(d.totalCharges)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold">{fmt(d.netBeforeTax)}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--brand-primary)]">{fmt(d.estimatedTaxProvision)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-bold">{fmt(d.distributableProfit)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(d.traderShare)} / {fmt(d.providerShare)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {reportView === 'weekly' && (
            <Card className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-elevated)] border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      <th className="px-3 py-2 font-semibold">Week</th>
                      <th className="px-3 py-2 font-semibold text-right">Trades</th>
                      <th className="px-3 py-2 font-semibold text-right">Gross P&amp;L</th>
                      <th className="px-3 py-2 font-semibold text-right">Charges</th>
                      <th className="px-3 py-2 font-semibold text-right">Net Before Tax</th>
                      <th className="px-3 py-2 font-semibold text-right">Est. Tax Prop.</th>
                      <th className="px-3 py-2 font-semibold text-right">Distributable</th>
                      <th className="px-3 py-2 font-semibold text-right">Trader / Provider</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {summary.weeklyRows.map((w) => (
                      <tr key={w.weekKey}>
                        <td className="px-3 py-2 font-medium">{w.weekRangeLabel}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{w.tradeCount}</td>
                        <td className={`px-3 py-2 text-right tabular-nums ${w.grossPnl >= 0 ? 'text-[var(--status-success)]' : 'text-[var(--status-danger)]'}`}>{fmt(w.grossPnl)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(w.totalCharges)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold">{fmt(w.netBeforeTax)}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--brand-primary)]">{fmt(w.estimatedTaxProvision)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-bold">{fmt(w.distributableProfit)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(w.traderShare)} / {fmt(w.providerShare)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {reportView === 'provider' && (
            <Card className="overflow-hidden">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">
                  Provider Commission Statement — {state.splitConfig.providerName || 'Call Provider'} ({providerPercent}%)
                </CardTitle>
              </CardHeader>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-[var(--surface-elevated)] border-y border-[var(--border-subtle)] text-[var(--text-secondary)]">
                      <th className="px-3 py-2 font-semibold">Month</th>
                      <th className="px-3 py-2 font-semibold text-right">Net Trading (Pre-Tax)</th>
                      <th className="px-3 py-2 font-semibold text-right">Tax Provision Reserved</th>
                      <th className="px-3 py-2 font-semibold text-right">Distributable Profit</th>
                      <th className="px-3 py-2 font-semibold text-right">Commission Payable ({providerPercent}%)</th>
                      <th className="px-3 py-2 font-semibold text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {summary.monthlyRows.map((m) => (
                      <tr key={m.monthKey}>
                        <td className="px-3 py-2 font-medium">{m.monthLabel}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(m.netTradingResultBeforeTax)}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--brand-primary)]">{fmt(m.estimatedIncrementalTaxProvision)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{fmt(m.distributableProfit)}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-bold text-indigo-700 dark:text-indigo-300">{fmt(m.providerShare)}</td>
                        <td className="px-3 py-2 text-right">
                          {m.providerShare <= 0 ? (
                            <Badge variant="neutral">Nil</Badge>
                          ) : m.commissionPaid ? (
                            <Badge variant="success">Paid {m.paidDate || ''}</Badge>
                          ) : (
                            <Badge variant="warning">Unpaid</Badge>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ==================== 4. TAX MANAGEMENT DASHBOARD ==================== */}
      {subTab === 'tax' && (
        <div className="space-y-5">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-base">
                    Indian Income Tax Management (Incremental F&amp;O Provision)
                  </CardTitle>
                  <CardDescription className="text-xs">
                    F&amp;O profits are taxed as non-speculative business income at your marginal slab rate: Tax(Salary + Other + F&amp;O) − Tax(Salary + Other).
                  </CardDescription>
                </div>
                <Button type="button" variant="outline" size="sm" onClick={() => exportKind('tax')}>
                  <FileText className="h-3.5 w-3.5" />
                  Export Tax PDF
                </Button>
              </div>
            </CardHeader>

            <CardContent className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              <div className="space-y-1">
                <Label htmlFor="tax-fy" className="text-xs">Financial Year</Label>
                <Select
                  id="tax-fy"
                  value={state.taxProfile.financialYear}
                  onChange={(e) => {
                    const fy = e.target.value as FinancialYearId;
                    setState((prev) => ({
                      ...prev,
                      taxProfile: {
                        ...prev.taxProfile,
                        financialYear: fy,
                        customRuleSet:
                          fy === 'CUSTOM'
                            ? prev.taxProfile.customRuleSet ??
                              JSON.parse(JSON.stringify(TAX_RULE_PRESETS.FY_2025_26))
                            : prev.taxProfile.customRuleSet,
                      },
                    }));
                  }}
                >
                  <option value="FY_2026_27">FY 2026-27 (AY 2027-28)</option>
                  <option value="FY_2025_26">FY 2025-26 (AY 2026-27)</option>
                  <option value="FY_2024_25">FY 2024-25 (AY 2025-26)</option>
                  <option value="CUSTOM">Custom Financial Year Rules</option>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="tax-regime" className="text-xs">Tax Regime</Label>
                <Select
                  id="tax-regime"
                  value={state.taxProfile.regime}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      taxProfile: { ...prev.taxProfile, regime: e.target.value as TaxRegimeType },
                    }))
                  }
                >
                  <option value="new">New Tax Regime (Default)</option>
                  <option value="old">Old Tax Regime</option>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="tax-age" className="text-xs">Taxpayer Age Bracket</Label>
                <Select
                  id="tax-age"
                  value={state.taxProfile.ageBracket}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      taxProfile: { ...prev.taxProfile, ageBracket: e.target.value as AgeBracket },
                    }))
                  }
                >
                  <option value="below_60">Below 60 Years</option>
                  <option value="60_80">Senior Citizen (60–80)</option>
                  <option value="above_80">Super Senior (80+)</option>
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="tax-salary" className="text-xs">Annual Gross Salary ({currency})</Label>
                <NumericTextInput
                  id="tax-salary"
                  value={state.taxProfile.annualSalaryIncome}
                  onValueChange={(val) =>
                    setState((prev) => ({
                      ...prev,
                      taxProfile: { ...prev.taxProfile, annualSalaryIncome: val },
                    }))
                  }
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tax-other" className="text-xs">Other Taxable Income ({currency})</Label>
                <NumericTextInput
                  id="tax-other"
                  value={state.taxProfile.otherTaxableIncome}
                  onValueChange={(val) =>
                    setState((prev) => ({
                      ...prev,
                      taxProfile: { ...prev.taxProfile, otherTaxableIncome: val },
                    }))
                  }
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tax-fno-ro" className="text-xs">Net F&amp;O Trading Profit (From Log)</Label>
                <Input
                  id="tax-fno-ro"
                  readOnly
                  className="bg-[var(--surface-muted)]"
                  value={fmt(summary.netTradingProfitBeforeTax)}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tax-biz-exp" className="text-xs">Extra Eligible Business Exp. ({currency})</Label>
                <NumericTextInput
                  id="tax-biz-exp"
                  value={state.taxProfile.eligibleBusinessExpenses}
                  onValueChange={(val) =>
                    setState((prev) => ({
                      ...prev,
                      taxProfile: { ...prev.taxProfile, eligibleBusinessExpenses: val },
                    }))
                  }
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="tax-adv" className="text-xs">Advance Tax &amp; TDS Paid ({currency})</Label>
                <NumericTextInput
                  id="tax-adv"
                  value={state.taxProfile.advanceTaxAndTdsPaid}
                  onValueChange={(val) =>
                    setState((prev) => ({
                      ...prev,
                      taxProfile: { ...prev.taxProfile, advanceTaxAndTdsPaid: val },
                    }))
                  }
                />
              </div>

              {state.taxProfile.regime === 'old' && (
                <div className="space-y-1">
                  <Label htmlFor="tax-80c" className="text-xs">Chapter VI-A Deductions (80C/80D)</Label>
                  <NumericTextInput
                    id="tax-80c"
                    value={state.taxProfile.deductionsUnderChapterVIA}
                    onValueChange={(val) =>
                      setState((prev) => ({
                        ...prev,
                        taxProfile: { ...prev.taxProfile, deductionsUnderChapterVIA: val },
                      }))
                    }
                  />
                </div>
              )}
            </CardContent>
          </Card>

          {/* Custom FY Rule Editor when CUSTOM selected */}
          {state.taxProfile.financialYear === 'CUSTOM' && state.taxProfile.customRuleSet && (
            <Card className="border-amber-500/35">
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Custom Tax Rules Configurator</CardTitle>
                <CardDescription className="text-xs">
                  Customize Standard Deduction, 87A Rebate ceiling, and 4% Cess dynamically without hardcoding.
                </CardDescription>
              </CardHeader>
              <CardContent className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
                {(['standardDeductionSalaried', 'rebate87ALimit', 'rebate87AMax', 'cessPercent'] as const).map(
                  (key) => {
                    const targetRegime =
                      state.taxProfile.regime === 'old' ? 'oldRegime' : 'newRegime';
                    return (
                      <div key={key} className="space-y-1">
                        <Label className="text-xs">{key}</Label>
                        <NumericTextInput
                          value={activeRuleSet[targetRegime][key]}
                          onValueChange={(val) =>
                            setState((prev) => {
                              const current =
                                prev.taxProfile.customRuleSet ??
                                JSON.parse(JSON.stringify(TAX_RULE_PRESETS.FY_2025_26));
                              current[targetRegime][key] = val;
                              return {
                                ...prev,
                                taxProfile: { ...prev.taxProfile, customRuleSet: current },
                              };
                            })
                          }
                        />
                      </div>
                    );
                  }
                )}
              </CardContent>
            </Card>
          )}

          {/* Side-by-Side Tax Comparison Table */}
          <Card className="overflow-hidden">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm">
                Incremental Tax Calculation ({summary.taxResult.financialYearLabel})
              </CardTitle>
            </CardHeader>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[var(--surface-elevated)] border-y border-[var(--border-subtle)] text-[var(--text-secondary)]">
                    <th className="px-4 py-2 font-semibold">Tax Computation Component</th>
                    <th className="px-4 py-2 font-semibold text-right">Without F&amp;O Trading</th>
                    <th className="px-4 py-2 font-semibold text-right">With F&amp;O Trading</th>
                    <th className="px-4 py-2 font-semibold text-right">Incremental Difference</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  <tr>
                    <td className="px-4 py-2">Salary After Standard Deduction</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withoutTrading.salaryAfterStdDeduction)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withTrading.salaryAfterStdDeduction)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">₹0</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2">Other Taxable Income</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withoutTrading.otherTaxableIncome)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withTrading.otherTaxableIncome)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">₹0</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2">Net F&amp;O Business Income (Non-Speculative)</td>
                    <td className="px-4 py-2 text-right tabular-nums">₹0</td>
                    <td className="px-4 py-2 text-right tabular-nums font-semibold">{fmt(summary.taxResult.netFnOBusinessIncome)}</td>
                    <td className="px-4 py-2 text-right tabular-nums font-semibold">{fmt(summary.taxResult.netFnOBusinessIncome)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2 font-medium">Net Taxable Income</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withoutTrading.netTaxableIncome)}</td>
                    <td className="px-4 py-2 text-right tabular-nums font-medium">{fmt(summary.taxResult.withTrading.netTaxableIncome)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withTrading.netTaxableIncome - summary.taxResult.withoutTrading.netTaxableIncome)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2">Slab Tax Before Rebate</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withoutTrading.slabTaxBeforeRebate)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withTrading.slabTaxBeforeRebate)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withTrading.slabTaxBeforeRebate - summary.taxResult.withoutTrading.slabTaxBeforeRebate)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2">Less: Section 87A Rebate / Marginal Relief</td>
                    <td className="px-4 py-2 text-right tabular-nums text-[var(--status-success)]">−{fmt(summary.taxResult.withoutTrading.rebate87A)}</td>
                    <td className="px-4 py-2 text-right tabular-nums text-[var(--status-success)]">−{fmt(summary.taxResult.withTrading.rebate87A)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withoutTrading.rebate87A - summary.taxResult.withTrading.rebate87A)}</td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2">Surcharge + 4% Health &amp; Education Cess</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withoutTrading.surcharge + summary.taxResult.withoutTrading.healthAndEducationCess)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">{fmt(summary.taxResult.withTrading.surcharge + summary.taxResult.withTrading.healthAndEducationCess)}</td>
                    <td className="px-4 py-2 text-right tabular-nums">
                      {fmt(
                        summary.taxResult.withTrading.surcharge +
                          summary.taxResult.withTrading.healthAndEducationCess -
                          (summary.taxResult.withoutTrading.surcharge +
                            summary.taxResult.withoutTrading.healthAndEducationCess)
                      )}
                    </td>
                  </tr>
                  <tr className="bg-blue-50/75 dark:bg-blue-950/25 font-bold">
                    <td className="px-4 py-2.5 text-[var(--brand-primary)]">
                      Estimated Incremental Income Tax Attributable to Trading
                    </td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{fmt(summary.taxResult.withoutTrading.totalTaxLiability)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums">{fmt(summary.taxResult.withTrading.totalTaxLiability)}</td>
                    <td className="px-4 py-2.5 text-right tabular-nums text-sm text-[var(--brand-primary)]">
                      {fmt(summary.taxResult.incrementalTaxAttributableToTrading)}
                    </td>
                  </tr>
                  <tr>
                    <td className="px-4 py-2">Less: Advance Tax &amp; TDS Paid</td>
                    <td colSpan={2} />
                    <td className="px-4 py-2 text-right tabular-nums text-[var(--status-success)]">
                      −{fmt(summary.taxResult.advanceTaxAndTdsPaid)}
                    </td>
                  </tr>
                  <tr className="bg-[var(--surface-elevated)] font-semibold">
                    <td className="px-4 py-2">Balance Tax Provision Needed / Shortfall</td>
                    <td colSpan={2} />
                    <td className="px-4 py-2 text-right tabular-nums">
                      {fmt(summary.taxResult.balanceTaxProvisionNeeded)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>

          {/* Transparent Tax Rules & Assumptions */}
          <Card className="border-amber-500/30 bg-amber-50/35 dark:bg-amber-950/15">
            <CardContent className="p-4 space-y-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                <AlertTriangle className="h-4 w-4 text-[var(--status-warning)]" aria-hidden="true" />
                Tax Rules, Deductions &amp; Reconciliation Notes
              </div>
              <ul className="list-disc pl-5 space-y-1 text-[var(--text-secondary)]">
                {summary.taxResult.assumptions.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
