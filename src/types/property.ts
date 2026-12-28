export type CurrencyCode = 'INR' | 'USD' | 'EUR' | 'GBP' | 'AED' | 'SGD';

export type NumberingSystem = 'indian' | 'international';

export type UdsUnit = 'sq_yds' | 'sft';

export interface UdsConfig {
  udsArea: number;
  udsUnit: UdsUnit;
  landRatePerUnit: number;
}

export type ThemePreference = 'system' | 'light' | 'dark';

export type PricingMode = 'itemized' | 'all_inclusive';

export type TaxCalculationMode = 'simplified' | 'detailed';

export type ChargeInclusion = 'included' | 'additional' | 'not_applicable';

export type FloorRiseCalculationType =
  | 'per_sft'
  | 'total_per_sft'
  | 'per_floor'
  | 'percentage_basic'
  | 'custom';

export type FacingCalculationType =
  | 'per_sft'
  | 'percentage_basic'
  | 'custom';

export type GstCalculationMethod =
  | 'percentage_basic'
  | 'percentage_basic_amenities'
  | 'percentage_basic_amenities_floor_facing'
  | 'percentage_basic_amenities_parking'
  | 'percentage_custom'
  | 'manual';

export type RegistrationCalculationMethod =
  | 'percentage_basic'
  | 'percentage_basic_amenities'
  | 'percentage_basic_amenities_floor_facing'
  | 'percentage_agreement'
  | 'percentage_custom'
  | 'manual';

export type ExpenseCategory =
  | 'Corpus & Maintenance'
  | 'Utilities & Connections'
  | 'Legal & Documentation'
  | 'Handover & Association'
  | 'Other';

export type ExpenseRequirement = 'mandatory' | 'optional';

export interface PropertyBasicInfo {
  builderOrSellerName: string;
  projectName: string;
  propertyType: string;
  unitNumber: string;
  location: string;
  configuration: string;
  flatSizeSft: number;
  floorNumber: number;
  totalFloors: number;
  facing: string;
  possessionDate: string;
  saleType: 'New Property' | 'Resale';
  notes: string;
}

export interface BasicPriceDetails {
  pricePerSft: number;
  totalBasicPrice: number;
  lastEditedField: 'per_sft' | 'total';
}

export interface AllInclusiveIncludedComponents {
  floorRise: boolean;
  facingCharges: boolean;
  amenities: boolean;
  parking: boolean;
  gst: boolean;
  registration: boolean;
  stampDuty: boolean;
}

export interface AllInclusivePackageConfig {
  quotedPackagePrice: number;
  includedComponents: AllInclusiveIncludedComponents;
}

export interface FacingChargesConfig {
  applicable: boolean;
  includedInQuotedPrice: boolean;
  calculationType: FacingCalculationType;
  rate: number;
  manualOverrideEnabled: boolean;
  manualOverrideAmount: number;
}

export interface FloorRiseConfig {
  applicable: boolean;
  includedInQuotedPrice: boolean;
  calculationType: FloorRiseCalculationType;
  startingFloor: number;
  selectedFloor: number;
  rate: number;
  manualOverrideEnabled: boolean;
  manualOverrideAmount: number;
}

export interface AmenitiesChargeItem {
  inclusion: ChargeInclusion;
  amount: number;
}

export interface AmenitiesAndParking {
  amenities: AmenitiesChargeItem;
  coveredCarParking: AmenitiesChargeItem;
  additionalParking: AmenitiesChargeItem;
  clubhouse: AmenitiesChargeItem;
  otherFacilities: AmenitiesChargeItem;
}

export interface GstConfig {
  applicable: boolean;
  includedInQuotedPrice: boolean;
  calculationMethod: GstCalculationMethod;
  percentage: number;
  customRatePerSft?: number;
  customIncludeExtras?: boolean;
  customTaxableAmount: number;
  manualAmount: number;
}

