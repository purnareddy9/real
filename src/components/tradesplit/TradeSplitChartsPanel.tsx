import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import type { CommissionSplitConfig, TradeSplitSummary } from '@/types/tradeSplit';
import { resolveNormalizedSplitPercents } from '@/engine/tradeSplitEngine';
import { formatCurrency } from '@/utils/formatters';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/primitives';

interface TradeSplitChartsPanelProps {
  summary: TradeSplitSummary;
  splitConfig: CommissionSplitConfig;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
}

export function TradeSplitChartsPanel({
  summary,
  splitConfig,
  currency,
  numberingSystem,
}: TradeSplitChartsPanelProps) {
  const fmt = (v: number) => formatCurrency(v, currency, numberingSystem);
  const fmtCompact = (v: number) =>
    formatCurrency(v, currency, numberingSystem, { compact: true });
  const { traderPercent, providerPercent } = resolveNormalizedSplitPercents(splitConfig);

  const monthlyChartData = summary.monthlyRows.map((m) => ({
    month: m.monthLabel,
    netBeforeTax: m.netTradingResultBeforeTax,
    charges: m.totalExpenses,
    taxProvision: m.estimatedIncrementalTaxProvision,
    traderShare: m.traderShare,
    providerShare: m.providerShare,
  }));

  const waterfallData = [
    { name: 'Gross P&L', amount: summary.grossTradingProfit, fill: summary.grossTradingProfit >= 0 ? '#047857' : '#b91c1c' },
    { name: 'Expenses', amount: -summary.totalTradingExpenses, fill: '#d97706' },
    { name: 'Net Before Tax', amount: summary.netTradingProfitBeforeTax, fill: '#0f294a' },
    { name: 'Est. Tax', amount: -summary.estimatedIncrementalIncomeTax, fill: '#1d4ed8' },
    { name: `Trader (${traderPercent}%)`, amount: summary.traderShare, fill: '#10b981' },
    { name: `Provider (${providerPercent}%)`, amount: summary.providerShare, fill: '#6366f1' },
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Monthly Profit, Tax &amp; Split Breakdown</CardTitle>
          <CardDescription className="text-xs">
            Charges, estimated incremental tax provision, and post-tax {traderPercent}:{providerPercent} share per month
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72 pt-2">
          {monthlyChartData.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
              Add trade entries to view monthly settlement charts.
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyChartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={64} />
                <Tooltip formatter={(val) => fmt(Number(val ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="charges" name="Expenses" fill="#d97706" radius={[3, 3, 0, 0]} />
                <Bar dataKey="taxProvision" name="Est. Tax" fill="#1d4ed8" radius={[3, 3, 0, 0]} />
                <Bar dataKey="traderShare" name={`Trader (${traderPercent}%)`} fill="#047857" radius={[3, 3, 0, 0]} />
                <Bar dataKey="providerShare" name={`Provider (${providerPercent}%)`} fill="#6366f1" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm">Overall Profit Distribution Flow</CardTitle>
          <CardDescription className="text-xs">
            Gross Profit → Trading Expenses → Incremental Tax → Distributable {traderPercent}:{providerPercent} Split
          </CardDescription>
        </CardHeader>
        <CardContent className="h-72 pt-2">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={waterfallData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
              <XAxis dataKey="name" tick={{ fontSize: 10 }} />
              <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={64} />
              <Tooltip formatter={(val) => fmt(Number(val ?? 0))} />
              <Bar dataKey="amount" name="Amount" radius={[4, 4, 0, 0]}>
                {waterfallData.map((entry, idx) => (
                  <Cell key={idx} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>
    </div>
  );
}
