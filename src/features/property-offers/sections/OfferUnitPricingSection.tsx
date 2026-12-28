import { Controller } from 'react-hook-form';
import { Building, CheckCircle2, IndianRupee, Sparkles } from 'lucide-react';
import type { PropertyOffer } from '@/types/property';
import { roundCurrency } from '@/utils/formatters';
import { Badge, Button, Input, Label, NumericTextInput, Select, Textarea } from '@/shared/ui';
import { CollapsibleSection } from '@/features/property-offers/components/CollapsibleSection';
import type { OfferUnitSectionProps } from '@/features/property-offers/sections/offerFormTypes';

const PROPERTY_TYPES = [
  'Apartment',
  'Villa',
  'Plot',
  'Row House',
  'Penthouse',
  'Studio',
  'Independent Floor',
  'Other',
];

const CONFIGURATIONS = ['1 BHK', '2 BHK', '2.5 BHK', '3 BHK', '3.5 BHK', '4 BHK', '5 BHK', 'Studio', 'Plot / Custom'];
const FACINGS = ['East', 'North', 'North-East', 'West', 'South', 'South-East', 'North-West', 'South-West', 'Other'];

interface OfferUnitPricingSectionProps extends OfferUnitSectionProps {
  visible: boolean;
}

export function OfferUnitPricingSection({
  visible,
  form,
  watchedValues,
  liveBreakdown,
  currency,
  fmt,
  pricingMode,
  referenceCandidates,
  refOfferId,
  onChangeRefOfferId,
  refOffer,
  refBreakdown,
  onCopyNominalRates,
  onFlatSizeChange,
  onFloorNumberChange,
  onPricePerSftChange,
  onTotalBasicPriceChange,
}: OfferUnitPricingSectionProps) {
  const {
    register,
    control,
    setValue,
    formState: { errors },
  } = form;
  const incPkg = watchedValues?.allInclusivePackage?.includedComponents;

  return (
          <div className={visible ? 'space-y-4' : 'hidden'}>
          {/* Pricing Mode Visual Selector Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <button
              type="button"
              onClick={() => setValue('pricingMode', 'itemized', { shouldDirty: true })}
              aria-pressed={pricingMode === 'itemized'}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                pricingMode === 'itemized'
                  ? 'border-[#4f5ce3] bg-[#4f5ce3]/8 shadow-bento ring-2 ring-[#4f5ce3]/15'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    pricingMode === 'itemized' ? 'bg-[#1f242b] text-white' : 'bg-[#4f5ce3]/10 text-[#4f5ce3]'
                  }`}
                >
                  <Building className="h-4 w-4" aria-hidden="true" />
                </span>
                {pricingMode === 'itemized' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#4f5ce3] px-2 py-0.5 text-[10px] font-semibold text-white">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Selected
                  </span>
                )}
              </div>
              <div className="mt-3 text-sm font-bold text-[var(--text-primary)]">
                Builder Itemized Sheet
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Base rate + floor rise + facing + amenities + GST &amp; registration.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setValue('pricingMode', 'all_inclusive', { shouldDirty: true })}
              aria-pressed={pricingMode === 'all_inclusive'}
              className={`text-left rounded-2xl border p-4 transition-all cursor-pointer ${
                pricingMode === 'all_inclusive'
                  ? 'border-[#4f5ce3] bg-[#4f5ce3]/8 shadow-bento ring-2 ring-[#4f5ce3]/15'
                  : 'border-[var(--border-subtle)] bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)]'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <span
                  className={`flex h-9 w-9 items-center justify-center rounded-xl ${
                    pricingMode === 'all_inclusive'
                      ? 'bg-[#1f242b] text-white'
                      : 'bg-emerald-50 text-emerald-600'
                  }`}
                >
                  <Sparkles className="h-4 w-4" aria-hidden="true" />
                </span>
                {pricingMode === 'all_inclusive' && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#4f5ce3] px-2 py-0.5 text-[10px] font-semibold text-white">
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    Selected
                  </span>
                )}
              </div>
              <div className="mt-3 text-sm font-bold text-[var(--text-primary)]">
                Investor All-Inclusive Package
              </div>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Single consolidated quote; auto-extracts implied net base /SFT.
              </p>
            </button>
          </div>

          {/* A. Basic Info */}
          <CollapsibleSection
            title="A. Property & Seller Info"
            subtitle="Seller/builder, area (SFT), floor & facing"
            icon={Building}
            defaultOpen={true}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <Label htmlFor="offer-label">Offer Label</Label>
                <Input id="offer-label" placeholder="e.g. Builder Fresh / Investor" {...register('label')} />
              </div>

              <div className="space-y-1 sm:col-span-2">
                <Label htmlFor="builder-name">
                  Builder / Seller / Investor Name <span className="text-[var(--status-danger)]">*</span>
                </Label>
                <Input
                  id="builder-name"
                  placeholder="Enter builder, investor, or seller name"
                  aria-invalid={Boolean(errors.basicInfo?.builderOrSellerName)}
                  {...register('basicInfo.builderOrSellerName')}
                />
                {errors.basicInfo?.builderOrSellerName && (
                  <p className="text-xs text-[var(--status-danger)]">
                    {errors.basicInfo.builderOrSellerName.message}
                  </p>
                )}
              </div>

              <div className="space-y-1">
                <Label htmlFor="project-name">Project Name</Label>
                <Input id="project-name" placeholder="Project / Tower" {...register('basicInfo.projectName')} />
              </div>

              <div className="space-y-1">
                <Label htmlFor="flat-size">Flat Size (SFT)</Label>
                <NumericTextInput
                  id="flat-size"
                  value={watchedValues?.basicInfo?.flatSizeSft ?? 0}
                  onValueChange={onFlatSizeChange}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="facing">Facing</Label>
                <div className="flex flex-wrap gap-1 mb-1">
                  {['East', 'North', 'North-East', 'West', 'South'].map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setValue('basicInfo.facing', f, { shouldDirty: true })}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium border cursor-pointer transition-colors ${
                        watchedValues?.basicInfo?.facing === f
                          ? 'border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)] dark:bg-blue-950/40'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
                <Select id="facing" {...register('basicInfo.facing')}>
                  {FACINGS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="floor-number">Floor Number</Label>
                <NumericTextInput
                  id="floor-number"
                  integer
                  value={watchedValues?.basicInfo?.floorNumber ?? 0}
                  onValueChange={onFloorNumberChange}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="total-floors">Total Floors</Label>
                <Controller
                  control={control}
                  name="basicInfo.totalFloors"
                  render={({ field }) => (
                    <NumericTextInput
                      id="total-floors"
                      integer
                      value={field.value}
                      onValueChange={field.onChange}
                    />
                  )}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="configuration">Configuration</Label>
                <div className="flex flex-wrap gap-1 mb-1">
                  {['1 BHK', '2 BHK', '2.5 BHK', '3 BHK', '4 BHK'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setValue('basicInfo.configuration', c, { shouldDirty: true })}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-medium border cursor-pointer transition-colors ${
                        watchedValues?.basicInfo?.configuration === c
                          ? 'border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)] dark:bg-blue-950/40'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
                <Select id="configuration" {...register('basicInfo.configuration')}>
                  {CONFIGURATIONS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="property-type">Property Type</Label>
                <Select id="property-type" {...register('basicInfo.propertyType')}>
                  {PROPERTY_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1">
                <Label htmlFor="unit-number">Flat / Unit Number</Label>
                <Input id="unit-number" placeholder="e.g. A-704" {...register('basicInfo.unitNumber')} />
              </div>

              <div className="space-y-1">
                <Label htmlFor="location">Location</Label>
                <Input id="location" placeholder="Area / Locality" {...register('basicInfo.location')} />
              </div>

              <div className="space-y-1">
                <Label htmlFor="possession-date">Possession Date</Label>
                <Input id="possession-date" type="month" {...register('basicInfo.possessionDate')} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sale-type">Sale Type</Label>
                <div className="flex gap-1.5 mb-1">
                  {(['New Property', 'Resale'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setValue('basicInfo.saleType', st, { shouldDirty: true })}
                      className={`flex-1 rounded-md px-2 py-1 text-[11px] font-medium border cursor-pointer transition-colors ${
                        watchedValues?.basicInfo?.saleType === st
                          ? 'border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)] dark:bg-blue-950/40'
                          : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
                      }`}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <Select id="sale-type" {...register('basicInfo.saleType')}>
                  <option value="New Property">New Property</option>
                  <option value="Resale">Resale</option>
                </Select>
              </div>

              {/* Property-Specific Bank Loan Eligibility (LTV %) */}
              <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <Label htmlFor="offer-loan-ltv" className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                      Bank Loan Eligibility (LTV %)
                    </Label>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Set property-specific loan eligibility (e.g. 80% regular builder, 70%–75% resale / work-order) for your Upfront Cash Check.
                    </p>
                  </div>
                  <Badge variant="primary">
                    {roundCurrency(100 - Math.min(100, Math.max(0, Number(watchedValues?.loanLtvPercent ?? 80))))}% Down Payment
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <Controller
                    control={control}
                    name="loanLtvPercent"
                    render={({ field }) => {
                      const activeLtv = Math.min(100, Math.max(0, Number(field.value ?? 80)));
                      return (
                        <>
                          <NumericTextInput
                            id="offer-loan-ltv"
                            integer
                            max={100}
                            className="w-24 bg-[var(--surface-card)] font-mono-num"
                            value={activeLtv}
                            onValueChange={(v) =>
                              setValue('loanLtvPercent', Math.min(100, Math.max(0, v)), {
                                shouldDirty: true,
                              })
                            }
                          />
                          <div className="flex flex-wrap gap-1.5">
                            {[70, 75, 80, 85].map((pct) => (
                              <button
                                key={pct}
                                type="button"
                                onClick={() =>
                                  setValue('loanLtvPercent', pct, { shouldDirty: true })
                                }
                                className={`rounded-full px-2.5 py-1 text-xs font-semibold border cursor-pointer transition-colors ${
                                  activeLtv === pct
                                    ? 'border-[#1f242b] bg-[#1f242b] text-white'
                                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                }`}
                              >
                                {pct}% LTV
                              </button>
                            ))}
                          </div>
                        </>
                      );
                    }}
                  />
                </div>
              </div>

              {/* UDS & Land Value */}
              <div className="sm:col-span-2 lg:col-span-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                      UDS (Undivided Share of Land) &amp; Land Value
                    </span>
                    <p className="text-[11px] text-[var(--text-muted)]">
                      Optional — compare how much actual land share and estimated land equity each offer gives you.
                    </p>
                  </div>
                  {liveBreakdown.uds.hasUdsData && (
                    <Badge variant="primary">
                      {liveBreakdown.uds.udsSqYds} Sq.Yds ({liveBreakdown.uds.udsSft} SFT)
                      {liveBreakdown.uds.landValue > 0
                        ? ` · Land ${fmt(liveBreakdown.uds.landValue)} (${liveBreakdown.uds.landSharePercentOfTotal}%)`
                        : ''}
                    </Badge>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="space-y-1">
                    <Label htmlFor="uds-area">UDS Area</Label>
                    <Controller
                      control={control}
                      name="uds.udsArea"
                      render={({ field }) => (
                        <NumericTextInput
                          id="uds-area"
                          value={field.value ?? 0}
                          onValueChange={field.onChange}
                          placeholder="e.g. 42"
                        />
                      )}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uds-unit">UDS Unit</Label>
                    <Select id="uds-unit" {...register('uds.udsUnit')}>
                      <option value="sq_yds">Sq. Yards (Sq. Yds)</option>
                      <option value="sft">Sq. Feet (SFT)</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="uds-land-rate">
                      Est. Land Rate /{' '}
                      {watchedValues?.uds?.udsUnit === 'sft' ? 'SFT' : 'Sq.Yd'} ({currency})
                    </Label>
                    <Controller
                      control={control}
                      name="uds.landRatePerUnit"
                      render={({ field }) => (
                        <NumericTextInput
                          id="uds-land-rate"
                          value={field.value ?? 0}
                          onValueChange={field.onChange}
                          placeholder="e.g. 75000"
                        />
                      )}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1 sm:col-span-2 lg:col-span-3">
                <Label htmlFor="property-notes">Notes</Label>
                <Textarea id="property-notes" placeholder="Additional offer terms..." {...register('basicInfo.notes')} />
              </div>
            </div>
          </CollapsibleSection>

          {/* B. Basic Price / Package */}
          <CollapsibleSection
            title={
              pricingMode === 'all_inclusive'
                ? 'B. All-Inclusive Package & Implied Base Price'
                : 'B. Basic Price Details'
            }
            subtitle={
              pricingMode === 'all_inclusive'
                ? 'Enter package quote (e.g. ₹1,12,00,000); net base price is back-calculated from included taxes/amenities'
                : 'Enter Price per SFT or Total Basic Price — the other updates automatically'
            }
            icon={IndianRupee}
            defaultOpen={true}
            badge={
              pricingMode === 'all_inclusive'
                ? fmt(liveBreakdown.quotedPackagePrice)
                : fmt(liveBreakdown.basicPrice)
            }
          >
            {pricingMode === 'all_inclusive' && (
              <div className="mb-5 rounded-xl border border-blue-200 bg-blue-50/50 dark:border-blue-800 dark:bg-blue-950/20 p-4 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
                  <div className="space-y-1">
                    <Label htmlFor="quoted-package-price">
                      Quoted All-Inclusive Package Price ({currency})
                    </Label>
                    <Controller
                      control={control}
                      name="allInclusivePackage.quotedPackagePrice"
                      render={({ field }) => (
                        <NumericTextInput
                          id="quoted-package-price"
                          value={field.value}
                          onValueChange={field.onChange}
                        />
                      )}
                    />
                  </div>
                  <div className="rounded-lg border border-emerald-500/30 bg-[var(--status-success-bg)] px-3.5 py-2 text-xs space-y-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="text-[var(--status-success)] font-medium">
                        Base Price (After Removing Floor Rise &amp; Facing):
                      </span>
                      <span className="text-sm font-bold tabular-nums text-[var(--status-success)]">
                        {liveBreakdown.impliedPackage
                          ? fmt(liveBreakdown.impliedPackage.impliedBasicPrice)
                          : fmt(0)}
                        {watchedValues?.basicInfo?.flatSizeSft > 0 && liveBreakdown.impliedPackage && (
                          <span className="ml-1 text-xs">
                            ({fmt(liveBreakdown.impliedPackage.impliedBasicPricePerSft)}/SFT)
                          </span>
                        )}
                      </span>
                    </div>
                    {liveBreakdown.impliedPackage && (
                      <div className="flex items-baseline justify-between gap-2 border-t border-emerald-500/20 pt-1">
                        <span className="text-[var(--text-secondary)] font-medium">
                          Base Price (Including Floor Rise &amp; Facing):
                        </span>
                        <span className="text-sm font-bold tabular-nums text-[var(--text-primary)]">
                          {fmt(
                            liveBreakdown.impliedPackage.impliedBasicPrice +
                              liveBreakdown.impliedPackage.includedFloorRise +
                              liveBreakdown.impliedPackage.includedFacingCharges
                          )}
                          {watchedValues?.basicInfo?.flatSizeSft > 0 && (
                            <span className="ml-1 text-xs font-semibold text-[var(--text-secondary)]">
                              (
                              {fmt(
                                roundCurrency(
                                  (liveBreakdown.impliedPackage.impliedBasicPrice +
                                    liveBreakdown.impliedPackage.includedFloorRise +
                                    liveBreakdown.impliedPackage.includedFacingCharges) /
                                    watchedValues.basicInfo.flatSizeSft
                                )
                              )}
                              /SFT)
                            </span>
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
                    Included Inside Quoted Package (₹0 added extra)
                  </div>
                  <div className="flex flex-wrap gap-2 text-xs">
                    {(
                      [
                        ['floorRise', 'Floor Rise'],
                        ['facingCharges', 'Facing Charges'],
                        ['amenities', 'Amenities'],
                        ['parking', 'Parking'],
                        ['gst', 'GST'],
                        ['registration', 'Registration'],
                        ['stampDuty', 'Stamp Duty'],
                      ] as const
                    ).map(([key, label]) => {
                      const checked = Boolean(incPkg?.[key]);
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() =>
                            setValue(`allInclusivePackage.includedComponents.${key}`, !checked, {
                              shouldDirty: true,
                            })
                          }
                          aria-pressed={checked}
                          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-semibold transition-all cursor-pointer ${
                            checked
                              ? 'border-emerald-500 bg-emerald-50 text-emerald-700 shadow-xs'
                              : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
                          }`}
                        >
                          <CheckCircle2
                            className={`h-3.5 w-3.5 ${
                              checked ? 'text-emerald-600' : 'text-[var(--text-muted)]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Inline Nominal Values & Tax Rates for Reverse Base-Price Calculation */}
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-primary)]">
                        Nominal Rates &amp; Values Inside This Package (to compute Implied Base Price)
                      </h4>
                      <p className="text-[11px] text-[var(--text-secondary)]">
                        Enter SFT prices for Floor Rise &amp; Facing (leave 0 if waived) plus nominal amenities and taxes.
                      </p>
                    </div>

                    {referenceCandidates.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Select
                          aria-label="Reference offer to copy nominal rates from"
                          value={refOfferId}
                          onChange={(e) => onChangeRefOfferId(e.target.value)}
                          className="w-auto min-h-8 py-1 text-xs"
                        >
                          {referenceCandidates.map((o) => (
                            <option key={o.id} value={o.id}>
                              Ref: {o.label || o.basicInfo.builderOrSellerName || 'Offer'}
                            </option>
                          ))}
                        </Select>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => onCopyNominalRates(false)}
                          title="Copies nominal GST, Registration, Stamp Duty, Amenities & Parking while keeping Floor Rise & Facing at ₹0"
                        >
                          Apply Nominal Tax &amp; Amenities
                        </Button>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {incPkg?.floorRise && (
                      <div className="space-y-1">
                        <Label htmlFor="pkg-nom-fr" className="text-xs">
                          Floor Rise ({currency}/SFT)
                        </Label>
                        <NumericTextInput
                          id="pkg-nom-fr"
                          className="min-h-9"
                          value={
                            watchedValues?.floorRise?.applicable
                              ? watchedValues?.floorRise?.calculationType === 'total_per_sft'
                                ? watchedValues?.floorRise?.rate ?? 0
                                : watchedValues?.basicInfo?.flatSizeSft > 0
                                ? roundCurrency(
                                    (liveBreakdown.impliedPackage?.includedFloorRise ?? 0) /
                                      watchedValues.basicInfo.flatSizeSft
                                  )
                                : watchedValues?.floorRise?.rate ?? 0
                              : 0
                          }
                          onValueChange={(val) => {
                            setValue('floorRise.applicable', val > 0, { shouldDirty: true });
                            setValue('floorRise.includedInQuotedPrice', true, { shouldDirty: true });
                            setValue('floorRise.calculationType', 'total_per_sft', { shouldDirty: true });
                            setValue('floorRise.manualOverrideEnabled', false, { shouldDirty: true });
                            setValue('floorRise.rate', val, { shouldDirty: true });
                          }}
                        />
                        {liveBreakdown.impliedPackage && liveBreakdown.impliedPackage.includedFloorRise > 0 && (
                          <span className="block text-[10px] text-[var(--text-muted)]">
                            = {fmt(liveBreakdown.impliedPackage.includedFloorRise)} ({watchedValues?.basicInfo?.flatSizeSft || 0} SFT)
                          </span>
                        )}
                      </div>
                    )}

                    {incPkg?.facingCharges && (
                      <div className="space-y-1">
                        <Label htmlFor="pkg-nom-fac" className="text-xs">
                          Facing ({currency}/SFT)
                        </Label>
                        <NumericTextInput
                          id="pkg-nom-fac"
                          className="min-h-9"
                          value={
                            watchedValues?.facingCharges?.applicable
                              ? watchedValues?.facingCharges?.calculationType === 'per_sft'
                                ? watchedValues?.facingCharges?.rate ?? 0
                                : watchedValues?.basicInfo?.flatSizeSft > 0
                                ? roundCurrency(
                                    (liveBreakdown.impliedPackage?.includedFacingCharges ?? 0) /
                                      watchedValues.basicInfo.flatSizeSft
                                  )
                                : watchedValues?.facingCharges?.rate ?? 0
                              : 0
                          }
                          onValueChange={(val) => {
                            setValue('facingCharges.applicable', val > 0, { shouldDirty: true });
                            setValue('facingCharges.includedInQuotedPrice', true, { shouldDirty: true });
                            setValue('facingCharges.calculationType', 'per_sft', { shouldDirty: true });
                            setValue('facingCharges.manualOverrideEnabled', false, { shouldDirty: true });
                            setValue('facingCharges.rate', val, { shouldDirty: true });
                          }}
                        />
                        {liveBreakdown.impliedPackage && liveBreakdown.impliedPackage.includedFacingCharges > 0 && (
                          <span className="block text-[10px] text-[var(--text-muted)]">
                            = {fmt(liveBreakdown.impliedPackage.includedFacingCharges)} ({watchedValues?.basicInfo?.flatSizeSft || 0} SFT)
                          </span>
                        )}
                      </div>
                    )}

                    {incPkg?.amenities && (
                      <div className="space-y-1">
                        <Label htmlFor="pkg-nom-amenities" className="text-xs">
                          Nominal Amenities ({currency})
                        </Label>
                        <NumericTextInput
                          id="pkg-nom-amenities"
                          className="min-h-9"
                          value={watchedValues?.amenitiesAndParking?.amenities?.amount ?? 0}
                          onValueChange={(val) => {
                            setValue('amenitiesAndParking.amenities.inclusion', 'included', {
                              shouldDirty: true,
                            });
                            setValue('amenitiesAndParking.amenities.amount', val, {
                              shouldDirty: true,
                            });
                          }}
                        />
                      </div>
                    )}

                    {incPkg?.parking && (
                      <div className="space-y-1">
                        <Label htmlFor="pkg-nom-parking" className="text-xs">
                          Nominal Parking ({currency})
                        </Label>
                        <NumericTextInput
                          id="pkg-nom-parking"
                          className="min-h-9"
                          value={watchedValues?.amenitiesAndParking?.coveredCarParking?.amount ?? 0}
                          onValueChange={(val) => {
                            setValue('amenitiesAndParking.coveredCarParking.inclusion', 'included', {
                              shouldDirty: true,
                            });
                            setValue('amenitiesAndParking.coveredCarParking.amount', val, {
                              shouldDirty: true,
                            });
                          }}
                        />
                      </div>
                    )}

                    {incPkg?.gst && (
                      <div className="space-y-1">
                        <Label htmlFor="pkg-nom-gst" className="text-xs">
                          Included GST (%)
                        </Label>
                        <NumericTextInput
                          id="pkg-nom-gst"
                          max={100}
                          className="min-h-9"
                          value={watchedValues?.gst?.percentage ?? 0}
                          onValueChange={(val) => {
                            setValue('gst.applicable', true, { shouldDirty: true });
                            setValue('gst.includedInQuotedPrice', true, { shouldDirty: true });
                            setValue('gst.percentage', val, { shouldDirty: true });
                          }}
                        />
                      </div>
                    )}

                    {incPkg?.gst && (
                      <div className="space-y-1">
                        <Label htmlFor="pkg-nom-gst-basis" className="text-xs">
                          GST Basis
                        </Label>
                        <Select
                          id="pkg-nom-gst-basis"
                          className="min-h-9 py-1 text-xs"
                          value={watchedValues?.gst?.calculationMethod ?? 'percentage_basic_amenities'}
                          onChange={(e) => {
                            const nextMethod = e.target.value as PropertyOffer['gst']['calculationMethod'];
                            if (nextMethod === 'percentage_custom' || nextMethod === 'manual') {
                              setValue('taxMode', 'detailed', { shouldDirty: true });
                            }
                            setValue('gst.applicable', true, { shouldDirty: true });
                            setValue('gst.includedInQuotedPrice', true, { shouldDirty: true });
                            setValue('gst.calculationMethod', nextMethod, { shouldDirty: true });
                          }}
                        >
                          <option value="percentage_basic">Base Price only</option>
                          <option value="percentage_basic_amenities">Base Price + Amenities</option>
                          <option value="percentage_basic_amenities_floor_facing">
                            Base Price + Amenities + Floor Rise &amp; Facing
                          </option>
                          <option value="percentage_basic_amenities_parking">
                            Base + Amenities + Parking
                          </option>
                          <option value="percentage_custom">Custom Base</option>
                          <option value="manual">Manual Amount</option>
                        </Select>
                      </div>
                    )}

                    {incPkg?.registration && (
                      <div className="space-y-1">
                        <Label htmlFor="pkg-nom-reg" className="text-xs">
                          Included Reg. (%)
                        </Label>
                        <NumericTextInput
                          id="pkg-nom-reg"
                          max={100}
                          className="min-h-9"
                          value={watchedValues?.registration?.registrationPercentage ?? 0}
                          onValueChange={(val) => {
                            setValue('registration.applicable', true, { shouldDirty: true });
                            setValue('registration.includedInQuotedPrice', true, {
                              shouldDirty: true,
                            });
                            setValue('registration.registrationPercentage', val, {
                              shouldDirty: true,
                            });
                          }}
                        />
                      </div>
                    )}

                    {incPkg?.stampDuty && (
                      <div className="space-y-1">
                        <Label htmlFor="pkg-nom-stamp" className="text-xs">
                          Included Stamp Duty (%)
                        </Label>
                        <NumericTextInput
                          id="pkg-nom-stamp"
                          max={100}
                          className="min-h-9"
                          value={watchedValues?.registration?.stampDutyPercentage ?? 0}
                          onValueChange={(val) => {
                            setValue('taxMode', 'detailed', { shouldDirty: true });
                            setValue('registration.applicable', true, { shouldDirty: true });
                            setValue('registration.includedInQuotedPrice', true, {
                              shouldDirty: true,
                            });
                            setValue('registration.stampDutyUsePercentage', true, {
                              shouldDirty: true,
                            });
                            setValue('registration.stampDutyPercentage', val, {
                              shouldDirty: true,
                            });
                          }}
                        />
                      </div>
                    )}

                    {(incPkg?.registration || incPkg?.stampDuty) && (
                      <div className="space-y-1">
                        <Label htmlFor="pkg-nom-reg-basis" className="text-xs">
                          Registration &amp; Stamp Basis
                        </Label>
                        <Select
                          id="pkg-nom-reg-basis"
                          className="min-h-9 py-1 text-xs"
                          value={
                            watchedValues?.registration?.calculationMethod ??
                            'percentage_basic_amenities'
                          }
                          onChange={(e) => {
                            const nextMethod =
                              e.target.value as PropertyOffer['registration']['calculationMethod'];
                            if (nextMethod === 'percentage_custom' || nextMethod === 'manual') {
                              setValue('taxMode', 'detailed', { shouldDirty: true });
                            }
                            setValue('registration.applicable', true, { shouldDirty: true });
                            setValue('registration.includedInQuotedPrice', true, {
                              shouldDirty: true,
                            });
                            setValue('registration.calculationMethod', nextMethod, {
                              shouldDirty: true,
                            });
                          }}
                        >
                          <option value="percentage_basic">Base Price only</option>
                          <option value="percentage_basic_amenities">Base Price + Amenities</option>
                          <option value="percentage_basic_amenities_floor_facing">
                            Base Price + Amenities + Floor Rise &amp; Facing
                          </option>
                          <option value="percentage_agreement">Agreement Value</option>
                          <option value="percentage_custom">Custom Base</option>
                          <option value="manual">Manual Amount</option>
                        </Select>
                      </div>
                    )}
                  </div>

                  {refOffer && refBreakdown && liveBreakdown.impliedPackage && (
                    <div className="rounded-lg border border-emerald-500/25 bg-[var(--status-success-bg)]/45 p-3 text-xs space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-semibold text-[var(--text-primary)]">
                        <span>
                          Target Purchase Cost (Package + Excluded Extras):{' '}
                          <span className="tabular-nums text-[var(--brand-primary)]">
                            {fmt(liveBreakdown.totalEstimatedPurchaseCost)}
                          </span>
                        </span>
                        <span>
                          vs {refOffer.label || refOffer.basicInfo.builderOrSellerName}:{' '}
                          <span className="tabular-nums">
                            {fmt(refBreakdown.totalEstimatedPurchaseCost)}
                          </span>
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[var(--text-secondary)]">
                        <span>
                          Net Difference:{' '}
                          <strong
                            className={
                              liveBreakdown.totalEstimatedPurchaseCost <=
                              refBreakdown.totalEstimatedPurchaseCost
                                ? 'text-[var(--status-success)]'
                                : 'text-[var(--status-danger)]'
                            }
                          >
                            {liveBreakdown.totalEstimatedPurchaseCost <=
                            refBreakdown.totalEstimatedPurchaseCost
                              ? `Save ${fmt(
                                  refBreakdown.totalEstimatedPurchaseCost -
                                    liveBreakdown.totalEstimatedPurchaseCost
                                )}`
                              : `+${fmt(
                                  liveBreakdown.totalEstimatedPurchaseCost -
                                    refBreakdown.totalEstimatedPurchaseCost
                                )} higher`}
                          </strong>
                        </span>
                        <span>
                          Builder Base/SFT: <strong>{fmt(refBreakdown.effectiveBasicPricePerSft)}</strong> vs Implied Package Base/SFT:{' '}
                          <strong>{fmt(liveBreakdown.impliedPackage.impliedBasicPricePerSft)}</strong>
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div className="space-y-1">
                <Label htmlFor="price-per-sft">
                  {pricingMode === 'all_inclusive' ? 'Reference Basic / SFT (Optional)' : 'Basic Price per SFT'}
                </Label>
                <NumericTextInput
                  id="price-per-sft"
                  value={watchedValues?.basicPrice?.pricePerSft ?? 0}
                  onValueChange={onPricePerSftChange}
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="calc-area-ro">Total Flat Area (SFT)</Label>
                <Input
                  id="calc-area-ro"
                  type="text"
                  value={watchedValues?.basicInfo?.flatSizeSft ?? 0}
                  readOnly
                  className="bg-[var(--surface-muted)]"
                />
              </div>

              <div className="space-y-1">
                <Label htmlFor="total-basic-price">
                  {pricingMode === 'all_inclusive' ? 'Reference Basic Price (Optional)' : 'Total Basic Price'}
                </Label>
                <NumericTextInput
                  id="total-basic-price"
                  value={watchedValues?.basicPrice?.totalBasicPrice ?? 0}
                  onValueChange={onTotalBasicPriceChange}
                />
              </div>
            </div>
          </CollapsibleSection>
          </div>
  );
}
