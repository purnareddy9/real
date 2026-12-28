import * as React from 'react';
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  ArrowLeft,
  ArrowRight,
  Building,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Compass,
  IndianRupee,
  Layers,
  Plus,
  Printer,
  Receipt,
  Save,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  ChargeInclusion,
  CurrencyCode,
  ExpenseCategory,
  NumberingSystem,
  PropertyOffer,
} from '@/types/property';
import {
  EXPENSE_TEMPLATES,
  createEmptyCustomTax,
  createEmptyExpense,
  createEmptyPropertyOffer,
} from '@/data/defaults';
import {
  propertyOfferSchema,
  type PropertyOfferFormValues,
} from '@/validation/propertySchema';
import { calculatePropertyCost } from '@/engine/costCalculator';
import { resolveExpenseCostSheetSection } from '@/services/costSheetBuilder';
import { formatCurrency, formatNumber, roundCurrency } from '@/utils/formatters';
import type { SharedQuotePayload } from '@/services/quoteShareService';
import { CostBreakdownPanel } from '@/components/calculator/CostBreakdownPanel';
import { CostSheetPrintModal } from '@/components/property/CostSheetPrintModal';
import { ClientQuoteShareModal } from '@/components/property/ClientQuoteShareModal';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Label,
  NumericTextInput,
  Select,
  Textarea,
} from '@/components/ui/primitives';

interface PropertyOfferFormProps {
  initialOffer?: PropertyOffer | null;
  allOffers?: PropertyOffer[];
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  includeOptionalExpensesInTotal: boolean;
  onSave: (offer: PropertyOffer) => void;
  onCancel: () => void;
  onPreviewCustomerQuote?: (payload: SharedQuotePayload) => void;
}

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
const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Corpus & Maintenance',
  'Utilities & Connections',
  'Legal & Documentation',
  'Handover & Association',
  'Other',
];

