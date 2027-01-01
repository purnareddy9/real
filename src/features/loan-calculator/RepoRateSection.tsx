import * as React from 'react';
import {
  Activity,
  AlertCircle,
  Calendar,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
import type { CurrencyCode } from '@/types/property';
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
  Tabs,
} from '@/shared/ui';
import {
  CURRENT_RBI_REPO_DATE,
  CURRENT_RBI_REPO_RATE,
  RBI_HISTORICAL_MILESTONES,
  buildMonthlyHistoricalSeries,
  computeBankRepoTransmission,
  computeHistoricalRepoStats,
  generateRepoForecastSeries,
  lookupRepoRateOnDate,
  type ForecastScenarioId,
} from '@/features/loan-calculator/data/rbiRepoHistory';

type ChartTimeframeId = '1Y' | '5Y' | '10Y' | '25Y' | 'ALL' | 'NEXT_2M' | 'NEXT_1Y' | 'NEXT_2Y';

interface RepoRateSectionProps {
  loanAmount: number;
  tenureYears: number;
  currency: CurrencyCode;
  fmt: (val: number) => string;
  onSimulateRateInCalculator: (ratePercent: number, bankId?: string) => void;
}

const TIMEFRAME_RANGES: Array<{ id: ChartTimeframeId; label: string; from: string; to: string }> = [
  { id: '1Y', label: '1Y', from: '2026-01-01', to: '2027-03-01' },
  { id: '5Y', label: '5Y', from: '2022-01-01', to: '2027-06-01' },
  { id: '10Y', label: '10Y', from: '2017-01-01', to: '2028-01-01' },
  { id: '25Y', label: '25Y', from: '2002-01-01', to: '2028-12-31' },
  { id: 'ALL', label: 'ALL (1990–2028)', from: '1990-01-01', to: '2028-12-31' },
  { id: 'NEXT_2M', label: 'Next 2M', from: '2026-06-01', to: '2027-04-01' },
  { id: 'NEXT_1Y', label: 'Next 1Y', from: '2026-01-01', to: '2028-02-01' },
  { id: 'NEXT_2Y', label: 'Next 2Y', from: '2025-01-01', to: '2028-12-31' },
];

const QUICK_DATE_PRESETS = [
  { label: 'Next Month (Feb 2027)', date: '2027-02-15' },
  { label: 'Next 2 Months (Mar 2027)', date: '2027-03-15' },
  { label: 'Next 6 Months (Jul 2027)', date: '2027-07-01' },
  { label: 'Next 1 Year (Jan 2028)', date: '2028-01-01' },
  { label: '2020 COVID Low (4.00%)', date: '2020-06-01' },
  { label: '2008 Commodity Peak (9.00%)', date: '2008-08-01' },
  { label: '1991 BoP Peak (12.00%)', date: '1992-01-01' },
];

