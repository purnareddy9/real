import type { CurrencyCode } from '@/types/property';

export type GeoLevel = 'globe' | 'country' | 'state' | 'district';

export type GeoInfoTab = 'overview' | 'prices' | 'stamp_duty' | 'registration' | 'gst';

export type GeoMapLayerMode = 'prices' | 'stamp_duty' | 'gst';

export type GeoDataKind =
  | 'official_reference'
  | 'market_estimate'
  | 'sample_estimate'
  | 'unavailable';

export interface SourcedMetric<T = number> {
  /** Primary numeric value (in INR for monetary values when unit references INR, or % for tax rates), or null if unavailable. */
  value: T | null;
  unit: string;
  geographicScope: string;
  source: string;
  sourceUrl?: string;
  effectiveDate: string;
  lastVerifiedDate: string;
  dataKind: GeoDataKind;
  /** True for market/sample estimates; false only for verified statutory/official references. */
  isSampleData: boolean;
  notes?: string;
}

export interface DataSourceRegistryEntry {
  id: string;
  name: string;
  category: 'gst' | 'stamp_registration' | 'price_benchmark' | 'boundaries';
  dataKind: Exclude<GeoDataKind, 'unavailable'>;
  geographicScope: string;
  authorityOrPublisher: string;
  officialPortalUrl: string;
  effectiveDate: string;
  lastVerifiedDate: string;
  reviewCadence: string;
  coverageNote: string;
}

export interface CitySamplePrice {
  city: string;
  averagePerSqft: SourcedMetric<number>;
  minPerSqft: number | null;
  maxPerSqft: number | null;
  trendNote?: string;
}

export interface CityMarkerRecord {
  id: string;
  name: string;
  stateId: string;
  stateName: string;
  districtId: string;
  districtName: string;
  coordinates: [number, number];
  averagePricePerSqftInr: SourcedMetric<number>;
  minPerSqft: number | null;
  maxPerSqft: number | null;
  localities: readonly string[];
  corridorNote: string;
  isMajorNationalHub: boolean;
}

export interface PropertyPriceDataset {
  averageResidentialPerSqft: SourcedMetric<number>;
  minPerSqft: number | null;
  maxPerSqft: number | null;
  districtPricesAvailable: boolean;
  districtLevelNote: string;
  officialGuidelinePortalUrl?: string;
  officialGuidelineNote?: string;
  cityPrices: readonly CitySamplePrice[];
}

export interface StampDutyDataset {
  standardRatePercent: SourcedMetric<number>;
  femaleBuyerRatePercent: SourcedMetric<number>;
  transferDutyPercent: SourcedMetric<number>;
  conditions: readonly string[];
  exemptions: readonly string[];
  governmentReferenceName: string;
  officialPortalUrl: string;
}

export interface RegistrationDataset {
  registrationFeePercent: SourcedMetric<number>;
  capOrMinimumRule: string;
  applicableConditions: readonly string[];
  governmentReferenceName: string;
  officialPortalUrl: string;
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

export interface DistrictDirectoryItem {
  id: string;
  code: string;
  name: string;
  stateId: string;
  bbox: [number, number, number, number];
  center: [number, number];
  dataAvailable: boolean;
  avgPriceInr: number | null;
}

export interface DistrictIntelligenceRecord {
  id: string;
  code: string;
  name: string;
  stateId: string;
  stateName: string;
  center: [number, number];
  bbox: [number, number, number, number];
  dataAvailable: boolean;
  overviewSummary: string;
  averageResidentialPerSqft: SourcedMetric<number> | null;
  minPerSqft: number | null;
  maxPerSqft: number | null;
  cities: readonly CityMarkerRecord[];
  localities: readonly string[];
  localitiesNote: string;
  taxRuleInheritanceNote: string;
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
  code?: string;
  name: string;
  isoNumeric?: string;
  iso2?: string;
  stateId?: string;
  stateName?: string;
  regionType?: 'State' | 'Union Territory' | 'Country' | 'District';
  avgPricePerSqft?: number | null;
  stampDutyPercent?: number | null;
  gstHeadlinePercent?: number | null;
  dataAvailable?: boolean;
  bbox?: [number, number, number, number];
  center?: [number, number];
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

export interface InspectedBuildingInfo {
  name: string | null;
  heightMeters: number | null;
  estimatedFloors: number | null;
  buildingClass: string | null;
  coordinates: [number, number];
}

export interface LocalitySampleBenchmark {
  id: string;
  name: string;
  stateId: string;
  districtId: string;
  districtName: string;
  coordinates: [number, number];
  avgPerSqftInr: number;
  minPerSqftInr: number;
  maxPerSqftInr: number;
  corridorNote: string;
  source: string;
  effectiveDate: string;
  lastVerifiedDate: string;
  isSampleData: true;
}

export interface PriceRangeFilter {
  enabled: boolean;
  minInrPerSqft: number;
  maxInrPerSqft: number;
}
