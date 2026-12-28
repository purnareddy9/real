import type {
  AdditionalExpense,
  AppSettings,
  CustomTaxItem,
  ExpenseCalculationType,
  ExpenseCategory,
  ExpenseCostSheetSection,
  PropertyOffer,
  SavedComparisonGroup,
} from '@/types/property';

export interface ExpenseTemplate {
  name: string;
  category: ExpenseCategory;
  requirement: 'mandatory' | 'optional';
  calculationType?: ExpenseCalculationType;
  costSheetSection?: ExpenseCostSheetSection;
  notes: string;
}

export const EXPENSE_TEMPLATES: ExpenseTemplate[] = [
  {
    name: 'Amenities',
    category: 'Other',
    requirement: 'mandatory',
    notes: 'Builder/project amenities charge',
  },
  {
    name: 'Car Parking',
    category: 'Other',
    requirement: 'mandatory',
    notes: 'Covered or open car parking slot',
  },
  {
    name: 'Corpus Fund',
    category: 'Corpus & Maintenance',
    requirement: 'mandatory',
    calculationType: 'per_sft',
    costSheetSection: 'section_c',
    notes: 'One-time society reserve fund contribution',
  },
  {
    name: 'Maintenance',
    category: 'Corpus & Maintenance',
    requirement: 'mandatory',
    calculationType: 'per_sft_months',
    costSheetSection: 'section_c',
    notes: 'Prepaid society maintenance / advance',
  },
  {
    name: 'Floor Rise',
    category: 'Other',
    requirement: 'mandatory',
    notes: 'Custom floor-rise charge',
  },
  {
    name: 'Facing Charges',
    category: 'Other',
    requirement: 'mandatory',
    notes: 'Preferred facing / corner charge',
  },
  {
    name: 'Documentation',
    category: 'Legal & Documentation',
    requirement: 'mandatory',
    costSheetSection: 'section_c',
    notes: 'Sale deed & agreement documentation',
  },
  {
    name: 'Water Connection',
    category: 'Utilities & Connections',
    requirement: 'mandatory',
    costSheetSection: 'section_d',
    notes: 'Municipal & water meter connection',
  },
  {
    name: 'Electricity',
    category: 'Utilities & Connections',
    requirement: 'mandatory',
    costSheetSection: 'section_d',
    notes: 'Power connection, meter & transformer deposit',
  },
  {
    name: 'Handover Charges',
    category: 'Handover & Association',
    requirement: 'mandatory',
    notes: 'Possession & key handover processing',
  },
  {
    name: 'Legal Charges',
    category: 'Legal & Documentation',
    requirement: 'optional',
    notes: 'Legal verification and vetting fee',
  },
  {
    name: 'Association Charges',
    category: 'Handover & Association',
    requirement: 'mandatory',
    notes: 'Owners association formation fee',
  },
  {
    name: 'Other Expenses',
    category: 'Other',
    requirement: 'optional',
    notes: 'Miscellaneous developer or seller charge',
  },
];

export const DEFAULT_APP_SETTINGS: AppSettings = {
  currency: 'INR',
  numberingSystem: 'indian',
  includeOptionalExpensesInTotal: true,
  userNamePlaceholder: 'Buyer',
  defaultAreaUnitLabel: 'SFT',
};

export function createId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function createEmptyExpense(
  partial?: Partial<AdditionalExpense>
): AdditionalExpense {
  return {
    id: createId('exp'),
    name: '',
    calculationType: 'fixed',
    ratePerSft: 0,
    months: 0,
    amount: 0,
    applicable: true,
    includedInQuotedPrice: false,
    requirement: 'mandatory',
    category: 'Other',
    isConfirmed: true,
    notes: '',
    ...partial,
  };
}

export function createEmptyCustomTax(
  partial?: Partial<CustomTaxItem>
): CustomTaxItem {
  return {
    id: createId('tax'),
    name: '',
    applicable: true,
    includedInQuotedPrice: false,
    calculationType: 'percentage_basic',
    value: 0,
    isConfirmed: false,
    ...partial,
  };
}

