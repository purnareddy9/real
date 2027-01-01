import type { CurrencyCode, NumberingSystem } from '@/types/property';
import { formatCurrency, formatPercent } from '@/utils/formatters';
import {
  COUNTRY_BY_ISO2,
  COUNTRY_CATALOG,
} from '../data/countries';
import {
  DATA_LAST_AUDIT_DATE,
  GEO_DATA_SOURCE_REGISTRY,
} from '../data/dataSourceRegistry';
import {
  DISTRICT_METRICS_BY_ID,
  DISTRICT_SAMPLE_SEEDS,
  INDIA_CITY_MARKERS,
} from '../data/districts';
import {
  HYDERABAD_METRO_DISTRICT_IDS,
  INDIA_LOCALITY_BENCHMARKS,
} from '../data/localities';
import {
  SAMPLE_STATE_METRICS_BY_ID,
  createUnavailableStateRecord,
} from '../data/indiaStateMetrics';
import { INDIA_STATES_INDEX } from '../data/indiaStatesIndex';
import type {
  CityMarkerRecord,
  CountrySummaryRecord,
  DataSourceRegistryEntry,
  DistrictDirectoryItem,
  DistrictIntelligenceRecord,
  GeoJsonFeatureCollection,
  LocalitySampleBenchmark,
  PriceRangeFilter,
  SourcedMetric,
  StateIntelligenceRecord,
} from '../types/geographicTypes';

const INDIA_STATE_META_LIST = INDIA_STATES_INDEX;

export function getCountryCatalog(): readonly CountrySummaryRecord[] {
  return COUNTRY_CATALOG;
}

export function getCountrySummary(iso2: string | null): CountrySummaryRecord | null {
  if (!iso2) return null;
  return COUNTRY_BY_ISO2[iso2.toUpperCase()] ?? null;
}

export function getIndiaStateDirectory(): readonly {
  id: string;
  name: string;
  districtCount: number;
  center: [number, number];
  bbox: [number, number, number, number];
  dataAvailable: boolean;
  avgPriceInr: number | null;
  stampDutyPercent: number | null;
}[] {
  return INDIA_STATE_META_LIST.map((meta) => {
    const sample = SAMPLE_STATE_METRICS_BY_ID[meta.id];
    return {
      id: meta.id,
      name: sample?.name ?? meta.name,
      districtCount: sample?.supportedDistrictsCount ?? meta.districtCount,
      center: sample?.center ?? meta.center,
      bbox: meta.bbox,
      dataAvailable: Boolean(sample?.dataAvailable),
      avgPriceInr: sample?.propertyPrices?.averageResidentialPerSqft.value ?? null,
      stampDutyPercent: sample?.stampDuty?.standardRatePercent.value ?? null,
    };
  });
}

export function getStateBboxById(stateId: string): [number, number, number, number] | null {
  return INDIA_STATE_META_LIST.find((s) => s.id === stateId)?.bbox ?? null;
}

export function getStateIntelligence(
  countryIso2: string | null,
  stateId: string | null
): StateIntelligenceRecord | null {
  if (!countryIso2 || countryIso2.toUpperCase() !== 'IN' || !stateId) {
    return null;
  }

  const seeded = SAMPLE_STATE_METRICS_BY_ID[stateId];
  if (seeded) {
    return seeded;
  }

  const meta = INDIA_STATE_META_LIST.find((s) => s.id === stateId);
  if (!meta) {
    return null;
  }

  return createUnavailableStateRecord(meta);
}

