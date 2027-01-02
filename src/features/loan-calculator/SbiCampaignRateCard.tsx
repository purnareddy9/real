import * as React from 'react';
import { CheckCircle2, Info, Landmark } from 'lucide-react';
import type { CibilScoreRangeId } from '@/types/loan';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Label,
  NumericTextInput,
} from '@/shared/ui';
import {
  INDIAN_BANK_HOME_LOANS,
  SBI_KHUSHIYON_CAMPAIGN,
  computeMonthlyEmiForRate,
  computeSbiEffectiveRate,
  type BankHomeLoanProfile,
  type SbiCibilSlab,
} from '@/features/loan-calculator/data/indianBankRates';

interface SbiCampaignRateCardProps {
  loanAmount: number;
  tenureYears: number;
  fmt: (val: number) => string;
  onApplyBankRate: (
    bank: BankHomeLoanProfile,
    cibilRange: CibilScoreRangeId,
    ratePercent: number
  ) => void;
}

function slabToGenericCibilId(slabId: SbiCibilSlab['id']): CibilScoreRangeId {
  switch (slabId) {
    case 'gte_825':
      return '800_plus';
    case '780_824':
      return '780_799';
    case '750_779':
    case 'ntc_minus_1':
      return '750_779';
    case '700_749':
      return '730_749';
    default:
      return 'below_700';
  }
}

