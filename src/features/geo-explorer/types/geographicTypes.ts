import type { CurrencyCode } from '@/types/property';

export type GeoLevel = 'globe' | 'country' | 'state';

export type GeoInfoTab = 'overview' | 'prices' | 'stamp_duty' | 'registration' | 'gst';

export type GeoMapLayerMode = 'prices' | 'stamp_duty' | 'gst';

export type GeoDataKind = 'sample_estimate' | 'official_reference' | 'unavailable';

export interface SourcedMetric<T = number> {
  /** Primary numeric value (in INR for monetary values when unit references INR, or % for tax rates), or null if unavailable. */
  value: T | null;
  unit: string;
  geographicScope: string;
  source: string;
  effectiveDate: string;
  lastVerifiedDate: string;
  dataKind: GeoDataKind;
  isSampleData: boolean;
  notes?: string;
}

export interface CitySamplePrice {
  city: string;
  averagePerSqft: SourcedMetric<number>;
  minPerSqft: number | null;
  maxPerSqft: number | null;
  trendNote?: string;
}

export interface PropertyPriceDataset {
  averageResidentialPerSqft: SourcedMetric<number>;
  minPerSqft: number | null;
  maxPerSqft: number | null;
  districtPricesAvailable: boolean;
  districtLevelNote: string;
  cityPrices: readonly CitySamplePrice[];
}

export interface StampDutyDataset {
  standardRatePercent: SourcedMetric<number>;
  femaleBuyerRatePercent: SourcedMetric<number>;
  transferDutyPercent: SourcedMetric<number>;
  conditions: readonly string[];
  exemptions: readonly string[];
  governmentReferenceName: string;
}

export interface RegistrationDataset {
  registrationFeePercent: SourcedMetric<number>;
  capOrMinimumRule: string;
  applicableConditions: readonly string[];
  governmentReferenceName: string;
}

export interface GstTreatmentRule {
  category: string;
  ratePercent: SourcedMetric<number>;
  eligibilityConditions: readonly string[];
  itcAllowed: boolean;
}

export interface GstDataset {
  underConstructionNonAffordable: GstTreatmentRule;
  underConstructionAffordable: GstTreatmentRule;
  completedReadyToMove: GstTreatmentRule;
  resaleIndividual: GstTreatmentRule;
  generalNotes: readonly string[];
}

export interface StateIntelligenceRecord {
  id: string;
  code: string;
  name: string;
  regionType: 'State' | 'Union Territory';
  capital: string;
  center: [number, number];
  zoom: number;
  supportedDistrictsCount: number;
  sampleDistrictNames: readonly string[];
  majorCities: readonly string[];
  dataAvailable: boolean;
  overviewSummary: string;
  propertyPrices: PropertyPriceDataset | null;
  stampDuty: StampDutyDataset | null;
  registration: RegistrationDataset | null;
  gst: GstDataset | null;
}

export interface CountrySummaryRecord {
  iso2: string;
  isoNumeric: string;
  name: string;
  region: string;
  center: [number, number];
  zoom: number;
  nativeCurrency: CurrencyCode;
  phaseSupported: boolean;
  phaseLabel: string;
  overviewSummary: string;
  totalStatesOrRegions: number;
  sampleAveragePricePerSqftInr: SourcedMetric<number> | null;
  stampDutySummary: string;
  registrationSummary: string;
  gstSummary: string;
}

export interface GeoPolygonFeatureProperties {
  id: string;
  name: string;
  isoNumeric?: string;
  iso2?: string;
  regionType?: 'State' | 'Union Territory' | 'Country';
  avgPricePerSqft?: number | null;
  stampDutyPercent?: number | null;
  gstHeadlinePercent?: number | null;
  dataAvailable?: boolean;
}

export interface GeoJsonFeature {
  type: 'Feature';
  id?: string | number;
  properties: GeoPolygonFeatureProperties;
  geometry: {
    type: 'Polygon' | 'MultiPolygon';
    coordinates: number[][][] | number[][][][];
  };
}

export interface GeoJsonFeatureCollection {
  type: 'FeatureCollection';
  features: GeoJsonFeature[];
}