export function getDistrictDirectoryFromGeoJson(
  districtsGeoJson: GeoJsonFeatureCollection | null
): readonly DistrictDirectoryItem[] {
  if (!districtsGeoJson) return [];
  return districtsGeoJson.features
    .map((f) => {
      const sample = DISTRICT_METRICS_BY_ID[f.properties.id];
      return {
        id: f.properties.id,
        code: f.properties.code ?? f.properties.id,
        name: f.properties.name,
        stateId: f.properties.stateId ?? '',
        bbox: f.properties.bbox ?? [77, 17, 79, 19],
        center: f.properties.center ?? [78.4, 17.4],
        dataAvailable: Boolean(sample),
        avgPriceInr: sample?.avgPriceInr ?? null,
      };
    })
    .sort((a, b) => a.name.localeCompare(b.name));
}

export function getCityMarkersForRegion(
  countryIso2: string | null,
  stateId: string | null,
  districtId: string | null = null
): readonly CityMarkerRecord[] {
  if (countryIso2 !== 'IN') return [];
  if (districtId) {
    const exact = INDIA_CITY_MARKERS.filter((c) => c.districtId === districtId);
    if (exact.length > 0) return exact;
  }
  if (stateId) {
    return INDIA_CITY_MARKERS.filter((c) => c.stateId === stateId);
  }
  return INDIA_CITY_MARKERS.filter((c) => c.isMajorNationalHub);
}

export function getDistrictIntelligence(params: {
  countryIso2: string | null;
  stateId: string | null;
  districtId: string | null;
  districtsGeoJson: GeoJsonFeatureCollection | null;
}): DistrictIntelligenceRecord | null {
  const { countryIso2, stateId, districtId, districtsGeoJson } = params;
  if (countryIso2 !== 'IN' || !stateId || !districtId) return null;

  const feature = districtsGeoJson?.features.find((f) => f.properties.id === districtId);
  const seed = DISTRICT_METRICS_BY_ID[districtId];
  const state = getStateIntelligence(countryIso2, stateId);
  if (!feature && !seed) return null;

  const name = feature?.properties.name ?? seed?.name ?? 'District';
  const stateName = state?.name ?? seed?.stateName ?? 'India';
  const cities = INDIA_CITY_MARKERS.filter((c) => c.districtId === districtId);

  if (seed) {
    return {
      id: districtId,
      code: feature?.properties.code ?? districtId,
      name,
      stateId,
      stateName,
      center: feature?.properties.center ?? [78.4, 17.4],
      bbox: feature?.properties.bbox ?? [78.2, 17.2, 78.6, 17.6],
      dataAvailable: true,
      overviewSummary: seed.overviewSummary,
      averageResidentialPerSqft: {
        value: seed.avgPriceInr,
        unit: 'INR/sq.ft',
        geographicScope: `${name} District, ${stateName}`,
        source: 'Market Estimate · PropValue Urban Benchmark (see State IGRS Portal for Circle Rate)',
        sourceUrl: 'https://residex.nhbonline.org.in',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: DATA_LAST_AUDIT_DATE,
        dataKind: 'market_estimate',
        isSampleData: true,
      },
      minPerSqft: seed.minPriceInr,
      maxPerSqft: seed.maxPriceInr,
      cities,
      localities: seed.localities,
      localitiesNote: 'Key residential micro-markets tracked in Phase 3 market index.',
      taxRuleInheritanceNote: `Stamp Duty, Registration, and GST rules reflect verified ${stateName} statutory schedules where available.`,
    };
  }

  return {
    id: districtId,
    code: feature?.properties.code ?? districtId,
    name,
    stateId,
    stateName,
    center: feature?.properties.center ?? state?.center ?? [78.9, 22.4],
    bbox: feature?.properties.bbox ?? getStateBboxById(stateId) ?? [77, 17, 79, 19],
    dataAvailable: false,
    overviewSummary: `${name} district boundary is active. Verified residential pricing for ${name} is marked Data not available pending municipal/SRO feed onboarding.`,
    averageResidentialPerSqft: null,
    minPerSqft: null,
    maxPerSqft: null,
    cities,
    localities: [],
    localitiesNote: 'Locality micro-markets for this district are Data not available.',
    taxRuleInheritanceNote: `Stamp Duty, Registration, and GST schedules follow ${stateName} state rules where verified.`,
  };
}

