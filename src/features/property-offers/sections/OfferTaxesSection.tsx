import { Controller, type FieldArrayWithId, type UseFieldArrayAppend, type UseFieldArrayRemove } from 'react-hook-form';
import { CheckCircle2, Plus, Receipt, Trash2 } from 'lucide-react';
import { createEmptyCustomTax } from '@/data/defaults';
import { roundCurrency } from '@/utils/formatters';
import type { PropertyOfferFormValues } from '@/validation/propertySchema';
import { Badge, Button, Input, Label, NumericTextInput, Select } from '@/shared/ui';
import { CollapsibleSection } from '@/features/property-offers/components/CollapsibleSection';
import type { OfferFormSectionBaseProps } from '@/features/property-offers/sections/offerFormTypes';

interface OfferTaxesSectionProps extends OfferFormSectionBaseProps {
  visible: boolean;
  customTaxFields: FieldArrayWithId<PropertyOfferFormValues, 'customTaxes', 'id'>[];
  appendCustomTax: UseFieldArrayAppend<PropertyOfferFormValues, 'customTaxes'>;
  removeCustomTax: UseFieldArrayRemove;
}

export function OfferTaxesSection({
  visible,
  form,
  watchedValues,
  liveBreakdown,
  currency,
  fmt,
  customTaxFields,
  appendCustomTax,
  removeCustomTax,
}: OfferTaxesSectionProps) {
  const { register, control, setValue } = form;

  const taxMode = watchedValues?.taxMode ?? 'simplified';
  const simplifiedOverride = watchedValues?.simplifiedTax?.manualOverrideEnabled ?? false;
  const gstApplicable = watchedValues?.gst?.applicable ?? false;
  const gstMethod = watchedValues?.gst?.calculationMethod ?? 'percentage_basic_amenities';
  const regApplicable = watchedValues?.registration?.applicable ?? false;
  const regMethod = watchedValues?.registration?.calculationMethod ?? 'percentage_basic_amenities';
  const stampUsePct = watchedValues?.registration?.stampDutyUsePercentage ?? true;

  return (
          <div className={visible ? 'space-y-4' : 'hidden'}>
          {/* E. GST, Registration & Custom Taxes */}
          <CollapsibleSection
            title="E. Taxes, Registration & Government Charges"
            subtitle={
              taxMode === 'simplified'
                ? 'Simplified Mode (Default): 5% GST + 7.5% Registration with selectable taxable base'
                : 'Detailed Mode: Calculate GST, registration, stamp duty & custom taxes on configurable bases'
            }
            icon={Receipt}
            defaultOpen={true}
            badge={fmt(liveBreakdown.gst.amount + liveBreakdown.registration.totalAdded)}
          >
            <div className="space-y-4">
              {/* Tax Mode Selector Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setValue('taxMode', 'simplified', { shouldDirty: true })}
                  aria-pressed={taxMode === 'simplified'}
                  className={`text-left rounded-2xl border p-3.5 transition-all cursor-pointer ${
                    taxMode === 'simplified'
                      ? 'border-[#4f5ce3] bg-[#4f5ce3]/8 ring-2 ring-[#4f5ce3]/15'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      Simplified (12.5% Combined)
                    </span>
                    {taxMode === 'simplified' && (
                      <CheckCircle2 className="h-4 w-4 text-[#4f5ce3]" aria-hidden="true" />
                    )}
                  </div>
                  <span className="mt-1 block text-xs text-[var(--text-secondary)]">
                    Select taxable base per tax (Base only, +Amenities, +Floor Rise &amp; Facing).
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setValue('taxMode', 'detailed', { shouldDirty: true })}
                  aria-pressed={taxMode === 'detailed'}
                  className={`text-left rounded-2xl border p-3.5 transition-all cursor-pointer ${
                    taxMode === 'detailed'
                      ? 'border-[#4f5ce3] bg-[#4f5ce3]/8 ring-2 ring-[#4f5ce3]/15'
                      : 'border-[var(--border-subtle)] bg-[var(--surface-elevated)] hover:bg-[var(--surface-card)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                      Detailed (Custom Bases &amp; Stamp Duty)
                    </span>
                    {taxMode === 'detailed' && (
                      <CheckCircle2 className="h-4 w-4 text-[#4f5ce3]" aria-hidden="true" />
                    )}
                  </div>
                  <span className="mt-1 block text-xs text-[var(--text-secondary)]">
                    Separate GST base, lower agreement value, stamp duty &amp; custom taxes.
                  </span>
                </button>
              </div>

              {taxMode === 'simplified' ? (
                <div className="space-y-3.5 rounded-lg border border-[var(--border-subtle)] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-sm font-semibold">
                        Combined Estimated Tax ({roundCurrency((gstApplicable ? Number(watchedValues?.gst?.percentage ?? 0) : 0) + (regApplicable ? Number(watchedValues?.registration?.registrationPercentage ?? 0) : 0))}%)
                      </span>
                      <span className="ml-2 text-xs text-[var(--text-secondary)]">
                        {liveBreakdown.gst.taxableBase === liveBreakdown.registration.taxableBase
                          ? `Applied to ${fmt(
                              liveBreakdown.gst.taxableBase ||
                                liveBreakdown.basicPrice ||
                                liveBreakdown.quotedPackagePrice
                            )}`
                          : `GST Base: ${fmt(liveBreakdown.gst.taxableBase)} · Reg Base: ${fmt(
                              liveBreakdown.registration.taxableBase
                            )}`}
                      </span>
                    </div>
                    <Badge
                      variant={
                        liveBreakdown.gst.includedInPackage && liveBreakdown.registration.includedInPackage
                          ? 'success'
                          : watchedValues?.simplifiedTax?.isConfirmed
                          ? 'primary'
                          : 'warning'
                      }
                    >
                      {liveBreakdown.gst.includedInPackage && liveBreakdown.registration.includedInPackage
                        ? 'Included in Quote (₹0 extra)'
                        : `${fmt(liveBreakdown.gst.amount + liveBreakdown.registration.totalAdded - liveBreakdown.customTaxes.totalAdded)} (${
                            watchedValues?.simplifiedTax?.isConfirmed ? 'Confirmed' : 'Estimated'
                          })`}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-lg border border-[var(--border-subtle)] p-3 space-y-2.5">
                      <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                        <input type="checkbox" {...register('gst.applicable')} />
                        <span>Enable GST</span>
                      </label>
                      {gstApplicable && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {gstMethod !== 'manual' ? (
                              <div className="space-y-1">
                                <Label htmlFor="simp-gst-pct" className="text-xs">GST (%)</Label>
                                <Controller
                                  control={control}
                                  name="gst.percentage"
                                  render={({ field }) => (
                                    <NumericTextInput
                                      id="simp-gst-pct"
                                      max={100}
                                      className="min-h-9"
                                      value={field.value}
                                      onValueChange={field.onChange}
                                    />
                                  )}
                                />
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <Label htmlFor="simp-gst-manual" className="text-xs">Manual GST ({currency})</Label>
                                <Controller
                                  control={control}
                                  name="gst.manualAmount"
                                  render={({ field }) => (
                                    <NumericTextInput
                                      id="simp-gst-manual"
                                      className="min-h-9"
                                      value={field.value}
                                      onValueChange={field.onChange}
                                    />
                                  )}
                                />
                              </div>
                            )}
                            <div className="space-y-1">
                              <Label htmlFor="simp-gst-method" className="text-xs">GST Calculation Base</Label>
                              <Select
                                id="simp-gst-method"
                                className="min-h-9 py-1 text-xs"
                                {...register('gst.calculationMethod')}
                              >
                                <option value="percentage_basic">Base Price only</option>
                                <option value="percentage_basic_amenities">Base Price + Amenities</option>
                                <option value="percentage_basic_amenities_floor_facing">
                                  Base + Amenities + Floor &amp; Facing
                                </option>
                                <option value="percentage_basic_amenities_parking">
                                  Base + Amenities + Parking
                                </option>
                                <option value="percentage_custom">Custom Base Price (/SFT)</option>
                                <option value="manual">Manual GST Amount</option>
                              </Select>
                            </div>
                          </div>
                          {gstMethod === 'percentage_custom' && (
                            <div className="space-y-1">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <Label htmlFor="simp-gst-custom-rate" className="text-xs">
                                  Custom Base Rate / SFT ({currency})
                                </Label>
                                {regApplicable && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setValue('registration.calculationMethod', 'percentage_custom', {
                                        shouldDirty: true,
                                      });
                                      setValue(
                                        'registration.customRatePerSft',
                                        Number(watchedValues?.gst?.customRatePerSft ?? 0),
                                        { shouldDirty: true }
                                      );
                                      setValue('registration.customIncludeExtras', true, {
                                        shouldDirty: true,
                                      });
                                    }}
                                    className="text-[11px] font-medium text-[var(--brand-primary)] hover:underline cursor-pointer"
                                  >
                                    Apply same /SFT to Reg
                                  </button>
                                )}
                              </div>
                              <Controller
                                control={control}
                                name="gst.customRatePerSft"
                                render={({ field }) => (
                                  <NumericTextInput
                                    id="simp-gst-custom-rate"
                                    placeholder="e.g. 3200"
                                    className="min-h-9"
                                    value={field.value ?? 0}
                                    onValueChange={(val) => {
                                      field.onChange(val);
                                      setValue('gst.customIncludeExtras', true, {
                                        shouldDirty: true,
                                      });
                                      if (val > 0) {
                                        setValue('gst.customTaxableAmount', 0, {
                                          shouldDirty: true,
                                        });
                                      }
                                    }}
                                  />
                                )}
                              />
                              <p className="text-[11px] text-[var(--text-secondary)]">
                                {(watchedValues?.gst?.customRatePerSft ?? 0) > 0
                                  ? `(${watchedValues?.gst?.customRatePerSft} × ${
                                      watchedValues?.basicInfo?.flatSizeSft ?? 0
                                    } SFT) + Amenities + Floor & Facing`
                                  : (watchedValues?.gst?.customTaxableAmount ?? 0) > 0
                                  ? `Using lump-sum ${fmt(
                                      watchedValues?.gst?.customTaxableAmount ?? 0
                                    )} (enter /SFT above to switch)`
                                  : 'Calculates: (Custom /SFT × Flat SFT) + Amenities + Floor Rise + Facing'}
                              </p>
                            </div>
                          )}
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {gstMethod === 'manual'
                              ? `Manual GST: ${fmt(liveBreakdown.gst.amount)}`
                              : `Base: ${fmt(liveBreakdown.gst.taxableBase)} → GST: ${fmt(liveBreakdown.gst.amount)}`}
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="rounded-lg border border-[var(--border-subtle)] p-3 space-y-2.5">
                      <label className="flex items-center gap-2 text-sm font-medium cursor-pointer">
                        <input type="checkbox" {...register('registration.applicable')} />
                        <span>Enable Registration</span>
                      </label>
                      {regApplicable && (
                        <div className="space-y-2">
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {regMethod !== 'manual' ? (
                              <div className="space-y-1">
                                <Label htmlFor="simp-reg-pct" className="text-xs">Registration (%)</Label>
                                <Controller
                                  control={control}
                                  name="registration.registrationPercentage"
                                  render={({ field }) => (
                                    <NumericTextInput
                                      id="simp-reg-pct"
                                      max={100}
                                      className="min-h-9"
                                      value={field.value}
                                      onValueChange={field.onChange}
                                    />
                                  )}
                                />
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <Label htmlFor="simp-reg-manual" className="text-xs">Manual Reg ({currency})</Label>
                                <Controller
                                  control={control}
                                  name="registration.manualRegistrationAmount"
                                  render={({ field }) => (
                                    <NumericTextInput
                                      id="simp-reg-manual"
                                      className="min-h-9"
                                      value={field.value}
                                      onValueChange={field.onChange}
                                    />
                                  )}
                                />
                              </div>
                            )}
                            <div className="space-y-1">
                              <Label htmlFor="simp-reg-method" className="text-xs">Registration Base</Label>
                              <Select
                                id="simp-reg-method"
                                className="min-h-9 py-1 text-xs"
                                {...register('registration.calculationMethod')}
                              >
                                <option value="percentage_basic">Base Price only</option>
                                <option value="percentage_basic_amenities">Base Price + Amenities</option>
                                <option value="percentage_basic_amenities_floor_facing">
                                  Base + Amenities + Floor &amp; Facing
                                </option>
                                <option value="percentage_agreement">Agreement Value (incl. Parking)</option>
                                <option value="percentage_custom">Custom Base Price (/SFT)</option>
                                <option value="manual">Manual Reg Amount</option>
                              </Select>
                            </div>
                          </div>
                          {regMethod === 'percentage_custom' && (
                            <div className="space-y-1">
                              <Label htmlFor="simp-reg-custom-rate" className="text-xs">
                                Custom Base Rate / SFT ({currency})
                              </Label>
                              <Controller
                                control={control}
                                name="registration.customRatePerSft"
                                render={({ field }) => (
                                  <NumericTextInput
                                    id="simp-reg-custom-rate"
                                    placeholder="e.g. 3200"
                                    className="min-h-9"
                                    value={field.value ?? 0}
                                    onValueChange={(val) => {
                                      field.onChange(val);
                                      setValue('registration.customIncludeExtras', true, {
                                        shouldDirty: true,
                                      });
                                      if (val > 0) {
                                        setValue('registration.customTaxableAmount', 0, {
                                          shouldDirty: true,
                                        });
                                      }
                                    }}
                                  />
                                )}
                              />
                              <p className="text-[11px] text-[var(--text-secondary)]">
                                {(watchedValues?.registration?.customRatePerSft ?? 0) > 0
                                  ? `(${watchedValues?.registration?.customRatePerSft} × ${
                                      watchedValues?.basicInfo?.flatSizeSft ?? 0
                                    } SFT) + Amenities + Floor & Facing`
                                  : (watchedValues?.registration?.customTaxableAmount ?? 0) > 0
                                  ? `Using lump-sum ${fmt(
                                      watchedValues?.registration?.customTaxableAmount ?? 0
                                    )} (enter /SFT above to switch)`
                                  : 'Calculates: (Custom /SFT × Flat SFT) + Amenities + Floor Rise + Facing'}
                              </p>
                            </div>
                          )}
                          <p className="text-[11px] text-[var(--text-secondary)]">
                            {regMethod === 'manual'
                              ? `Manual Reg: ${fmt(liveBreakdown.registration.registrationFee)}`
                              : `Base: ${fmt(liveBreakdown.registration.taxableBase)} → Reg: ${fmt(liveBreakdown.registration.registrationFee)}`}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-5 text-xs pt-1">
                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input type="checkbox" {...register('simplifiedTax.includedInQuotedPrice')} />
                      <span>Included in quoted price?</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input type="checkbox" {...register('simplifiedTax.isConfirmed')} />
                      <span>Mark taxes as Confirmed (vs Estimated)</span>
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer font-medium">
                      <input type="checkbox" {...register('simplifiedTax.manualOverrideEnabled')} />
                      <span>Manual override amount</span>
                    </label>
                  </div>

                  {simplifiedOverride && (
                    <div className="max-w-xs space-y-1">
                      <Label htmlFor="simp-override" className="text-xs">
                        Manual Combined Tax Amount ({currency})
                      </Label>
                      <Controller
                        control={control}
                        name="simplifiedTax.manualOverrideAmount"
                        render={({ field }) => (
                          <NumericTextInput
                            id="simp-override"
                            className="min-h-9"
                            value={field.value}
                            onValueChange={field.onChange}
                          />
                        )}
                      />
                    </div>
                  )}
                </div>
              ) : (
                <>
                  {/* Detailed GST */}
                  <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">GST (Detailed)</span>
                      <Badge variant={liveBreakdown.gst.includedInPackage ? 'success' : 'neutral'}>
                        {liveBreakdown.gst.includedInPackage
                          ? 'Included in Quote (₹0 extra)'
                          : fmt(liveBreakdown.gst.amount)}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-5">
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" {...register('gst.applicable')} />
                        <span>GST applicable?</span>
                      </label>
                      {gstApplicable && (
                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                          <input type="checkbox" {...register('gst.includedInQuotedPrice')} />
                          <span>Included in quoted price?</span>
                        </label>
                      )}
                    </div>
                    {gstApplicable && (
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <Label htmlFor="gst-method">Method</Label>
                          <Select id="gst-method" {...register('gst.calculationMethod')}>
                            <option value="percentage_basic">Base Price only</option>
                            <option value="percentage_basic_amenities">Base Price + Amenities</option>
                            <option value="percentage_basic_amenities_floor_facing">
                              Base Price + Amenities + Floor Rise &amp; Facing
                            </option>
                            <option value="percentage_basic_amenities_parking">Base + Amenities + Parking</option>
                            <option value="percentage_custom">Custom Base Price (/SFT)</option>
                            <option value="manual">Manual Amount</option>
                          </Select>
                        </div>
                        {gstMethod !== 'manual' ? (
                          <>
                            <div className="space-y-1">
                              <Label htmlFor="gst-pct">GST %</Label>
                              <Controller
                                control={control}
                                name="gst.percentage"
                                render={({ field }) => (
                                  <NumericTextInput
                                    id="gst-pct"
                                    max={100}
                                    value={field.value}
                                    onValueChange={field.onChange}
                                  />
                                )}
                              />
                            </div>
                            {gstMethod === 'percentage_custom' ? (
                              <div className="space-y-1">
                                <Label htmlFor="gst-custom-rate">Custom Base Rate / SFT</Label>
                                <Controller
                                  control={control}
                                  name="gst.customRatePerSft"
                                  render={({ field }) => (
                                    <NumericTextInput
                                      id="gst-custom-rate"
                                      placeholder="e.g. 3200"
                                      value={field.value ?? 0}
                                      onValueChange={(val) => {
                                        field.onChange(val);
                                        setValue('gst.customIncludeExtras', true, {
                                          shouldDirty: true,
                                        });
                                        if (val > 0) {
                                          setValue('gst.customTaxableAmount', 0, {
                                            shouldDirty: true,
                                          });
                                        }
                                      }}
                                    />
                                  )}
                                />
                                <p className="text-[11px] text-[var(--text-secondary)]">
                                  Base: {fmt(liveBreakdown.gst.taxableBase)}
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <Label htmlFor="gst-base-ro">Taxable Base</Label>
                                <Input
                                  id="gst-base-ro"
                                  value={fmt(liveBreakdown.gst.taxableBase)}
                                  readOnly
                                  className="bg-[var(--surface-muted)]"
                                />
                              </div>
                            )}
                          </>
                        ) : (
                          <div className="space-y-1">
                            <Label htmlFor="gst-manual">Manual GST Amount</Label>
                            <Controller
                              control={control}
                              name="gst.manualAmount"
                              render={({ field }) => (
                                <NumericTextInput
                                  id="gst-manual"
                                  value={field.value}
                                  onValueChange={field.onChange}
                                />
                              )}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Detailed Registration & Stamp Duty */}
                  <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold">Registration &amp; Stamp Duty (Detailed)</span>
                      <Badge variant={liveBreakdown.registration.includedInPackage ? 'success' : 'neutral'}>
                        {liveBreakdown.registration.includedInPackage
                          ? 'Included in Quote (₹0 extra)'
                          : fmt(liveBreakdown.registration.totalAdded - liveBreakdown.customTaxes.totalAdded)}
                      </Badge>
                    </div>
                    <div className="flex flex-wrap gap-5">
                      <label className="flex items-center gap-2 text-sm cursor-pointer">
                        <input type="checkbox" {...register('registration.applicable')} />
                        <span>Registration applicable?</span>
                      </label>
                      {regApplicable && (
                        <label className="flex items-center gap-2 text-sm cursor-pointer">
                          <input type="checkbox" {...register('registration.includedInQuotedPrice')} />
                          <span>Included in quoted price?</span>
                        </label>
                      )}
                    </div>
                    {regApplicable && (
                      <div className="space-y-3">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                          <div className="space-y-1">
                            <Label htmlFor="reg-method">Registration Basis</Label>
                            <Select id="reg-method" {...register('registration.calculationMethod')}>
                              <option value="percentage_basic">Base Price only</option>
                              <option value="percentage_basic_amenities">Base Price + Amenities</option>
                              <option value="percentage_basic_amenities_floor_facing">
                                Base Price + Amenities + Floor Rise &amp; Facing
                              </option>
                              <option value="percentage_agreement">Agreement Value</option>
                              <option value="percentage_custom">Custom Base Price (/SFT)</option>
                              <option value="manual">Manual Amount</option>
                            </Select>
                          </div>
                          {regMethod !== 'manual' ? (
                            <>
                              <div className="space-y-1">
                                <Label htmlFor="reg-pct">Registration %</Label>
                                <Controller
                                  control={control}
                                  name="registration.registrationPercentage"
                                  render={({ field }) => (
                                    <NumericTextInput
                                      id="reg-pct"
                                      max={100}
                                      value={field.value}
                                      onValueChange={field.onChange}
                                    />
                                  )}
                                />
                              </div>
                              {regMethod === 'percentage_custom' ? (
                                <div className="space-y-1">
                                  <Label htmlFor="reg-custom-rate">Custom Base Rate / SFT</Label>
                                  <Controller
                                    control={control}
                                    name="registration.customRatePerSft"
                                    render={({ field }) => (
                                      <NumericTextInput
                                        id="reg-custom-rate"
                                        placeholder="e.g. 3200"
                                        value={field.value ?? 0}
                                        onValueChange={(val) => {
                                          field.onChange(val);
                                          setValue('registration.customIncludeExtras', true, {
                                            shouldDirty: true,
                                          });
                                          if (val > 0) {
                                            setValue('registration.customTaxableAmount', 0, {
                                              shouldDirty: true,
                                            });
                                          }
                                        }}
                                      />
                                    )}
                                  />
                                  <p className="text-[11px] text-[var(--text-secondary)]">
                                    Base: {fmt(liveBreakdown.registration.taxableBase)}
                                  </p>
                                </div>
                              ) : (
                                <div className="space-y-1">
                                  <Label htmlFor="reg-base-ro">Taxable Base</Label>
                                  <Input
                                    id="reg-base-ro"
                                    value={fmt(liveBreakdown.registration.taxableBase)}
                                    readOnly
                                    className="bg-[var(--surface-muted)]"
                                  />
                                </div>
                              )}
                            </>
                          ) : (
                            <div className="space-y-1">
                              <Label htmlFor="reg-manual">Manual Registration</Label>
                              <Controller
                                control={control}
                                name="registration.manualRegistrationAmount"
                                render={({ field }) => (
                                  <NumericTextInput
                                    id="reg-manual"
                                    value={field.value}
                                    onValueChange={field.onChange}
                                  />
                                )}
                              />
                            </div>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-t border-[var(--border-subtle)] pt-3">
                          <div className="space-y-1">
                            <div className="flex items-center justify-between">
                              <Label htmlFor="stamp-duty-val">
                                {stampUsePct ? 'Stamp Duty %' : 'Stamp Duty Amt'}
                              </Label>
                              <label className="flex items-center gap-1 text-xs cursor-pointer">
                                <input type="checkbox" {...register('registration.stampDutyUsePercentage')} />
                                <span>%</span>
                              </label>
                            </div>
                            {stampUsePct ? (
                              <Controller
                                control={control}
                                name="registration.stampDutyPercentage"
                                render={({ field }) => (
                                  <NumericTextInput
                                    id="stamp-duty-val"
                                    max={100}
                                    value={field.value}
                                    onValueChange={field.onChange}
                                  />
                                )}
                              />
                            ) : (
                              <Controller
                                control={control}
                                name="registration.stampDutyManualAmount"
                                render={({ field }) => (
                                  <NumericTextInput
                                    id="stamp-duty-val"
                                    value={field.value}
                                    onValueChange={field.onChange}
                                  />
                                )}
                              />
                            )}
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="stamp-duty-computed">Computed Stamp Duty</Label>
                            <Input
                              id="stamp-duty-computed"
                              value={fmt(liveBreakdown.registration.stampDuty)}
                              readOnly
                              className="bg-[var(--surface-muted)]"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="transfer-charges">Transfer / Doc Charges</Label>
                            <Controller
                              control={control}
                              name="registration.transferDocumentationCharges"
                              render={({ field }) => (
                                <NumericTextInput
                                  id="transfer-charges"
                                  value={field.value}
                                  onValueChange={field.onChange}
                                />
                              )}
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* Custom Taxes & Other Government Charges */}
              <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] p-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-sm font-semibold">Custom Taxes &amp; Other Government Charges</span>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Add separate stamp duty, municipal cess, TDS, or any custom levy.
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => appendCustomTax(createEmptyCustomTax())}
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Custom Tax
                  </Button>
                </div>

                {customTaxFields.map((field, idx) => (
                  <div
                    key={field.id}
                    className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                      <div className="sm:col-span-4">
                        <Input
                          placeholder="Tax / Govt Charge Name"
                          aria-label="Custom tax name"
                          {...register(`customTaxes.${idx}.name`)}
                        />
                      </div>
                      <div className="sm:col-span-4">
                        <Select
                          aria-label="Custom tax basis"
                          {...register(`customTaxes.${idx}.calculationType`)}
                        >
                          <option value="percentage_basic">% of Basic Price</option>
                          <option value="percentage_agreement">% of Agreement Value</option>
                          <option value="fixed">Fixed Amount</option>
                        </Select>
                      </div>
                      <div className="sm:col-span-4">
                        <Controller
                          control={control}
                          name={`customTaxes.${idx}.value`}
                          render={({ field: f }) => (
                            <NumericTextInput
                              placeholder="% or Amount"
                              aria-label="Custom tax value"
                              value={f.value}
                              onValueChange={f.onChange}
                            />
                          )}
                        />
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-4">
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input type="checkbox" {...register(`customTaxes.${idx}.applicable`)} />
                          <span>Applicable</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input type="checkbox" {...register(`customTaxes.${idx}.includedInQuotedPrice`)} />
                          <span>Included in quote</span>
                        </label>
                        <label className="flex items-center gap-1.5 cursor-pointer">
                          <input type="checkbox" {...register(`customTaxes.${idx}.isConfirmed`)} />
                          <span>Confirmed</span>
                        </label>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => removeCustomTax(idx)}
                        className="text-[var(--status-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        Remove
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </CollapsibleSection>
          </div>
  );
}
