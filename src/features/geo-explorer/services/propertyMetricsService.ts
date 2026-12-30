import type { CurrencyCode, NumberingSystem } from '@/types/property';
import { formatCurrency, formatPercent } from '@/utils/formatters';
import {
  COUNTRY_BY_ISO2,
  COUNTRY_CATALOG,
} from '../data/countries';
import {
  SAMPLE_STATE_METRICS_BY_ID,
  createUnavailableStateRecord,
} from '../data/indiaStateMetrics';
import { INDIA_STATES_INDEX } from '../data/indiaStatesIndex';
import type {
  CountrySummaryRecord,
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