export function createEmptyPropertyOffer(label = ''): PropertyOffer {
  const now = new Date().toISOString();
  return {
    id: createId('prop'),
    label,
    isSample: false,
    pricingMode: 'itemized',
    taxMode: 'simplified',
    basicInfo: {
      builderOrSellerName: '',
      projectName: '',
      propertyType: 'Apartment',
      unitNumber: '',
      location: '',
      configuration: '3 BHK',
      flatSizeSft: 0,
      floorNumber: 1,
      totalFloors: 10,
      facing: 'East',
      possessionDate: '',
      saleType: 'New Property',
      notes: '',
    },
    basicPrice: {
      pricePerSft: 0,
      totalBasicPrice: 0,
      lastEditedField: 'per_sft',
    },
    allInclusivePackage: {
      quotedPackagePrice: 0,
      includedComponents: {
        floorRise: true,
        facingCharges: true,
        amenities: true,
        parking: true,
        gst: true,
        registration: true,
        stampDuty: true,
      },
    },
    floorRise: {
      applicable: false,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      startingFloor: 5,
      selectedFloor: 1,
      rate: 0,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    },
    facingCharges: {
      applicable: false,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: 0,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    },
    amenitiesAndParking: {
      amenities: { inclusion: 'not_applicable', amount: 0 },
      coveredCarParking: { inclusion: 'not_applicable', amount: 0 },
      additionalParking: { inclusion: 'not_applicable', amount: 0 },
      clubhouse: { inclusion: 'not_applicable', amount: 0 },
      otherFacilities: { inclusion: 'not_applicable', amount: 0 },
    },
    simplifiedTax: {
      includedInQuotedPrice: false,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
      isConfirmed: false,
    },
    gst: {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_basic_amenities',
      percentage: 5,
      customRatePerSft: 0,
      customIncludeExtras: true,
      customTaxableAmount: 0,
      manualAmount: 0,
    },
    registration: {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_basic_amenities',
      registrationPercentage: 7.5,
      customRatePerSft: 0,
      customIncludeExtras: true,
      customTaxableAmount: 0,
      manualRegistrationAmount: 0,
      stampDutyUsePercentage: true,
      stampDutyPercentage: 0,
      stampDutyManualAmount: 0,
      transferDocumentationCharges: 0,
    },
    customTaxes: [],
    additionalExpenses: [],
    uds: {
      udsArea: 0,
      udsUnit: 'sq_yds',
      landRatePerUnit: 0,
    },
    loanLtvPercent: 80,
    createdAt: now,
    updatedAt: now,
  };
}