function CollapsibleSection({
  title,
  subtitle,
  icon: Icon,
  defaultOpen = true,
  badge,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  defaultOpen?: boolean;
  badge?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);

  return (
    <Card>
      <CardHeader className="p-0">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          className="flex w-full items-center justify-between gap-3 p-4 text-left cursor-pointer hover:bg-[var(--surface-elevated)] rounded-t-xl transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-[var(--brand-primary)] dark:bg-blue-950/60">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="text-sm sm:text-base">{title}</CardTitle>
                {badge && <Badge variant="primary">{badge}</Badge>}
              </div>
              {subtitle && (
                <p className="text-xs text-[var(--text-secondary)] mt-0.5">{subtitle}</p>
              )}
            </div>
          </div>
          {open ? (
            <ChevronUp className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
          )}
        </button>
      </CardHeader>
      {open && <CardContent className="border-t border-[var(--border-subtle)] pt-4">{children}</CardContent>}
    </Card>
  );
}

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

  const {
    register,
    control,
    handleSubmit,
    setValue,
    getValues,
    reset,
    formState: { errors },
  } = form;

  React.useEffect(() => {
    reset(initialOffer ?? createEmptyPropertyOffer(''));
  }, [initialOffer, reset]);

  const { fields: expenseFields, append, remove } = useFieldArray({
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
  type WizardStep = 'unit' | 'floor_facing' | 'amenities' | 'taxes' | 'handover' | 'all';
  const [wizardStep, setWizardStep] = React.useState<WizardStep>('unit');

  const pricingMode = watchedValues?.pricingMode ?? 'itemized';
  const floorRiseApplicable = watchedValues?.floorRise?.applicable ?? false;
  const floorRiseType = watchedValues?.floorRise?.calculationType ?? 'per_sft';
  const floorRiseOverride = watchedValues?.floorRise?.manualOverrideEnabled ?? false;

  const facingApplicable = watchedValues?.facingCharges?.applicable ?? false;
  const facingType = watchedValues?.facingCharges?.calculationType ?? 'per_sft';
  const facingOverride = watchedValues?.facingCharges?.manualOverrideEnabled ?? false;

  const gstApplicable = watchedValues?.gst?.applicable ?? false;
  const gstMethod = watchedValues?.gst?.calculationMethod ?? 'percentage_basic_amenities';
  const regApplicable = watchedValues?.registration?.applicable ?? false;
  const regMethod = watchedValues?.registration?.calculationMethod ?? 'percentage_basic_amenities';
  const stampUsePct = watchedValues?.registration?.stampDutyUsePercentage ?? true;
  const taxMode = watchedValues?.taxMode ?? 'simplified';
  const simplifiedOverride = watchedValues?.simplifiedTax?.manualOverrideEnabled ?? false;
  const incPkg = watchedValues?.allInclusivePackage?.includedComponents;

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

    // Copy nominal Amenities & Parking values inside package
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

    // Copy nominal GST & Registration percentages & tax mode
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
      // Investor waives floor-rise & facing surcharges
      setValue('floorRise.applicable', false, { shouldDirty: true });
      setValue('floorRise.rate', 0, { shouldDirty: true });
      setValue('facingCharges.applicable', false, { shouldDirty: true });
      setValue('facingCharges.rate', 0, { shouldDirty: true });
    }
  };

  const [selectedTemplate, setSelectedTemplate] = React.useState(EXPENSE_TEMPLATES[0].name);

  const handleAddTemplateExpense = () => {
    const tpl = EXPENSE_TEMPLATES.find((t) => t.name === selectedTemplate);
    if (!tpl) return;
    append(
      createEmptyExpense({
        name: tpl.name,
        category: tpl.category,
        requirement: tpl.requirement,
        calculationType: tpl.calculationType ?? 'fixed',
        costSheetSection: tpl.costSheetSection ?? 'section_c',
        ratePerSft: 0,
        months: tpl.calculationType === 'per_sft_months' ? 24 : 0,
        notes: tpl.notes,
        amount: 0,
        includedInQuotedPrice: false,
      })
    );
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

  const amenityRows: Array<{
    key: keyof PropertyOffer['amenitiesAndParking'];
    label: string;
  }> = [
    { key: 'amenities', label: 'Amenities' },
    { key: 'coveredCarParking', label: 'Covered Car Parking' },
    { key: 'additionalParking', label: 'Additional Parking' },
    { key: 'clubhouse', label: 'Clubhouse' },
    { key: 'otherFacilities', label: 'Other Facilities' },
  ];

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

  return (
    <form
      onSubmit={handleSubmit(onSubmit)}
      noValidate
      className="space-y-5 pb-24 lg:pb-0"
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

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowShareModal(true)}
              className="rounded-xl border-[#4f5ce3]/25 bg-[#4f5ce3]/10 text-[#4f5ce3] hover:bg-[#4f5ce3]/15"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send Quote Link
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => setShowPrintSheet(true)} className="rounded-xl">
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Cost Sheet
            </Button>
            <Button type="button" variant="ghost" size="sm" onClick={onCancel} className="rounded-xl">
              <X className="h-3.5 w-3.5" aria-hidden="true" />
              Cancel
            </Button>
            <Button type="submit" size="sm" className="rounded-xl shadow-sm">
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {initialOffer ? 'Update Offer' : 'Save Offer'}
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
          <div className={wizardStep === 'unit' || wizardStep === 'all' ? 'space-y-4' : 'hidden'}>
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
                  onValueChange={handleFlatSizeValueChange}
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
                  onValueChange={handleFloorNumberValueChange}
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
                          onChange={(e) => setRefOfferId(e.target.value)}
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
                          onClick={() => handleCopyNominalRates(false)}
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
                  onValueChange={handlePricePerSftValueChange}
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
                  onValueChange={handleTotalBasicPriceValueChange}
                />
              </div>
            </div>
          </CollapsibleSection>
          </div>

          <div className={wizardStep === 'floor_facing' || wizardStep === 'all' ? 'space-y-4' : 'hidden'}>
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

          <div className={wizardStep === 'amenities' || wizardStep === 'all' ? 'space-y-4' : 'hidden'}>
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
              {amenityRows.map(({ key, label }) => {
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
                                inclusion === 'included'
                                  ? 'Ref value inside package'
                                  : 'Enter amount'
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

          <div className={wizardStep === 'taxes' || wizardStep === 'all' ? 'space-y-4' : 'hidden'}>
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

          <div className={wizardStep === 'handover' || wizardStep === 'all' ? 'space-y-4' : 'hidden'}>
          {/* F. Additional Charges & Handover Expenses */}
          <CollapsibleSection
            title="F. Additional Charges & Handover Expenses"
            subtitle="Corpus fund (per SFT), maintenance (per SFT × months), documentation, water & handover charges"
            icon={Sparkles}
            defaultOpen={true}
            badge={fmt(liveBreakdown.otherExpenses.totalAdded)}
          >
            <div className="space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <Select
                  aria-label="Common Expense Template"
                  value={selectedTemplate}
                  onChange={(e) => setSelectedTemplate(e.target.value)}
                  className="flex-1"
                >
                  {EXPENSE_TEMPLATES.map((tpl) => (
                    <option key={tpl.name} value={tpl.name}>
                      {tpl.name} ({tpl.category})
                    </option>
                  ))}
                </Select>
                <Button type="button" variant="secondary" onClick={handleAddTemplateExpense}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add From Template
                </Button>
                <Button type="button" onClick={() => append(createEmptyExpense())}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Expense
                </Button>
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] px-2.5 py-1">
                  <strong>Section C</strong> (Corpus, Maint, Doc):{' '}
                  <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                    {fmt(
                      liveBreakdown.otherExpenses.items
                        .filter(
                          (e) =>
                            e.countedInTotal &&
                            !e.includedInQuotedPrice &&
                            resolveExpenseCostSheetSection(e) === 'section_c'
                        )
                        .reduce((s, e) => s + e.amount, 0)
                    )}
                  </span>
                </span>
                <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] px-2.5 py-1">
                  <strong>Section D</strong> (Water Meter, Manjeera &amp; Utilities):{' '}
                  <span className="tabular-nums font-semibold text-[var(--text-primary)]">
                    {fmt(
                      liveBreakdown.otherExpenses.items
                        .filter(
                          (e) =>
                            e.countedInTotal &&
                            !e.includedInQuotedPrice &&
                            resolveExpenseCostSheetSection(e) === 'section_d'
                        )
                        .reduce((s, e) => s + e.amount, 0)
                    )}
                  </span>
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)] mr-1">
                  Quick Add:
                </span>
                {[
                  { label: '+ Corpus (₹50/SFT)', tplName: 'Corpus Fund' },
                  { label: '+ Maintenance (24m)', tplName: 'Maintenance Advance' },
                  { label: '+ Documentation', tplName: 'Documentation Charges' },
                  { label: '+ Water Meter', tplName: 'Water Meter Charges' },
                  { label: '+ Manjeera Water', tplName: 'Manjeera Water Charges' },
                ].map((q) => {
                  const tpl = EXPENSE_TEMPLATES.find((t) =>
                    t.name.toLowerCase().includes(q.tplName.toLowerCase().split(' ')[0])
                  );
                  if (!tpl) return null;
                  return (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() =>
                        append(
                          createEmptyExpense({
                            name: tpl.name,
                            category: tpl.category,
                            calculationType: tpl.calculationType ?? 'fixed',
                            costSheetSection: tpl.costSheetSection ?? 'section_c',
                            ratePerSft:
                              tpl.name === 'Corpus Fund'
                                ? 50
                                : tpl.calculationType === 'per_sft_months'
                                ? 3
                                : 0,
                            months: tpl.calculationType === 'per_sft_months' ? 24 : 0,
                            notes: tpl.notes,
                            amount:
                              tpl.name.includes('Documentation')
                                ? 20000
                                : tpl.name.includes('Water Meter')
                                ? 20000
                                : tpl.name.includes('Manjeera')
                                ? 50000
                                : 0,
                            includedInQuotedPrice: false,
                          })
                        )
                      }
                      className="rounded-lg border border-dashed border-[#4f5ce3]/35 bg-[#4f5ce3]/8 hover:bg-[#4f5ce3]/10 px-2.5 py-1 text-[11px] font-semibold text-[#4f5ce3] transition-colors cursor-pointer"
                    >
                      {q.label}
                    </button>
                  );
                })}
              </div>

              {expenseFields.map((field, index) => {
                const rowExp = watchedValues?.additionalExpenses?.[index];
                const calcType = rowExp?.calculationType ?? 'fixed';
                const flatSft = Math.max(0, Number(watchedValues?.basicInfo?.flatSizeSft ?? 0));
                const rateVal = Math.max(0, Number(rowExp?.ratePerSft ?? 0));
                const monthsVal = Math.max(0, Number(rowExp?.months ?? 0));
                const computedRowAmount =
                  calcType === 'per_sft'
                    ? roundCurrency(rateVal * flatSft)
                    : calcType === 'per_sft_months'
                    ? roundCurrency(rateVal * monthsVal * flatSft)
                    : Math.max(0, Number(rowExp?.amount ?? 0));

                return (
                  <div
                    key={field.id}
                    className="rounded-lg border border-[var(--border-subtle)] p-3 space-y-2.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
                      <div className="sm:col-span-4 space-y-1">
                        <Label className="text-[11px] text-[var(--text-secondary)]">Charge Name</Label>
                        <Input
                          placeholder="e.g. Corpus Fund, Maintenance"
                          aria-label="Expense Name"
                          {...register(`additionalExpenses.${index}.name`)}
                        />
                      </div>
                      <div className="sm:col-span-3 space-y-1">
                        <Label className="text-[11px] text-[var(--text-secondary)]">Calculation Basis</Label>
                        <Select
                          aria-label="Calculation Basis"
                          {...register(`additionalExpenses.${index}.calculationType`)}
                        >
                          <option value="fixed">Fixed Amount</option>
                          <option value="per_sft">Rate / SFT (× {flatSft || 'SFT'})</option>
                          <option value="per_sft_months">Rate / SFT × Months</option>
                        </Select>
                      </div>
                      {calcType === 'fixed' ? (
                        <div className="sm:col-span-3 space-y-1">
                          <Label className="text-[11px] text-[var(--text-secondary)]">Amount ({currency})</Label>
                          <Controller
                            control={control}
                            name={`additionalExpenses.${index}.amount`}
                            render={({ field }) => (
                              <NumericTextInput
                                placeholder="Amount"
                                aria-label="Expense Amount"
                                value={field.value}
                                onValueChange={field.onChange}
                              />
                            )}
                          />
                        </div>
                      ) : calcType === 'per_sft' ? (
                        <div className="sm:col-span-3 space-y-1">
                          <Label className="text-[11px] text-[var(--text-secondary)]">Rate / SFT ({currency})</Label>
                          <Controller
                            control={control}
                            name={`additionalExpenses.${index}.ratePerSft`}
                            render={({ field }) => (
                              <NumericTextInput
                                placeholder="e.g. 50"
                                aria-label="Rate per SFT"
                                value={field.value ?? 0}
                                onValueChange={field.onChange}
                              />
                            )}
                          />
                        </div>
                      ) : (
                        <>
                          <div className="sm:col-span-2 space-y-1">
                            <Label className="text-[11px] text-[var(--text-secondary)]">Rate / SFT</Label>
                            <Controller
                              control={control}
                              name={`additionalExpenses.${index}.ratePerSft`}
                              render={({ field }) => (
                                <NumericTextInput
                                  placeholder="e.g. 3"
                                  aria-label="Rate per SFT"
                                  value={field.value ?? 0}
                                  onValueChange={field.onChange}
                                />
                              )}
                            />
                          </div>
                          <div className="sm:col-span-1 space-y-1">
                            <Label className="text-[11px] text-[var(--text-secondary)]">Months</Label>
                            <Controller
                              control={control}
                              name={`additionalExpenses.${index}.months`}
                              render={({ field }) => (
                                <NumericTextInput
                                  integer
                                  placeholder="24"
                                  aria-label="Number of Months"
                                  value={field.value ?? 0}
                                  onValueChange={field.onChange}
                                />
                              )}
                            />
                          </div>
                        </>
                      )}
                      <div className="sm:col-span-2 space-y-1">
                        <Label className="text-[11px] text-[var(--text-secondary)]">Requirement</Label>
                        <Select
                          aria-label="Mandatory or Optional"
                          {...register(`additionalExpenses.${index}.requirement`)}
                        >
                          <option value="mandatory">Mandatory</option>
                          <option value="optional">Optional</option>
                        </Select>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center text-xs">
                      <div className="sm:col-span-3">
                        <Select
                          aria-label="Category"
                          className="min-h-8 py-1 text-xs"
                          {...register(`additionalExpenses.${index}.category`)}
                        >
                          {EXPENSE_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </Select>
                      </div>
                      <div className="sm:col-span-3">
                        <Select
                          aria-label="Cost Sheet Section"
                          className="min-h-8 py-1 text-xs"
                          value={
                            rowExp?.costSheetSection ??
                            resolveExpenseCostSheetSection({
                              name: rowExp?.name,
                              category: rowExp?.category,
                            })
                          }
                          onChange={(e) =>
                            setValue(
                              `additionalExpenses.${index}.costSheetSection`,
                              e.target.value as 'section_c' | 'section_d',
                              { shouldDirty: true }
                            )
                          }
                        >
                          <option value="section_c">Section C (Corpus/Maint/Doc)</option>
                          <option value="section_d">Section D (Water/Utilities)</option>
                        </Select>
                      </div>
                      <div className="sm:col-span-6 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-3.5">
                          <label className="flex items-center gap-1.5 cursor-pointer font-medium">
                            <input
                              type="checkbox"
                              {...register(`additionalExpenses.${index}.applicable`)}
                            />
                            <span>Applicable</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              {...register(`additionalExpenses.${index}.includedInQuotedPrice`)}
                            />
                            <span>Included in quote</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="checkbox"
                              {...register(`additionalExpenses.${index}.isConfirmed`)}
                            />
                            <span>Confirmed</span>
                          </label>
                        </div>

                        <div className="flex items-center gap-2">
                          {calcType !== 'fixed' && (
                            <Badge variant={rowExp?.includedInQuotedPrice ? 'success' : 'primary'}>
                              {calcType === 'per_sft'
                                ? `${rateVal} × ${flatSft} SFT = ${fmt(computedRowAmount)}`
                                : `${rateVal} × ${monthsVal} mo × ${flatSft} SFT = ${fmt(computedRowAmount)}`}
                            </Badge>
                          )}
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => remove(index)}
                            className="text-[var(--status-danger)]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                            Remove
                          </Button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </CollapsibleSection>
          </div>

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

      {/* Mobile Sticky Live-Total & Save Bar */}
      <div className="lg:hidden fixed bottom-0 inset-x-0 z-20 border-t border-[var(--border-subtle)] bg-[var(--surface-card)]/95 backdrop-blur-sm px-4 py-2.5 flex items-center justify-between gap-3">
        <div className="min-w-0">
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
        <Button type="submit" size="sm" className="min-h-10 shrink-0">
          <Save className="h-4 w-4" aria-hidden="true" />
          {initialOffer ? 'Update Offer' : 'Save Offer'}
        </Button>
      </div>
      <CostSheetPrintModal
        open={showPrintSheet}
        offer={watchedValues as PropertyOffer}
        breakdown={liveBreakdown}
        currency={currency}
        numberingSystem={numberingSystem}
        includeOptionalExpenses={includeOptionalExpensesInTotal}
        onClose={() => setShowPrintSheet(false)}
      />

      <ClientQuoteShareModal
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
    </form>
  );
}
