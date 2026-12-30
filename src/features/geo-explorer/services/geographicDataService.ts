import type { GeoJsonFeatureCollection } from '../types/geographicTypes';
import { COUNTRY_BY_ISO_NUMERIC } from '../data/countries';
import { DISTRICT_METRICS_BY_ID } from '../data/districts';
import { SAMPLE_STATE_METRICS_BY_ID } from '../data/indiaStateMetrics';

let cachedCountriesGeoJson: GeoJsonFeatureCollection | null = null;
let countriesLoadPromise: Promise<GeoJsonFeatureCollection> | null = null;

const cachedStatesByCountry = new Map<string, GeoJsonFeatureCollection>();
const statesLoadPromises = new Map<string, Promise<GeoJsonFeatureCollection>>();

const cachedDistrictsByState = new Map<string, GeoJsonFeatureCollection>();
const districtsLoadPromises = new Map<string, Promise<GeoJsonFeatureCollection | null>>();

const INDIA_DISTRICT_CHUNK_LOADERS = import.meta.glob('../data/districts/in-*.geo.json');

/**
 * Lazily loads simplified world country polygons (world-atlas 110m TopoJSON)
 * via dynamic import so initial homepage bundle downloads zero map geometry.
 */
export async function loadCountriesGeoJson(): Promise<GeoJsonFeatureCollection> {
  if (cachedCountriesGeoJson) {
    return cachedCountriesGeoJson;
  }
  if (countriesLoadPromise) {
    return countriesLoadPromise;
  }

  countriesLoadPromise = (async () => {
    const [{ feature }, worldTopo] = await Promise.all([
      import('topojson-client'),
      import('world-atlas/countries-110m.json'),
    ]);

    const topology = (worldTopo.default ?? worldTopo) as unknown as Parameters<typeof feature>[0];
    const objects = (topology as unknown as { objects: { countries: Parameters<typeof feature>[1] } }).objects;
    const rawCollection = feature(topology, objects.countries) as unknown as {
      type: 'FeatureCollection';
      features: Array<{
        type: 'Feature';
        id?: string | number;
        properties?: { name?: string };
        geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
      }>;
    };

    const normalized: GeoJsonFeatureCollection = {
      type: 'FeatureCollection',
      features: rawCollection.features
        .filter((f) => f.geometry && (f.geometry.type === 'Polygon' || f.geometry.type === 'MultiPolygon'))
        .map((f, index) => {
          const isoNumeric = f.id !== undefined ? String(f.id).padStart(3, '0') : `w-${index}`;
          const matched = COUNTRY_BY_ISO_NUMERIC[isoNumeric];
          return {
            type: 'Feature',
            id: index + 1,
            properties: {
              id: matched?.iso2 ?? isoNumeric,
              name: matched?.name ?? f.properties?.name ?? `Country ${isoNumeric}`,
              isoNumeric,
              iso2: matched?.iso2 ?? isoNumeric,
              regionType: 'Country',
              avgPricePerSqft: matched?.sampleAveragePricePerSqftInr?.value ?? null,
              dataAvailable: Boolean(matched?.phaseSupported),
            },
            geometry: f.geometry,
          };
        }),
    };

    cachedCountriesGeoJson = normalized;
    return normalized;
  })();

  try {
    return await countriesLoadPromise;
  } catch (err) {
    countriesLoadPromise = null;
    throw err;
  }
}

/**
 * Lazily loads state/UT GeoJSON boundaries ONLY after a supported country (India) is selected.
 */
