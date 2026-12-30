import { useEffect, useMemo, useRef, useState } from 'react';
import { Globe2, List, Minus, Plus, RotateCcw } from 'lucide-react';
import type { CurrencyCode } from '@/types/property';
import { cn } from '@/lib/utils';
import { COUNTRY_CATALOG } from '../data/countries';
import { formatGeoMonetaryValue } from '../services/propertyMetricsService';
import type {
  CityMarkerRecord,
  DistrictDirectoryItem,
  GeoJsonFeatureCollection,
  GeoLevel,
  GeoMapLayerMode,
} from '../types/geographicTypes';
import { DistrictMap } from './DistrictMap';

interface InteractiveGlobeProps {
  level: GeoLevel;
  selectedCountryCode: string | null;
  selectedCountryName: string | null;
  selectedStateId: string | null;
  selectedStateName: string | null;
  selectedDistrictId: string | null;
  selectedCityId: string | null;
  selectedStateBbox: [number, number, number, number] | null;
  selectedDistrictBbox: [number, number, number, number] | null;
  countriesGeoJson: GeoJsonFeatureCollection | null;
  statesGeoJson: GeoJsonFeatureCollection | null;
  districtsGeoJson: GeoJsonFeatureCollection | null;
  isLoadingCountries: boolean;
  isLoadingStates: boolean;
  isLoadingDistricts: boolean;
  mapLayerMode: GeoMapLayerMode;
  onChangeMapLayerMode: (mode: GeoMapLayerMode) => void;
  displayCurrency: CurrencyCode;
  cameraNonce: number;
  onSelectCountry: (iso2: string) => void;
  onSelectState: (stateId: string) => void;
  onSelectDistrict: (districtId: string) => void;
  onSelectCity: (city: CityMarkerRecord) => void;
  onResetGlobe: () => void;
  indiaStateDirectory: readonly {
    id: string;
    name: string;
    districtCount: number;
    dataAvailable: boolean;
    avgPriceInr: number | null;
    stampDutyPercent: number | null;
  }[];
  districtDirectory: readonly DistrictDirectoryItem[];
  activeCityMarkers: readonly CityMarkerRecord[];
}

function buildGraticuleGeoJson() {
  const features: Array<{
    type: 'Feature';
    properties: Record<string, never>;
    geometry: { type: 'LineString'; coordinates: number[][] };
  }> = [];

  for (let lon = -150; lon <= 180; lon += 30) {
    const coords: number[][] = [];
    for (let lat = -80; lat <= 80; lat += 10) {
      coords.push([lon, lat]);
    }
    features.push({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: coords },
    });
  }
  for (let lat = -60; lat <= 60; lat += 30) {
    const coords: number[][] = [];
    for (let lon = -180; lon <= 180; lon += 10) {
      coords.push([lon, lat]);
    }
    features.push({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: coords },
    });
  }

  return { type: 'FeatureCollection' as const, features };
}

