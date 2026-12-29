import * as React from 'react';
import { AlertTriangle, Calculator, CheckCircle2, Info, ShieldCheck } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import type {
  CurrencyCode,
  NumberingSystem,
  PropertyCostBreakdown,
  PropertyOffer,
} from '@/types/property';
import { resolveExpenseCostSheetSection } from '@/services/costSheetBuilder';
import {
  computeOfferLoanEligibleBreakdown,
  computeSection194IaTds,
} from '@/engine/loanCalculator';
import {
  CashReadinessBadge,
  useFundingAccountsState,
} from '@/components/comparison/FundingAccountsSection';
import { formatCurrency, roundCurrency } from '@/utils/formatters';
import { Badge, Card, CardContent, CardHeader, CardTitle, Label, NumericTextInput, Select } from '@/components/ui/primitives';

interface CostBreakdownPanelProps {
  offer: PropertyOffer;
  breakdown: PropertyCostBreakdown;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  compact?: boolean;
}

export function CostBreakdownPanel({
  offer,
  breakdown,
  currency,
  numberingSystem,
  compact = false,
}: CostBreakdownPanelProps) {
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const imp = breakdown.impliedPackage;
  const [downPaymentPct, setDownPaymentPct] = React.useState<number>(20);
  const [dpBasis, setDpBasis] = React.useState<
    'a_gst_corpus_maint' | 'basic_a_gst' | 'basic_a' | 'a_gst_c' | 'grand_total'
  >('a_gst_corpus_maint');
  const [panelTab, setPanelTab] = React.useState<'summary' | 'audit' | 'loan'>('summary');
  const { summary: accountsSummary } = useFundingAccountsState();

  const safeDpPct = Math.min(100, Math.max(0, downPaymentPct));
  const loanEligible = computeOfferLoanEligibleBreakdown(offer, breakdown);
  const basicA = loanEligible.basicCostA;
  const countedGstForLoan = loanEligible.countedGst;
  const secCForLoan = breakdown.otherExpenses.items
    .filter(
      (e) =>
        e.countedInTotal &&
        !e.includedInQuotedPrice &&
        resolveExpenseCostSheetSection(e) === 'section_c'
    )
    .reduce((s, e) => s + e.amount, 0);
  const dpTargetAmount =
    dpBasis === 'basic_a'
      ? basicA
      : dpBasis === 'basic_a_gst'
      ? roundCurrency(basicA + countedGstForLoan)
      : dpBasis === 'a_gst_corpus_maint'
      ? loanEligible.eligibleLoanBase
      : dpBasis === 'a_gst_c'
      ? roundCurrency(basicA + countedGstForLoan + secCForLoan)
      : breakdown.totalEstimatedPurchaseCost;
  const downPaymentAmount = roundCurrency(dpTargetAmount * (safeDpPct / 100));
  const bankLoanAmount = roundCurrency(dpTargetAmount - downPaymentAmount);
  const nonLoanableExtras = roundCurrency(
    Math.max(0, breakdown.totalEstimatedPurchaseCost - dpTargetAmount)
  );
  const totalCashRequired = roundCurrency(downPaymentAmount + nonLoanableExtras);

  const summaryRows = [
    {
      label:
        offer.pricingMode === 'all_inclusive'
          ? '1. Quoted Package Price'
          : '1. Basic Price',
      amount:
        offer.pricingMode === 'all_inclusive'
          ? breakdown.quotedPackagePrice
          : breakdown.basicPrice,
      note:
        offer.pricingMode === 'all_inclusive'
          ? imp
            ? `Implied Net Base: ${fmt(imp.impliedBasicPrice)} (${fmt(
                imp.impliedBasicPricePerSft
              )}/SFT)`
            : 'All-inclusive base quote'
          : `${offer.basicInfo.flatSizeSft} SFT × ${fmt(
              breakdown.effectiveBasicPricePerSft
            )}/SFT`,
      included: false,
    },
    {
      label: '2. Floor Rise',
      amount: breakdown.floorRise.amount,
      note: breakdown.floorRise.explanation,
      included: breakdown.floorRise.includedInPackage,
    },
    {
      label: `3. Facing Charges (${offer.basicInfo.facing || 'Facing'})`,
      amount: breakdown.facingCharges.amount,
      note: breakdown.facingCharges.explanation,
      included: breakdown.facingCharges.includedInPackage,
    },
    {
      label: '4. Amenities (Incl. Clubhouse & Facilities)',
      amount: breakdown.amenities.totalAdded,
      note: breakdown.amenities.explanation,
      included:
        breakdown.amenities.totalAdded === 0 &&
        breakdown.amenities.includedItems.length > 0,
    },
    {
      label: '5. Parking',
      amount: breakdown.parking.totalAdded,
      note: breakdown.parking.explanation,
      included:
        breakdown.parking.totalAdded === 0 &&
        breakdown.parking.includedItems.length > 0,
    },
    {
      label: '6. GST',
      amount: breakdown.gst.amount,
      note: breakdown.gst.explanation,
      included: breakdown.gst.includedInPackage,
      estimated: breakdown.gst.isEstimated,
    },
    {
      label: '7. Registration Fee',
      amount: breakdown.registration.registrationFee,
      note: breakdown.registration.explanation,
      included: breakdown.registration.includedInPackage,
      estimated: breakdown.registration.isEstimated,
    },
    {
      label: '8. Stamp Duty & Transfer',
      amount:
        breakdown.registration.stampDuty + breakdown.registration.transferCharges,
      note: breakdown.registration.includedInPackage
        ? 'Included in quoted price'
        : `Stamp duty ${fmt(breakdown.registration.stampDuty)} + Transfer ${fmt(
            breakdown.registration.transferCharges
          )}`,
      included: breakdown.registration.includedInPackage,
      estimated: breakdown.registration.isEstimated,
    },
    {
      label: '9. Other & Handover Expenses',
      amount: breakdown.otherExpenses.totalAdded,
      note: breakdown.otherExpenses.explanation,
      included: false,
    },
  ];

  return (
    <div className="space-y-4">
      {/* Headline Total Card */}
      <Card className="border-blue-200 bg-blue-50/70 dark:border-blue-800 dark:bg-blue-950/30">
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--brand-primary)]">
                Total Estimated Purchase Cost
              </p>
              <p className="mt-1 text-2xl sm:text-3xl font-bold tabular-nums text-[var(--text-primary)]">
                {fmt(breakdown.totalEstimatedPurchaseCost)}
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {breakdown.isEstimated && (
                <Badge variant="warning">Estimated Rates</Badge>
              )}
              <Badge variant="primary">
                {offer.pricingMode === 'all_inclusive'
                  ? 'All-Inclusive Mode'
                  : 'Itemized Mode'}
              </Badge>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--border-subtle)] pt-3 text-xs">
            <div>
              <span className="text-[var(--text-secondary)] block">All-Inclusive / SFT</span>
              <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                {offer.basicInfo.flatSizeSft > 0
                  ? `${fmt(breakdown.allInclusivePricePerSft)}/SFT`
                  : 'Enter SFT'}
              </span>
            </div>
            <div>
              <span className="text-[var(--text-secondary)] block">
                {imp ? 'Implied Net Base / SFT' : 'Additional Over Base'}
              </span>
              <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                {imp
                  ? `${fmt(imp.impliedBasicPricePerSft)}/SFT`
                  : `+${fmt(breakdown.totalAdditionalCharges)}`}
              </span>
            </div>
            {breakdown.otherExpenses.totalAdded > 0 && (() => {
              const secC = breakdown.otherExpenses.items
                .filter(
                  (e) =>
                    e.countedInTotal &&
                    !e.includedInQuotedPrice &&
                    resolveExpenseCostSheetSection(e) === 'section_c'
                )
                .reduce((s, e) => s + e.amount, 0);
              const secD = breakdown.otherExpenses.items
                .filter(
                  (e) =>
                    e.countedInTotal &&
                    !e.includedInQuotedPrice &&
                    resolveExpenseCostSheetSection(e) === 'section_d'
                )
                .reduce((s, e) => s + e.amount, 0);
              const beforeAll = breakdown.totalEstimatedPurchaseCost - breakdown.otherExpenses.totalAdded;
              return (
                <div className="col-span-2 space-y-1 border-t border-[var(--border-subtle)] pt-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[var(--text-secondary)]">Total (A + B) Before C &amp; D</span>
                    <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                      {fmt(beforeAll)}
                    </span>
                  </div>
                  {(secC > 0 || secD > 0) && (
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                      <span>
                        Sec C (Corpus/Maint/Doc): <strong>{fmt(secC)}</strong>
                        {secD > 0 && (
                          <>
                            {' '}
                            · A+B+C: <strong>{fmt(beforeAll + secC)}</strong>
                          </>
                        )}
                      </span>
                      {secD > 0 && (
                        <span>
                          Sec D (Water/Utilities): <strong>{fmt(secD)}</strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </CardContent>
      </Card>

      {/* Segmented Panel Tabs so full details stay in a single viewport without scrolling */}
      {!compact && (
        <div
          role="tablist"
          aria-label="Cost Inspector Views"
          className="grid grid-cols-3 gap-1 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={panelTab === 'summary'}
            onClick={() => setPanelTab('summary')}
            className={`rounded-lg py-1.5 px-2 text-xs font-semibold transition-all cursor-pointer ${
              panelTab === 'summary'
                ? 'bg-[var(--surface-card)] text-[var(--brand-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Summary
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={panelTab === 'audit'}
            onClick={() => setPanelTab('audit')}
            className={`rounded-lg py-1.5 px-2 text-xs font-semibold transition-all cursor-pointer ${
              panelTab === 'audit'
                ? 'bg-[var(--surface-card)] text-[var(--brand-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Audit ({breakdown.auditTrail.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={panelTab === 'loan'}
            onClick={() => setPanelTab('loan')}
            className={`rounded-lg py-1.5 px-2 text-xs font-semibold transition-all cursor-pointer ${
              panelTab === 'loan'
                ? 'bg-[var(--surface-card)] text-[var(--brand-primary)] shadow-xs'
                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            Loan &amp; UDS
          </button>
        </div>
      )}

      {/* TAB 1: SUMMARY & VISUAL CHART */}
      <div className={compact || panelTab === 'summary' ? 'space-y-3' : 'hidden'}>
      {/* Graphical Cost Composition Ring */}
      {!compact && breakdown.totalEstimatedPurchaseCost > 0 && (() => {
        const taxesB = roundCurrency(
          (breakdown.gst.includedInPackage ? 0 : breakdown.gst.amount) +
            (breakdown.registration.includedInPackage ? 0 : breakdown.registration.totalAdded)
        );
        const secDTotal = breakdown.otherExpenses.items
          .filter(
            (e) =>
              e.countedInTotal &&
              !e.includedInQuotedPrice &&
              resolveExpenseCostSheetSection(e) === 'section_d'
          )
          .reduce((s, e) => s + e.amount, 0);

        const pieSlices = [
          { name: 'Property (A)', value: basicA, color: '#0f294a' },
          { name: 'Taxes & Reg (B)', value: taxesB, color: '#2563eb' },
          { name: 'Corpus/Maint/Doc (C)', value: secCForLoan, color: '#d97706' },
          { name: 'Water/Utilities (D)', value: secDTotal, color: '#059669' },
        ].filter((s) => s.value > 0);

        if (pieSlices.length === 0) return null;

        return (
          <Card>
            <CardContent className="p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                  Visual Cost Composition
                </span>
                <span className="text-[11px] text-[var(--text-muted)]">A + B + C + D Split</span>
              </div>
              <div className="grid grid-cols-12 gap-2 items-center">
                <div className="col-span-5 h-28">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieSlices}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={26}
                        outerRadius={46}
                        paddingAngle={2}
                      >
                        {pieSlices.map((slice, idx) => (
                          <Cell key={idx} fill={slice.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val) => fmt(Number(val ?? 0))} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="col-span-7 space-y-1.5 text-[11px]">
                  {pieSlices.map((slice) => {
                    const pct = roundCurrency(
                      (slice.value / breakdown.totalEstimatedPurchaseCost) * 100
                    );
                    return (
                      <div key={slice.name} className="flex items-center justify-between gap-1.5">
                        <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)] truncate">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: slice.color }}
                          />
                          {slice.name}
                        </span>
                        <span className="font-semibold tabular-nums text-[var(--text-primary)] whitespace-nowrap">
                          {pct}%
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </CardContent>
          </Card>
        );
      })()}

      {/* Component Breakdown */}
      <Card>
        <CardHeader className="p-4 pb-1.5">
          <CardTitle className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
            Cost Component Summary
          </CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-[var(--border-subtle)] p-4 pt-0">
          {summaryRows.map((row) => (
            <div
              key={row.label}
              className="flex items-center justify-between gap-2 py-1.5 text-xs"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 font-medium text-[var(--text-primary)]">
                  <span className="truncate">{row.label}</span>
                  {row.included && <Badge variant="success">Included</Badge>}
                  {row.estimated && !row.included && (
                    <Badge variant="warning">Est.</Badge>
                  )}
                </div>
              </div>
              <span className="shrink-0 font-semibold tabular-nums text-[var(--text-primary)]">
                {row.included ? fmt(0) : fmt(row.amount)}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
      </div>

      {/* TAB 3: LOAN & UDS */}
      <div className={!compact && panelTab === 'loan' ? 'space-y-3' : 'hidden'}>
      {/* Down Payment, Bank Loan & Total Cash Needed */}
      {breakdown.totalEstimatedPurchaseCost > 0 && (
        <Card>
          <CardContent className="p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                Loan &amp; Total Cash Needed ({safeDpPct}% Down)
              </span>
              <div className="flex items-center gap-1.5">
                <Label htmlFor="bd-dp-pct" className="text-[11px] text-[var(--text-secondary)]">
                  %
                </Label>
                <NumericTextInput
                  id="bd-dp-pct"
                  max={100}
                  className="w-14 min-h-7 py-0.5 px-2 text-xs"
                  value={downPaymentPct}
                  onValueChange={setDownPaymentPct}
                />
                <Select
                  aria-label="Loanable basis"
                  className="min-h-7 py-0.5 text-xs"
                  value={dpBasis}
                  onChange={(e) =>
                    setDpBasis(
                      e.target.value as
                        | 'a_gst_corpus_maint'
                        | 'basic_a_gst'
                        | 'basic_a'
                        | 'a_gst_c'
                        | 'grand_total'
                    )
                  }
                >
                  <option value="a_gst_corpus_maint">A + GST + Corpus + Maint.</option>
                  <option value="basic_a_gst">A + GST (Excl. Corpus/Maint.)</option>
                  <option value="basic_a">Basic (A) only (Excl. GST)</option>
                  <option value="a_gst_c">A + GST + Sec C (Incl. Doc Fee)</option>
                  <option value="grand_total">of Grand Total</option>
                </Select>
              </div>
            </div>
            <p className="text-[11px] text-[var(--text-muted)] tabular-nums">
              Loan Base: <strong className="text-[var(--text-primary)]">{fmt(dpTargetAmount)}</strong>
              {dpBasis === 'a_gst_corpus_maint' && loanEligible.corpusAndMaintenance > 0 && (
                <> (Basic A {fmt(basicA)} + GST {fmt(countedGstForLoan)} + Corpus/Maint {fmt(loanEligible.corpusAndMaintenance)})</>
              )}
            </p>
            <div className="grid grid-cols-2 gap-2.5 text-xs pt-1">
              <div className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-2.5">
                <span className="block text-[var(--text-secondary)]">
                  {safeDpPct}% Down Payment
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                  {fmt(downPaymentAmount)}
                </span>
                {nonLoanableExtras === 0 && (
                  <CashReadinessBadge
                    requiredCash={downPaymentAmount}
                    usableCash={accountsSummary.usableCash}
                    grossBalance={accountsSummary.grossBalance}
                    alreadyPaid={accountsSummary.totalAlreadyPaid}
                    fmt={fmt}
                  />
                )}
              </div>
              <div className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-2.5">
                <span className="block text-[var(--text-secondary)]">
                  Est. Bank Loan ({roundCurrency(100 - safeDpPct)}%)
                </span>
                <span className="text-sm font-bold tabular-nums text-[var(--brand-primary)]">
                  {fmt(bankLoanAmount)}
                </span>
              </div>
              {nonLoanableExtras > 0 && (
                <>
                  <div className="rounded-lg bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-2.5">
                    <span className="block text-[var(--text-secondary)]">
                      Excluded Reg, Doc &amp; Handover
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-[var(--text-primary)]">
                      +{fmt(nonLoanableExtras)}
                    </span>
                  </div>
                  <div className="rounded-lg bg-amber-50/75 dark:bg-amber-950/30 border border-amber-500/35 p-2.5">
                    <span className="block font-medium text-amber-900 dark:text-amber-200">
                      Total Cash You Need
                    </span>
                    <span className="text-sm font-bold tabular-nums text-amber-950 dark:text-amber-100">
                      {fmt(totalCashRequired)}
                    </span>
                    <CashReadinessBadge
                      requiredCash={totalCashRequired}
                      usableCash={accountsSummary.usableCash}
                      grossBalance={accountsSummary.grossBalance}
                      alreadyPaid={accountsSummary.totalAlreadyPaid}
                      fmt={fmt}
                    />
                  </div>
                </>
              )}
            </div>
            {currency === 'INR' && bankLoanAmount > 7500000 && safeDpPct < 25 && (
              <p className="text-[11px] text-[var(--status-warning)]">
                Note: For loans above ₹75 lakh, banks commonly cap LTV at 75% (25% down payment).
              </p>
            )}
            {(basicA >= 5000000 || bankLoanAmount >= 5000000) && (() => {
              const consideration =
                basicA > 0 ? basicA : breakdown.quotedPackagePrice;
              const tds194Ia = computeSection194IaTds(consideration);
              if (!tds194Ia.applicable) return null;
              return (
                <div className="rounded-lg border border-indigo-400/30 bg-indigo-50/70 dark:bg-indigo-950/30 px-3 py-2 text-[11px] text-[var(--text-secondary)] space-y-0.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[var(--text-primary)]">
                    <span>Sec 194-IA Property TDS (1% · Form 26QB)</span>
                    <span className="font-mono-num text-[#4f5ce3]">
                      {fmt(tds194Ia.tdsAmount)} (withheld from seller)
                    </span>
                  </div>
                  <p>
                    Applies at ≥ ₹50L property consideration (even if loan is ≤ ₹50L). Pay 1% directly via Form 26QB &amp; remit 99% ({fmt(tds194Ia.netToSellerAfterTds)}) to seller/builder — not an extra property cost.
                  </p>
                </div>
              );
            })()}
          </CardContent>
        </Card>
      )}

      {/* UDS & Estimated Land Value Equity */}
      {breakdown.uds.hasUdsData && (
        <Card className="border-amber-500/30 bg-amber-50/40 dark:bg-amber-950/20">
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-[var(--text-primary)]">
              UDS &amp; Land Value Breakdown
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="block text-[var(--text-secondary)]">UDS Land Share</span>
              <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                {breakdown.uds.udsSqYds} Sq.Yds ({breakdown.uds.udsSft} SFT)
              </span>
            </div>
            <div>
              <span className="block text-[var(--text-secondary)]">Total Cost / Sq.Yd UDS</span>
              <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                {breakdown.uds.totalCostPerUdsSqYd > 0
                  ? fmt(breakdown.uds.totalCostPerUdsSqYd)
                  : '—'}
              </span>
            </div>
            {breakdown.uds.landValue > 0 && (
              <>
                <div>
                  <span className="block text-[var(--text-secondary)]">
                    Est. Land Value ({breakdown.uds.landSharePercentOfTotal}%)
                  </span>
                  <span className="font-bold tabular-nums text-[var(--status-success)]">
                    {fmt(breakdown.uds.landValue)}
                  </span>
                </div>
                <div>
                  <span className="block text-[var(--text-secondary)]">
                    Net Structure (Total − Land)
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--text-primary)]">
                    {fmt(breakdown.uds.effectiveStructureCost)}
                    {breakdown.uds.structureCostPerFlatSft > 0
                      ? ` (${fmt(breakdown.uds.structureCostPerFlatSft)}/SFT)`
                      : ''}
                  </span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      )}

      </div>

      {/* Reverse / Implied Base Price Box for All-Inclusive Packages */}
      {imp && (
        <Card className="border-emerald-500/35 bg-[var(--status-success-bg)]/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-sm text-[var(--status-success)]">
              <Calculator className="h-4 w-4" aria-hidden="true" />
              Implied Base Price (Inside {fmt(breakdown.quotedPackagePrice)} Package)
            </CardTitle>
          </CardHeader>
          <CardContent className="pt-0 space-y-2 text-xs">
            <div className="flex items-baseline justify-between">
              <span className="font-medium text-[var(--text-secondary)]">
                Base Price (After Removing Floor Rise &amp; Facing):
              </span>
              <span className="text-base font-bold tabular-nums text-[var(--status-success)]">
                {fmt(imp.impliedBasicPrice)}
                {offer.basicInfo.flatSizeSft > 0 && (
                  <span className="ml-1.5 text-xs font-semibold">
                    ({fmt(imp.impliedBasicPricePerSft)}/SFT)
                  </span>
                )}
              </span>
            </div>
            <div className="flex items-baseline justify-between border-b border-emerald-500/20 pb-2">
              <span className="font-medium text-[var(--text-secondary)]">
                Base Price (Including Floor Rise &amp; Facing):
              </span>
              <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                {fmt(imp.impliedBasicPrice + imp.includedFloorRise + imp.includedFacingCharges)}
                {offer.basicInfo.flatSizeSft > 0 && (
                  <span className="ml-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                    ({fmt(Math.round((imp.impliedBasicPrice + imp.includedFloorRise + imp.includedFacingCharges) / offer.basicInfo.flatSizeSft))}/SFT)
                  </span>
                )}
              </span>
            </div>
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 text-[var(--text-secondary)]">
              <div className="flex justify-between">
                <span>Included GST:</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">
                  {fmt(imp.includedGst)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Incl. Reg &amp; Stamp:</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">
                  {fmt(imp.includedRegistration + imp.includedStampDuty + imp.includedTransferCharges)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Incl. Amenities:</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">
                  {fmt(imp.includedAmenities)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Incl. Parking:</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">
                  {fmt(imp.includedParking)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Incl. Floor Rise:</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">
                  {fmt(imp.includedFloorRise)}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Incl. Facing:</span>
                <span className="font-medium tabular-nums text-[var(--text-primary)]">
                  {fmt(imp.includedFacingCharges)}
                </span>
              </div>
            </div>
            {(imp.includedFloorRise > 0 || imp.includedFacingCharges > 0) && (
              <div className="rounded bg-[var(--surface-card)]/70 px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)] space-y-0.5">
                {imp.includedFloorRise > 0 && (
                  <div>
                    <strong>Floor Rise:</strong> {breakdown.floorRise.explanation.replace(/^Included in quoted price \(|\)$/g, '')} = {fmt(imp.includedFloorRise)}
                  </div>
                )}
                {imp.includedFacingCharges > 0 && (
                  <div>
                    <strong>Facing:</strong> {breakdown.facingCharges.explanation.replace(/^Included in quoted price \(|\)$/g, '')} = {fmt(imp.includedFacingCharges)}
                  </div>
                )}
              </div>
            )}
            <p className="text-[11px] text-[var(--text-muted)] pt-1">
              {imp.formulaExplanation}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Warnings */}
      {breakdown.warnings.length > 0 && (
        <div className="space-y-1.5" role="region" aria-label="Calculation Warnings">
          {breakdown.warnings.map((w) => (
            <div
              key={w.code}
              className={
                w.severity === 'error'
                  ? 'flex items-start gap-2 rounded-xl border border-red-500/30 bg-[var(--status-danger-bg)] px-3 py-2 text-[11px] text-[var(--status-danger)]'
                  : w.severity === 'warning'
                  ? 'flex items-start gap-2 rounded-xl border border-amber-500/30 bg-[var(--status-warning-bg)] px-3 py-2 text-[11px] text-[var(--status-warning)]'
                  : 'flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-[11px] text-[var(--text-secondary)]'
              }
            >
              {w.severity === 'info' ? (
                <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              ) : (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" aria-hidden="true" />
              )}
              <span>{w.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* TAB 2: FULL AUDIT TRAIL */}
      {!compact && (
        <div className={panelTab === 'audit' ? 'block' : 'hidden'}>
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-sm">
                <ShieldCheck className="h-4 w-4 text-[var(--status-success)]" aria-hidden="true" />
                Calculation Audit Trail
              </CardTitle>
              <span className="text-xs text-[var(--text-muted)]">
                {breakdown.auditTrail.length} line items
              </span>
            </div>
          </CardHeader>
          <CardContent className="pt-0">
            <div className="space-y-2 max-h-[60vh] overflow-y-auto pr-1">
              {breakdown.auditTrail.map((line) => (
                <div
                  key={line.key}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[var(--text-primary)]">
                        {line.label}
                      </span>
                      <Badge variant="neutral">{line.category}</Badge>
                      {line.status === 'included_in_quote' && (
                        <Badge variant="success">
                          <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                          Included (₹0 extra)
                        </Badge>
                      )}
                      {line.status === 'not_applicable' && (
                        <Badge variant="neutral">N/A</Badge>
                      )}
                      {line.status === 'excluded' && (
                        <Badge variant="warning">Excluded by setting</Badge>
                      )}
                      {line.isManualOverride && (
                        <Badge variant="primary">Manual Override</Badge>
                      )}
                      {line.status === 'counted' && (
                        <Badge variant={line.isEstimated ? 'warning' : 'success'}>
                          {line.isEstimated ? 'Estimated' : 'Confirmed'}
                        </Badge>
                      )}
                    </div>
                    <p className="mt-0.5 text-[var(--text-secondary)]">{line.formula}</p>
                  </div>
                  <div className="shrink-0 text-right font-semibold tabular-nums text-[var(--text-primary)]">
                    {fmt(line.countedAmount)}
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
        </div>
      )}
    </div>
  );
}