export async function loadCountryStatesGeoJson(
  countryIso2: string
): Promise<GeoJsonFeatureCollection | null> {
  const code = countryIso2.toUpperCase();
  if (code !== 'IN') {
    return null;
  }

  const cached = cachedStatesByCountry.get(code);
  if (cached) {
    return cached;
  }

  const inflight = statesLoadPromises.get(code);
  if (inflight) {
    return inflight;
  }

  const promise = (async () => {
    const rawMod = await import('../data/indiaStates.geo.json');
    const raw = (rawMod.default ?? rawMod) as unknown as {
      type: 'FeatureCollection';
      features: Array<{
        type: 'Feature';
        properties: {
          id: string;
          code: string;
          name: string;
          districtCount?: number;
          bbox?: number[];
          center?: number[];
        };
        geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
      }>;
    };

    const enriched: GeoJsonFeatureCollection = {
      type: 'FeatureCollection',
      features: raw.features.map((f, index) => {
        const metrics = SAMPLE_STATE_METRICS_BY_ID[f.properties.id];
        return {
          type: 'Feature',
          id: Number(f.properties.id) || index + 100,
          properties: {
            id: f.properties.id,
            code: f.properties.code,
            name: metrics?.name ?? f.properties.name,
            regionType: metrics?.regionType ?? 'State',
            avgPricePerSqft: metrics?.propertyPrices?.averageResidentialPerSqft.value ?? null,
            stampDutyPercent: metrics?.stampDuty?.standardRatePercent.value ?? null,
            gstHeadlinePercent: metrics?.gst?.underConstructionNonAffordable.ratePercent.value ?? 5,
            dataAvailable: Boolean(metrics?.dataAvailable),
          },
          geometry: f.geometry,
        };
      }),
    };

    cachedStatesByCountry.set(code, enriched);
    return enriched;
  })();

  statesLoadPromises.set(code, promise);
  try {
    return await promise;
  } catch (err) {
    statesLoadPromises.delete(code);
    throw err;
  }
}

/**
 * Lazily loads district polygons ONLY for the selected state (`in-<stateId>.geo.json`),
 * preventing unrelated states' district polygons from downloading early.
 */
export async function loadStateDistrictsGeoJson(
  countryIso2: string,
  stateId: string
): Promise<GeoJsonFeatureCollection | null> {
  const code = countryIso2.toUpperCase();
  if (code !== 'IN' || !stateId) {
    return null;
  }

  const normalizedStateId = stateId.padStart(2, '0');
  const cacheKey = `${code}:${normalizedStateId}`;

  const cached = cachedDistrictsByState.get(cacheKey);
  if (cached) {
    return cached;
  }

  const inflight = districtsLoadPromises.get(cacheKey);
  if (inflight) {
    return inflight;
  }

  const loaderPath = `../data/districts/in-${normalizedStateId}.geo.json`;
  const loader = INDIA_DISTRICT_CHUNK_LOADERS[loaderPath];
  if (!loader) {
    return null;
  }

  const promise = (async () => {
    const rawMod = (await loader()) as { default?: unknown } | unknown;
    const raw = ((rawMod as { default?: unknown }).default ?? rawMod) as {
      type: 'FeatureCollection';
      features: Array<{
        type: 'Feature';
        id?: number | string;
        properties: {
          id: string;
          code: string;
          name: string;
          stateId: string;
          stateName: string;
          bbox?: number[];
          center?: number[];
        };
        geometry: { type: 'Polygon' | 'MultiPolygon'; coordinates: number[][][] | number[][][][] };
      }>;
    };

    const enriched: GeoJsonFeatureCollection = {
      type: 'FeatureCollection',
      features: raw.features.map((f, index) => {
        const sample = DISTRICT_METRICS_BY_ID[f.properties.id];
        const stateSample = SAMPLE_STATE_METRICS_BY_ID[normalizedStateId];
        return {
          type: 'Feature',
          id: typeof f.id === 'number' ? f.id : index + 2000,
          properties: {
            id: f.properties.id,
            code: f.properties.code,
            name: f.properties.name,
            stateId: f.properties.stateId,
            stateName: stateSample?.name ?? f.properties.stateName,
            regionType: 'District',
            avgPricePerSqft: sample?.avgPriceInr ?? null,
            stampDutyPercent: stateSample?.stampDuty?.standardRatePercent.value ?? null,
            gstHeadlinePercent: stateSample?.gst?.underConstructionNonAffordable.ratePercent.value ?? 5,
            dataAvailable: Boolean(sample),
            bbox:
              f.properties.bbox && f.properties.bbox.length === 4
                ? (f.properties.bbox as [number, number, number, number])
                : undefined,
            center:
              f.properties.center && f.properties.center.length === 2
                ? (f.properties.center as [number, number])
                : undefined,
          },
          geometry: f.geometry,
        };
      }),
    };

    cachedDistrictsByState.set(cacheKey, enriched);
    return enriched;
  })();

  districtsLoadPromises.set(cacheKey, promise);
  try {
    return await promise;
  } catch (err) {
    districtsLoadPromises.delete(cacheKey);
    throw err;
  }
}

export function clearGeographicCacheForTests(): void {
  cachedCountriesGeoJson = null;
  countriesLoadPromise = null;
  cachedStatesByCountry.clear();
  statesLoadPromises.clear();
  cachedDistrictsByState.clear();
  districtsLoadPromises.clear();
}
