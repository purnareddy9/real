import type { GeoJsonFeatureCollection } from '../types/geographicTypes';
import { COUNTRY_BY_ISO_NUMERIC } from '../data/countries';
import { SAMPLE_STATE_METRICS_BY_ID } from '../data/indiaStateMetrics';

let cachedCountriesGeoJson: GeoJsonFeatureCollection | null = null;
let countriesLoadPromise: Promise<GeoJsonFeatureCollection> | null = null;

const cachedStatesByCountry = new Map<string, GeoJsonFeatureCollection>();
const statesLoadPromises = new Map<string, Promise<GeoJsonFeatureCollection>>();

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
 * Lazily loads state/UT GeoJSON boundaries ONLY after a supported country (e.g. India) is selected.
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

export function clearGeographicCacheForTests(): void {
  cachedCountriesGeoJson = null;
  countriesLoadPromise = null;
  cachedStatesByCountry.clear();
  statesLoadPromises.clear();
}
