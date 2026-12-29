import * as React from 'react';
import { useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ArrowRight, Building, Printer, Save, Send, X } from 'lucide-react';
import type { CurrencyCode, NumberingSystem, PropertyOffer } from '@/types/property';
import { createEmptyPropertyOffer } from '@/data/defaults';
import {
  propertyOfferSchema,
  type PropertyOfferFormValues,
} from '@/validation/propertySchema';
import { calculatePropertyCost } from '@/engine/costCalculator';
import { formatCurrency, formatNumber, roundCurrency } from '@/utils/formatters';
import type { SharedQuotePayload } from '@/services/quoteShareService';
import { Badge, Button } from '@/shared/ui';
import { CostBreakdownPanel } from '@/features/property-offers/CostBreakdownPanel';
import { OfferUnitPricingSection } from '@/features/property-offers/sections/OfferUnitPricingSection';
import { OfferPremiumsSection } from '@/features/property-offers/sections/OfferPremiumsSection';
import { OfferTaxesSection } from '@/features/property-offers/sections/OfferTaxesSection';
import { OfferAdditionalExpensesSection } from '@/features/property-offers/sections/OfferAdditionalExpensesSection';

const LazyCostSheetPrintModal = React.lazy(() =>
  import('@/features/property-offers/CostSheetPrintModal').then((m) => ({
    default: m.CostSheetPrintModal,
  }))
);

const LazyClientQuoteShareModal = React.lazy(() =>
  import('@/features/property-offers/ClientQuoteShareModal').then((m) => ({
    default: m.ClientQuoteShareModal,
  }))
);

export interface PropertyOfferFormProps {
  initialOffer?: PropertyOffer | null;
  allOffers?: PropertyOffer[];
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  includeOptionalExpensesInTotal: boolean;
  onSave: (offer: PropertyOffer) => void;
  onCancel: () => void;
  onPreviewCustomerQuote?: (payload: SharedQuotePayload) => void;
}

type WizardStep = 'unit' | 'floor_facing' | 'amenities' | 'taxes' | 'handover' | 'all';