export function SbiCampaignRateCard({
  loanAmount,
  tenureYears,
  fmt,
  onApplyBankRate,
}: SbiCampaignRateCardProps) {
  const sbiBank = React.useMemo(
    () => INDIAN_BANK_HOME_LOANS.find((b) => b.id === 'sbi')!,
    []
  );

  const [selectedSlabId, setSelectedSlabId] = React.useState<SbiCibilSlab['id']>('780_824');
  // By default NO campaign or offer discounts are applied — user applies offers explicitly
  const [applyOfferSection, setApplyOfferSection] = React.useState<boolean>(false);
  const [applyPastFestiveOffer, setApplyPastFestiveOffer] = React.useState<boolean>(false);
  const [offerLetterDiscountBps, setOfferLetterDiscountBps] = React.useState<number>(0);

  const [womenBorrower, setWomenBorrower] = React.useState<boolean>(false);
  const [takeoverOrRtm, setTakeoverOrRtm] = React.useState<boolean>(false);
  const [nonSalaried, setNonSalaried] = React.useState<boolean>(false);
  const [maxgainOd, setMaxgainOd] = React.useState<boolean>(false);
  const [isCreProperty, setIsCreProperty] = React.useState<boolean>(false);

  const selectedSlab =
    SBI_KHUSHIYON_CAMPAIGN.slabs.find((s) => s.id === selectedSlabId) ??
    SBI_KHUSHIYON_CAMPAIGN.slabs[1];

  const effectiveRate = React.useMemo(
    () =>
      computeSbiEffectiveRate({
        slabId: selectedSlabId,
        applyFestiveOffer: applyOfferSection ? applyPastFestiveOffer : false,
        offerLetterDiscountBps: applyOfferSection ? offerLetterDiscountBps : 0,
        womenBorrower,
        takeoverOrReadyToMoveOrResale: takeoverOrRtm,
        nonSalaried,
        maxgainOd,
        isCreProperty,
      }),
    [
      selectedSlabId,
      applyOfferSection,
      applyPastFestiveOffer,
      offerLetterDiscountBps,
      womenBorrower,
      takeoverOrRtm,
      nonSalaried,
      maxgainOd,
      isCreProperty,
    ]
  );

  const estimatedEmi = computeMonthlyEmiForRate(loanAmount, effectiveRate, tenureYears);

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
              {SBI_KHUSHIYON_CAMPAIGN.title}
            </CardTitle>
            <CardDescription className="text-xs mt-0.5">
              {SBI_KHUSHIYON_CAMPAIGN.period} · {SBI_KHUSHIYON_CAMPAIGN.policyNote}
            </CardDescription>
          </div>
          <Badge variant="neutral">Actual Card Rates (No Auto Offer)</Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* 9-Slab Actual SBI CIBIL Grid */}
          <div className="lg:col-span-7 overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  <th className="py-2 px-3">CIBIL Score</th>
                  <th className="py-2 px-3">Actual Effective Rate (Salaried)</th>
                  <th className="py-2 px-3 text-right">Select</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)] bg-[var(--surface-card)]">
                {SBI_KHUSHIYON_CAMPAIGN.slabs.map((slab) => {
                  const active = slab.id === selectedSlabId;
                  return (
                    <tr
                      key={slab.id}
                      onClick={() => setSelectedSlabId(slab.id)}
                      className={`cursor-pointer transition-colors ${
                        active
                          ? 'bg-indigo-50/75 dark:bg-indigo-950/25'
                          : 'hover:bg-[var(--surface-elevated)]/60'
                      }`}
                    >
                      <td className="py-2 px-3 font-mono-num font-semibold text-[var(--text-primary)]">
                        {slab.cibilLabel}
                      </td>
                      <td className="py-2 px-3 font-mono-num font-semibold text-[var(--text-primary)]">
                        {slab.regularSalariedRate.toFixed(2)}%
                      </td>
                      <td className="py-2 px-3 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedSlabId(slab.id);
                          }}
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold cursor-pointer ${
                            active
                              ? 'bg-[#1f242b] text-white'
                              : 'bg-[var(--surface-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {active ? 'Selected' : 'Pick'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Standard Profile Adjustments + Explicit Optional Offer-Letter Input */}
          <div className="lg:col-span-5 space-y-3">
            <div className="slate-dark-summary rounded-2xl p-4 space-y-1.5">
              <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-slate-300">
                SBI Applicable Card Rate ({selectedSlab.cibilLabel})
              </span>
              <p className="font-editorial text-3xl font-semibold tabular-nums text-white">
                {effectiveRate.toFixed(2)}% p.a.
              </p>
              <p className="text-xs text-slate-300">
                {loanAmount > 0
                  ? `Est. EMI (${tenureYears}y on ${fmt(loanAmount)}): ${fmt(estimatedEmi)}/mo`
                  : 'Set a loan amount to preview monthly EMI'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 space-y-2 text-xs">
              <span className="block text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Standard Profile Concessions &amp; Add-Ons
              </span>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={womenBorrower}
                    onChange={(e) => setWomenBorrower(e.target.checked)}
                  />
                  Women Borrower Concession
                </span>
                <span className="font-mono-num font-semibold text-emerald-600">-0.05%</span>
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={takeoverOrRtm}
                    onChange={(e) => setTakeoverOrRtm(e.target.checked)}
                  />
                  Takeover / Ready-to-Move / Resale
                </span>
                <span className="font-mono-num font-semibold text-emerald-600">-0.05%</span>
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={nonSalaried}
                    onChange={(e) => setNonSalaried(e.target.checked)}
                  />
                  Non-Salaried Borrower
                </span>
                <span className="font-mono-num font-semibold text-amber-600">+10 bps</span>
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={maxgainOd}
                    onChange={(e) => setMaxgainOd(e.target.checked)}
                  />
                  SBI Maxgain (OD Account)
                </span>
                <span className="font-mono-num font-semibold text-amber-600">+50 bps</span>
              </label>

              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="inline-flex items-center gap-2 text-[var(--text-primary)]">
                  <input
                    type="checkbox"
                    checked={isCreProperty}
                    onChange={(e) => setIsCreProperty(e.target.checked)}
                  />
                  CRE (3rd Property Onwards)
                </span>
                <span className="font-mono-num font-semibold text-rose-600">
                  +{nonSalaried ? '100' : '75'} bps
                </span>
              </label>

              {/* Explicit Opt-In Offer Letter / Expired Campaign Simulator */}
              <div className="pt-2 mt-1 border-t border-[var(--border-subtle)] space-y-2">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="inline-flex items-center gap-2 font-semibold text-[var(--text-primary)]">
                    <input
                      id="sbi-enable-offer-optin"
                      type="checkbox"
                      checked={applyOfferSection}
                      onChange={(e) => {
                        const checked = e.target.checked;
                        setApplyOfferSection(checked);
                        if (!checked) {
                          setApplyPastFestiveOffer(false);
                          setOfferLetterDiscountBps(0);
                        }
                      }}
                    />
                    Apply Offer Letter / Special Discount
                  </span>
                  <span className="text-[10px] text-[var(--text-muted)]">Opt-in only</span>
                </label>

                {applyOfferSection && (
                  <div className="space-y-2 pl-5">
                    <div className="space-y-1">
                      <Label htmlFor="sbi-offer-bps" className="text-[11px]">
                        Sanction / Offer Letter Discount (bps)
                      </Label>
                      <NumericTextInput
                        id="sbi-offer-bps"
                        integer
                        min={0}
                        max={200}
                        value={offerLetterDiscountBps}
                        onValueChange={setOfferLetterDiscountBps}
                        placeholder="e.g. 10 for -0.10%"
                        className="min-h-8 py-1 text-xs"
                      />
                    </div>
                    {selectedSlab.festiveOfferRate !== null && (
                      <label className="flex items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)] cursor-pointer">
                        <span className="inline-flex items-center gap-1.5">
                          <input
                            type="checkbox"
                            checked={applyPastFestiveOffer}
                            onChange={(e) => setApplyPastFestiveOffer(e.target.checked)}
                          />
                          Historical Oct–Dec 2026 Festive (-10 bps)
                        </span>
                        <span className="text-[10px] text-amber-600">Ended 31 Dec</span>
                      </label>
                    )}
                  </div>
                )}
              </div>
            </div>

            <Button
              type="button"
              className="w-full"
              onClick={() =>
                onApplyBankRate(sbiBank, slabToGenericCibilId(selectedSlab.id), effectiveRate)
              }
            >
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
              Apply SBI {effectiveRate.toFixed(2)}% to EMI Calculator
            </Button>
          </div>
        </div>

        <div className="space-y-1.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 text-[11px] text-[var(--text-secondary)]">
          <p className="flex items-start gap-2">
            <Info className="h-4 w-4 text-[var(--brand-primary)] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              <strong className="text-[var(--text-primary)]">Processing Fee:</strong>{' '}
              {SBI_KHUSHIYON_CAMPAIGN.processingFeeNote}
            </span>
          </p>
          <p className="pl-6">
            <strong className="text-[var(--text-primary)]">0.05% Eligible Categories:</strong>{' '}
            {SBI_KHUSHIYON_CAMPAIGN.concessionEligibleText}
          </p>
          <p className="pl-6 text-[var(--text-muted)]">
            {SBI_KHUSHIYON_CAMPAIGN.additionalNote}
          </p>
        </div>
      </CardContent>
    </Card>
  );
}