function detectWebGLSupport(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

const LAYER_OPTIONS: readonly { id: GeoMapLayerMode; label: string }[] = [
  { id: 'prices', label: 'Property Prices' },
  { id: 'stamp_duty', label: 'Stamp Duty' },
  { id: 'gst', label: 'GST Rules' },
];

export function InteractiveGlobe({
  level,
  selectedCountryCode,
  selectedStateId,
  selectedStateName,
  selectedDistrictId,
  selectedCityId,
  selectedStateBbox,
  selectedDistrictBbox,
  countriesGeoJson,
  statesGeoJson,
  districtsGeoJson,
  isLoadingCountries,
  isLoadingStates,
  isLoadingDistricts,
  mapLayerMode,
  onChangeMapLayerMode,
  displayCurrency,
  cameraNonce,
  onSelectCountry,
  onSelectState,
  onSelectDistrict,
  onSelectCity,
  onResetGlobe,
  indiaStateDirectory,
  districtDirectory,
  activeCityMarkers,
}: InteractiveGlobeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const maplibreModuleRef = useRef<typeof import('maplibre-gl') | null>(null);
  const markersRef = useRef<import('maplibre-gl').Marker[]>([]);
  const mapLoadedRef = useRef(false);

  const [hoveredFeature, setHoveredFeature] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [webglSupported, setWebglSupported] = useState<boolean>(false);
  const [mapReady, setMapReady] = useState<boolean>(false);
  const [stateSearch, setStateSearch] = useState<string>('');

  const onSelectCountryRef = useRef(onSelectCountry);
  const onSelectStateRef = useRef(onSelectState);
  const onSelectDistrictRef = useRef(onSelectDistrict);
  const onSelectCityRef = useRef(onSelectCity);
  onSelectCountryRef.current = onSelectCountry;
  onSelectStateRef.current = onSelectState;
  onSelectDistrictRef.current = onSelectDistrict;
  onSelectCityRef.current = onSelectCity;

  useEffect(() => {
    const ok = detectWebGLSupport();
    setWebglSupported(ok);
    if (!ok) {
      setViewMode('list');
    }
  }, []);

  // Initialize MapLibre GL JS 3D Globe lazily once countriesGeoJson & WebGL container are ready
  useEffect(() => {
    if (!webglSupported || viewMode !== 'map' || !containerRef.current || !countriesGeoJson) {
      return;
    }

    let cancelled = false;

    (async () => {
      const [{ default: workerUrl }, maplibregl] = await Promise.all([
        import('maplibre-gl/dist/maplibre-gl-worker.mjs?url'),
        import('maplibre-gl'),
        import('maplibre-gl/dist/maplibre-gl.css'),
      ]);
      if (cancelled || !containerRef.current) return;

      maplibreModuleRef.current = maplibregl;
      maplibregl.setWorkerUrl(workerUrl);

      const map = new maplibregl.Map({
        container: containerRef.current,
        center: [79.0, 22.4],
        zoom: 3.75,
        minZoom: 1.1,
        maxZoom: 10.5,
        pitch: 0,
        bearing: 0,
        attributionControl: false,
        style: {
          version: 8,
          projection: { type: 'globe' },
          sky: {
            'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.85, 5, 0.15],
            'sky-color': '#dfe8f6',
            'horizon-color': '#f1f5fb',
            'sky-horizon-blend': 0.7,
          },
          sources: {
            graticule: {
              type: 'geojson',
              data: buildGraticuleGeoJson() as GeoJSON.GeoJSON,
            },
            'world-countries': {
              type: 'geojson',
              data: countriesGeoJson as unknown as GeoJSON.GeoJSON,
            },
            'india-states': {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] },
            },
            'state-districts': {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] },
            },
          },
          layers: [
            {
              id: 'ocean-bg',
              type: 'background',
              paint: {
                'background-color': '#e8eff9',
              },
            },
            {
              id: 'graticule-lines',
              type: 'line',
              source: 'graticule',
              paint: {
                'line-color': '#cbd5e1',
                'line-width': 0.65,
                'line-opacity': 0.55,
              },
            },
            {
              id: 'countries-fill',
              type: 'fill',
              source: 'world-countries',
              paint: {
                'fill-color': [
                  'case',
                  ['==', ['get', 'dataAvailable'], true],
                  '#c7d2fe',
                  '#f1f5f9',
                ],
                'fill-opacity': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  0.92,
                  0.82,
                ],
              },
            },
            {
              id: 'countries-outline',
              type: 'line',
              source: 'world-countries',
              paint: {
                'line-color': [
                  'case',
                  ['==', ['get', 'dataAvailable'], true],
                  '#4f5ce3',
                  '#94a3b8',
                ],
                'line-width': [
                  'case',
                  ['==', ['get', 'dataAvailable'], true],
                  1.4,
                  0.7,
                ],
              },
            },
            {
              id: 'india-states-fill',
              type: 'fill',
              source: 'india-states',
              layout: { visibility: 'none' },
              paint: {
                'fill-color': '#c7d2fe',
                'fill-opacity': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  0.92,
                  0.78,
                ],
              },
            },
            {
              id: 'india-states-outline',
              type: 'line',
              source: 'india-states',
              layout: { visibility: 'none' },
              paint: {
                'line-color': '#334155',
                'line-width': 0.9,
                'line-opacity': 0.8,
              },
            },
            {
              id: 'india-states-selected-outline',
              type: 'line',
              source: 'india-states',
              layout: { visibility: 'none' },
              filter: ['==', ['get', 'id'], ''],
              paint: {
                'line-color': '#1f242b',
                'line-width': 2.2,
              },
            },
            {
              id: 'districts-fill',
              type: 'fill',
              source: 'state-districts',
              layout: { visibility: 'none' },
              paint: {
                'fill-color': '#c7d2fe',
                'fill-opacity': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  0.94,
                  0.82,
                ],
              },
            },
            {
              id: 'districts-outline',
              type: 'line',
              source: 'state-districts',
              layout: { visibility: 'none' },
              paint: {
                'line-color': '#1e293b',
                'line-width': 1.0,
                'line-opacity': 0.75,
              },
            },
            {
              id: 'districts-selected-outline',
              type: 'line',
              source: 'state-districts',
              layout: { visibility: 'none' },
              filter: ['==', ['get', 'id'], ''],
              paint: {
                'line-color': '#1f242b',
                'line-width': 2.8,
              },
            },
          ],
        },
      });

      map.dragRotate.enable();
      map.touchZoomRotate.enableRotation();

      let hoveredCountryId: string | number | null = null;
      let hoveredStateId: string | number | null = null;
      let hoveredDistrictId: string | number | null = null;

      map.on('load', () => {
        if (cancelled) return;
        mapLoadedRef.current = true;
        setMapReady(true);
      });

      map.on('error', (ev: import('maplibre-gl').ErrorEvent) => {
        const msg = ev?.error?.message ?? '';
        if (/webgl|context/i.test(msg)) {
          setWebglSupported(false);
          setViewMode('list');
        }
      });

      // Country Hover & Click
      map.on('mousemove', 'countries-fill', (e: import('maplibre-gl').MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat) return;
        map.getCanvas().style.cursor = 'pointer';
        if (hoveredCountryId !== null && hoveredCountryId !== feat.id) {
          map.setFeatureState({ source: 'world-countries', id: hoveredCountryId }, { hover: false });
        }
        if (feat.id !== undefined) {
          hoveredCountryId = feat.id;
          map.setFeatureState({ source: 'world-countries', id: feat.id }, { hover: true });
        }
        const props = feat.properties as { name?: string; dataAvailable?: boolean };
        setHoveredFeature({
          title: props?.name ?? 'Country',
          subtitle: props?.dataAvailable ? 'Click to focus on India states & districts' : 'Boundary only (India focused)',
        });
      });

      map.on('mouseleave', 'countries-fill', () => {
        map.getCanvas().style.cursor = '';
        if (hoveredCountryId !== null) {
          map.setFeatureState({ source: 'world-countries', id: hoveredCountryId }, { hover: false });
        }
        hoveredCountryId = null;
        setHoveredFeature(null);
      });

      map.on('click', 'countries-fill', (e: import('maplibre-gl').MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        const iso2 = feat?.properties?.iso2 as string | undefined;
        if (iso2 === 'IN') {
          onSelectCountryRef.current('IN');
        }
      });

      // State Hover & Click
      map.on('mousemove', 'india-states-fill', (e: import('maplibre-gl').MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat) return;
        map.getCanvas().style.cursor = 'pointer';
        if (hoveredStateId !== null && hoveredStateId !== feat.id) {
          map.setFeatureState({ source: 'india-states', id: hoveredStateId }, { hover: false });
        }
        if (feat.id !== undefined) {
          hoveredStateId = feat.id;
          map.setFeatureState({ source: 'india-states', id: feat.id }, { hover: true });
        }
        const props = feat.properties as {
          name?: string;
          dataAvailable?: boolean;
        };
        setHoveredFeature({
          title: props?.name ?? 'Indian State',
          subtitle: props?.dataAvailable
            ? 'Click to zoom in & load district boundaries'
            : 'Click to view boundary (prices Data not available)',
        });
      });

      map.on('mouseleave', 'india-states-fill', () => {
        map.getCanvas().style.cursor = '';
        if (hoveredStateId !== null) {
          map.setFeatureState({ source: 'india-states', id: hoveredStateId }, { hover: false });
        }
        hoveredStateId = null;
        setHoveredFeature(null);
      });

      map.on('click', 'india-states-fill', (e: import('maplibre-gl').MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        const stId = feat?.properties?.id as string | undefined;
        if (stId) {
          onSelectStateRef.current(stId);
        }
      });

      // District Hover & Click
      map.on('mousemove', 'districts-fill', (e: import('maplibre-gl').MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat) return;
        map.getCanvas().style.cursor = 'pointer';
        if (hoveredDistrictId !== null && hoveredDistrictId !== feat.id) {
          map.setFeatureState({ source: 'state-districts', id: hoveredDistrictId }, { hover: false });
        }
        if (feat.id !== undefined) {
          hoveredDistrictId = feat.id;
          map.setFeatureState({ source: 'state-districts', id: feat.id }, { hover: true });
        }
        const props = feat.properties as {
          name?: string;
          dataAvailable?: boolean;
        };
        setHoveredFeature({
          title: `${props?.name ?? 'District'} District`,
          subtitle: props?.dataAvailable
            ? 'Click to inspect Phase 2 district sample pricing & cities'
            : 'Click to inspect district (pricing Data not available)',
        });
      });

      map.on('mouseleave', 'districts-fill', () => {
        map.getCanvas().style.cursor = '';
        if (hoveredDistrictId !== null) {
          map.setFeatureState({ source: 'state-districts', id: hoveredDistrictId }, { hover: false });
        }
        hoveredDistrictId = null;
        setHoveredFeature(null);
      });

      map.on('click', 'districts-fill', (e: import('maplibre-gl').MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        const distId = feat?.properties?.id as string | undefined;
        if (distId) {
          onSelectDistrictRef.current(distId);
        }
      });

      mapRef.current = map;
    })();

    return () => {
      cancelled = true;
      mapLoadedRef.current = false;
      setMapReady(false);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [webglSupported, viewMode, countriesGeoJson]);

  // Synchronize interactive Markers (Country pins on Globe vs City markers inside India / State)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = maplibreModuleRef.current;
    if (!map || !maplibregl || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (level === 'globe' || selectedCountryCode !== 'IN') {
      markersRef.current = COUNTRY_CATALOG.map((c) => {
        const el = document.createElement('button');
        el.type = 'button';
        el.className = c.phaseSupported
          ? 'px-2 py-0.5 rounded-full bg-[#1f242b] text-white text-[10px] font-bold shadow-sm border border-white/40 cursor-pointer hover:scale-105 transition-transform'
          : 'px-1.5 py-0.5 rounded-full bg-white/85 text-slate-600 text-[9px] font-semibold border border-slate-300/80 cursor-pointer hover:bg-white';
        el.textContent = c.iso2 === 'IN' ? 'India' : c.iso2;
        el.title = `${c.name} (${c.phaseLabel})`;
        el.onclick = () => onSelectCountryRef.current(c.iso2);
        return new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat(c.center)
          .addTo(map);
      });
      return;
    }

    // Inside India: display clickable City Markers with formatted sample pricing
    markersRef.current = activeCityMarkers.map((city) => {
      const el = document.createElement('button');
      el.type = 'button';
      const isSelected = selectedCityId === city.id;
      const priceLabel = formatGeoMonetaryValue(city.averagePricePerSqftInr.value, displayCurrency);
      el.className = isSelected
        ? 'inline-flex items-center gap-1 rounded-full bg-[#4f5ce3] text-white px-2.5 py-0.5 text-[10px] font-bold shadow-md border border-white cursor-pointer'
        : 'inline-flex items-center gap-1 rounded-full bg-white/95 text-[#1f242b] px-2 py-0.5 text-[10px] font-semibold shadow-sm border border-slate-300/90 hover:border-[#4f5ce3] cursor-pointer';
      const shortCityName = city.name.split(' (')[0];
      el.textContent = `${shortCityName} · ${priceLabel}`;
      el.title = `${city.name} (${city.districtName} District, ${city.stateName})`;
      el.onclick = (ev) => {
        ev.stopPropagation();
        onSelectCityRef.current(city);
      };
      return new maplibregl.Marker({ element: el, anchor: 'center' })
        .setLngLat(city.coordinates)
        .addTo(map);
    });
  }, [mapReady, level, selectedCountryCode, selectedCityId, activeCityMarkers, displayCurrency]);

  // Synchronize India states & State districts GeoJSON, visibility, and active choropleth palette
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !mapReady) return;

    const statesSource = map.getSource('india-states') as
      | import('maplibre-gl').GeoJSONSource
      | undefined;
    const districtsSource = map.getSource('state-districts') as
      | import('maplibre-gl').GeoJSONSource
      | undefined;

    const showIndiaStates = selectedCountryCode === 'IN' && Boolean(statesGeoJson);
    if (statesSource && statesGeoJson) {
      statesSource.setData(statesGeoJson as unknown as GeoJSON.GeoJSON);
    }

    const showDistricts =
      selectedCountryCode === 'IN' &&
      Boolean(selectedStateId) &&
      Boolean(districtsGeoJson) &&
      (level === 'state' || level === 'district');

    if (districtsSource) {
      districtsSource.setData(
        showDistricts && districtsGeoJson
          ? (districtsGeoJson as unknown as GeoJSON.GeoJSON)
          : { type: 'FeatureCollection', features: [] }
      );
    }

    const stateVis = showIndiaStates ? 'visible' : 'none';
    if (map.getLayer('india-states-fill')) {
      map.setLayoutProperty('india-states-fill', 'visibility', stateVis);
      map.setLayoutProperty('india-states-outline', 'visibility', stateVis);
      map.setLayoutProperty('india-states-selected-outline', 'visibility', stateVis);
      // When districts inside the selected state are loaded, hide the parent solid state polygon so districts shine through
      map.setFilter(
        'india-states-fill',
        showDistricts && selectedStateId ? ['!=', ['get', 'id'], selectedStateId] : null
      );
    }

    const distVis = showDistricts ? 'visible' : 'none';
    if (map.getLayer('districts-fill')) {
      map.setLayoutProperty('districts-fill', 'visibility', distVis);
      map.setLayoutProperty('districts-outline', 'visibility', distVis);
      map.setLayoutProperty('districts-selected-outline', 'visibility', distVis);
    }

    if (map.getLayer('countries-fill')) {
      map.setFilter(
        'countries-fill',
        showIndiaStates ? ['!=', ['get', 'iso2'], 'IN'] : null
      );
      map.setFilter(
        'countries-outline',
        showIndiaStates ? ['!=', ['get', 'iso2'], 'IN'] : null
      );
      map.setPaintProperty('countries-fill', 'fill-color', [
        'case',
        ['==', ['get', 'iso2'], selectedCountryCode ?? ''],
        '#6366f1',
        ['==', ['get', 'dataAvailable'], true],
        '#c7d2fe',
        '#f1f5f9',
      ]);
    }

    if (map.getLayer('india-states-fill')) {
      if (mapLayerMode === 'prices') {
        map.setPaintProperty('india-states-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedStateId ?? ''],
          '#4338ca',
          ['!=', ['get', 'dataAvailable'], true],
          '#e2e8f0',
          [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'avgPricePerSqft'], 4500],
            4500,
            '#dbeafe',
            7000,
            '#a5b4fc',
            10000,
            '#6366f1',
            14000,
            '#3730a3',
          ],
        ]);
      } else if (mapLayerMode === 'stamp_duty') {
        map.setPaintProperty('india-states-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedStateId ?? ''],
          '#0f766e',
          ['!=', ['get', 'dataAvailable'], true],
          '#e2e8f0',
          [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'stampDutyPercent'], 5],
            4.5,
            '#d1fae5',
            6.0,
            '#6ee7b7',
            7.5,
            '#0d9488',
          ],
        ]);
      } else {
        map.setPaintProperty('india-states-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedStateId ?? ''],
          '#1f242b',
          ['==', ['get', 'dataAvailable'], true],
          '#c7d2fe',
          '#e2e8f0',
        ]);
      }

      map.setFilter('india-states-selected-outline', [
        '==',
        ['get', 'id'],
        selectedStateId ?? '',
      ]);
    }

    if (map.getLayer('districts-fill')) {
      if (mapLayerMode === 'prices') {
        map.setPaintProperty('districts-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedDistrictId ?? ''],
          '#4f5ce3',
          ['!=', ['get', 'dataAvailable'], true],
          '#eef2ff',
          [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'avgPricePerSqft'], 5000],
            4500,
            '#c7d2fe',
            8000,
            '#818cf8',
            12000,
            '#4338ca',
          ],
        ]);
      } else if (mapLayerMode === 'stamp_duty') {
        map.setPaintProperty('districts-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedDistrictId ?? ''],
          '#0f766e',
          '#99f6e4',
        ]);
      } else {
        map.setPaintProperty('districts-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedDistrictId ?? ''],
          '#1f242b',
          '#cbd5e1',
        ]);
      }

      map.setFilter('districts-selected-outline', [
        '==',
        ['get', 'id'],
        selectedDistrictId ?? '',
      ]);
    }
  }, [
    mapReady,
    level,
    selectedCountryCode,
    selectedStateId,
    selectedDistrictId,
    statesGeoJson,
    districtsGeoJson,
    mapLayerMode,
  ]);

  // Smooth camera transitions on Country / State / District drill-down
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !mapReady) return;

    if (level === 'globe' || !selectedCountryCode) {
      map.flyTo({
        center: [62, 20],
        zoom: 1.55,
        pitch: 10,
        bearing: 0,
        duration: 850,
        essential: true,
      });
      return;
    }

    if (level === 'district' && selectedDistrictBbox) {
      const [minX, minY, maxX, maxY] = selectedDistrictBbox;
      map.fitBounds(
        [
          [minX, minY],
          [maxX, maxY],
        ],
        {
          padding: 56,
          maxZoom: 9.2,
          duration: 750,
          essential: true,
        }
      );
      return;
    }

    if (level === 'state' && selectedStateBbox) {
      const [minX, minY, maxX, maxY] = selectedStateBbox;
      map.fitBounds(
        [
          [minX, minY],
          [maxX, maxY],
        ],
        {
          padding: 44,
          maxZoom: 7.4,
          duration: 800,
          essential: true,
        }
      );
      return;
    }

    const country = COUNTRY_CATALOG.find((c) => c.iso2 === selectedCountryCode);
    if (country) {
      map.flyTo({
        center: country.center,
        zoom: country.zoom,
        pitch: 0,
        bearing: 0,
        duration: 850,
        essential: true,
      });
    }
  }, [
    mapReady,
    level,
    selectedCountryCode,
    selectedStateBbox,
    selectedDistrictBbox,
    cameraNonce,
  ]);

  const filteredStates = useMemo(() => {
    const q = stateSearch.trim().toLowerCase();
    if (!q) return indiaStateDirectory;
    return indiaStateDirectory.filter((s) => s.name.toLowerCase().includes(q));
  }, [indiaStateDirectory, stateSearch]);

  return (
    <div className="glass-panel rounded-3xl overflow-hidden flex flex-col">
      {/* Map Toolbar Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/70">
        <div
          role="group"
          aria-label="Map Information Layer"
          className="flex flex-wrap items-center gap-1.5"
        >
          {LAYER_OPTIONS.map((layer) => {
            const active = mapLayerMode === layer.id;
            return (
              <button
                key={layer.id}
                type="button"
                onClick={() => onChangeMapLayerMode(layer.id)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold transition-colors cursor-pointer',
                  active
                    ? 'bg-[var(--brand-charcoal)] text-white shadow-xs'
                    : 'border border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                )}
              >
                {layer.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5">
          {webglSupported && (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'map' ? 'list' : 'map'))}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-3 py-1 text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              {viewMode === 'map' ? (
                <>
                  <List className="h-3.5 w-3.5" />
                  <span>Directory View</span>
                </>
              ) : (
                <>
                  <Globe2 className="h-3.5 w-3.5" />
                  <span>3D Globe</span>
                </>
              )}
            </button>
          )}
        </div>
      </div>

      {/* Interactive 3D MapLibre Globe OR Accessible Directory Fallback */}
      {viewMode === 'map' && webglSupported ? (
        <div className="relative w-full h-[380px] sm:h-[460px] lg:h-[520px] bg-[#e8eff9]">
          <div
            ref={containerRef}
            className="w-full h-full"
            aria-label="Interactive 3D property globe, India states, districts and city markers"
          />

          {(isLoadingCountries || isLoadingStates || isLoadingDistricts) && (
            <div className="pointer-events-none absolute inset-x-4 top-3 flex justify-center">
              <span className="rounded-full bg-[var(--brand-charcoal)]/90 px-3 py-1 text-[11px] font-semibold text-white shadow-sm">
                {isLoadingDistricts
                  ? `Loading districts in ${selectedStateName ?? 'state'}…`
                  : isLoadingStates
                    ? 'Loading India state boundaries…'
                    : 'Loading 3D globe geometry…'}
              </span>
            </div>
          )}

          {hoveredFeature && (
            <div className="pointer-events-none absolute left-3 top-3 max-w-[260px] rounded-2xl border border-white/50 bg-white/92 backdrop-blur-md px-3.5 py-2 shadow-sm">
              <p className="text-xs font-bold text-[#1f242b]">{hoveredFeature.title}</p>
              <p className="text-[11px] text-slate-600">{hoveredFeature.subtitle}</p>
            </div>
          )}

          {/* Legend & Camera Controls */}
          <div className="absolute right-3 bottom-3 flex flex-col gap-1.5">
            <button
              type="button"
              aria-label="Zoom in"
              onClick={() => mapRef.current?.zoomIn({ duration: 250 })}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-white/95 text-[#1f242b] shadow-xs hover:bg-white cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Zoom out"
              onClick={() => mapRef.current?.zoomOut({ duration: 250 })}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-white/95 text-[#1f242b] shadow-xs hover:bg-white cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Reset 3D globe camera"
              onClick={onResetGlobe}
              className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-white/95 text-[#1f242b] shadow-xs hover:bg-white cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="pointer-events-none absolute left-3 bottom-3 rounded-xl bg-white/90 backdrop-blur-xs border border-slate-200/80 px-2.5 py-1 text-[10px] font-medium text-slate-600">
            Click Indian state, district, or city badge · Drag to pan or rotate globe
          </div>
        </div>
      ) : (
        <div className="p-4 sm:p-5 space-y-4 bg-[var(--surface-elevated)]/60">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                Accessible Geographic Explorer
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {webglSupported
                  ? 'Directory mode active — select country, state, district, or city below.'
                  : 'WebGL unavailable — full geographic directory & sample tax explorer active.'}
              </p>
            </div>
            <input
              type="search"
              value={stateSearch}
              onChange={(e) => setStateSearch(e.target.value)}
              placeholder="Filter Indian states..."
              aria-label="Filter Indian states"
              className="h-9 rounded-xl border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {COUNTRY_CATALOG.map((c) => (
              <button
                key={c.iso2}
                type="button"
                onClick={() => onSelectCountry(c.iso2)}
                className={cn(
                  'rounded-xl px-3 py-1.5 text-xs font-semibold border transition-colors cursor-pointer',
                  selectedCountryCode === c.iso2
                    ? 'bg-[var(--brand-charcoal)] text-white border-transparent'
                    : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-[var(--text-primary)]'
                )}
              >
                {c.name} · 36 States &amp; 726 Districts
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 max-h-[240px] overflow-y-auto pr-1">
            {filteredStates.map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectState(st.id)}
                className={cn(
                  'text-left rounded-xl p-3 border transition-colors cursor-pointer',
                  selectedStateId === st.id
                    ? 'bg-[var(--brand-primary)]/10 border-[var(--brand-primary)]'
                    : 'bg-[var(--surface-card)]/90 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">{st.name}</span>
                  <span className="text-[10px] font-mono-num text-[var(--text-muted)]">
                    {st.districtCount} dist.
                  </span>
                </div>
                <p className="text-[11px] font-mono-num text-[var(--text-secondary)] mt-1">
                  {st.avgPriceInr !== null
                    ? `${formatGeoMonetaryValue(st.avgPriceInr, displayCurrency)}/sqft · ${st.stampDutyPercent ?? 'N/A'}% SD`
                    : 'Data not available'}
                </p>
              </button>
            ))}
          </div>

          {selectedCountryCode === 'IN' && selectedStateName && (
            <div className="border-t border-[var(--border-subtle)] pt-3">
              <DistrictMap
                stateName={selectedStateName}
                districts={districtDirectory}
                selectedDistrictId={selectedDistrictId}
                onSelectDistrict={onSelectDistrict}
                cities={activeCityMarkers}
                selectedCityId={selectedCityId}
                onSelectCity={onSelectCity}
                displayCurrency={displayCurrency}
                isLoadingDistricts={isLoadingDistricts}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
