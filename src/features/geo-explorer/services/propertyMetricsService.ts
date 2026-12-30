import type { CurrencyCode, NumberingSystem } from '@/types/property';
import { formatCurrency, formatPercent } from '@/utils/formatters';
import {
  COUNTRY_BY_ISO2,
  COUNTRY_CATALOG,
} from '../data/countries';
import {
  DISTRICT_METRICS_BY_ID,
  INDIA_CITY_MARKERS,
} from '../data/districts';
import {
  SAMPLE_STATE_METRICS_BY_ID,
  createUnavailableStateRecord,
} from '../data/indiaStateMetrics';
import { INDIA_STATES_INDEX } from '../data/indiaStatesIndex';
import type {
  CityMarkerRecord,
  CountrySummaryRecord,
  DistrictDirectoryItem,
  DistrictIntelligenceRecord,
  GeoJsonFeatureCollection,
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
        source: 'SAMPLE DATA · PropValue Phase 2 District Benchmark',
        effectiveDate: '2026-04-01',
        lastVerifiedDate: '2026-12-30',
        dataKind: 'sample_estimate',
        isSampleData: true,
      },
      minPerSqft: seed.minPriceInr,
      maxPerSqft: seed.maxPriceInr,
      cities,
      localities: seed.localities,
      localitiesNote: 'Key residential corridors mapped in Phase 2 sample index.',
      taxRuleInheritanceNote: `Stamp Duty, Registration, and GST rules below reflect ${stateName} state-level schedules (inherited at district level in Phase 2).`,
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
    overviewSummary: `${name} district boundary is active. District-specific property pricing for ${name} is marked Data not available in Phase 2 pending Phase 3 verified rollout.`,
    averageResidentialPerSqft: null,
    minPerSqft: null,
    maxPerSqft: null,
    cities,
    localities: [],
    localitiesNote: 'Locality micro-markets for this district are Data not available in Phase 2.',
    taxRuleInheritanceNote: `Stamp Duty, Registration, and GST rules follow ${stateName} state schedules where available.`,
  };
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