export interface RegistrationConfig {
  applicable: boolean;
  includedInQuotedPrice: boolean;
  calculationMethod: RegistrationCalculationMethod;
  registrationPercentage: number;
  customRatePerSft?: number;
  customIncludeExtras?: boolean;
  customTaxableAmount: number;
  manualRegistrationAmount: number;
  stampDutyUsePercentage: boolean;
  stampDutyPercentage: number;
  stampDutyManualAmount: number;
  transferDocumentationCharges: number;
}

export interface SimplifiedTaxConfig {
  includedInQuotedPrice: boolean;
  manualOverrideEnabled: boolean;
  manualOverrideAmount: number;
  isConfirmed: boolean;
}

export interface CustomTaxItem {
  id: string;
  name: string;
  applicable: boolean;
  includedInQuotedPrice: boolean;
  calculationType: 'percentage_basic' | 'percentage_agreement' | 'fixed';
  value: number;
  isConfirmed: boolean;
}

export type ExpenseCalculationType = 'fixed' | 'per_sft' | 'per_sft_months';

export type ExpenseCostSheetSection = 'section_c' | 'section_d';

export interface AdditionalExpense {
  id: string;
  name: string;
  calculationType?: ExpenseCalculationType;
  costSheetSection?: ExpenseCostSheetSection;
  ratePerSft?: number;
  months?: number;
  amount: number;
  applicable: boolean;
  includedInQuotedPrice: boolean;
  requirement: ExpenseRequirement;
  category: ExpenseCategory;
  isConfirmed?: boolean;
  notes: string;
}

export interface PropertyOffer {
  id: string;
  label: string;
  isSample?: boolean;
  pricingMode: PricingMode;
  taxMode: TaxCalculationMode;
  basicInfo: PropertyBasicInfo;
  basicPrice: BasicPriceDetails;
  allInclusivePackage: AllInclusivePackageConfig;
  floorRise: FloorRiseConfig;
  facingCharges: FacingChargesConfig;
  amenitiesAndParking: AmenitiesAndParking;
  simplifiedTax: SimplifiedTaxConfig;
  gst: GstConfig;
  registration: RegistrationConfig;
  customTaxes: CustomTaxItem[];
  additionalExpenses: AdditionalExpense[];
  uds?: UdsConfig;
  loanLtvPercent?: number;
  createdAt: string;
  updatedAt: string;
}

export interface AuditTrailLine {
  key: string;
  category:
    | 'Basic'
    | 'Package'
    | 'Floor Rise'
    | 'Facing'
    | 'Amenities'
    | 'Parking'
    | 'GST'
    | 'Registration'
    | 'Stamp Duty'
    | 'Handover & Other';
  label: string;
  formula: string;
  status: 'counted' | 'included_in_quote' | 'not_applicable' | 'excluded';
  rawAmount: number;
  countedAmount: number;
  isEstimated: boolean;
  isManualOverride: boolean;
}

export interface ImpliedPackageBreakdown {
  hasImpliedCalculation: boolean;
  impliedBasicPrice: number;
  impliedBasicPricePerSft: number;
  includedFloorRise: number;
  includedFacingCharges: number;
  includedAmenities: number;
  includedParking: number;
  includedGst: number;
  includedRegistration: number;
  includedStampDuty: number;
  includedTransferCharges: number;
  includedCustomExpenses: number;
  formulaExplanation: string;
}

export interface ValidationWarning {
  code: string;
  severity: 'error' | 'warning' | 'info';
  field?: string;
  message: string;
  isCriticalMissingData?: boolean;
}

export interface UdsBreakdown {
  hasUdsData: boolean;
  udsArea: number;
  udsUnit: UdsUnit;
  udsSqYds: number;
  udsSft: number;
  landRatePerUnit: number;
  landRatePerSqYd: number;
  landValue: number;
  landSharePercentOfTotal: number;
  effectiveStructureCost: number;
  structureCostPerFlatSft: number;
  totalCostPerUdsSqYd: number;
}

