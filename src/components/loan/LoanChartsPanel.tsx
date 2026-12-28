import * as React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import type {
  LoanCalculationResult,
  LoanStrategyMetrics,
  PropertyValuationSummary,
} from '@/types/loan';
import { formatCurrency, roundCurrency } from '@/utils/formatters';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/primitives';

interface LoanChartsPanelProps {
  result: LoanCalculationResult;
  strategies: LoanStrategyMetrics[];
  valuationSummary?: PropertyValuationSummary | null;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
}

export function LoanChartsPanel({
  result,
  strategies,
  valuationSummary,
  currency,
  numberingSystem,
}: LoanChartsPanelProps) {
  const fmt = (val: number) => formatCurrency(Math.round(val), currency, numberingSystem);
  const fmtCompact = (val: number) =>
    formatCurrency(Math.round(val), currency, numberingSystem, { compact: true });

  // 1. Yearly Principal vs Interest data
  const yearlyCompositionData = React.useMemo(
    () =>
      result.yearlySummary.map((y) => ({
        year: `Yr ${y.year}`,
        principalAndExtra: roundCurrency(y.principalPaid + y.extraPayments),
        interestPaid: roundCurrency(y.interestPaid),
      })),
    [result.yearlySummary]
  );

  // 2. Outstanding Balance Over Time (year-end points comparing Baseline vs With Prepayments)
  const balanceTimelineData = React.useMemo(() => {
    const baseByMonth = new Map(
      result.baselineMonthlySchedule.map((r) => [r.month, r.closingPrincipal])
    );
    const actualByMonth = new Map(
      result.monthlySchedule.map((r) => [r.month, r.closingPrincipal])
    );

    const maxMonth = Math.max(
      result.baselineMonthlySchedule.length,
      result.monthlySchedule.length
    );
    const points: Array<{
      label: string;
      baselineBalance: number;
      actualBalance: number;
    }> = [
      {
        label: 'Start',
        baselineBalance: result.originalLoanAmount,
        actualBalance: result.originalLoanAmount,
      },
    ];

    for (let m = 12; m <= maxMonth; m += 12) {
      points.push({
        label: `Yr ${m / 12}`,
        baselineBalance: roundCurrency(baseByMonth.get(m) ?? 0),
        actualBalance: roundCurrency(actualByMonth.get(m) ?? 0),
      });
    }

    if (maxMonth % 12 !== 0 && maxMonth > 0) {
      points.push({
        label: `M${maxMonth}`,
        baselineBalance: roundCurrency(baseByMonth.get(maxMonth) ?? 0),
        actualBalance: roundCurrency(actualByMonth.get(maxMonth) ?? 0),
      });
    }

    return points;
  }, [
    result.baselineMonthlySchedule,
    result.monthlySchedule,
    result.originalLoanAmount,
  ]);

  // 3. Interest Savings from Additional Payments
  const interestComparisonData = React.useMemo(
    () => [
      {
        name: 'Regular EMI Only',
        amount: roundCurrency(result.baselineTotalInterest),
        fill: '#64748b',
      },
      {
        name: 'With Extra Payments',
        amount: roundCurrency(result.totalInterestPayable),
        fill: '#1d4ed8',
      },
      {
        name: 'Interest Saved',
        amount: roundCurrency(result.interestSaved),
        fill: '#059669',
      },
    ],
    [result.baselineTotalInterest, result.totalInterestPayable, result.interestSaved]
  );

  // 4. Loan Closure Timeline Comparison across Strategies A, B, C
  const strategyTimelineData = React.useMemo(
    () =>
      strategies.map((s) => ({
        name: `${s.name} (${s.tenureYears}Y)`,
        years: Number((s.actualMonths / 12).toFixed(1)),
        months: s.actualMonths,
        totalInterest: roundCurrency(s.totalInterest),
      })),
    [strategies]
  );

  if (result.monthlySchedule.length === 0) return null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
      {/* Chart 1: Principal vs Interest Paid Over Time */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Principal vs Interest Paid Over Time</CardTitle>
          <CardDescription className="text-xs">
            Yearly breakdown of principal repaid (incl. prepayments) vs interest paid
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={yearlyCompositionData}
                margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="year" tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={56} />
                <Tooltip formatter={(value) => fmt(Number(value ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar
                  dataKey="principalAndExtra"
                  stackId="yr"
                  name="Principal + Extra Paid"
                  fill="#059669"
                />
                <Bar
                  dataKey="interestPaid"
                  stackId="yr"
                  name="Interest Paid"
                  fill="#f59e0b"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 2: Outstanding Loan Balance Over Time */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Outstanding Loan Balance Over Time</CardTitle>
          <CardDescription className="text-xs">
            Compares remaining principal with prepayments vs regular EMI only
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart
                data={balanceTimelineData}
                margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={56} />
                <Tooltip formatter={(value) => fmt(Number(value ?? 0))} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line
                  type="monotone"
                  dataKey="baselineBalance"
                  name="Regular EMI Only"
                  stroke="#94a3b8"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="actualBalance"
                  name="With Prepayments"
                  stroke="#1d4ed8"
                  strokeWidth={2.5}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 3: Interest Savings from Additional Payments */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Interest Savings from Additional Payments</CardTitle>
          <CardDescription className="text-xs">
            Total interest payable without prepayments vs with prepayments (green = saved)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={interestComparisonData}
                margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={56} />
                <Tooltip formatter={(value) => fmt(Number(value ?? 0))} />
                <Bar dataKey="amount" name="Amount" radius={[6, 6, 0, 0]}>
                  {interestComparisonData.map((entry, idx) => (
                    <Cell key={idx} fill={entry.fill} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 4: Loan Closure Timeline Comparison */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Loan Closure Timeline Comparison</CardTitle>
          <CardDescription className="text-xs">
            Duration (years to closure) across Strategy A, Strategy B, and Strategy C
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="h-64 sm:h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={strategyTimelineData}
                margin={{ top: 10, right: 12, left: 0, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                <YAxis
                  tick={{ fontSize: 11 }}
                  width={44}
                  tickFormatter={(v) => `${v}y`}
                />
                <Tooltip
                  formatter={(value, name, props) => {
                    if (name === 'Years to Close') {
                      const m = props?.payload?.months ?? 0;
                      return `${value} yrs (${m} months)`;
                    }
                    return String(value ?? '');
                  }}
                />
                <Bar dataKey="years" name="Years to Close" radius={[6, 6, 0, 0]}>
                  {strategyTimelineData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={idx === 0 ? '#64748b' : idx === 1 ? '#059669' : '#1d4ed8'}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      {/* Chart 5: Year-End Property Valuation vs Total Cost + Cumulative Interest */}
      {valuationSummary &&
        valuationSummary.basePropertyValue > 0 &&
        valuationSummary.yearlyRows.length > 0 && (
          <Card className="lg:col-span-2">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">
                Year-End Property Valuation vs All-In Cost (Property + Reg + Cumulative Interest)
              </CardTitle>
              <CardDescription className="text-xs">
                Compares projected property value (@ {valuationSummary.annualAppreciationPercent}%/yr) against cumulative interest + registration + base property cost each year
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64 sm:h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={valuationSummary.yearlyRows.map((r) => ({
                      label: `Yr ${r.year}`,
                      projectedValue: roundCurrency(r.projectedPropertyValue),
                      totalCostWithInterest: roundCurrency(r.totalOutlayAndInterest),
                    }))}
                    margin={{ top: 10, right: 16, left: 4, bottom: 8 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={60} />
                    <Tooltip formatter={(value) => fmt(Number(value ?? 0))} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Line
                      type="monotone"
                      dataKey="projectedValue"
                      name="Est. Property Value (Year-End)"
                      stroke="#059669"
                      strokeWidth={2.5}
                      dot={false}
                    />
                    <Line
                      type="monotone"
                      dataKey="totalCostWithInterest"
                      name="All-In Cost (Prop + Reg + Cum. Interest)"
                      stroke="#4f5ce3"
                      strokeWidth={2}
                      strokeDasharray="5 4"
                      dot={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}
    </div>
  );
}
