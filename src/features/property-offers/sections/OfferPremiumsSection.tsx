import { Controller } from 'react-hook-form';
import { Car, CheckCircle2, Compass, Layers } from 'lucide-react';
import type { ChargeInclusion, PropertyOffer } from '@/types/property';
import { Input, Label, NumericTextInput, Select } from '@/shared/ui';
import { CollapsibleSection } from '@/features/property-offers/components/CollapsibleSection';
import type { OfferFormSectionBaseProps } from '@/features/property-offers/sections/offerFormTypes';

const AMENITY_ROWS: Array<{
  key: keyof PropertyOffer['amenitiesAndParking'];
  label: string;
}> = [
  { key: 'amenities', label: 'Amenities' },
  { key: 'coveredCarParking', label: 'Covered Car Parking' },
  { key: 'additionalParking', label: 'Additional Parking' },
  { key: 'clubhouse', label: 'Clubhouse' },
  { key: 'otherFacilities', label: 'Other Facilities' },
];

interface OfferPremiumsSectionProps extends OfferFormSectionBaseProps {
  pricingMode: 'itemized' | 'all_inclusive';
  showFloorFacing: boolean;
  showAmenities: boolean;
}

export function OfferPremiumsSection({
  form,
  watchedValues,
  liveBreakdown,
  currency,
  fmt,
  pricingMode,
  showFloorFacing,
  showAmenities,
}: OfferPremiumsSectionProps) {
  const { register, control, setValue } = form;

  const floorRiseApplicable = watchedValues?.floorRise?.applicable ?? false;
  const floorRiseType = watchedValues?.floorRise?.calculationType ?? 'per_sft';
  const floorRiseOverride = watchedValues?.floorRise?.manualOverrideEnabled ?? false;

  const facingApplicable = watchedValues?.facingCharges?.applicable ?? false;
  const facingType = watchedValues?.facingCharges?.calculationType ?? 'per_sft';
  const facingOverride = watchedValues?.facingCharges?.manualOverrideEnabled ?? false;

  return (
    <>
      <div className={showFloorFacing ? 'space-y-4' : 'hidden'}>
        {/* C1. Floor Rise */}
        <CollapsibleSection
          title="C1. Floor-Wise Floor Rise Charges"
          subtitle="Configure floor-rise per SFT per floor, per floor, % of basic, or custom amount"
          icon={Layers}
          defaultOpen={true}
          badge={
            liveBreakdown.floorRise.includedInPackage
              ? 'Included'
              : fmt(liveBreakdown.floorRise.amount)
          }
        >
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setValue('floorRise.applicable', !floorRiseApplicable, { shouldDirty: true })
                }
                aria-pressed={floorRiseApplicable}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  floorRiseApplicable
                    ? 'border-[#4f5ce3] bg-[#4f5ce3]/10 text-[#4f5ce3]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Floor-Rise Applicable
              </button>
              {floorRiseApplicable && (
                <button
                  type="button"
                  onClick={() =>
                    setValue(
                      'floorRise.includedInQuotedPrice',
                      !(watchedValues?.floorRise?.includedInQuotedPrice ?? false),
                      { shouldDirty: true }
                    )
                  }
                  aria-pressed={Boolean(watchedValues?.floorRise?.includedInQuotedPrice)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    watchedValues?.floorRise?.includedInQuotedPrice
                      ? 'border-emerald-500 bg-emerald-50/70 text-emerald-700'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Included in Quoted Price
                </button>
              )}
            </div>

            {floorRiseApplicable && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="fr-type">Calculation Type</Label>
                    <Select id="fr-type" {...register('floorRise.calculationType')}>
                      <option value="per_sft">Fixed amount per SFT (per floor)</option>
                      <option value="total_per_sft">Fixed amount per SFT (total)</option>
                      <option value="per_floor">Fixed amount per floor</option>
                      <option value="percentage_basic">Percentage of basic price (%)</option>
                      <option value="custom">Custom flat amount</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="fr-start">Starting Floor</Label>
                    <Controller
                      control={control}
                      name="floorRise.startingFloor"
                      render={({ field }) => (
                        <NumericTextInput
                          id="fr-start"
                          integer
                          value={field.value}
                          onValueChange={field.onChange}
                        />
                      )}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="fr-selected">Selected Floor</Label>
                    <Controller
                      control={control}
                      name="floorRise.selectedFloor"
                      render={({ field }) => (
                        <NumericTextInput
                          id="fr-selected"
                          integer
                          value={field.value}
                          onValueChange={field.onChange}
                        />
                      )}
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="fr-rate">
                      {floorRiseType === 'per_sft'
                        ? `Rate (${currency} per SFT per floor)`
                        : floorRiseType === 'per_floor'
                        ? `Rate (${currency} per floor)`
                        : floorRiseType === 'percentage_basic'
                        ? 'Percentage (% of Basic)'
                        : `Custom Amount (${currency})`}
                    </Label>
                    <Controller
                      control={control}
                      name="floorRise.rate"
                      render={({ field }) => (
                        <NumericTextInput
                          id="fr-rate"
                          value={field.value}
                          onValueChange={field.onChange}
                        />
                      )}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="fr-chargeable">Chargeable Floors</Label>
                    <Input
                      id="fr-chargeable"
                      value={liveBreakdown.floorRise.chargeableFloors}
                      readOnly
                      className="bg-[var(--surface-muted)]"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="fr-calc">Calculated Amount</Label>
                    <Input
                      id="fr-calc"
                      value={fmt(liveBreakdown.floorRise.calculatedAmount)}
                      readOnly
                      className="bg-[var(--surface-muted)] font-semibold"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input type="checkbox" {...register('floorRise.manualOverrideEnabled')} />
                    <span>Manual override</span>
                  </label>
                  {floorRiseOverride && (
                    <Controller
                      control={control}
                      name="floorRise.manualOverrideAmount"
                      render={({ field }) => (
                        <NumericTextInput
                          aria-label="Manual floor rise amount"
                          className="max-w-44 min-h-9"
                          value={field.value}
                          onValueChange={field.onChange}
                        />
                      )}
                    />
                  )}
                  <span className="text-xs text-[var(--text-secondary)]">
                    {liveBreakdown.floorRise.explanation}
                  </span>
                </div>
              </>
            )}
          </div>
        </CollapsibleSection>

        {/* C2. Facing Charges */}
        <CollapsibleSection
          title="C2. Facing-Wise Charges (e.g. East Facing Premium)"
          subtitle="Extra per-SFT, percentage, or flat charge for preferred facing / corner"
          icon={Compass}
          defaultOpen={true}
          badge={
            liveBreakdown.facingCharges.includedInPackage
              ? 'Included'
              : fmt(liveBreakdown.facingCharges.amount)
          }
        >
          <div className="space-y-3.5">
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setValue('facingCharges.applicable', !facingApplicable, { shouldDirty: true })
                }
                aria-pressed={facingApplicable}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  facingApplicable
                    ? 'border-[#4f5ce3] bg-[#4f5ce3]/10 text-[#4f5ce3]'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                Facing Premium Applicable ({watchedValues?.basicInfo?.facing || 'East'})
              </button>
              {facingApplicable && (
                <button
                  type="button"
                  onClick={() =>
                    setValue(
                      'facingCharges.includedInQuotedPrice',
                      !(watchedValues?.facingCharges?.includedInQuotedPrice ?? false),
                      { shouldDirty: true }
                    )
                  }
                  aria-pressed={Boolean(watchedValues?.facingCharges?.includedInQuotedPrice)}
                  className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    watchedValues?.facingCharges?.includedInQuotedPrice
                      ? 'border-emerald-500 bg-emerald-50/70 text-emerald-700'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] text-[var(--text-secondary)]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                  Included in Quoted Price
                </button>
              )}
            </div>

            {facingApplicable && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                  <div className="space-y-1">
                    <Label htmlFor="fac-type">Calculation Type</Label>
                    <Select id="fac-type" {...register('facingCharges.calculationType')}>
                      <option value="per_sft">Fixed amount per SFT</option>
                      <option value="percentage_basic">Percentage of basic price (%)</option>
                      <option value="custom">Custom flat amount</option>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="fac-rate">
                      {facingType === 'per_sft'
                        ? `Rate (${currency} per SFT)`
                        : facingType === 'percentage_basic'
                        ? 'Percentage (% of Basic)'
                        : `Custom Amount (${currency})`}
                    </Label>
                    <Controller
                      control={control}
                      name="facingCharges.rate"
                      render={({ field }) => (
                        <NumericTextInput
                          id="fac-rate"
                          value={field.value}
                          onValueChange={field.onChange}
                        />
                      )}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="fac-calc">Calculated Facing Charge</Label>
                    <Input
                      id="fac-calc"
                      value={fmt(liveBreakdown.facingCharges.calculatedAmount)}
                      readOnly
                      className="bg-[var(--surface-muted)] font-semibold"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input type="checkbox" {...register('facingCharges.manualOverrideEnabled')} />
                    <span>Manual override</span>
                  </label>
                  {facingOverride && (
                    <Controller
                      control={control}
                      name="facingCharges.manualOverrideAmount"
                      render={({ field }) => (
                        <NumericTextInput
                          aria-label="Manual facing charge amount"
                          className="max-w-44 min-h-9"
                          value={field.value}
                          onValueChange={field.onChange}
                        />
                      )}
                    />
                  )}
                  <span className="text-xs text-[var(--text-secondary)]">
                    {liveBreakdown.facingCharges.explanation}
                  </span>
                </div>
              </>
            )}
          </div>
        </CollapsibleSection>
      </div>

      <div className={showAmenities ? 'space-y-4' : 'hidden'}>
        {/* D. Amenities & Parking */}
        <CollapsibleSection
          title="D. Amenities & Parking"
          subtitle={
            pricingMode === 'all_inclusive'
              ? 'For included items, optionally enter their estimated value to back-calculate Implied Base Price'
              : 'Mark each item as Included, Additional charge, or Not applicable'
          }
          icon={Car}
          defaultOpen={true}
          badge={fmt(liveBreakdown.amenities.totalAdded + liveBreakdown.parking.totalAdded)}
        >
          <div className="space-y-2.5">
            {AMENITY_ROWS.map(({ key, label }) => {
              const inclusion =
                (watchedValues?.amenitiesAndParking?.[key]?.inclusion as ChargeInclusion) ??
                'not_applicable';
              const showAmountInput =
                inclusion === 'additional' ||
                (pricingMode === 'all_inclusive' && inclusion === 'included');
              return (
                <div
                  key={key}
                  className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 p-3"
                >
                  <div className="sm:col-span-3">
                    <span className="text-sm font-semibold text-[var(--text-primary)]">{label}</span>
                  </div>
                  <div className="sm:col-span-5 flex flex-wrap gap-1 rounded-xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-1">
                    {(
                      [
                        { val: 'included', label: 'Included' },
                        { val: 'additional', label: '+ Extra' },
                        { val: 'not_applicable', label: 'N/A' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.val}
                        type="button"
                        onClick={() =>
                          setValue(`amenitiesAndParking.${key}.inclusion`, opt.val, {
                            shouldDirty: true,
                          })
                        }
                        aria-pressed={inclusion === opt.val}
                        className={`flex-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                          inclusion === opt.val
                            ? opt.val === 'included'
                              ? 'bg-emerald-500 text-white shadow-xs'
                              : opt.val === 'additional'
                              ? 'bg-[#1f242b] text-white shadow-xs'
                              : 'bg-slate-600 text-white shadow-xs'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <div className="sm:col-span-4">
                    {showAmountInput ? (
                      <Controller
                        control={control}
                        name={`amenitiesAndParking.${key}.amount`}
                        render={({ field }) => (
                          <NumericTextInput
                            aria-label={`${label} amount`}
                            placeholder={
                              inclusion === 'included' ? 'Ref value inside package' : 'Enter amount'
                            }
                            value={field.value}
                            onValueChange={field.onChange}
                          />
                        )}
                      />
                    ) : (
                      <span className="block text-xs text-[var(--text-muted)] px-2">
                        {inclusion === 'included' ? 'Included (₹0 extra)' : 'Not applicable'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CollapsibleSection>
      </div>
    </>
  );
}