export interface PropertyCostBreakdown {
  propertyId: string;
  pricingMode: PricingMode;
  quotedPackagePrice: number;
  basicPrice: number;
  effectiveBasicPricePerSft: number;
  impliedPackage: ImpliedPackageBreakdown | null;
  floorRise: {
    chargeableFloors: number;
    calculatedAmount: number;
    amount: number;
    isManualOverride: boolean;
    includedInPackage: boolean;
    explanation: string;
  };
  facingCharges: {
    calculatedAmount: number;
    amount: number;
    isManualOverride: boolean;
    includedInPackage: boolean;
    explanation: string;
  };
  amenities: {
    amenitiesAmount: number;
    clubhouseAmount: number;
    otherFacilitiesAmount: number;
    totalAdded: number;
    includedItems: string[];
    explanation: string;
  };
  parking: {
    coveredCarParkingAmount: number;
    additionalParkingAmount: number;
    totalAdded: number;
    includedItems: string[];
    explanation: string;
  };
  gst: {
    taxableBase: number;
    amount: number;
    includedInPackage: boolean;
    isEstimated: boolean;
    explanation: string;
  };
  registration: {
    taxableBase: number;
    registrationFee: number;
    stampDuty: number;
    transferCharges: number;
    totalAdded: number;
    includedInPackage: boolean;
    isEstimated: boolean;
    explanation: string;
  };
  customTaxes: {
    totalAdded: number;
    items: Array<CustomTaxItem & { calculatedAmount: number; countedAmount: number }>;
    explanation: string;
  };
  otherExpenses: {
    mandatoryTotal: number;
    optionalTotal: number;
    handoverExpensesTotal: number;
    otherExpensesTotal: number;
    totalAdded: number;
    includedInPackageTotal: number;
    items: Array<AdditionalExpense & { countedInTotal: boolean }>;
    explanation: string;
  };
  totalAdditionalCharges: number;
  totalEstimatedPurchaseCost: number;
  allInclusivePricePerSft: number;
  uds: UdsBreakdown;
  isEstimated: boolean;
  hasCriticalMissingData: boolean;
  warnings: ValidationWarning[];
  auditTrail: AuditTrailLine[];
}

export interface ComparisonItem {
  offer: PropertyOffer;
  breakdown: PropertyCostBreakdown;
  differenceFromCheapest: number;
  percentAboveCheapest: number;
  perSftDiffFromBest: number;
  perSftPercentAboveBest: number;
  basePerSft: number;
  basePerSftDiffFromBest: number;
  sizeNormalizedCostDiff: number;
  rankByTotalCost: number;
  rankByPerSft: number;
}

export interface ComparisonAnalysis {
  items: ComparisonItem[];
  comparedCount: number;
  completeCount: number;
  incompleteProperties: Array<{ id: string; label: string; reasons: string[] }>;
  canRecommendBestValue: boolean;
  cheapestOption: ComparisonItem | null;
  mostExpensiveOption: ComparisonItem | null;
  cheapestPerSftOption: ComparisonItem | null;
  mostExpensivePerSftOption: ComparisonItem | null;
  cheapestBasePerSftOption: ComparisonItem | null;
  potentialSavings: number;
  potentialSavingsPercent: number;
  valuationSpreadPerSft: number;
  valuationSavingsPercent: number;
  averageAllInclusivePerSft: number;
  insights: string[];
  valuationInsights: string[];
  bestValueReasons: string[];
}

export interface SavedComparisonGroup {
  id: string;
  name: string;
  description: string;
  propertyIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface AppSettings {
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  includeOptionalExpensesInTotal: boolean;
  userNamePlaceholder: string;
  defaultAreaUnitLabel: string;
}

export type NavSection =
  | 'dashboard'
  | 'comparisons'
  | 'add-property'
  | 'calculator'
  | 'saved'
  | 'settings';