export function createSampleOffers(): PropertyOffer[] {
  const now = new Date().toISOString();

  // Sample Offer A: Builder Fresh Sale — 6th Floor, 1,350 SFT @ ₹6,800/SFT = ₹1,12,79,700
  const offerA: PropertyOffer = {
    id: 'sample-offer-a',
    label: 'Builder (6th Floor)',
    isSample: true,
    pricingMode: 'itemized',
    taxMode: 'detailed',
    basicInfo: {
      builderOrSellerName: 'Sample Builder Alpha',
      projectName: 'Sample Residency',
      propertyType: 'Apartment',
      unitNumber: 'A-604',
      location: 'Sample Corridor',
      configuration: '3 BHK',
      flatSizeSft: 1350,
      floorNumber: 6,
      totalFloors: 14,
      facing: 'East',
      possessionDate: '2027-06',
      saleType: 'New Property',
      notes: 'Sample itemized builder quote: ₹6,800/SFT + ₹6L amenities/parking + 5% GST + 7.5% registration (on basic) + ₹25/SFT floor rise (5th-6th) + handover charges.',
    },
    basicPrice: {
      pricePerSft: 6800,
      totalBasicPrice: 9180000,
      lastEditedField: 'per_sft',
    },
    allInclusivePackage: {
      quotedPackagePrice: 0,
      includedComponents: {
        floorRise: false,
        facingCharges: false,
        amenities: false,
        parking: false,
        gst: false,
        registration: false,
        stampDuty: false,
      },
    },
    floorRise: {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      startingFloor: 5,
      selectedFloor: 6,
      rate: 25,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    },
    facingCharges: {
      applicable: false,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: 0,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    },
    amenitiesAndParking: {
      amenities: { inclusion: 'additional', amount: 350000 },
      coveredCarParking: { inclusion: 'additional', amount: 250000 },
      additionalParking: { inclusion: 'not_applicable', amount: 0 },
      clubhouse: { inclusion: 'included', amount: 0 },
      otherFacilities: { inclusion: 'not_applicable', amount: 0 },
    },
    simplifiedTax: {
      includedInQuotedPrice: false,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
      isConfirmed: false,
    },
    gst: {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_basic_amenities_parking',
      percentage: 5,
      customTaxableAmount: 0,
      manualAmount: 0,
    },
    registration: {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_basic',
      registrationPercentage: 1.5,
      customTaxableAmount: 0,
      manualRegistrationAmount: 0,
      stampDutyUsePercentage: true,
      stampDutyPercentage: 6,
      stampDutyManualAmount: 0,
      transferDocumentationCharges: 0,
    },
    customTaxes: [],
    additionalExpenses: [
      createEmptyExpense({
        id: 'sample-a-exp-1',
        name: 'Corpus Fund',
        amount: 67500,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Corpus & Maintenance',
        notes: 'Payable at handover',
      }),
      createEmptyExpense({
        id: 'sample-a-exp-2',
        name: 'Maintenance Advance',
        amount: 97200,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Corpus & Maintenance',
        notes: 'Prepaid maintenance',
      }),
      createEmptyExpense({
        id: 'sample-a-exp-3',
        name: 'Documentation Charges',
        amount: 20000,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Legal & Documentation',
        notes: 'Legal & deed documentation',
      }),
      createEmptyExpense({
        id: 'sample-a-exp-4',
        name: 'Water Meter & Connection',
        amount: 70000,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Utilities & Connections',
        notes: 'Water meter + pipeline connection',
      }),
    ],
    uds: {
      udsArea: 42,
      udsUnit: 'sq_yds',
      landRatePerUnit: 75000,
    },
    loanLtvPercent: 80,
    createdAt: now,
    updatedAt: now,
  };

  // Sample Offer B: Investor All-Inclusive ₹1.12 Cr — 8th Floor, 1,350 SFT (Implied Base ₹93,95,556 / ₹6,960/SFT)
  const offerB: PropertyOffer = {
    id: 'sample-offer-b',
    label: 'Investor (8th Floor All-In)',
    isSample: true,
    pricingMode: 'all_inclusive',
    taxMode: 'detailed',
    loanLtvPercent: 75,
    basicInfo: {
      builderOrSellerName: 'Sample Investor Beta',
      projectName: 'Sample Residency',
      propertyType: 'Apartment',
      unitNumber: 'A-804',
      location: 'Sample Corridor',
      configuration: '3 BHK',
      flatSizeSft: 1350,
      floorNumber: 8,
      totalFloors: 14,
      facing: 'East',
      possessionDate: '2027-06',
      saleType: 'Resale',
      notes: 'Sample investor quoting ₹1,12,00,000 all-inclusive (includes GST 5% on Basic+Amenities, Reg+Stamp 7.5% on Basic, Amenities+Parking ₹6L; no floor-rise charge).',
    },
    basicPrice: {
      pricePerSft: 0,
      totalBasicPrice: 0,
      lastEditedField: 'per_sft',
    },
    allInclusivePackage: {
      quotedPackagePrice: 11200000,
      includedComponents: {
        floorRise: true,
        facingCharges: true,
        amenities: true,
        parking: true,
        gst: true,
        registration: true,
        stampDuty: true,
      },
    },
    floorRise: {
      applicable: false,
      includedInQuotedPrice: true,
      calculationType: 'per_sft',
      startingFloor: 5,
      selectedFloor: 8,
      rate: 0,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    },
    facingCharges: {
      applicable: false,
      includedInQuotedPrice: true,
      calculationType: 'per_sft',
      rate: 0,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    },
    amenitiesAndParking: {
      amenities: { inclusion: 'included', amount: 350000 },
      coveredCarParking: { inclusion: 'included', amount: 250000 },
      additionalParking: { inclusion: 'not_applicable', amount: 0 },
      clubhouse: { inclusion: 'included', amount: 0 },
      otherFacilities: { inclusion: 'not_applicable', amount: 0 },
    },
    simplifiedTax: {
      includedInQuotedPrice: true,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
      isConfirmed: false,
    },
    gst: {
      applicable: true,
      includedInQuotedPrice: true,
      calculationMethod: 'percentage_basic_amenities_parking',
      percentage: 5,
      customTaxableAmount: 0,
      manualAmount: 0,
    },
    registration: {
      applicable: true,
      includedInQuotedPrice: true,
      calculationMethod: 'percentage_basic',
      registrationPercentage: 1.5,
      customTaxableAmount: 0,
      manualRegistrationAmount: 0,
      stampDutyUsePercentage: true,
      stampDutyPercentage: 6,
      stampDutyManualAmount: 0,
      transferDocumentationCharges: 0,
    },
    customTaxes: [],
    additionalExpenses: [
      createEmptyExpense({
        id: 'sample-b-exp-1',
        name: 'Corpus Fund',
        amount: 67500,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Corpus & Maintenance',
        notes: 'Excluded handover expense',
      }),
      createEmptyExpense({
        id: 'sample-b-exp-2',
        name: 'Maintenance Advance',
        amount: 97200,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Corpus & Maintenance',
        notes: 'Excluded handover expense',
      }),
      createEmptyExpense({
        id: 'sample-b-exp-3',
        name: 'Documentation Charges',
        amount: 20000,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Legal & Documentation',
        notes: 'Excluded handover expense',
      }),
      createEmptyExpense({
        id: 'sample-b-exp-4',
        name: 'Water Meter & Connection',
        amount: 70000,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Utilities & Connections',
        notes: 'Excluded handover expense',
      }),
    ],
    uds: {
      udsArea: 42,
      udsUnit: 'sq_yds',
      landRatePerUnit: 75000,
    },
    createdAt: now,
    updatedAt: now,
  };

  // Sample Offer C: Negotiated Investor Package (₹1.08 Cr All-Inclusive) or Alternate Seller
  const offerC: PropertyOffer = {
    id: 'sample-offer-c',
    label: 'Builder (8th Fl + Facing)',
    isSample: true,
    pricingMode: 'itemized',
    taxMode: 'detailed',
    loanLtvPercent: 80,
    basicInfo: {
      builderOrSellerName: 'Sample Developer Gamma',
      projectName: 'Sample Crestview',
      propertyType: 'Apartment',
      unitNumber: 'C-802',
      location: 'West Corridor',
      configuration: '3 BHK',
      flatSizeSft: 1350,
      floorNumber: 8,
      totalFloors: 16,
      facing: 'East',
      possessionDate: '2027-09',
      saleType: 'New Property',
      notes: 'Sample fresh builder quote on 8th floor with ₹100/SFT East-facing premium + ₹25/SFT floor rise (5th-8th).',
    },
    basicPrice: {
      pricePerSft: 6800,
      totalBasicPrice: 9180000,
      lastEditedField: 'per_sft',
    },
    allInclusivePackage: {
      quotedPackagePrice: 0,
      includedComponents: {
        floorRise: false,
        facingCharges: false,
        amenities: false,
        parking: false,
        gst: false,
        registration: false,
        stampDuty: false,
      },
    },
    floorRise: {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      startingFloor: 5,
      selectedFloor: 8,
      rate: 25,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    },
    facingCharges: {
      applicable: true,
      includedInQuotedPrice: false,
      calculationType: 'per_sft',
      rate: 100,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
    },
    amenitiesAndParking: {
      amenities: { inclusion: 'additional', amount: 350000 },
      coveredCarParking: { inclusion: 'additional', amount: 250000 },
      additionalParking: { inclusion: 'not_applicable', amount: 0 },
      clubhouse: { inclusion: 'included', amount: 0 },
      otherFacilities: { inclusion: 'not_applicable', amount: 0 },
    },
    simplifiedTax: {
      includedInQuotedPrice: false,
      manualOverrideEnabled: false,
      manualOverrideAmount: 0,
      isConfirmed: false,
    },
    gst: {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_basic_amenities_parking',
      percentage: 5,
      customTaxableAmount: 0,
      manualAmount: 0,
    },
    registration: {
      applicable: true,
      includedInQuotedPrice: false,
      calculationMethod: 'percentage_basic',
      registrationPercentage: 1.5,
      customTaxableAmount: 0,
      manualRegistrationAmount: 0,
      stampDutyUsePercentage: true,
      stampDutyPercentage: 6,
      stampDutyManualAmount: 0,
      transferDocumentationCharges: 0,
    },
    customTaxes: [],
    additionalExpenses: [
      createEmptyExpense({
        id: 'sample-c-exp-1',
        name: 'Corpus Fund',
        amount: 67500,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Corpus & Maintenance',
        notes: 'Payable at handover',
      }),
      createEmptyExpense({
        id: 'sample-c-exp-2',
        name: 'Maintenance Advance',
        amount: 97200,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Corpus & Maintenance',
        notes: 'Prepaid maintenance',
      }),
      createEmptyExpense({
        id: 'sample-c-exp-3',
        name: 'Documentation Charges',
        amount: 20000,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Legal & Documentation',
        notes: 'Deed documentation',
      }),
      createEmptyExpense({
        id: 'sample-c-exp-4',
        name: 'Water Meter & Connection',
        amount: 70000,
        includedInQuotedPrice: false,
        requirement: 'mandatory',
        category: 'Utilities & Connections',
        notes: 'Water meter + connection',
      }),
    ],
    uds: {
      udsArea: 46,
      udsUnit: 'sq_yds',
      landRatePerUnit: 80000,
    },
    createdAt: now,
    updatedAt: now,
  };

  return [offerA, offerB, offerC];
}

export function createSampleSavedComparison(): SavedComparisonGroup {
  const now = new Date().toISOString();
  return {
    id: 'sample-comparison-1',
    name: 'Builder Fresh Sale vs Investor ₹1.12 Cr (Sample)',
    description: 'Compares fresh builder pricing (with East-facing & floor-rise) against an investor all-inclusive package.',
    propertyIds: ['sample-offer-a', 'sample-offer-b', 'sample-offer-c'],
    createdAt: now,
    updatedAt: now,
  };
}