export function RepoRateSection({
  loanAmount,
  tenureYears,
  fmt,
  onSimulateRateInCalculator,
}: RepoRateSectionProps) {
  const chartContainerRef = React.useRef<HTMLDivElement | null>(null);
  const chartApiRef = React.useRef<{
    setTimeframe: (from: string, to: string) => void;
  } | null>(null);

  const [scenario, setScenario] = React.useState<ForecastScenarioId>('baseline');
  const [timeframe, setTimeframe] = React.useState<ChartTimeframeId>('ALL');
  const [selectedDate, setSelectedDate] = React.useState<string>('2027-03-15');
  const [hoverHud, setHoverHud] = React.useState<{
    date: string;
    rate: number;
    kind: string;
  } | null>(null);

  const historicalSeries = React.useMemo(() => buildMonthlyHistoricalSeries(), []);
  const forecastSeries = React.useMemo(() => generateRepoForecastSeries(scenario), [scenario]);
  const stats = React.useMemo(() => computeHistoricalRepoStats(), []);

  const selectedLookup = React.useMemo(
    () => lookupRepoRateOnDate(selectedDate, scenario),
    [selectedDate, scenario]
  );

  const bankTransmission = React.useMemo(
    () =>
      computeBankRepoTransmission({
        projectedRepoRate: selectedLookup.ratePercent,
        loanAmount,
        tenureYears,
      }),
    [selectedLookup.ratePercent, loanAmount, tenureYears]
  );

  React.useEffect(() => {
    const container = chartContainerRef.current;
    if (!container || typeof window === 'undefined') return;

    let disposed = false;
    let resizeObserver: ResizeObserver | null = null;
    let cleanupChart: (() => void) | null = null;

    import('lightweight-charts').then(
      ({ createChart, AreaSeries, LineSeries, ColorType, LineStyle, LineType }) => {
        if (disposed || !chartContainerRef.current) return;

        const chart = createChart(chartContainerRef.current, {
          layout: {
            background: { type: ColorType.Solid, color: '#0f172a' },
            textColor: '#cbd5e1',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          },
          grid: {
            vertLines: { color: 'rgba(148, 163, 184, 0.12)' },
            horzLines: { color: 'rgba(148, 163, 184, 0.12)' },
          },
          width: chartContainerRef.current.clientWidth || 760,
          height: 360,
          rightPriceScale: {
            borderColor: 'rgba(148, 163, 184, 0.25)',
          },
          timeScale: {
            borderColor: 'rgba(148, 163, 184, 0.25)',
            timeVisible: false,
          },
          crosshair: {
            vertLine: {
              color: 'rgba(56, 189, 248, 0.55)',
              labelBackgroundColor: '#1e293b',
            },
            horzLine: {
              color: 'rgba(56, 189, 248, 0.55)',
              labelBackgroundColor: '#1e293b',
            },
          },
        });

        // 1. Historical Area Series (1990–2026)
        const histArea = chart.addSeries(AreaSeries, {
          lineColor: '#38bdf8',
          topColor: 'rgba(56, 189, 248, 0.35)',
          bottomColor: 'rgba(56, 189, 248, 0.02)',
          lineWidth: 2,
          lineType: LineType.WithSteps,
          title: 'RBI Policy / Bank Rate',
        });
        histArea.setData(historicalSeries.map((p) => ({ time: p.time, value: p.value })));

        // 2. Projected Forecast Series (2027–2028)
        const forecastColor =
          scenario === 'easing'
            ? '#34d399'
            : scenario === 'tightening'
              ? '#fb7185'
              : '#fbbf24';

        const upperBand = chart.addSeries(LineSeries, {
          color: 'rgba(248, 113, 113, 0.65)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          lineType: LineType.WithSteps,
          title: 'Upper Band',
        });
        upperBand.setData(forecastSeries.map((p) => ({ time: p.time, value: p.upper })));

        const lowerBand = chart.addSeries(LineSeries, {
          color: 'rgba(52, 211, 153, 0.65)',
          lineWidth: 1,
          lineStyle: LineStyle.Dashed,
          lineType: LineType.WithSteps,
          title: 'Lower Band',
        });
        lowerBand.setData(forecastSeries.map((p) => ({ time: p.time, value: p.lower })));

        const forecastLine = chart.addSeries(LineSeries, {
          color: forecastColor,
          lineWidth: 3,
          lineStyle: LineStyle.Solid,
          lineType: LineType.WithSteps,
          title: 'Forecast Path',
        });
        forecastLine.setData(forecastSeries.map((p) => ({ time: p.time, value: p.value })));

        const initialTf =
          TIMEFRAME_RANGES.find((t) => t.id === timeframe) ?? TIMEFRAME_RANGES[4];
        chart.timeScale().setVisibleRange({
          from: initialTf.from as never,
          to: initialTf.to as never,
        });

        chartApiRef.current = {
          setTimeframe: (from, to) => {
            chart.timeScale().setVisibleRange({
              from: from as never,
              to: to as never,
            });
          },
        };

        chart.subscribeCrosshairMove((param) => {
          if (!param.time || typeof param.time !== 'string') {
            setHoverHud(null);
            return;
          }
          const hVal = param.seriesData.get(histArea) as { value?: number } | undefined;
          const fVal = param.seriesData.get(forecastLine) as { value?: number } | undefined;
          if (fVal?.value !== undefined) {
            setHoverHud({
              date: param.time,
              rate: fVal.value,
              kind: 'Simulated Forecast',
            });
          } else if (hVal?.value !== undefined) {
            setHoverHud({
              date: param.time,
              rate: hVal.value,
              kind: param.time < '2000-06-01' ? 'RBI Bank Rate (Pre-LAF)' : 'RBI Policy Repo',
            });
          }
        });

        chart.subscribeClick((param) => {
          if (param.time && typeof param.time === 'string') {
            setSelectedDate(param.time);
          }
        });

        resizeObserver = new ResizeObserver((entries) => {
          const width = entries[0]?.contentRect.width;
          if (width && width > 0) {
            chart.applyOptions({ width });
          }
        });
        resizeObserver.observe(chartContainerRef.current);

        cleanupChart = () => {
          chart.remove();
        };
      }
    );

    return () => {
      disposed = true;
      resizeObserver?.disconnect();
      cleanupChart?.();
      chartApiRef.current = null;
    };
  }, [historicalSeries, forecastSeries, scenario]);

  const handleTimeframeClick = (tfId: ChartTimeframeId) => {
    setTimeframe(tfId);
    const tf = TIMEFRAME_RANGES.find((t) => t.id === tfId);
    if (tf && chartApiRef.current) {
      chartApiRef.current.setTimeframe(tf.from, tf.to);
    }
    if (tfId === 'NEXT_2M') setSelectedDate('2027-03-15');
    if (tfId === 'NEXT_1Y') setSelectedDate('2028-01-01');
    if (tfId === 'NEXT_2Y') setSelectedDate('2028-12-06');
  };

  return (
    <div className="space-y-5">
      {/* 1. TradingView-Style Interactive Repo Rate Terminal */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base sm:text-lg">
                <Activity className="h-4.5 w-4.5 text-[var(--brand-primary)]" aria-hidden="true" />
                RBI Repo Rate Terminal &amp; Forecast Simulator (1990 – 2028)
              </CardTitle>
              <CardDescription className="text-xs mt-0.5">
                36+ years of historical RBI monetary policy rates paired with interactive forward MPC projections powered by TradingView Lightweight Charts. Click any point or pick a date below.
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="primary">Current RBI Repo: {CURRENT_RBI_REPO_RATE.toFixed(2)}%</Badge>
              <Badge variant="neutral">As of {CURRENT_RBI_REPO_DATE}</Badge>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Controls Strip: Timeframes & Macro Forecast Scenario */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
            <div className="space-y-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Zoom &amp; Forecast Horizon
              </span>
              <div className="flex flex-wrap gap-1.5">
                {TIMEFRAME_RANGES.map((tf) => (
                  <button
                    key={tf.id}
                    type="button"
                    onClick={() => handleTimeframeClick(tf.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-all cursor-pointer ${
                      timeframe === tf.id
                        ? 'bg-[var(--brand-charcoal)] text-white shadow-xs'
                        : 'bg-[var(--surface-card)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Forecast Trajectory Model
              </span>
              <Tabs
                variant="pills"
                ariaLabel="Forecast Scenario"
                activeTab={scenario}
                onChange={(val) => setScenario(val as ForecastScenarioId)}
                tabs={[
                  { id: 'baseline', label: 'Baseline (Mean-Reverting)' },
                  { id: 'easing', label: 'Rate Cut Cycle' },
                  { id: 'tightening', label: 'Inflation Defense' },
                ]}
              />
            </div>
          </div>

          {/* TradingView Dark Canvas Wrapper */}
          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0f172a] shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5 text-xs text-slate-200">
              <div className="flex flex-wrap items-center gap-3">
                <span className="font-mono-num font-bold text-white">RBI:REPO_IN</span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-sky-300">
                  <span className="h-2 w-2 rounded-full bg-sky-400" />
                  Historical (1990–2026)
                </span>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-amber-300">
                  <span className="h-2 w-2 rounded-full bg-amber-400" />
                  Forecast Path &amp; ±Bounds (2027–2028)
                </span>
              </div>
              <div className="font-mono-num text-[11px] text-slate-300">
                {hoverHud ? (
                  <span>
                    <strong className="text-white">{hoverHud.date}</strong> ·{' '}
                    <strong className="text-sky-300">{hoverHud.rate.toFixed(2)}%</strong> ·{' '}
                    {hoverHud.kind}
                  </span>
                ) : (
                  <span>Hover or click any point on chart to inspect rate</span>
                )}
              </div>
            </div>

            <div
              ref={chartContainerRef}
              className="w-full h-[360px]"
              aria-label="Interactive TradingView RBI Repo Rate and Forecast Chart"
            />
          </div>

          {/* Historical Summary Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Current Repo Rate
              </span>
              <p className="font-mono-num text-lg font-bold text-[var(--brand-primary)] mt-0.5">
                {stats.currentRate.toFixed(2)}%
              </p>
              <span className="text-[11px] text-[var(--text-muted)]">Dec 2026 MPC decision</span>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                25Y LAF Average
              </span>
              <p className="font-mono-num text-lg font-bold text-[var(--text-primary)] mt-0.5">
                {stats.avgRate.toFixed(2)}%
              </p>
              <span className="text-[11px] text-[var(--text-muted)]">2000–2026 policy mean</span>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                LAF Repo Peak
              </span>
              <p className="font-mono-num text-lg font-bold text-rose-600 dark:text-rose-400 mt-0.5">
                {stats.maxRate.toFixed(2)}%
              </p>
              <span className="text-[11px] text-[var(--text-muted)]">Year 2000 (1991 Bank 12%)</span>
            </div>
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                All-Time LAF Low
              </span>
              <p className="font-mono-num text-lg font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
                {stats.minRate.toFixed(2)}%
              </p>
              <span className="text-[11px] text-[var(--text-muted)]">May 2020 – May 2022</span>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* 2. Exact Date Rate Lookup & Forecast Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <Card className="lg:col-span-5">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Calendar className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              Specific Date Repo Rate &amp; Forecast Lookup
            </CardTitle>
            <CardDescription className="text-xs">
              Select any past date (1990–2026) or future target date (2027–2028) to inspect historical or forecasted RBI rates.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="repo-target-date" className="text-xs">
                Inspect Historical or Forecast Date
              </Label>
              <Input
                id="repo-target-date"
                type="date"
                min="1990-01-01"
                max="2028-12-31"
                value={selectedDate}
                onChange={(e) => {
                  if (e.target.value) setSelectedDate(e.target.value);
                }}
              />
            </div>

            <div className="space-y-1.5">
              <span className="block text-[11px] font-semibold text-[var(--text-secondary)]">
                Quick Forecast &amp; Milestone Presets
              </span>
              <div className="flex flex-wrap gap-1.5">
                {QUICK_DATE_PRESETS.map((preset) => (
                  <button
                    key={preset.date}
                    type="button"
                    onClick={() => setSelectedDate(preset.date)}
                    className={`rounded-full px-2.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                      selectedDate === preset.date
                        ? 'bg-[var(--brand-charcoal)] text-white'
                        : 'bg-[var(--surface-elevated)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="slate-dark-summary rounded-2xl p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-300">
                  {selectedLookup.eraLabel}
                </span>
                <span className="font-mono-num text-[11px] text-slate-300">
                  {selectedLookup.date}
                </span>
              </div>
              <div className="flex items-baseline gap-2.5">
                <p className="font-editorial text-3xl font-semibold tabular-nums text-white">
                  {selectedLookup.ratePercent.toFixed(2)}%
                </p>
                <span
                  className={`inline-flex items-center gap-0.5 text-xs font-mono-num font-semibold ${
                    selectedLookup.deltaFromCurrentBps > 0
                      ? 'text-rose-300'
                      : selectedLookup.deltaFromCurrentBps < 0
                        ? 'text-emerald-300'
                        : 'text-slate-300'
                  }`}
                >
                  {selectedLookup.deltaFromCurrentBps > 0 ? (
                    <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : selectedLookup.deltaFromCurrentBps < 0 ? (
                    <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : null}
                  {selectedLookup.deltaFromCurrentBps === 0
                    ? '0 bps vs today'
                    : `${selectedLookup.deltaFromCurrentBps > 0 ? '+' : ''}${selectedLookup.deltaFromCurrentBps} bps vs today`}
                </span>
              </div>
              {selectedLookup.isForecast &&
                selectedLookup.lowerBandPercent !== undefined &&
                selectedLookup.upperBandPercent !== undefined && (
                  <p className="text-xs font-mono-num text-amber-200">
                    Simulated Band: {selectedLookup.lowerBandPercent.toFixed(2)}% –{' '}
                    {selectedLookup.upperBandPercent.toFixed(2)}%
                  </p>
                )}
              <p className="text-xs text-slate-200 leading-snug pt-1 border-t border-white/15">
                <strong>{selectedLookup.headline}</strong> · {selectedLookup.contextNote}
              </p>
            </div>

            <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50/70 dark:border-amber-900/40 dark:bg-amber-950/20 p-2.5 text-[11px] text-[var(--text-secondary)]">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                <strong>Simulation Notice:</strong> Future projections (`2027–2028`) are mean-reverting illustrative scenarios anchored on historical RBI cycles (`1990–2026`), not official MPC guidance. Pre-2000 values reflect RBI Bank Rate prior to LAF Repo launch.
              </span>
            </div>
          </CardContent>
        </Card>

        {/* 3. Bank-Wise EBLR Home Loan Impact on Selected Date */}
        <Card className="lg:col-span-7">
          <CardHeader className="pb-3">
            <CardTitle className="text-base">
              Bank-Wise EBLR Home Loan Impact on {selectedLookup.date} ({selectedLookup.ratePercent.toFixed(2)}% Repo)
            </CardTitle>
            <CardDescription className="text-xs">
              Since RBI mandates External Benchmark (Repo-linked) lending, a{' '}
              <strong>
                {selectedLookup.deltaFromCurrentBps >= 0 ? '+' : ''}
                {selectedLookup.deltaFromCurrentBps} bps
              </strong>{' '}
              repo shift transmits directly to PSU &amp; Private bank home loan starting rates ({loanAmount > 0 ? fmt(loanAmount) : 'set loan amount'}).
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <th className="py-2.5 px-3">Bank</th>
                    <th className="py-2.5 px-3">Spread</th>
                    <th className="py-2.5 px-3">Projected Rate</th>
                    <th className="py-2.5 px-3">Est. EMI ({tenureYears}y)</th>
                    <th className="py-2.5 px-3">EMI Delta</th>
                    <th className="py-2.5 px-3 text-right">Simulate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                  {bankTransmission.map((row) => (
                    <tr
                      key={row.bankId}
                      className="hover:bg-[var(--surface-elevated)]/60 transition-colors"
                    >
                      <td className="py-2.5 px-3 font-semibold text-[var(--text-primary)]">
                        {row.bankName}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-[var(--text-secondary)]">
                        +{row.spreadOverCurrentRepo.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-3 font-mono-num font-bold text-[var(--brand-primary)]">
                        {row.projectedStartingRate.toFixed(2)}%
                      </td>
                      <td className="py-2.5 px-3 font-mono-num text-[var(--text-primary)]">
                        {loanAmount > 0 ? `${fmt(row.projectedEmi)}/mo` : '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono-num">
                        {loanAmount > 0 ? (
                          <span
                            className={
                              row.monthlyEmiDelta > 0
                                ? 'text-rose-600 dark:text-rose-400 font-semibold'
                                : row.monthlyEmiDelta < 0
                                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                                  : 'text-[var(--text-muted)]'
                            }
                          >
                            {row.monthlyEmiDelta > 0 ? `+${fmt(row.monthlyEmiDelta)}` : row.monthlyEmiDelta < 0 ? fmt(row.monthlyEmiDelta) : '₹0'}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() =>
                            onSimulateRateInCalculator(row.projectedStartingRate, row.bankId)
                          }
                          className="h-7 text-[11px]"
                        >
                          Use {row.projectedStartingRate.toFixed(2)}%
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 4. Historical Milestones Archive Table */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">
            RBI Historical Monetary Policy Log ({RBI_HISTORICAL_MILESTONES.length} Major Decisions · 1990–2026)
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="max-h-64 overflow-y-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[var(--surface-elevated)] border-b border-[var(--border-subtle)] text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
                <tr>
                  <th className="py-2 px-3">Date</th>
                  <th className="py-2 px-3">Rate</th>
                  <th className="py-2 px-3">Decision / Event</th>
                  <th className="py-2 px-3 hidden sm:table-cell">Context</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                {[...RBI_HISTORICAL_MILESTONES].reverse().map((m) => (
                  <tr
                    key={`${m.date}-${m.ratePercent}`}
                    onClick={() => setSelectedDate(m.date)}
                    className="hover:bg-[var(--surface-elevated)]/70 cursor-pointer transition-colors"
                  >
                    <td className="py-2 px-3 font-mono-num whitespace-nowrap text-[var(--text-secondary)]">
                      {m.date}
                    </td>
                    <td className="py-2 px-3 font-mono-num font-bold text-[var(--brand-primary)] whitespace-nowrap">
                      {m.ratePercent.toFixed(2)}%
                    </td>
                    <td className="py-2 px-3 font-medium text-[var(--text-primary)]">
                      {m.title}
                    </td>
                    <td className="py-2 px-3 hidden sm:table-cell text-[var(--text-secondary)]">
                      {m.context}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