export function PropertyOfferForm({
  initialOffer,
  allOffers = [],
  currency,
  numberingSystem,
  includeOptionalExpensesInTotal,
  onSave,
  onCancel,
  onPreviewCustomerQuote,
}: PropertyOfferFormProps) {
  const defaultValues = React.useMemo<PropertyOfferFormValues>(
    () => initialOffer ?? createEmptyPropertyOffer(''),
    [initialOffer]
  );

  const form = useForm<PropertyOfferFormValues>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: zodResolver(propertyOfferSchema) as any,
    defaultValues,
    mode: 'onBlur',
  });

  const { control, handleSubmit, setValue, getValues, reset } = form;

  React.useEffect(() => {
    reset(initialOffer ?? createEmptyPropertyOffer(''));
  }, [initialOffer, reset]);

  const { fields: expenseFields, append: appendExpense, remove: removeExpense } = useFieldArray({
    control,
    name: 'additionalExpenses',
  });

  const {
    fields: customTaxFields,
    append: appendCustomTax,
    remove: removeCustomTax,
  } = useFieldArray({
    control,
    name: 'customTaxes',
  });

  const watchedValues = useWatch({ control }) as PropertyOfferFormValues;

  const liveBreakdown = React.useMemo(() => {
    const offerSnapshot = {
      ...defaultValues,
      ...watchedValues,
      basicInfo: { ...defaultValues.basicInfo, ...watchedValues?.basicInfo },
      basicPrice: { ...defaultValues.basicPrice, ...watchedValues?.basicPrice },
      allInclusivePackage: {
        ...defaultValues.allInclusivePackage,
        ...watchedValues?.allInclusivePackage,
        includedComponents: {
          ...defaultValues.allInclusivePackage.includedComponents,
          ...watchedValues?.allInclusivePackage?.includedComponents,
        },
      },
      floorRise: { ...defaultValues.floorRise, ...watchedValues?.floorRise },
      facingCharges: { ...defaultValues.facingCharges, ...watchedValues?.facingCharges },
      amenitiesAndParking: {
        ...defaultValues.amenitiesAndParking,
        ...watchedValues?.amenitiesAndParking,
      },
      simplifiedTax: { ...defaultValues.simplifiedTax, ...watchedValues?.simplifiedTax },
      gst: { ...defaultValues.gst, ...watchedValues?.gst },
      registration: { ...defaultValues.registration, ...watchedValues?.registration },
      customTaxes: watchedValues?.customTaxes ?? [],
      additionalExpenses: watchedValues?.additionalExpenses ?? [],
    } as PropertyOffer;
    return calculatePropertyCost(offerSnapshot, {
      includeOptionalExpensesInTotal,
    });
  }, [defaultValues, watchedValues, includeOptionalExpensesInTotal]);

  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);

  const handleFlatSizeValueChange = (rawSize: number) => {
    const size = Math.max(0, rawSize);
    setValue('basicInfo.flatSizeSft', size, { shouldDirty: true });
    const lastEdited = getValues('basicPrice.lastEditedField');
    if (lastEdited === 'total') {
      const total = Number(getValues('basicPrice.totalBasicPrice')) || 0;
      setValue('basicPrice.pricePerSft', size > 0 ? roundCurrency(total / size) : 0);
    } else {
      const perSft = Number(getValues('basicPrice.pricePerSft')) || 0;
      setValue('basicPrice.totalBasicPrice', roundCurrency(size * perSft));
    }
  };

  const handlePricePerSftValueChange = (rawPerSft: number) => {
    const perSft = Math.max(0, rawPerSft);
    const size = Number(getValues('basicInfo.flatSizeSft')) || 0;
    setValue('basicPrice.pricePerSft', perSft, { shouldDirty: true });
    setValue('basicPrice.lastEditedField', 'per_sft');
    setValue('basicPrice.totalBasicPrice', roundCurrency(size * perSft));
  };

  const handleTotalBasicPriceValueChange = (rawTotal: number) => {
    const total = Math.max(0, rawTotal);
    const size = Number(getValues('basicInfo.flatSizeSft')) || 0;
    setValue('basicPrice.totalBasicPrice', total, { shouldDirty: true });
    setValue('basicPrice.lastEditedField', 'total');
    setValue('basicPrice.pricePerSft', size > 0 ? roundCurrency(total / size) : 0);
  };

  const handleFloorNumberValueChange = (rawFloor: number) => {
    const floor = Math.max(0, Math.round(rawFloor));
    setValue('basicInfo.floorNumber', floor, { shouldDirty: true });
    setValue('floorRise.selectedFloor', floor, { shouldDirty: true });
  };

  const [showPrintSheet, setShowPrintSheet] = React.useState(false);
  const [showShareModal, setShowShareModal] = React.useState(false);
  const [wizardStep, setWizardStep] = React.useState<WizardStep>('unit');

  const pricingMode = watchedValues?.pricingMode ?? 'itemized';

  const referenceCandidates = React.useMemo(
    () => allOffers.filter((o) => o.id !== (initialOffer?.id ?? '')),
    [allOffers, initialOffer?.id]
  );

  const [refOfferId, setRefOfferId] = React.useState<string>(
    () => referenceCandidates.find((o) => o.pricingMode === 'itemized')?.id ?? referenceCandidates[0]?.id ?? ''
  );

  React.useEffect(() => {
    if (referenceCandidates.length > 0 && !referenceCandidates.some((o) => o.id === refOfferId)) {
      setRefOfferId(
        referenceCandidates.find((o) => o.pricingMode === 'itemized')?.id ?? referenceCandidates[0].id
      );
    }
  }, [referenceCandidates, refOfferId]);

  const refOffer = React.useMemo(
    () => referenceCandidates.find((o) => o.id === refOfferId) ?? null,
    [referenceCandidates, refOfferId]
  );

  const refBreakdown = React.useMemo(
    () =>
      refOffer
        ? calculatePropertyCost(refOffer, { includeOptionalExpensesInTotal })
        : null,
    [refOffer, includeOptionalExpensesInTotal]
  );

  const handleCopyNominalRates = (includeFloorAndFacing: boolean) => {
    if (!refOffer || !refBreakdown) return;

    setValue('amenitiesAndParking.amenities.inclusion', 'included', { shouldDirty: true });
    setValue(
      'amenitiesAndParking.amenities.amount',
      refOffer.amenitiesAndParking.amenities.amount || refBreakdown.amenities.amenitiesAmount,
      { shouldDirty: true }
    );
    setValue('amenitiesAndParking.clubhouse.inclusion', 'included', { shouldDirty: true });
    setValue(
      'amenitiesAndParking.clubhouse.amount',
      refOffer.amenitiesAndParking.clubhouse.amount || refBreakdown.amenities.clubhouseAmount,
      { shouldDirty: true }
    );
    setValue('amenitiesAndParking.coveredCarParking.inclusion', 'included', { shouldDirty: true });
    setValue(
      'amenitiesAndParking.coveredCarParking.amount',
      refOffer.amenitiesAndParking.coveredCarParking.amount ||
        refBreakdown.parking.coveredCarParkingAmount,
      { shouldDirty: true }
    );

    setValue('taxMode', refOffer.taxMode ?? 'detailed', { shouldDirty: true });
    setValue('gst.applicable', refOffer.gst.applicable, { shouldDirty: true });
    setValue('gst.includedInQuotedPrice', true, { shouldDirty: true });
    setValue('gst.calculationMethod', refOffer.gst.calculationMethod, { shouldDirty: true });
    setValue('gst.percentage', refOffer.gst.percentage, { shouldDirty: true });

    setValue('registration.applicable', refOffer.registration.applicable, { shouldDirty: true });
    setValue('registration.includedInQuotedPrice', true, { shouldDirty: true });
    setValue('registration.calculationMethod', refOffer.registration.calculationMethod, {
      shouldDirty: true,
    });
    setValue('registration.registrationPercentage', refOffer.registration.registrationPercentage, {
      shouldDirty: true,
    });
    setValue('registration.stampDutyUsePercentage', refOffer.registration.stampDutyUsePercentage, {
      shouldDirty: true,
    });
    setValue('registration.stampDutyPercentage', refOffer.registration.stampDutyPercentage, {
      shouldDirty: true,
    });
    setValue('registration.stampDutyManualAmount', refOffer.registration.stampDutyManualAmount, {
      shouldDirty: true,
    });

    if (includeFloorAndFacing) {
      setValue('floorRise', { ...refOffer.floorRise, includedInQuotedPrice: true }, { shouldDirty: true });
      setValue('facingCharges', { ...refOffer.facingCharges, includedInQuotedPrice: true }, { shouldDirty: true });
    } else {
      setValue('floorRise.applicable', false, { shouldDirty: true });
      setValue('floorRise.rate', 0, { shouldDirty: true });
      setValue('facingCharges.applicable', false, { shouldDirty: true });
      setValue('facingCharges.rate', 0, { shouldDirty: true });
    }
  };

  const onSubmit = (values: PropertyOfferFormValues) => {
    const now = new Date().toISOString();
    const cleaned: PropertyOffer = {
      ...(values as PropertyOffer),
      isSample: false,
      updatedAt: now,
      createdAt: values.createdAt || now,
    };
    onSave(cleaned);
  };

  const wizardSteps: Array<{
    id: Exclude<WizardStep, 'all'>;
    stepNo: number;
    label: string;
    badge?: string;
  }> = [
    {
      id: 'unit',
      stepNo: 1,
      label: 'Unit & Price',
      badge: fmt(
        pricingMode === 'all_inclusive'
          ? liveBreakdown.quotedPackagePrice
          : liveBreakdown.basicPrice
      ),
    },
    {
      id: 'floor_facing',
      stepNo: 2,
      label: 'Floor & Facing',
      badge: fmt(liveBreakdown.floorRise.amount + liveBreakdown.facingCharges.amount),
    },
    {
      id: 'amenities',
      stepNo: 3,
      label: 'Amenities',
      badge: fmt(liveBreakdown.amenities.totalAdded + liveBreakdown.parking.totalAdded),
    },
    {
      id: 'taxes',
      stepNo: 4,
      label: 'Taxes & Reg',
      badge: fmt(liveBreakdown.gst.amount + liveBreakdown.registration.totalAdded),
    },
    {
      id: 'handover',
      stepNo: 5,
      label: 'Sec C & D',
      badge: fmt(liveBreakdown.otherExpenses.totalAdded),
    },
  ];

  const currentWizardIndex = wizardSteps.findIndex((s) => s.id === wizardStep);
  const goToPrevStep = () => {
    if (currentWizardIndex > 0) setWizardStep(wizardSteps[currentWizardIndex - 1].id);
  };
  const goToNextStep = () => {
    if (currentWizardIndex >= 0 && currentWizardIndex < wizardSteps.length - 1) {
      setWizardStep(wizardSteps[currentWizardIndex + 1].id);
    }
  };

  // Sticky bottom Save/Update Offer bar on mobile: hide while scrolling down,
  // show immediately on scroll-up or as soon as scrolling stops.
  const [bottomBarVisible, setBottomBarVisible] = React.useState(true);
  React.useEffect(() => {
    if (typeof window === 'undefined') return;
    let lastY = window.scrollY || document.documentElement.scrollTop || 0;
    let idleTimer: number | null = null;

    const handleScroll = () => {
      const currentY = window.scrollY || document.documentElement.scrollTop || 0;
      const step = currentY - lastY;
      lastY = currentY;

      if (idleTimer !== null) {
        window.clearTimeout(idleTimer);
      }

      if (currentY <= 40 || step < -3) {
        setBottomBarVisible(true);
      } else if (step > 3) {
        setBottomBarVisible(false);
      }

      idleTimer = window.setTimeout(() => {
        setBottomBarVisible(true);
      }, 240);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (idleTimer !== null) window.clearTimeout(idleTimer);
    };
  }, []);

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-5 pb-36 lg:pb-0"
      aria-labelledby="property-form-heading"
    >
      {/* Clean Compact Studio Header Bar (zero truncation, no duplicate total) */}
      <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-3.5 sm:px-5 shadow-bento">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#4f5ce3]/10 text-[#4f5ce3]">
              <Building className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-1.5">
                <h2 id="property-form-heading" className="text-base sm:text-lg font-bold text-[var(--text-primary)] truncate">
                  {watchedValues?.basicInfo?.projectName?.trim() ||
                    watchedValues?.basicInfo?.builderOrSellerName?.trim() ||
                    (initialOffer ? 'Edit Property Offer' : 'Configure New Property Quote')}
                </h2>
                <Badge variant="primary" className="bg-[#4f5ce3]/10 text-[#4f5ce3] border-[#4f5ce3]/25">
                  {pricingMode === 'all_inclusive' ? 'Package' : 'Builder Sheet'}
                </Badge>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                {watchedValues?.basicInfo?.configuration && <span>{watchedValues.basicInfo.configuration}</span>}
                {(watchedValues?.basicInfo?.flatSizeSft ?? 0) > 0 && (
                  <span>· {formatNumber(watchedValues.basicInfo.flatSizeSft, numberingSystem)} SFT</span>
                )}
                {(watchedValues?.basicInfo?.floorNumber ?? 0) > 0 && (
                  <span>· Floor {watchedValues.basicInfo.floorNumber}</span>
                )}
                {watchedValues?.basicInfo?.facing && <span>· {watchedValues.basicInfo.facing} Facing</span>}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 w-full sm:w-auto min-w-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowShareModal(true)}
              className="w-full sm:w-auto rounded-xl border-[#4f5ce3]/25 bg-[#4f5ce3]/10 text-[#4f5ce3] hover:bg-[#4f5ce3]/15"
            >
              <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Send Quote Link</span>
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setShowPrintSheet(true)} className="w-full sm:w-auto rounded-xl">
              <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Cost Sheet</span>
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="w-full sm:w-auto rounded-xl">
              <X className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Cancel</span>
            </Button>
            <Button type="submit" size="sm" className="w-full sm:w-auto rounded-xl shadow-sm">
              <Save className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{initialOffer ? 'Update Offer' : 'Save Offer'}</span>
            </Button>
          </div>
        </div>
      </div>

      {/* 5-Step Visual Configurator Pill Strip */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Configurator Steps">
            {wizardSteps.map((step) => {
              const active = wizardStep === step.id;
              return (
                <button
                  key={step.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setWizardStep(step.id)}
                  className={`inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--brand-primary)] text-white shadow-sm'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className={`flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                      active
                        ? 'bg-white/20 text-white'
                        : 'bg-[var(--surface-elevated)] text-[var(--text-muted)]'
                    }`}
                  >
                    {step.stepNo}
                  </span>
                  <span>{step.label}</span>
                  {step.badge && (
                    <span
                      className={`hidden sm:inline text-[10px] tabular-nums ${
                        active ? 'text-blue-100' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {step.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setWizardStep((prev) => (prev === 'all' ? 'unit' : 'all'))}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer ${
              wizardStep === 'all'
                ? 'border-[var(--brand-primary)] bg-blue-50 text-[var(--brand-primary)] dark:bg-blue-950/40'
                : 'border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
            }`}
          >
            {wizardStep === 'all' ? 'Guided Steps View' : 'Show All Sections'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <div className="lg:col-span-8 space-y-4">
          <OfferUnitPricingSection
            visible={wizardStep === 'unit' || wizardStep === 'all'}
            form={form}
            watchedValues={watchedValues}
            liveBreakdown={liveBreakdown}
            currency={currency}
            fmt={fmt}
            pricingMode={pricingMode}
            referenceCandidates={referenceCandidates}
            refOfferId={refOfferId}
            onChangeRefOfferId={setRefOfferId}
            refOffer={refOffer}
            refBreakdown={refBreakdown}
            onCopyNominalRates={handleCopyNominalRates}
            onFlatSizeChange={handleFlatSizeValueChange}
            onFloorNumberChange={handleFloorNumberValueChange}
            onPricePerSftChange={handlePricePerSftValueChange}
            onTotalBasicPriceChange={handleTotalBasicPriceValueChange}
          />

          <OfferPremiumsSection
            form={form}
            watchedValues={watchedValues}
            liveBreakdown={liveBreakdown}
            currency={currency}
            fmt={fmt}
            pricingMode={pricingMode}
            showFloorFacing={wizardStep === 'floor_facing' || wizardStep === 'all'}
            showAmenities={wizardStep === 'amenities' || wizardStep === 'all'}
          />

          <OfferTaxesSection
            visible={wizardStep === 'taxes' || wizardStep === 'all'}
            form={form}
            watchedValues={watchedValues}
            liveBreakdown={liveBreakdown}
            currency={currency}
            fmt={fmt}
            customTaxFields={customTaxFields}
            appendCustomTax={appendCustomTax}
            removeCustomTax={removeCustomTax}
          />

          <OfferAdditionalExpensesSection
            visible={wizardStep === 'handover' || wizardStep === 'all'}
            form={form}
            watchedValues={watchedValues}
            liveBreakdown={liveBreakdown}
            currency={currency}
            fmt={fmt}
            expenseFields={expenseFields}
            appendExpense={appendExpense}
            removeExpense={removeExpense}
          />

          {wizardStep !== 'all' && (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] px-4 py-3">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={goToPrevStep}
                disabled={currentWizardIndex <= 0}
              >
                <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                Previous Step
              </Button>
              <span className="text-xs font-medium text-[var(--text-muted)]">
                Step {currentWizardIndex + 1} of {wizardSteps.length}
              </span>
              {currentWizardIndex < wizardSteps.length - 1 ? (
                <Button type="button" size="sm" onClick={goToNextStep}>
                  Next Step
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </Button>
              ) : (
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => setShowShareModal(true)}>
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    Send Quote
                  </Button>
                  <Button type="submit" size="sm">
                    <Save className="h-4 w-4" aria-hidden="true" />
                    {initialOffer ? 'Update Offer' : 'Save Offer'}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Live Calculation Summary */}
        <div className="lg:col-span-4 lg:sticky lg:top-20">
          <CostBreakdownPanel
            offer={watchedValues as PropertyOffer}
            breakdown={liveBreakdown}
            currency={currency}
            numberingSystem={numberingSystem}
          />
        </div>
      </div>

      {/* Mobile Sticky Live-Total & Save Bar (aligned with page container above bottom quick-nav; hides on scroll down, shows on scroll up/stop) */}
      <div
        className={`no-print lg:hidden fixed bottom-[64px] inset-x-0 z-[70] pointer-events-none pb-[env(safe-area-inset-bottom)] transition-all duration-300 ease-out ${
          bottomBarVisible ? 'translate-y-0 opacity-100' : 'translate-y-[150%] opacity-0'
        }`}
      >
        <div className="mx-auto w-full max-w-[1380px] px-4 sm:px-7">
          <div className="pointer-events-auto rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)]/95 backdrop-blur-md px-4 py-2.5 shadow-xl flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] font-medium text-[var(--text-muted)]">
                Est. Total Purchase Cost
              </div>
              <div className="text-sm font-bold text-[var(--text-primary)] tabular-nums truncate">
                {fmt(liveBreakdown.totalEstimatedPurchaseCost)}
                {(watchedValues?.basicInfo?.flatSizeSft ?? 0) > 0 && (
                  <span className="ml-1.5 text-xs font-normal text-[var(--text-secondary)]">
                    ({fmt(liveBreakdown.allInclusivePricePerSft)}/SFT)
                  </span>
                )}
              </div>
            </div>
            <Button type="submit" size="sm" className="min-h-10 shrink-0 rounded-xl shadow-sm">
              <Save className="h-4 w-4" aria-hidden="true" />
              {initialOffer ? 'Update Offer' : 'Save Offer'}
            </Button>
          </div>
        </div>
      </div>

      {showPrintSheet && (
        <React.Suspense fallback={null}>
          <LazyCostSheetPrintModal
            open={showPrintSheet}
            offer={watchedValues as PropertyOffer}
            breakdown={liveBreakdown}
            currency={currency}
            numberingSystem={numberingSystem}
            includeOptionalExpenses={includeOptionalExpensesInTotal}
            onClose={() => setShowPrintSheet(false)}
          />
        </React.Suspense>
      )}

      {showShareModal && (
        <React.Suspense fallback={null}>
          <LazyClientQuoteShareModal
            open={showShareModal}
            offer={{ ...defaultValues, ...(watchedValues as PropertyOffer) } as PropertyOffer}
            currency={currency}
            numberingSystem={numberingSystem}
            onPreviewCustomerQuote={(payload) => {
              setShowShareModal(false);
              onPreviewCustomerQuote?.(payload);
            }}
            onClose={() => setShowShareModal(false)}
          />
        </React.Suspense>
      )}
    </form>
  );
}
