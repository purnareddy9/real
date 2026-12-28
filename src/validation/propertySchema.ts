import { z } from 'zod';

const nonNegativeNumber = z.coerce
  .number({ message: 'Enter a valid number' })
  .min(0, 'Amount cannot be negative');

const percentageNumber = z.coerce
  .number({ message: 'Enter a valid percentage' })
  .min(0, 'Cannot be negative')
  .max(100, 'Cannot exceed 100%');

const amenityItemSchema = z.object({
  inclusion: z.enum(['included', 'additional', 'not_applicable']),
  amount: nonNegativeNumber,
});

export const propertyOfferSchema = z.object({
  id: z.string(),
  label: z.string().max(40, 'Keep label under 40 characters'),
  isSample: z.boolean().optional(),
  pricingMode: z.enum(['itemized', 'all_inclusive']),
  taxMode: z.enum(['simplified', 'detailed']).default('simplified'),
  basicInfo: z.object({
    builderOrSellerName: z
      .string()
      .trim()
      .min(1, 'Builder, developer, investor, or seller name is required'),
    projectName: z.string(),
    propertyType: z.string(),
    unitNumber: z.string(),
    location: z.string(),
    configuration: z.string(),
    flatSizeSft: nonNegativeNumber,
    floorNumber: z.coerce.number().min(0, 'Floor cannot be negative'),
    totalFloors: z.coerce.number().min(0, 'Total floors cannot be negative'),
    facing: z.string(),
    possessionDate: z.string(),
    saleType: z.enum(['New Property', 'Resale']),
    notes: z.string(),
  }),
  basicPrice: z.object({
    pricePerSft: nonNegativeNumber,
    totalBasicPrice: nonNegativeNumber,
    lastEditedField: z.enum(['per_sft', 'total']),
  }),
  allInclusivePackage: z.object({
    quotedPackagePrice: nonNegativeNumber,
    includedComponents: z.object({
      floorRise: z.boolean(),
      facingCharges: z.boolean().default(true),
      amenities: z.boolean(),
      parking: z.boolean(),
      gst: z.boolean(),
      registration: z.boolean(),
      stampDuty: z.boolean(),
    }),
  }),
  floorRise: z.object({
    applicable: z.boolean(),
    includedInQuotedPrice: z.boolean(),
    calculationType: z.enum(['per_sft', 'total_per_sft', 'per_floor', 'percentage_basic', 'custom']),
    startingFloor: z.coerce.number().min(0, 'Cannot be negative'),
    selectedFloor: z.coerce.number().min(0, 'Cannot be negative'),
    rate: nonNegativeNumber,
    manualOverrideEnabled: z.boolean(),
    manualOverrideAmount: nonNegativeNumber,
  }),
  facingCharges: z.object({
    applicable: z.boolean(),
    includedInQuotedPrice: z.boolean(),
    calculationType: z.enum(['per_sft', 'percentage_basic', 'custom']),
    rate: nonNegativeNumber,
    manualOverrideEnabled: z.boolean(),
    manualOverrideAmount: nonNegativeNumber,
  }),
  amenitiesAndParking: z.object({
    amenities: amenityItemSchema,
    coveredCarParking: amenityItemSchema,
    additionalParking: amenityItemSchema,
    clubhouse: amenityItemSchema,
    otherFacilities: amenityItemSchema,
  }),
  simplifiedTax: z.object({
    includedInQuotedPrice: z.boolean(),
    manualOverrideEnabled: z.boolean(),
    manualOverrideAmount: nonNegativeNumber,
    isConfirmed: z.boolean(),
  }),
  gst: z.object({
    applicable: z.boolean(),
    includedInQuotedPrice: z.boolean(),
    calculationMethod: z.enum([
      'percentage_basic',
      'percentage_basic_amenities',
      'percentage_basic_amenities_floor_facing',
      'percentage_basic_amenities_parking',
      'percentage_custom',
      'manual',
    ]),
    percentage: percentageNumber,
    customRatePerSft: nonNegativeNumber.optional(),
    customIncludeExtras: z.boolean().optional(),
    customTaxableAmount: nonNegativeNumber,
    manualAmount: nonNegativeNumber,
  }),
  registration: z.object({
    applicable: z.boolean(),
    includedInQuotedPrice: z.boolean(),
    calculationMethod: z.enum([
      'percentage_basic',
      'percentage_basic_amenities',
      'percentage_basic_amenities_floor_facing',
      'percentage_agreement',
      'percentage_custom',
      'manual',
    ]),
    registrationPercentage: percentageNumber,
    customRatePerSft: nonNegativeNumber.optional(),
    customIncludeExtras: z.boolean().optional(),
    customTaxableAmount: nonNegativeNumber,
    manualRegistrationAmount: nonNegativeNumber,
    stampDutyUsePercentage: z.boolean(),
    stampDutyPercentage: percentageNumber,
    stampDutyManualAmount: nonNegativeNumber,
    transferDocumentationCharges: nonNegativeNumber,
  }),
  customTaxes: z.array(
    z.object({
      id: z.string(),
      name: z.string().trim().min(1, 'Tax name is required'),
      applicable: z.boolean(),
      includedInQuotedPrice: z.boolean(),
      calculationType: z.enum(['percentage_basic', 'percentage_agreement', 'fixed']),
      value: nonNegativeNumber,
      isConfirmed: z.boolean(),
    })
  ),
  additionalExpenses: z.array(
    z.object({
      id: z.string(),
      name: z.string().trim().min(1, 'Expense name is required'),
      calculationType: z.enum(['fixed', 'per_sft', 'per_sft_months']).optional(),
      costSheetSection: z.enum(['section_c', 'section_d']).optional(),
      ratePerSft: nonNegativeNumber.optional(),
      months: nonNegativeNumber.optional(),
      amount: nonNegativeNumber,
      applicable: z.boolean().default(true),
      includedInQuotedPrice: z.boolean(),
      requirement: z.enum(['mandatory', 'optional']),
      category: z.enum([
        'Corpus & Maintenance',
        'Utilities & Connections',
        'Legal & Documentation',
        'Handover & Association',
        'Other',
      ]),
      isConfirmed: z.boolean().optional(),
      notes: z.string(),
    })
  ),
  uds: z
    .object({
      udsArea: nonNegativeNumber,
      udsUnit: z.enum(['sq_yds', 'sft']).default('sq_yds'),
      landRatePerUnit: nonNegativeNumber,
    })
    .optional(),
  loanLtvPercent: percentageNumber.optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type PropertyOfferFormValues = z.infer<typeof propertyOfferSchema>;