export function getDataSourceRegistry(): readonly DataSourceRegistryEntry[] {
  return GEO_DATA_SOURCE_REGISTRY;
}

export function getDataAuditSummary() {
  const totalStates = INDIA_STATE_META_LIST.length;
  const verifiedTaxStates = Object.values(SAMPLE_STATE_METRICS_BY_ID).filter(
    (s) => s.stampDuty?.standardRatePercent.dataKind === 'official_reference'
  ).length;
  const marketPriceDistricts = DISTRICT_SAMPLE_SEEDS.length;
  const cityHubsCount = INDIA_CITY_MARKERS.length;
  const officialPortalsCount = GEO_DATA_SOURCE_REGISTRY.filter(
    (e) => e.dataKind === 'official_reference'
  ).length;

  return {
    lastAuditDate: DATA_LAST_AUDIT_DATE,
    totalStates,
    verifiedTaxStates,
    pendingStates: totalStates - verifiedTaxStates,
    marketPriceDistricts,
    cityHubsCount,
    totalRegistrySources: GEO_DATA_SOURCE_REGISTRY.length,
    officialPortalsCount,
  };
}

export function getMetricProvenanceLabel(
  metric: SourcedMetric<number> | null | undefined
): { label: string; variant: 'success' | 'warning' | 'neutral' } {
  if (!metric || metric.value === null || metric.dataKind === 'unavailable') {
    return { label: 'Data not available', variant: 'neutral' };
  }
  if (metric.dataKind === 'official_reference') {
    return { label: 'Official Schedule', variant: 'success' };
  }
  if (metric.dataKind === 'market_estimate') {
    return { label: 'Market Estimate', variant: 'warning' };
  }
  return { label: 'Sample Data', variant: 'warning' };
}

export function getLocalitiesForRegion(
  countryIso2: string | null,
  stateId: string | null,
  districtId: string | null = null
): readonly LocalitySampleBenchmark[] {
  if (countryIso2 !== 'IN') return [];
  if (districtId && HYDERABAD_METRO_DISTRICT_IDS.has(districtId)) {
    // Show Greater Hyderabad micro-markets whenever exploring any Hyderabad metro district
    // with exact district matches ordered first
    const exact = INDIA_LOCALITY_BENCHMARKS.filter((l) => l.districtId === districtId);
    const nearby = INDIA_LOCALITY_BENCHMARKS.filter((l) => l.districtId !== districtId);
    return [...exact, ...nearby];
  }
  if (districtId) {
    return INDIA_LOCALITY_BENCHMARKS.filter((l) => l.districtId === districtId);
  }
  if (stateId) {
    return INDIA_LOCALITY_BENCHMARKS.filter((l) => l.stateId === stateId);
  }
  return [];
}

export function doesPriceMatchFilter(
  avgInrPerSqft: number | null | undefined,
  filter: PriceRangeFilter
): boolean {
  if (!filter.enabled) return false;
  if (avgInrPerSqft === null || avgInrPerSqft === undefined || !Number.isFinite(avgInrPerSqft)) {
    return false;
  }
  return avgInrPerSqft >= filter.minInrPerSqft && avgInrPerSqft <= filter.maxInrPerSqft;
}

export function formatGeoMonetaryValue(
  amountInInr: number | null | undefined,
  displayCurrency: CurrencyCode,
  numberingSystem: NumberingSystem = 'indian'
): string {
  if (amountInInr === null || amountInInr === undefined || !Number.isFinite(amountInInr)) {
    return 'Data not available';
  }
  return formatCurrency(amountInInr, displayCurrency, numberingSystem);
}

export function formatGeoRateMetric(metric: SourcedMetric<number> | null | undefined): string {
  if (!metric || metric.value === null || !Number.isFinite(metric.value)) {
    return 'Data not available';
  }
  return formatPercent(metric.value, 1);
}
