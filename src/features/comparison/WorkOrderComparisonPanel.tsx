import * as React from 'react';
import {
  AlertTriangle,
  Banknote,
  Building2,
  CheckCircle2,
  FileWarning,
  Landmark,
  Scale,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import type {
  ComparisonItem,
  CurrencyCode,
  NumberingSystem,
} from '@/types/property';
import { getOfferDisplayName } from '@/engine/comparisonEngine';
import {
  compareFullRegistrationVsWorkOrder,
  computeOfferLoanEligibleBreakdown,
  type WorkOrderExecutionParty,
} from '@/engine/loanCalculator';
import { formatCurrency, formatPercent, roundCurrency } from '@/utils/formatters';
import {
  computeCashReadiness,
} from '@/services/fundingAccountsService';
import {
  useFundingAccountsState,
} from '@/features/account-balance';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  NumericTextInput,
  Select,
} from '@/shared/ui';

interface WorkOrderComparisonPanelProps {
  items: ComparisonItem[];
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  requestedOfferId?: string | null;
  requestedSeq?: number;
  onOpenAccounts?: () => void;
}

export function WorkOrderComparisonPanel({
  items,
  currency,
  numberingSystem,
  requestedOfferId,
  requestedSeq,
  onOpenAccounts,
}: WorkOrderComparisonPanelProps) {
  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);
  const { summary: accountsSummary } = useFundingAccountsState();

  const [selectedOfferId, setSelectedOfferId] = React.useState<string>(
    () => items[0]?.offer.id ?? ''
  );
  const [totalPropertyValue, setTotalPropertyValue] = React.useState<number>(() => {
    const first = items[0];
    if (!first) return 10000000;
    const b = first.breakdown;
    const derived =
      b.basicPrice +
      (b.floorRise.includedInPackage ? 0 : b.floorRise.amount) +
      (b.facingCharges.includedInPackage ? 0 : b.facingCharges.amount) +
      b.amenities.totalAdded +
      b.parking.totalAdded;
    return derived > 0 ? roundCurrency(derived) : roundCurrency(b.quotedPackagePrice || 10000000);
  });

  const [executionParty, setExecutionParty] =
    React.useState<WorkOrderExecutionParty>('buyer_side');
  const [registrationSharePercent, setRegistrationSharePercent] = React.useState<number>(51);
  const [fullRegGstPercent, setFullRegGstPercent] = React.useState<number>(5);
  const [fullRegStampDutyPercent, setFullRegStampDutyPercent] = React.useState<number>(7.5);
  const [splitRegGstPercent, setSplitRegGstPercent] = React.useState<number>(5);
  const [splitRegStampDutyPercent, setSplitRegStampDutyPercent] = React.useState<number>(7.5);
  const [workOrderGstPercent, setWorkOrderGstPercent] = React.useState<number>(18);
  const [workOrderStampDutyPercent, setWorkOrderStampDutyPercent] = React.useState<number>(0);
  const [sroGuidelineValue, setSroGuidelineValue] = React.useState<number>(0);
  const [ltvPercent, setLtvPercent] = React.useState<number>(80);
  const [corpusAndMaint, setCorpusAndMaint] = React.useState<number>(() => {
    const first = items[0];
    if (!first) return 0;
    return computeOfferLoanEligibleBreakdown(first.offer, first.breakdown).corpusAndMaintenance;
  });
  const [includeGstAndCorpusInOptionALoan, setIncludeGstAndCorpusInOptionALoan] =
    React.useState<boolean>(true);
  const [workOrderIncludesCostInLoan, setWorkOrderIncludesCostInLoan] =
    React.useState<boolean>(true);
  const [workOrderLoanUsesFullCostSheet, setWorkOrderLoanUsesFullCostSheet] =
    React.useState<boolean>(false);
  const [workOrderLtvPercent, setWorkOrderLtvPercent] = React.useState<number>(75);
  const [buyerMarginalTaxSlabPercent, setBuyerMarginalTaxSlabPercent] =
    React.useState<number>(31.2);

  React.useEffect(() => {
    if (items.length === 0) return;
    if (!items.some((i) => i.offer.id === selectedOfferId)) {
      setSelectedOfferId(items[0].offer.id);
    }
  }, [items, selectedOfferId]);

  const handleSelectOffer = React.useCallback(
    (id: string) => {
      setSelectedOfferId(id);
      const found = items.find((i) => i.offer.id === id);
      if (!found) return;
      const elig = computeOfferLoanEligibleBreakdown(found.offer, found.breakdown);
      const val =
        elig.basicCostA > 0 ? elig.basicCostA : roundCurrency(found.breakdown.quotedPackagePrice);
      if (val > 0) setTotalPropertyValue(val);
      setCorpusAndMaint(elig.corpusAndMaintenance);
      if (found.offer.gst.applicable) {
        setFullRegGstPercent(found.offer.gst.percentage);
        setSplitRegGstPercent(found.offer.gst.percentage);
      }
      if (found.offer.registration.applicable) {
        const regCombined =
          found.offer.registration.registrationPercentage +
          (found.offer.taxMode === 'detailed'
            ? found.offer.registration.stampDutyPercentage
            : 0);
        if (regCombined > 0) {
          setFullRegStampDutyPercent(regCombined);
          setSplitRegStampDutyPercent(regCombined);
        }
      }
    },
    [items]
  );

  React.useEffect(() => {
    if (requestedOfferId) {
      handleSelectOffer(requestedOfferId);
    }
  }, [requestedOfferId, requestedSeq, handleSelectOffer]);

  const result = React.useMemo(
    () =>
      compareFullRegistrationVsWorkOrder({
        totalPropertyValue,
        executionParty,
        fullRegGstPercent,
        fullRegStampDutyPercent,
        registrationSharePercent,
        splitRegGstPercent,
        splitRegStampDutyPercent,
        workOrderGstPercent,
        workOrderStampDutyPercent,
        sroGuidelineValue,
        ltvPercent,
        additionalLoanEligibleCharges: corpusAndMaint,
        includeGstAndExtrasInOptionALoan: includeGstAndCorpusInOptionALoan,
        workOrderIncludesCostInLoan,
        workOrderLoanUsesFullCostSheet,
        workOrderLtvPercent,
        buyerMarginalTaxSlabPercent,
      }),
    [
      totalPropertyValue,
      executionParty,
      fullRegGstPercent,
      fullRegStampDutyPercent,
      registrationSharePercent,
      splitRegGstPercent,
      splitRegStampDutyPercent,
      workOrderGstPercent,
      workOrderStampDutyPercent,
      sroGuidelineValue,
      ltvPercent,
      corpusAndMaint,
      includeGstAndCorpusInOptionALoan,
      workOrderIncludesCostInLoan,
      workOrderLoanUsesFullCostSheet,
      workOrderLtvPercent,
      buyerMarginalTaxSlabPercent,
    ]
  );

  const workOrderCostsMore = result.taxDeltaWorkOrderMinusFull > 0;
  const workOrderSaves = result.taxDeltaWorkOrderMinusFull < 0;
  const optionASavesOutlay = Math.max(0, roundCurrency(result.splitGrandTotal - result.fullRegGrandTotal));
  const optionBSavesOutlay = Math.max(0, roundCurrency(result.fullRegGrandTotal - result.splitGrandTotal));

  const renderUpfrontCashStepBreakdown = (params: {
    upfrontCash: number;
    downPercent: number;
    downAmount: number;
    unfinancedAmount: number;
    loanBaseAmount: number;
    extraDeltaText?: string | null;
  }) => {
    const readiness = computeCashReadiness(
      params.upfrontCash,
      accountsSummary.usableCash,
      accountsSummary.totalAlreadyPaid
    );
    const hasAccountEntries = accountsSummary.grossBalance > 0 || readiness.alreadyPaid > 0;
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 space-y-2 flex flex-col justify-between">
        <div>
          <span className="text-[11px] text-[var(--text-muted)] block">
            Upfront Cash Needed
          </span>
          <strong className="text-sm tabular-nums text-[var(--text-primary)] block">
            {fmt(params.upfrontCash)}
          </strong>
          {params.extraDeltaText && (
            <span className="block text-[10px] font-medium text-[var(--status-danger)]">
              {params.extraDeltaText}
            </span>
          )}
        </div>

        <div className="space-y-1 text-[10px] text-[var(--text-secondary)] tabular-nums border-t border-[var(--border-subtle)] pt-1.5">
          <div className="flex items-center justify-between gap-2">
            <span>
              1. {params.downPercent}% Down (of {fmt(params.loanBaseAmount)}):
            </span>
            <strong className="text-[var(--text-primary)] shrink-0">{fmt(params.downAmount)}</strong>
          </div>
          <div className="flex items-center justify-between gap-2">
            <span>2. + Non-loanable Reg &amp; Extras:</span>
            <strong className="text-[var(--text-primary)] shrink-0">
              {fmt(params.unfinancedAmount)}
            </strong>
          </div>
          <div className="flex items-center justify-between gap-2 border-t border-dashed border-[var(--border-subtle)] pt-1 font-semibold text-[var(--text-primary)]">
            <span>= Total Cash Needed (1 + 2):</span>
            <span className="shrink-0">{fmt(params.upfrontCash)}</span>
          </div>

          {!hasAccountEntries ? (
            <span className="block text-[var(--text-muted)] pt-0.5">
              Add savings / token paid below to check net cash gap
            </span>
          ) : (
            <div className="border-t border-[var(--border-subtle)] pt-1 space-y-0.5">
              {readiness.alreadyPaid > 0 && (
                <>
                  <div className="flex items-center justify-between gap-2 text-[#4f5ce3]">
                    <span>− Already Paid (Token/Adv.):</span>
                    <span className="font-semibold shrink-0">−{fmt(readiness.alreadyPaid)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 font-semibold text-[var(--text-primary)]">
                    <span>= Remaining Cash to Pay Now:</span>
                    <span className="shrink-0">{fmt(readiness.remainingCashToPay)}</span>
                  </div>
                </>
              )}
              {accountsSummary.grossBalance > 0 && (
                <>
                  <div className="flex items-center justify-between gap-2">
                    <span>Your Usable Bank Balance:</span>
                    <span className="font-semibold text-[var(--text-primary)] shrink-0">
                      {fmt(readiness.usableCash)}
                    </span>
                  </div>
                  <div
                    className={`flex items-center justify-between gap-2 font-bold ${
                      readiness.canManage
                        ? 'text-[var(--status-success)]'
                        : 'text-[var(--status-danger)]'
                    }`}
                  >
                    <span>
                      {readiness.canManage
                        ? 'Surplus Left After Payment:'
                        : 'Extra Cash Still Needed:'}
                    </span>
                    <span className="shrink-0">
                      {readiness.canManage
                        ? `+${fmt(readiness.surplus)}`
                        : fmt(readiness.extraNeeded)}
                    </span>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <Scale className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                Work Order Concept ({result.registrationSharePercent}% Reg + {result.workOrderSharePercent}% Work Order) vs. Full 100% Registration
              </CardTitle>
              <CardDescription className="text-xs mt-1">
                Compare total taxes (Builder GST, Stamp Duty, 18% Works Contract GST), TDS obligations, bank loan impact, and which option actually saves you money.
              </CardDescription>
            </div>
            <Badge
              variant={
                result.recommendedApproach === 'full_registration'
                  ? 'success'
                  : result.recommendedApproach === 'work_order'
                  ? 'warning'
                  : 'neutral'
              }
            >
              {workOrderCostsMore
                ? `Full Registration Saves ${fmt(result.taxDeltaWorkOrderMinusFull)}`
                : workOrderSaves
                ? `Work Order Tax Diff: −${fmt(Math.abs(result.taxDeltaWorkOrderMinusFull))}`
                : 'Equal Direct Tax'}
            </Badge>
          </div>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Who Executes the 49% Work Order? */}
          <div className="rounded-2xl border border-[#4f5ce3]/25 bg-[#4f5ce3]/8 dark:bg-[#4f5ce3]/12 p-3.5 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Who Handles the {result.workOrderSharePercent}% Work Order?
              </span>
              <span className="text-[11px] text-[var(--text-muted)]">
                Important because 5% builder GST does not apply to independent buyer-side contractors.
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setExecutionParty('buyer_side')}
                aria-pressed={executionParty === 'buyer_side'}
                className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                  executionParty === 'buyer_side'
                    ? 'border-[#4f5ce3] bg-[var(--surface-card)] shadow-xs ring-1 ring-[#4f5ce3]/30'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)]/70 hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                    <UserCheck className="h-4 w-4 text-[#4f5ce3]" aria-hidden="true" />
                    Buyer-Side Work Order (Builder Refuses on Company Side)
                  </span>
                  {executionParty === 'buyer_side' && (
                    <CheckCircle2 className="h-4 w-4 text-[#4f5ce3]" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  You register ~{result.registrationSharePercent}% with the builder (semi-finished / deed value) and execute the remaining {result.workOrderSharePercent}% separately from your side at 18% GST.
                </p>
              </button>

              <button
                type="button"
                onClick={() => setExecutionParty('builder_side')}
                aria-pressed={executionParty === 'builder_side'}
                className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                  executionParty === 'builder_side'
                    ? 'border-[#4f5ce3] bg-[var(--surface-card)] shadow-xs ring-1 ring-[#4f5ce3]/30'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)]/70 hover:border-[var(--border-strong)]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--text-primary)]">
                    <Building2 className="h-4 w-4 text-[#4f5ce3]" aria-hidden="true" />
                    Builder / Company-Side Work Order Split
                  </span>
                  {executionParty === 'builder_side' && (
                    <CheckCircle2 className="h-4 w-4 text-[#4f5ce3]" aria-hidden="true" />
                  )}
                </div>
                <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                  Builder bills {result.registrationSharePercent}% via Sale Deed and {result.workOrderSharePercent}% via a company Construction/Finishing Work Order agreement.
                </p>
              </button>
            </div>
          </div>

          {/* Step 1: Configuration Inputs (Separated into Common Deal Setup, Option A, and Option B) */}
          <fieldset className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 p-4 space-y-4">
            <legend className="text-xs font-bold uppercase tracking-wider text-[var(--text-primary)] px-1">
              Step 1 · Select Offer, Property Cost &amp; Tax Rates
            </legend>

            {/* Row 1: Common Property & Buyer Profile (Shared across Option A & Option B) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-start">
              {items.length > 0 && (
                <div className="sm:col-span-2 lg:col-span-2 space-y-1">
                  <Label htmlFor="wo-offer-select" className="text-xs font-semibold block">
                    Selected Property Offer (or click &ldquo;Work Order&rdquo; on any card above)
                  </Label>
                  <p id="hint-wo-offer" className="text-[11px] text-[var(--text-muted)]">
                    Auto-fills flat value, corpus/maint, and GST/Reg rates from that offer.
                  </p>
                  <Select
                    id="wo-offer-select"
                    aria-describedby="hint-wo-offer"
                    value={selectedOfferId}
                    onChange={(e) => handleSelectOffer(e.target.value)}
                    className="min-h-10 text-xs"
                  >
                    {items.map((item) => (
                      <option key={item.offer.id} value={item.offer.id}>
                        {getOfferDisplayName(item.offer)} — {fmt(item.breakdown.totalEstimatedPurchaseCost)}
                      </option>
                    ))}
                  </Select>
                </div>
              )}

              <div className="space-y-1">
                <Label htmlFor="wo-total-val" className="text-xs font-semibold block">
                  Total Flat Cost Before Tax ({currency})
                </Label>
                <p id="hint-wo-total" className="text-[11px] text-[var(--text-muted)]">
                  100% unit + floor/facing + amenities value.
                </p>
                <NumericTextInput
                  id="wo-total-val"
                  aria-describedby="hint-wo-total"
                  value={totalPropertyValue}
                  onValueChange={setTotalPropertyValue}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="wo-corpus-maint" className="text-xs font-semibold block">
                  Corpus + Maint. ({currency})
                </Label>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Same handover fund added to both options.
                </p>
                <NumericTextInput
                  id="wo-corpus-maint"
                  blankZero
                  placeholder="e.g. 164700"
                  value={corpusAndMaint}
                  onValueChange={setCorpusAndMaint}
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <Label htmlFor="wo-ltv" className="text-xs font-semibold block">
                    Loan LTV (%)
                  </Label>
                  <p className="text-[10px] text-[var(--text-muted)]">Option A bank %</p>
                  <NumericTextInput
                    id="wo-ltv"
                    max={100}
                    className="min-h-10 px-2 text-xs"
                    value={ltvPercent}
                    onValueChange={setLtvPercent}
                    aria-label="Option A Home Loan LTV percent"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="wo-buyer-slab" className="text-xs font-semibold block">
                    Tax Slab (%)
                  </Label>
                  <p className="text-[10px] text-[var(--text-muted)]">Sec 56 check</p>
                  <NumericTextInput
                    id="wo-buyer-slab"
                    max={60}
                    className="min-h-10 px-2 text-xs"
                    value={buyerMarginalTaxSlabPercent}
                    onValueChange={setBuyerMarginalTaxSlabPercent}
                    aria-label="Buyer income tax slab percent"
                  />
                </div>
              </div>
            </div>

            {/* Row 2: Distinct Option A vs Option B Tax Rate Boxes */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 pt-1">
              {/* Option A Taxes Box */}
              <div className="lg:col-span-4 rounded-xl border border-emerald-500/30 bg-emerald-50/40 dark:bg-emerald-950/15 p-3 space-y-2.5">
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300 block">
                    Option A · 100% Registered Deed Rates
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">
                    Taxed on full 100% value ({fmt(totalPropertyValue)})
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="wo-full-gst" className="text-[11px] font-semibold block">
                      Builder GST (%)
                    </Label>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      5% UC · 0% Ready
                    </span>
                    <NumericTextInput
                      id="wo-full-gst"
                      max={50}
                      className="min-h-9"
                      value={fullRegGstPercent}
                      onValueChange={setFullRegGstPercent}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="wo-full-reg" className="text-[11px] font-semibold block">
                      Reg &amp; Stamp (%)
                    </Label>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      e.g. 7.5% / 7.6%
                    </span>
                    <NumericTextInput
                      id="wo-full-reg"
                      max={50}
                      className="min-h-9"
                      value={fullRegStampDutyPercent}
                      onValueChange={setFullRegStampDutyPercent}
                    />
                  </div>
                </div>
              </div>

              {/* Option B Taxes Box */}
              <div className="lg:col-span-8 rounded-xl border border-[#4f5ce3]/30 bg-indigo-50/35 dark:bg-indigo-950/15 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wider text-[#4f5ce3] block">
                      Option B · {result.registrationSharePercent}% Registered Deed + {result.workOrderSharePercent}% Work Order Rates
                    </span>
                    <span className="text-[10px] text-[var(--text-muted)]">
                      Part 1 Deed ({fmt(result.splitRegBase)}) + Part 2 Work Order ({fmt(result.splitWorkOrderBase)})
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 items-start">
                  <div className="space-y-1">
                    <Label htmlFor="wo-reg-share" className="text-[11px] font-semibold block">
                      Deed Share (%)
                    </Label>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      WO gets {result.workOrderSharePercent}%
                    </span>
                    <NumericTextInput
                      id="wo-reg-share"
                      min={1}
                      max={99}
                      className="min-h-9"
                      value={registrationSharePercent}
                      onValueChange={(v) => setRegistrationSharePercent(Math.max(1, Math.min(99, v)))}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="wo-split-gst" className="text-[11px] font-semibold block">
                      Deed GST (%)
                    </Label>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      On {result.registrationSharePercent}% Part 1
                    </span>
                    <NumericTextInput
                      id="wo-split-gst"
                      max={50}
                      className="min-h-9"
                      value={splitRegGstPercent}
                      onValueChange={setSplitRegGstPercent}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="wo-split-reg" className="text-[11px] font-semibold block">
                      Deed Reg (%)
                    </Label>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      Stamp on Part 1
                    </span>
                    <NumericTextInput
                      id="wo-split-reg"
                      max={50}
                      className="min-h-9"
                      value={splitRegStampDutyPercent}
                      onValueChange={setSplitRegStampDutyPercent}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="wo-contract-gst" className="text-[11px] font-semibold block">
                      Work Order GST (%)
                    </Label>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      On {result.workOrderSharePercent}% Part 2
                    </span>
                    <NumericTextInput
                      id="wo-contract-gst"
                      max={50}
                      className="min-h-9"
                      value={workOrderGstPercent}
                      onValueChange={setWorkOrderGstPercent}
                    />
                    <div className="flex flex-wrap gap-1 pt-0.5 text-[10px]">
                      {[18, 12, 5, 0].map((rate) => (
                        <button
                          key={rate}
                          type="button"
                          onClick={() => setWorkOrderGstPercent(rate)}
                          className={`rounded px-1.5 py-0.5 border cursor-pointer ${
                            workOrderGstPercent === rate
                              ? 'border-[#4f5ce3] bg-[#4f5ce3]/10 text-[#4f5ce3] font-semibold'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-muted)]'
                          }`}
                        >
                          {rate}%
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="wo-stamp-wo" className="text-[11px] font-semibold block">
                      WO Stamp (%)
                    </Label>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      0% or ~0.5%
                    </span>
                    <NumericTextInput
                      id="wo-stamp-wo"
                      max={25}
                      className="min-h-9"
                      value={workOrderStampDutyPercent}
                      onValueChange={setWorkOrderStampDutyPercent}
                    />
                  </div>

                  <div className="space-y-1">
                    <Label htmlFor="wo-sro-val" className="text-[11px] font-semibold block">
                      SRO Value ({currency})
                    </Label>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      Sec 56 circle check
                    </span>
                    <NumericTextInput
                      id="wo-sro-val"
                      blankZero
                      className="min-h-9"
                      placeholder="0"
                      value={sroGuidelineValue}
                      onValueChange={setSroGuidelineValue}
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-2 pt-1">
              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={includeGstAndCorpusInOptionALoan}
                    onChange={(e) => setIncludeGstAndCorpusInOptionALoan(e.target.checked)}
                  />
                  <span>
                    Include <strong>GST + Corpus + Maintenance</strong> in Bank Loan Base (Option A: {fmt(result.fullRegLoanBase)}
                    {workOrderIncludesCostInLoan || workOrderLoanUsesFullCostSheet
                      ? ` · Option B: ${fmt(result.splitLoanBase)}`
                      : ''}
                    )
                  </span>
                </label>

                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={workOrderIncludesCostInLoan}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setWorkOrderIncludesCostInLoan(checked);
                        if (!checked) setWorkOrderLoanUsesFullCostSheet(false);
                      }}
                    />
                    <span>
                      Option B Bank Loan funds <strong>(Reg + Work Order{includeGstAndCorpusInOptionALoan ? ' + GSTs + Corpus + Maint.' : ''})</strong>
                    </span>
                  </label>
                  {workOrderIncludesCostInLoan && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <div className="inline-flex items-center gap-1">
                        <NumericTextInput
                          id="wo-split-ltv"
                          max={100}
                          className="w-14 min-h-7 py-0.5 px-1.5 text-xs text-center"
                          value={workOrderLtvPercent}
                          onValueChange={(v) => setWorkOrderLtvPercent(Math.min(100, Math.max(0, v)))}
                          aria-label="Option B Bank Loan LTV percent (75% recommended)"
                        />
                        <span className="text-[11px] font-semibold text-[#4f5ce3]">
                          % (75% recommended)
                        </span>
                      </div>
                      {workOrderLtvPercent > 75 && (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-50/80 dark:bg-amber-950/35 px-2 py-0.5 text-[10px] font-semibold text-[var(--status-warning)]">
                          Above 75% bank norm (subject to loan team approval)
                          <button
                            type="button"
                            onClick={() => setWorkOrderLtvPercent(75)}
                            className="underline hover:no-underline cursor-pointer"
                          >
                            Use 75%
                          </button>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  id="wo-full-cost-sheet-loan"
                  type="checkbox"
                  checked={workOrderLoanUsesFullCostSheet}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setWorkOrderLoanUsesFullCostSheet(checked);
                    if (checked) setWorkOrderIncludesCostInLoan(true);
                  }}
                />
                <span>
                  Sanction Option B loan on <strong>Full 100% Cost Sheet Value</strong> (includes full-reg GST base {fmt(result.fullRegLoanBase)}, same loan base as Option A)
                </span>
              </label>
            </div>
          </fieldset>

          {/* Step 2: Side-by-Side Tax Distribution Comparison Cards */}
          <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-stretch">
            {/* OPTION A CARD */}
            <div
              className={`rounded-2xl border p-4 flex flex-col justify-between space-y-3 ${
                result.recommendedApproach === 'full_registration'
                  ? 'border-emerald-500/40 bg-emerald-50/35 dark:bg-emerald-950/15'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)]'
              }`}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                      <Landmark className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      Option A · Full 100% Registration Value
                    </span>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      Entire property value ({fmt(result.fullRegBase)}) registered cleanly with the builder.
                    </p>
                  </div>
                  <Badge variant="success">
                    {formatPercent(result.fullRegEffectiveTaxPercent, 2)} Total Tax
                  </Badge>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">Registered Flat Value (100%)</span>
                    <strong className="tabular-nums">{fmt(result.fullRegBase)}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      Builder GST ({fullRegGstPercent}% on 100%)
                    </span>
                    <strong className="tabular-nums">{fmt(result.fullRegGst)}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      Registration &amp; Stamp Duty ({fullRegStampDutyPercent}% on 100%)
                    </span>
                    <strong className="tabular-nums">{fmt(result.fullRegStampDuty)}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      18% Work Order GST / Sec 56 Risk
                    </span>
                    <strong className="tabular-nums text-emerald-700">₹0</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      TDS u/s 194-IA (1% Form 26QB · withheld from seller, not extra)
                    </span>
                    <strong className="tabular-nums text-[#4f5ce3]">
                      {fmt(result.fullRegSection194IaTds)}
                    </strong>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs items-stretch">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 space-y-2">
                    <div>
                      <span className="text-[11px] text-[var(--text-muted)] block">
                        Bank Home Loan ({ltvPercent}% of {fmt(result.fullRegLoanBase)})
                      </span>
                      <strong className="text-sm tabular-nums text-[var(--text-primary)]">
                        {fmt(result.fullRegEligibleLoan)}
                      </strong>
                    </div>
                    <div className="space-y-1 text-[10px] text-[var(--text-secondary)] tabular-nums border-t border-[var(--border-subtle)] pt-1.5">
                      <span className="block font-semibold text-[var(--text-primary)]">
                        Loan Base Breakdown ({fmt(result.fullRegLoanBase)}):
                      </span>
                      <div className="flex items-center justify-between gap-2">
                        <span>• 100% Registered Value</span>
                        <span className="font-semibold text-[var(--text-primary)] shrink-0">
                          {fmt(result.fullRegBase)}
                        </span>
                      </div>
                      {includeGstAndCorpusInOptionALoan && (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span>• + Builder GST ({fullRegGstPercent}%)</span>
                            <span className="font-semibold text-[var(--text-primary)] shrink-0">
                              {fmt(result.fullRegGst)}
                            </span>
                          </div>
                          {corpusAndMaint > 0 && (
                            <div className="flex items-center justify-between gap-2">
                              <span>• + Corpus &amp; Maint.</span>
                              <span className="font-semibold text-[var(--text-primary)] shrink-0">
                                {fmt(corpusAndMaint)}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                      <div className="flex items-center justify-between gap-2 border-t border-dashed border-[var(--border-subtle)] pt-1 font-semibold text-[#4f5ce3]">
                        <span>{ltvPercent}% Sanctioned Loan</span>
                        <span className="shrink-0">{fmt(result.fullRegEligibleLoan)}</span>
                      </div>
                    </div>
                  </div>
                  {renderUpfrontCashStepBreakdown({
                    upfrontCash: result.fullRegUpfrontCash,
                    downPercent: result.fullRegDownPaymentPercent,
                    downAmount: result.fullRegBuilderDownPayment,
                    unfinancedAmount: result.fullRegUnfinancedTaxesAndExtras,
                    loanBaseAmount: result.fullRegLoanBase,
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-emerald-200 bg-[var(--surface-card)] px-3 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-[var(--text-secondary)] block">Total Taxes (Option A):</span>
                  <strong className="text-base tabular-nums text-emerald-700">
                    {fmt(result.fullRegTotalTaxes)}
                  </strong>
                </div>
                {optionASavesOutlay > 0 ? (
                  <div className="text-center">
                    <span className="block text-[10px] text-[var(--text-muted)] line-through tabular-nums">
                      Option B: {fmt(result.splitGrandTotal)}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      Option A Saves {fmt(optionASavesOutlay)}
                    </span>
                  </div>
                ) : optionBSavesOutlay > 0 ? (
                  <div className="text-center">
                    <span className="block text-[10px] text-[var(--text-muted)] tabular-nums">
                      Option B Outlay: {fmt(result.splitGrandTotal)}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-slate-500/10 border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--text-secondary)] tabular-nums">
                      +{fmt(optionBSavesOutlay)} vs Option B
                    </span>
                  </div>
                ) : null}
                <div className="text-right">
                  <span className="text-[var(--text-secondary)] block">Grand Total Outlay:</span>
                  <strong className="text-base tabular-nums text-[var(--text-primary)]">
                    {fmt(result.fullRegGrandTotal)}
                  </strong>
                </div>
              </div>
            </div>

            {/* OPTION B CARD */}
            <div
              className={`rounded-2xl border p-4 flex flex-col justify-between space-y-3 ${
                result.recommendedApproach === 'work_order'
                  ? 'border-emerald-500/40 bg-emerald-50/35 dark:bg-emerald-950/15'
                  : 'border-amber-500/35 bg-amber-50/25 dark:bg-amber-950/15'
              }`}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-2.5">
                  <div>
                    <span className="inline-flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                      <FileWarning className="h-4 w-4 text-amber-600" aria-hidden="true" />
                      Option B · {result.registrationSharePercent}% Reg + {result.workOrderSharePercent}% Work Order
                    </span>
                    <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">
                      {executionParty === 'buyer_side'
                        ? 'Deed at 51% with builder + 49% separate contractor work order from your side.'
                        : 'Builder bills 51% under Sale Deed + 49% under a separate Work Order.'}
                    </p>
                  </div>
                  <Badge variant={workOrderCostsMore ? 'danger' : 'success'}>
                    {formatPercent(result.splitEffectiveTaxPercent, 2)} Total Tax
                  </Badge>
                </div>

                <div className="space-y-2 text-xs">
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      Part 1 · Registered Value ({result.registrationSharePercent}%)
                    </span>
                    <strong className="tabular-nums">{fmt(result.splitRegBase)}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      GST on Registered Part ({splitRegGstPercent}% on {result.registrationSharePercent}%)
                    </span>
                    <strong className="tabular-nums">{fmt(result.splitRegGst)}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      Reg &amp; Stamp ({splitRegStampDutyPercent}% on {fmt(result.stampDutyAssessmentBase)})
                    </span>
                    <strong className="tabular-nums">{fmt(result.splitRegStampDuty)}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      Part 2 · Work Order Value ({result.workOrderSharePercent}%)
                    </span>
                    <strong className="tabular-nums">{fmt(result.splitWorkOrderBase)}</strong>
                  </div>
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)] font-medium">
                      Work Order GST ({workOrderGstPercent}% on {result.workOrderSharePercent}%)
                      {result.splitWorkOrderStampDuty > 0
                        ? ` + Stamp (${workOrderStampDutyPercent}%)`
                        : ''}
                    </span>
                    <strong className="tabular-nums text-[var(--status-danger)]">
                      {fmt(result.splitWorkOrderGst + result.splitWorkOrderStampDuty)}
                    </strong>
                  </div>
                  {result.section56EstimatedTax > 0 && (
                    <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)] text-[var(--status-danger)]">
                      <span>
                        Sec 56(2)(x) Tax Risk ({buyerMarginalTaxSlabPercent}% on{' '}
                        {fmt(result.section56ExposureBase)} SRO gap)
                      </span>
                      <strong className="tabular-nums">{fmt(result.section56EstimatedTax)}</strong>
                    </div>
                  )}
                  <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)]">
                    <span className="text-[var(--text-secondary)]">
                      TDS u/s 194-IA (1% Form 26QB on {registrationSharePercent}% Deed · withheld)
                    </span>
                    <strong className="tabular-nums text-[#4f5ce3]">
                      {fmt(result.splitSection194IaTds)}
                    </strong>
                  </div>
                  {result.splitSection194MTds > 0 && (
                    <div className="flex justify-between py-1.5 border-b border-[var(--border-subtle)] text-[var(--status-warning)]">
                      <span>Contractor TDS u/s 194M (2% Form 26QD on WO &gt; ₹50L)</span>
                      <strong className="tabular-nums">{fmt(result.splitSection194MTds)}</strong>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs items-stretch">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 space-y-2">
                    <div>
                      <span className="text-[11px] text-[var(--text-muted)] block">
                        Bank Home Loan ({result.splitAppliedLtvPercent}% of {fmt(result.splitLoanBase)})
                      </span>
                      <strong className="text-sm tabular-nums text-[var(--text-primary)]">
                        {fmt(result.splitEligibleLoan)}
                      </strong>
                      {result.lostLoanEligibility > 0 && (
                        <span className="block text-[10px] text-[var(--status-danger)]">
                          −{fmt(result.lostLoanEligibility)} lower loan vs Option A
                        </span>
                      )}
                    </div>
                    <div className="space-y-1 text-[10px] text-[var(--text-secondary)] tabular-nums border-t border-[var(--border-subtle)] pt-1.5">
                      <span className="block font-semibold text-[var(--text-primary)]">
                        Loan Base Breakdown ({fmt(result.splitLoanBase)}):
                      </span>
                      {workOrderLoanUsesFullCostSheet ? (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span>• 100% Full Cost Sheet Value</span>
                            <span className="font-semibold text-[var(--text-primary)] shrink-0">
                              {fmt(result.fullRegBase)}
                            </span>
                          </div>
                          {includeGstAndCorpusInOptionALoan && (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <span>• + Full-Reg GST ({fullRegGstPercent}%)</span>
                                <span className="font-semibold text-[var(--text-primary)] shrink-0">
                                  {fmt(result.fullRegGst)}
                                </span>
                              </div>
                              {corpusAndMaint > 0 && (
                                <div className="flex items-center justify-between gap-2">
                                  <span>• + Corpus &amp; Maint.</span>
                                  <span className="font-semibold text-[var(--text-primary)] shrink-0">
                                    {fmt(corpusAndMaint)}
                                  </span>
                                </div>
                              )}
                            </>
                          )}
                        </>
                      ) : (
                        <>
                          <div className="flex items-center justify-between gap-2">
                            <span>• {result.registrationSharePercent}% Registered Value</span>
                            <span className="font-semibold text-[var(--text-primary)] shrink-0">
                              {fmt(result.splitRegBase)}
                            </span>
                          </div>
                          {includeGstAndCorpusInOptionALoan && (
                            <div className="flex items-center justify-between gap-2">
                              <span>• + Reg GST ({splitRegGstPercent}%)</span>
                              <span className="font-semibold text-[var(--text-primary)] shrink-0">
                                {fmt(result.splitRegGst)}
                              </span>
                            </div>
                          )}
                          {workOrderIncludesCostInLoan && (
                            <>
                              <div className="flex items-center justify-between gap-2">
                                <span>• + {result.workOrderSharePercent}% Work Order Cost</span>
                                <span className="font-semibold text-[var(--text-primary)] shrink-0">
                                  {fmt(result.splitWorkOrderBase)}
                                </span>
                              </div>
                              {includeGstAndCorpusInOptionALoan && (
                                <div className="flex items-center justify-between gap-2">
                                  <span>• + Work Order GST ({workOrderGstPercent}%)</span>
                                  <span className="font-semibold text-[var(--text-primary)] shrink-0">
                                    {fmt(result.splitWorkOrderGst)}
                                  </span>
                                </div>
                              )}
                            </>
                          )}
                          {includeGstAndCorpusInOptionALoan && corpusAndMaint > 0 && (
                            <div className="flex items-center justify-between gap-2">
                              <span>• + Corpus &amp; Maint.</span>
                              <span className="font-semibold text-[var(--text-primary)] shrink-0">
                                {fmt(corpusAndMaint)}
                              </span>
                            </div>
                          )}
                        </>
                      )}
                      <div className="flex items-center justify-between gap-2 border-t border-dashed border-[var(--border-subtle)] pt-1 font-semibold text-[#4f5ce3]">
                        <span>{result.splitAppliedLtvPercent}% Sanctioned Loan</span>
                        <span className="shrink-0">{fmt(result.splitEligibleLoan)}</span>
                      </div>
                    </div>
                  </div>
                  {renderUpfrontCashStepBreakdown({
                    upfrontCash: result.splitUpfrontCash,
                    downPercent: result.splitDownPaymentPercent,
                    downAmount: result.splitLoanBaseDownPayment,
                    unfinancedAmount: result.splitUnfinancedTaxesAndExtras,
                    loanBaseAmount: result.splitLoanBase,
                    extraDeltaText:
                      result.extraCashRequiredForWorkOrder > 0
                        ? `+${fmt(result.extraCashRequiredForWorkOrder)} extra cash vs Option A`
                        : null,
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-amber-300/70 bg-[var(--surface-card)] px-3 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div>
                  <span className="text-[var(--text-secondary)] block">Total Taxes (Option B):</span>
                  <strong
                    className={`text-base tabular-nums ${
                      workOrderCostsMore ? 'text-[var(--status-danger)]' : 'text-emerald-700'
                    }`}
                  >
                    {fmt(result.splitTotalTaxesInclRisk)}
                  </strong>
                </div>
                {optionBSavesOutlay > 0 ? (
                  <div className="text-center">
                    <span className="block text-[10px] text-[var(--text-muted)] line-through tabular-nums">
                      Option A: {fmt(result.fullRegGrandTotal)}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-emerald-500/15 border border-emerald-500/35 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                      Saves {fmt(optionBSavesOutlay)} vs Option A
                    </span>
                  </div>
                ) : optionASavesOutlay > 0 ? (
                  <div className="text-center">
                    <span className="block text-[10px] text-[var(--text-muted)] tabular-nums">
                      Option A Outlay: {fmt(result.fullRegGrandTotal)}
                    </span>
                    <span className="inline-flex items-center rounded-full bg-rose-500/12 border border-rose-500/35 px-2.5 py-0.5 text-[11px] font-bold text-[var(--status-danger)] tabular-nums">
                      +{fmt(optionASavesOutlay)} costlier than Option A
                    </span>
                  </div>
                ) : null}
                <div className="text-right">
                  <span className="text-[var(--text-secondary)] block">Grand Total Outlay:</span>
                  <strong className="text-base tabular-nums text-[var(--text-primary)]">
                    {fmt(result.splitGrandTotal)}
                  </strong>
                </div>
              </div>
            </div>
          </div>

          {/* Step 3: Verdict Banner & Tax Break-Even */}
          <div
            className={`rounded-2xl border p-4 space-y-2 ${
              result.recommendedApproach === 'full_registration'
                ? 'border-emerald-300 bg-emerald-50/75 dark:bg-emerald-950/25'
                : 'border-amber-300 bg-amber-50/70 dark:bg-amber-950/25'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    result.recommendedApproach === 'full_registration'
                      ? 'text-emerald-700'
                      : 'text-amber-700'
                  }`}
                  aria-hidden="true"
                />
                <span className="text-sm font-extrabold text-[var(--text-primary)]">
                  Better Approach: {result.verdictHeadline}
                </span>
              </div>
              <span className="text-xs font-bold tabular-nums">
                {workOrderCostsMore
                  ? `Net Tax Loss in Work Order: +${fmt(result.taxDeltaWorkOrderMinusFull)} (+${formatPercent(
                      result.splitEffectiveTaxPercent - result.fullRegEffectiveTaxPercent,
                      2
                    )})`
                  : workOrderSaves
                  ? `Net Tax Saving in Work Order: ${fmt(Math.abs(result.taxDeltaWorkOrderMinusFull))}`
                  : 'Break-even'}
              </span>
            </div>
            <p className="text-xs text-[var(--text-secondary)] leading-relaxed">
              {result.verdictReason}{' '}
              <strong className="text-[var(--text-primary)]">
                Break-Even Rule: Work Order only saves direct tax if its effective GST + Stamp rate stays below{' '}
                {formatPercent(result.breakEvenWorkOrderTotalTaxPercent, 2)}
              </strong>{' '}
              (right now it is {formatPercent(workOrderGstPercent + workOrderStampDutyPercent, 2)} vs{' '}
              {formatPercent(fullRegGstPercent + fullRegStampDutyPercent, 2)} full registration).
            </p>
          </div>

          {onOpenAccounts && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 px-3.5 py-2.5 text-xs">
              <span className="text-[var(--text-secondary)]">
                Cash readiness &amp; already-paid token amounts are synced from{' '}
                <strong className="text-[var(--text-primary)]">My Account Balance</strong> (
                {fmt(accountsSummary.usableCash)} usable ready
                {accountsSummary.totalAlreadyPaid > 0
                  ? ` · ${fmt(accountsSummary.totalAlreadyPaid)} paid`
                  : ''}
                ).
              </span>
              <button
                type="button"
                onClick={onOpenAccounts}
                className="font-semibold text-[var(--brand-primary)] hover:underline cursor-pointer"
              >
                Edit in My Account Balance →
              </button>
            </div>
          )}

          {/* Buyer-Side Tax & Legal Implications Checklist */}
          <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/65 p-4 space-y-2.5 text-xs">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber-600 shrink-0" aria-hidden="true" />
              <h4 className="font-bold text-[var(--text-primary)]">
                Tax, Loan &amp; Legal Implications{' '}
                {executionParty === 'buyer_side'
                  ? 'of Doing the 49% Work Order From Your Own Side'
                  : 'of Splitting Registration & Work Order'}
              </h4>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 space-y-1">
                <span className="font-semibold text-[var(--text-primary)] block">
                  1. Mandatory 18% GST on Independent Work Order
                </span>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  The 5% residential GST rate applies only when sold by a builder along with UDS/land. Any private contractor / interior vendor hired from your side must charge <strong>18% GST</strong> with no Input Tax Credit for individual homebuyers.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 space-y-1">
                <span className="font-semibold text-[var(--text-primary)] block">
                  2. Income Tax TDS Rules (Sec 194-IA vs. Sec 194M)
                </span>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Full builder purchase (≥ ₹50L) uses simple <strong>1% TDS u/s 194-IA (Form 26QB = {fmt(result.fullRegSection194IaTds)})</strong>. Paying an independent contractor &gt; ₹50L in a FY on your side triggers{' '}
                  <strong>
                    2% TDS u/s 194M (Form 26QD
                    {result.splitSection194MTds > 0 ? ` = ${fmt(result.splitSection194MTds)}` : ' — not triggered ≤ ₹50L'}
                    )
                  </strong>{' '}
                  plus Form 26QB ({fmt(result.splitSection194IaTds)}) on the 51% deed if ≥ ₹50L.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 space-y-1">
                <span className="font-semibold text-[var(--text-primary)] block">
                  3. Circle / SRO Value Gap (Sec 56(2)(x) &amp; Builder 43CA)
                </span>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Why builders refuse 51% on company side: if 51% ({fmt(result.splitRegBase)}) is below Govt SRO/Circle Value by &gt;10%, the builder faces tax u/s 43CA and <strong>you</strong> can be taxed at slab rate ({buyerMarginalTaxSlabPercent}%) u/s 56(2)(x) on the notional gap.
                </p>
              </div>

              <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 space-y-1">
                <span className="font-semibold text-[var(--text-primary)] block flex items-center gap-1.5">
                  <Banknote className="h-3.5 w-3.5 text-[#4f5ce3]" aria-hidden="true" />
                  4. Loan LTV, Resale Capital Gains &amp; RERA Warranty
                </span>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Banks finance only the registered value, cutting loan eligibility by{' '}
                  <strong>{fmt(result.lostLoanEligibility)}</strong> and increasing upfront cash by{' '}
                  <strong>{fmt(result.extraCashRequiredForWorkOrder)}</strong>. Unbilled/non-GST contractor spend also forfeits Capital Gains cost basis on future resale and lacks RERA structural warranty.
                </p>
              </div>
            </div>

            {executionParty === 'buyer_side' && (
              <div className="flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-[11px] text-amber-900 dark:text-amber-200">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  <strong>Important Caution:</strong> If the builder is actually handing over a finished flat at full price and only registering 51% while you route 49% separately, do <strong>not</strong> artificially under-declare sale consideration—it violates Stamp Act &amp; Income Tax rules. Only do a buyer-side Work Order if the builder genuinely sells a bare-shell / semi-finished unit at fair SRO-compliant price and you hire interiors/finishing legally with 18% GST tax invoices.
                </span>
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
