import {
  AlertTriangle,
  ArrowDownRight,
  Award,
  BarChart3,
  Building2,
  CheckCircle2,
  Plus,
  Scale,
  TrendingDown,
  TrendingUp,
} from 'lucide-react';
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
import type {
  ComparisonAnalysis,
  CurrencyCode,
  NumberingSystem,
} from '@/types/property';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import { formatCurrency, formatPercent } from '@/utils/formatters';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/primitives';

interface DashboardViewProps {
  analysis: ComparisonAnalysis;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  onAddProperty: () => void;
  onOpenComparison: () => void;
  onEditProperty: (id: string) => void;
}

export function DashboardView({
  analysis,
  currency,
  numberingSystem,
  onAddProperty,
  onOpenComparison,
  onEditProperty,
}: DashboardViewProps) {
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const fmtCompact = (val: number) =>
    formatCurrency(val, currency, numberingSystem, { compact: true });

  const chartData = analysis.items.map((item) => {
    const { offer, breakdown } = item;
    const shortName = offer.label?.trim()
      ? `${offer.label.trim()} (${offer.basicInfo.builderOrSellerName || 'Seller'})`
      : offer.basicInfo.builderOrSellerName || 'Unnamed';

    const baseOrPackage =
      offer.pricingMode === 'all_inclusive'
        ? breakdown.quotedPackagePrice
        : breakdown.basicPrice;

    const isCheapest =
      analysis.cheapestOption?.offer.id === offer.id && analysis.canRecommendBestValue;
    const isMostExpensive =
      analysis.mostExpensiveOption?.offer.id === offer.id &&
      analysis.items.length > 1 &&
      (analysis.mostExpensiveOption?.breakdown.totalEstimatedPurchaseCost ?? 0) >
        (analysis.cheapestOption?.breakdown.totalEstimatedPurchaseCost ?? 0);

    return {
      id: offer.id,
      name: shortName.length > 22 ? `${shortName.slice(0, 20)}…` : shortName,
      fullName: getOfferDisplayName(offer),
      baseOrPackage,
      basicPriceRef:
        breakdown.impliedPackage?.impliedBasicPrice ||
        breakdown.basicPrice ||
        breakdown.quotedPackagePrice,
      floorRise: breakdown.floorRise.amount + breakdown.facingCharges.amount,
      amenitiesAndParking:
        breakdown.amenities.totalAdded + breakdown.parking.totalAdded,
      taxesAndReg: breakdown.gst.amount + breakdown.registration.totalAdded,
      otherExpenses: breakdown.otherExpenses.totalAdded,
      additionalCharges: breakdown.totalAdditionalCharges,
      finalCost: breakdown.totalEstimatedPurchaseCost,
      allInPerSft: breakdown.allInclusivePricePerSft,
      udsSqYds: breakdown.uds.udsSqYds,
      landValue: breakdown.uds.landValue,
      structureCost:
        breakdown.uds.landValue > 0
          ? breakdown.uds.effectiveStructureCost
          : breakdown.totalEstimatedPurchaseCost,
      isCheapest,
      isMostExpensive,
    };
  });

  if (analysis.comparedCount === 0) {
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-[var(--brand-navy)]">
              Real Estate Cost &amp; Comparison Dashboard
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Add at least two residential property offers to compare true all-inclusive purchase costs.
            </p>
          </div>
          <Button onClick={onAddProperty}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Property Offer
          </Button>
        </div>

        <Card className="p-10 text-center">
          <Building2 className="mx-auto h-12 w-12 text-[var(--text-muted)]" aria-hidden="true" />
          <h2 className="mt-4 text-lg font-semibold text-[var(--text-primary)]">
            No Property Offers Added Yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[var(--text-secondary)]">
            Start by adding offers from builders, developers, investors, or individual sellers. Every tax, floor-rise, and handover fee is configurable.
          </p>
          <div className="mt-6">
            <Button onClick={onAddProperty}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add First Property Offer
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Page Title & Quick Actions */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--brand-navy)]">
            Purchase Cost Dashboard
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            True cost intelligence across {analysis.comparedCount} active property offer(s)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <Button variant="outline" onClick={onOpenComparison}>
            <Scale className="h-4 w-4" aria-hidden="true" />
            Compare Matrix
          </Button>
          <Button onClick={onAddProperty}>
            <Plus className="h-4 w-4" aria-hidden="true" />
            Add Property
          </Button>
        </div>
      </div>

      {/* 5 Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
              <span>Properties Compared</span>
              <Building2 className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {analysis.comparedCount}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {analysis.completeCount} complete offer(s)
            </p>
          </CardContent>
        </Card>

        <Card className="border-emerald-500/30">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--status-success)]">
              <span>Lowest Total Cost</span>
              <TrendingDown className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--status-success)]">
              {analysis.cheapestOption
                ? fmt(analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost)
                : '—'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)] truncate">
              {analysis.cheapestOption
                ? getOfferDisplayName(analysis.cheapestOption.offer)
                : 'Awaiting valid data'}
            </p>
          </CardContent>
        </Card>

        <Card className="border-red-500/20">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--status-danger)]">
              <span>Highest Total Cost</span>
              <TrendingUp className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {analysis.mostExpensiveOption
                ? fmt(analysis.mostExpensiveOption.breakdown.totalEstimatedPurchaseCost)
                : '—'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)] truncate">
              {analysis.mostExpensiveOption
                ? getOfferDisplayName(analysis.mostExpensiveOption.offer)
                : 'Awaiting valid data'}
            </p>
          </CardContent>
        </Card>

        <Card className="bg-[var(--status-success-bg)] border-emerald-500/30">
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--status-success)]">
              <span>Potential Savings</span>
              <ArrowDownRight className="h-4 w-4" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--status-success)]">
              {fmt(analysis.potentialSavings)}
            </p>
            <p className="mt-1 text-xs font-medium text-[var(--status-success)]">
              {analysis.potentialSavings > 0
                ? `${formatPercent(analysis.potentialSavingsPercent)} vs highest offer`
                : 'Compare 2+ offers to compute'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between text-xs font-medium text-[var(--text-secondary)]">
              <span>Avg All-Inclusive / SFT</span>
              <BarChart3 className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-bold tabular-nums text-[var(--text-primary)]">
              {analysis.averageAllInclusivePerSft > 0
                ? fmt(analysis.averageAllInclusivePerSft)
                : '—'}
            </p>
            <p className="mt-1 text-xs text-[var(--text-muted)]">
              {analysis.cheapestPerSftOption
                ? `Best/SFT: ${fmt(
                    analysis.cheapestPerSftOption.breakdown.allInclusivePricePerSft
                  )}`
                : 'Per SFT across complete offers'}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Best Value Recommendation OR Incomplete Data Warning */}
      {analysis.incompleteProperties.length > 0 ? (
        <Card className="border-amber-500/40 bg-[var(--status-warning-bg)]">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-[var(--status-warning)]">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
              Incomplete Cost Data — Best Value Recommendation Paused
            </CardTitle>
            <CardDescription className="text-[var(--text-primary)]">
              One or more offers in this comparison are missing required cost inputs (such as flat size or base/package price). Complete the missing fields before relying on a final winner.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-0 space-y-2">
            {analysis.incompleteProperties.map((inc) => (
              <div
                key={inc.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/30 bg-[var(--surface-card)] px-3.5 py-2.5 text-sm"
              >
                <div>
                  <span className="font-semibold text-[var(--text-primary)]">
                    {inc.label}
                  </span>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {inc.reasons.join(' ')}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onEditProperty(inc.id)}
                >
                  Complete Offer
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : analysis.canRecommendBestValue && analysis.cheapestOption ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <Card className="lg:col-span-7 border-emerald-500/40 bg-[var(--status-success-bg)]/60">
            <CardHeader className="pb-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2 text-[var(--status-success)]">
                  <Award className="h-5 w-5" aria-hidden="true" />
                  Best Value Recommendation
                </CardTitle>
                <Badge variant="success">Lowest Total Purchase Cost</Badge>
              </div>
              <CardDescription className="text-base font-semibold text-[var(--text-primary)]">
                {getOfferDisplayName(analysis.cheapestOption.offer)} —{' '}
                <span className="tabular-nums">
                  {fmt(analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost)}
                </span>
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-1 space-y-2">
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Why this offer ranks #1 (based on final purchase cost):
              </p>
              <ul className="space-y-1.5 text-sm text-[var(--text-primary)]">
                {analysis.bestValueReasons.map((reason, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2
                      className="h-4 w-4 shrink-0 mt-0.5 text-[var(--status-success)]"
                      aria-hidden="true"
                    />
                    <span>{reason}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>

          <Card className="lg:col-span-5">
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Savings &amp; Price Insights</CardTitle>
              <CardDescription>
                Highlights hidden charges and true total-cost differences
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-1">
              <ul className="space-y-2 text-sm text-[var(--text-secondary)]">
                {analysis.insights.map((insight, idx) => (
                  <li
                    key={idx}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-[var(--text-primary)]"
                  >
                    {insight}
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="p-4 text-sm text-[var(--text-secondary)]">
            Add or select at least <strong>2 complete property offers</strong> to unlock Best Value recommendations and savings insights.
          </CardContent>
        </Card>
      )}

      {/* 4 Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Chart 1: Total Purchase Cost Comparison */}
        <Card>
          <CardHeader>
            <CardTitle>Total Purchase Cost Comparison</CardTitle>
            <CardDescription>
              Final estimated out-of-pocket cost per property (green = lowest)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={56} />
                  <Tooltip
                    formatter={(value) => fmt(Number(value ?? 0))}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.fullName ?? ''
                    }
                  />
                  <Bar dataKey="finalCost" name="Total Purchase Cost" radius={[6, 6, 0, 0]}>
                    {chartData.map((entry) => (
                      <Cell
                        key={entry.id}
                        fill={
                          entry.isCheapest
                            ? '#059669'
                            : entry.isMostExpensive
                            ? '#dc2626'
                            : '#1d4ed8'
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Chart 2: Cost Breakdown by Property (Stacked Bar) */}
        <Card>
          <CardHeader>
            <CardTitle>Cost Breakdown by Property</CardTitle>
            <CardDescription>
              Base/Package vs Floor Rise, Amenities/Parking, Taxes/Reg &amp; Handover
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={56} />
                  <Tooltip formatter={(value) => fmt(Number(value ?? 0))} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Bar dataKey="baseOrPackage" stackId="a" name="Base / Package" fill="#0f294a" />
                  <Bar dataKey="floorRise" stackId="a" name="Floor Rise & Facing" fill="#0284c7" />
                  <Bar dataKey="amenitiesAndParking" stackId="a" name="Amenities & Parking" fill="#6366f1" />
                  <Bar dataKey="taxesAndReg" stackId="a" name="GST & Registration" fill="#f59e0b" />
                  <Bar dataKey="otherExpenses" stackId="a" name="Handover & Other" fill="#ef4444" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Chart 3: Additional Charges Comparison */}
        <Card>
          <CardHeader>
            <CardTitle>Additional Charges Comparison</CardTitle>
            <CardDescription>
              All extra costs added on top of the quoted base or package price
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={56} />
                  <Tooltip formatter={(value) => fmt(Number(value ?? 0))} />
                  <Bar
                    dataKey="additionalCharges"
                    name="Total Additional Charges"
                    fill="#d97706"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Chart 4: Basic Price vs Final Price */}
        <Card>
          <CardHeader>
            <CardTitle>Basic / Quoted Price vs Final Purchase Cost</CardTitle>
            <CardDescription>
              Visualizes the gap between headline quote and true total outlay
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="h-64 sm:h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={56} />
                  <Tooltip formatter={(value) => fmt(Number(value ?? 0))} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="basicPriceRef"
                    name="Basic / Package Quote"
                    fill="#64748b"
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="finalCost"
                    name="Final Purchase Cost"
                    fill="#1d4ed8"
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {chartData.some((c) => c.landValue > 0) && (
          <Card className="lg:col-span-2">
            <CardHeader>
              <CardTitle>UDS Land Value vs Net Structure &amp; Charges Cost</CardTitle>
              <CardDescription>
                Shows how much of each offer&apos;s total cost goes toward actual UDS land equity vs construction &amp; charges
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-64 sm:h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartData} margin={{ top: 10, right: 12, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.25} />
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis tickFormatter={fmtCompact} tick={{ fontSize: 11 }} width={56} />
                    <Tooltip formatter={(value) => fmt(Number(value ?? 0))} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <Bar
                      dataKey="landValue"
                      stackId="uds"
                      name="Est. UDS Land Value"
                      fill="#059669"
                    />
                    <Bar
                      dataKey="structureCost"
                      stackId="uds"
                      name="Net Structure & Other Charges"
                      fill="#3b82f6"
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
