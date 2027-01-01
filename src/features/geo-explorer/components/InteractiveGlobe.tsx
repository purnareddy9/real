import { useEffect, useMemo, useRef, useState } from 'react';
import { Building2, Compass, Eye, EyeOff, Globe2, Layers, List, Minus, Pause, Play, Plus, RotateCw, Satellite, X } from 'lucide-react';
import type { CurrencyCode } from '@/types/property';
import { cn } from '@/lib/utils';
import { COUNTRY_CATALOG } from '../data/countries';
import {
  doesPriceMatchFilter,
  formatGeoMonetaryValue,
} from '../services/propertyMetricsService';
import type {
  CityMarkerRecord,
  DistrictDirectoryItem,
  GeoJsonFeatureCollection,
  GeoLevel,
  GeoMapLayerMode,
  InspectedBuildingInfo,
  LocalitySampleBenchmark,
  PriceRangeFilter,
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
  selectedLocalityId: string | null;
  selectedLocality: LocalitySampleBenchmark | null;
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
  priceFilter: PriceRangeFilter;
  isAutoRotating: boolean;
  onToggleAutoRotate: (next: boolean) => void;
  basemapMode: 'satellite' | 'clean';
  onChangeBasemapMode: (mode: 'satellite' | 'clean') => void;
  displayCurrency: CurrencyCode;
  cameraNonce: number;
  onSelectCountry: (iso2: string) => void;
  onSelectState: (stateId: string) => void;
  onSelectDistrict: (districtId: string) => void;
  onSelectCity: (city: CityMarkerRecord) => void;
  onSelectLocality: (locality: LocalitySampleBenchmark) => void;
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
  activeLocalities: readonly LocalitySampleBenchmark[];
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

const STAR_POSITIONS: readonly { top: string; left: string; size: number; opacity: number }[] = [
  { top: '8%', left: '12%', size: 2, opacity: 0.7 },
  { top: '14%', left: '34%', size: 1.5, opacity: 0.5 },
  { top: '22%', left: '62%', size: 2, opacity: 0.65 },
  { top: '11%', left: '84%', size: 2.5, opacity: 0.8 },
  { top: '31%', left: '18%', size: 1.5, opacity: 0.45 },
  { top: '44%', left: '8%', size: 2, opacity: 0.6 },
  { top: '52%', left: '91%', size: 1.5, opacity: 0.55 },
  { top: '68%', left: '14%', size: 2, opacity: 0.7 },
  { top: '76%', left: '86%', size: 2, opacity: 0.65 },
  { top: '84%', left: '26%', size: 1.5, opacity: 0.5 },
  { top: '89%', left: '72%', size: 2, opacity: 0.6 },
  { top: '28%', left: '93%', size: 2, opacity: 0.75 },
];

export function InteractiveGlobe({
  level,
  selectedCountryCode,
  selectedStateId,
  selectedStateName,
  selectedDistrictId,
  selectedCityId,
  selectedLocalityId,
  selectedLocality,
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
  priceFilter,
  isAutoRotating,
  onToggleAutoRotate,
  basemapMode,
  onChangeBasemapMode,
  displayCurrency,
  cameraNonce,
  onSelectCountry,
  onSelectState,
  onSelectDistrict,
  onSelectCity,
  onSelectLocality,
  onResetGlobe,
  indiaStateDirectory,
  districtDirectory,
  activeCityMarkers,
  activeLocalities,
}: InteractiveGlobeProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import('maplibre-gl').Map | null>(null);
  const maplibreModuleRef = useRef<typeof import('maplibre-gl') | null>(null);
  const markersRef = useRef<import('maplibre-gl').Marker[]>([]);
  const mapLoadedRef = useRef(false);
  const userInteractingRef = useRef(false);

  const [hoveredFeature, setHoveredFeature] = useState<{
    title: string;
    subtitle: string;
  } | null>(null);
  const [viewMode, setViewMode] = useState<'map' | 'list'>('map');
  const [webglSupported, setWebglSupported] = useState<boolean>(false);
  const [mapReady, setMapReady] = useState<boolean>(false);
  const [stateSearch, setStateSearch] = useState<string>('');
  const [showLabels, setShowLabels] = useState<boolean>(true);
  const [inspectedBuilding, setInspectedBuilding] = useState<InspectedBuildingInfo | null>(null);

  const onSelectCountryRef = useRef(onSelectCountry);
  const onSelectStateRef = useRef(onSelectState);
  const onSelectDistrictRef = useRef(onSelectDistrict);
  const onSelectCityRef = useRef(onSelectCity);
  const onSelectLocalityRef = useRef(onSelectLocality);
  const onToggleAutoRotateRef = useRef(onToggleAutoRotate);
  onSelectCountryRef.current = onSelectCountry;
  onSelectStateRef.current = onSelectState;
  onSelectDistrictRef.current = onSelectDistrict;
  onSelectCityRef.current = onSelectCity;
  onSelectLocalityRef.current = onSelectLocality;
  onToggleAutoRotateRef.current = onToggleAutoRotate;

  useEffect(() => {
    const ok = detectWebGLSupport();
    setWebglSupported(ok);
    if (!ok) {
      setViewMode('list');
    }
  }, []);

  // Initialize MapLibre GL JS 3D Space Globe with Real Satellite Imagery + Atmosphere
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
        center: [79.0, 21.5],
        zoom: 1.75,
        minZoom: 1.1,
        maxZoom: 18.5,
        maxPitch: 70,
        pitch: 18,
        bearing: -6,
        attributionControl: false,
        style: {
          version: 8,
          projection: { type: 'globe' },
          glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
          light: {
            anchor: 'viewport',
            color: '#fff5e0',
            intensity: 0.55,
            position: [1.5, 45, 55],
          },
          sky: {
            'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 0, 0.95, 5, 0.65, 9, 0.1],
            'sky-color': '#1d4ed8',
            'horizon-color': '#93c5fd',
            'fog-color': '#0b192c',
            'fog-ground-blend': 0.35,
            'horizon-fog-blend': 0.3,
            'sky-horizon-blend': 0.45,
          },
          sources: {
            'esri-satellite': {
              type: 'raster',
              tiles: [
                'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
              ],
              tileSize: 256,
              maxzoom: 18,
              attribution: 'Esri World Imagery',
            },
            openfreemap: {
              type: 'vector',
              url: 'https://tiles.openfreemap.org/planet',
            },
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
            'locality-zones': {
              type: 'geojson',
              data: { type: 'FeatureCollection', features: [] },
            },
          },
          layers: [
            {
              id: 'ocean-bg',
              type: 'background',
              paint: {
                'background-color': '#0a1930',
                'background-opacity': 0,
              },
            },
            {
              id: 'satellite-imagery',
              type: 'raster',
              source: 'esri-satellite',
              paint: {
                'raster-opacity': 0.96,
                'raster-saturation': 0.12,
                'raster-contrast': 0.08,
              },
            },
            {
              id: 'graticule-lines',
              type: 'line',
              source: 'graticule',
              paint: {
                'line-color': '#93c5fd',
                'line-width': 0.5,
                'line-opacity': 0.22,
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
                  '#4f5ce3',
                  '#1e293b',
                ],
                'fill-opacity': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  0.25,
                  0.06,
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
                  '#93c5fd',
                  '#64748b',
                ],
                'line-width': [
                  'case',
                  ['==', ['get', 'dataAvailable'], true],
                  1.5,
                  0.55,
                ],
                'line-opacity': 0.65,
              },
            },
            {
              id: 'india-states-fill',
              type: 'fill',
              source: 'india-states',
              layout: { visibility: 'none' },
              paint: {
                'fill-color': '#6366f1',
                'fill-opacity': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  0.45,
                  0.22,
                ],
              },
            },
            {
              id: 'india-states-outline',
              type: 'line',
              source: 'india-states',
              layout: { visibility: 'none' },
              paint: {
                'line-color': '#f8fafc',
                'line-width': 1.15,
                'line-opacity': 0.85,
              },
            },
            {
              id: 'india-states-selected-outline',
              type: 'line',
              source: 'india-states',
              layout: { visibility: 'none' },
              filter: ['==', ['get', 'id'], ''],
              paint: {
                'line-color': '#fde047',
                'line-width': 2.5,
              },
            },
            {
              id: 'districts-fill',
              type: 'fill',
              source: 'state-districts',
              layout: { visibility: 'none' },
              paint: {
                'fill-color': '#6366f1',
                'fill-opacity': [
                  'case',
                  ['boolean', ['feature-state', 'hover'], false],
                  0.48,
                  0.2,
                ],
              },
            },
            {
              id: 'districts-outline',
              type: 'line',
              source: 'state-districts',
              layout: { visibility: 'none' },
              paint: {
                'line-color': '#e2e8f0',
                'line-width': 1.0,
                'line-opacity': 0.85,
              },
            },
            {
              id: 'districts-selected-outline',
              type: 'line',
              source: 'state-districts',
              layout: { visibility: 'none' },
              filter: ['==', ['get', 'id'], ''],
              paint: {
                'line-color': '#fde047',
                'line-width': 2.8,
              },
            },
            {
              id: 'locality-zones-halo',
              type: 'circle',
              source: 'locality-zones',
              paint: {
                'circle-radius': ['interpolate', ['linear'], ['zoom'], 6, 12, 11, 24, 15, 36],
                'circle-color': ['case', ['==', ['get', 'matched'], true], '#10b981', '#64748b'],
                'circle-opacity': ['case', ['==', ['get', 'matched'], true], 0.34, 0.14],
                'circle-stroke-width': ['case', ['==', ['get', 'matched'], true], 2.2, 1],
                'circle-stroke-color': ['case', ['==', ['get', 'matched'], true], '#34d399', '#cbd5e1'],
              },
            },
            {
              id: 'buildings-3d',
              type: 'fill-extrusion',
              source: 'openfreemap',
              'source-layer': 'building',
              minzoom: 14,
              filter: ['!=', ['get', 'hide_3d'], true],
              paint: {
                'fill-extrusion-color': [
                  'interpolate',
                  ['linear'],
                  ['coalesce', ['get', 'render_height'], 10],
                  0,
                  '#e2e8f0',
                  30,
                  '#cbd5e1',
                  80,
                  '#a5b4fc',
                ],
                'fill-extrusion-height': ['coalesce', ['get', 'render_height'], ['get', 'height'], 8],
                'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0],
                'fill-extrusion-opacity': 0.85,
              },
            },
            {
              id: 'labels-streets',
              type: 'symbol',
              source: 'openfreemap',
              'source-layer': 'transportation_name',
              minzoom: 12,
              layout: {
                'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
                'text-font': ['Noto Sans Regular'],
                'text-size': 11,
                'symbol-placement': 'line',
              },
              paint: {
                'text-color': '#ffffff',
                'text-halo-color': '#0f172a',
                'text-halo-width': 1.4,
              },
            },
            {
              id: 'labels-places',
              type: 'symbol',
              source: 'openfreemap',
              'source-layer': 'place',
              minzoom: 8,
              layout: {
                'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
                'text-font': ['Noto Sans Regular'],
                'text-size': ['interpolate', ['linear'], ['zoom'], 8, 11, 14, 14],
              },
              paint: {
                'text-color': '#f8fafc',
                'text-halo-color': '#0f172a',
                'text-halo-width': 1.6,
              },
            },
            {
              id: 'labels-pois',
              type: 'symbol',
              source: 'openfreemap',
              'source-layer': 'poi',
              minzoom: 14,
              layout: {
                'text-field': ['coalesce', ['get', 'name:en'], ['get', 'name']],
                'text-font': ['Noto Sans Regular'],
                'text-size': 10.5,
              },
              paint: {
                'text-color': '#fef08a',
                'text-halo-color': '#0f172a',
                'text-halo-width': 1.4,
              },
            },
          ],
        },
      });

      map.dragRotate.enable();
      map.touchZoomRotate.enableRotation();

      // Pause gentle planetary rotation immediately when the user interacts with the globe
      const stopRotationOnInteract = () => {
        userInteractingRef.current = true;
        onToggleAutoRotateRef.current(false);
      };
      map.on('mousedown', stopRotationOnInteract);
      map.on('touchstart', stopRotationOnInteract);
      map.on('wheel', stopRotationOnInteract);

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
        // Ignore individual remote tile fetch issues so offline/sandboxed mode degrades cleanly to vector landmasses
        if (/webgl|context/i.test(msg)) {
          setWebglSupported(false);
          setViewMode('list');
        }
      });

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
          subtitle: props?.dataAvailable
            ? 'Click to inspect India states & districts'
            : 'Earth boundary (Geo Explorer currently focuses on India)',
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
            : 'Click to inspect boundary (tax/price schedules pending)',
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
            ? 'Click to view district market pricing & localities'
            : 'Click to inspect district boundaries & state tax rules',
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
        // Defer to clicked 3D building first when deeply zoomed into street level
        const bldFeatures = map.getZoom() >= 14 && map.getLayer('buildings-3d')
          ? map.queryRenderedFeatures(e.point, { layers: ['buildings-3d'] })
          : [];
        if (bldFeatures.length > 0) {
          return;
        }
        const feat = e.features?.[0];
        const distId = feat?.properties?.id as string | undefined;
        if (distId) {
          onSelectDistrictRef.current(distId);
        }
      });

      // 3D Building Hover & Click Inspection at zoom >= 14
      map.on('mousemove', 'buildings-3d', (e: import('maplibre-gl').MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat) return;
        map.getCanvas().style.cursor = 'pointer';
        const props = feat.properties as {
          name?: string;
          render_height?: number;
          building?: string;
        };
        const h = typeof props?.render_height === 'number' ? Math.round(props.render_height) : null;
        setHoveredFeature({
          title: props?.name || 'Mapped 3D Structure',
          subtitle: h
            ? `Est. height ~${h}m · Click to check data availability`
            : 'Click to inspect structure details',
        });
      });

      map.on('mouseleave', 'buildings-3d', () => {
        map.getCanvas().style.cursor = '';
        setHoveredFeature(null);
      });

      map.on('click', 'buildings-3d', (e: import('maplibre-gl').MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat) return;
        const props = feat.properties as {
          name?: string;
          render_height?: number;
          building?: string;
        };
        const heightMeters =
          typeof props?.render_height === 'number' && Number.isFinite(props.render_height)
            ? Math.round(props.render_height)
            : null;
        const estimatedFloors = heightMeters !== null ? Math.max(1, Math.round(heightMeters / 3.3)) : null;
        setInspectedBuilding({
          name: props?.name ?? null,
          heightMeters,
          estimatedFloors,
          buildingClass: props?.building ?? null,
          coordinates: [e.lngLat.lng, e.lngLat.lat],
        });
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

  // Real-world planetary auto-rotation animation when idle on orbital Globe view
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapReady || !isAutoRotating || viewMode !== 'map') {
      return;
    }

    userInteractingRef.current = false;
    let frameId = 0;
    let lastTime = performance.now();
    // Subtle realistic planetary West-to-East spin (~4.2 degrees per second)
    const degreesPerSecond = 4.2;

    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      if (!userInteractingRef.current && mapRef.current) {
        const center = mapRef.current.getCenter();
        const zoom = mapRef.current.getZoom();
        if (zoom < 4.5) {
          const nextLng = center.lng - degreesPerSecond * dt;
          mapRef.current.setCenter([nextLng < -180 ? nextLng + 360 : nextLng, center.lat]);
        }
      }
      frameId = window.requestAnimationFrame(tick);
    };

    frameId = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(frameId);
    };
  }, [mapReady, isAutoRotating, viewMode]);

  // Synchronize interactive Markers (India City markers)
  useEffect(() => {
    const map = mapRef.current;
    const maplibregl = maplibreModuleRef.current;
    if (!map || !maplibregl || !mapReady) return;

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    if (level === 'globe') {
      // Single clean orbital anchor pin for India
      const indiaMeta = COUNTRY_CATALOG[0];
      const el = document.createElement('button');
      el.type = 'button';
      el.className =
        'px-2.5 py-0.5 rounded-full bg-[#1f242b]/90 text-white text-[10px] font-bold shadow-md border border-sky-300/70 cursor-pointer hover:scale-105 transition-transform';
      el.textContent = 'India · 36 States';
      el.onclick = () => onSelectCountryRef.current('IN');
      markersRef.current = [
        new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat(indiaMeta.center)
          .addTo(map),
      ];
      return;
    }

    if (activeLocalities.length > 0) {
      markersRef.current = activeLocalities.map((loc) => {
        const el = document.createElement('button');
        el.type = 'button';
        const isSelected = selectedLocalityId === loc.id;
        const isMatched = doesPriceMatchFilter(loc.avgPerSqftInr, priceFilter);
        const priceLabel = formatGeoMonetaryValue(loc.avgPerSqftInr, displayCurrency);

        el.className = isMatched
          ? 'inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[10px] font-bold shadow-md border border-emerald-200 cursor-pointer hover:scale-105 transition-transform'
          : isSelected
            ? 'inline-flex items-center gap-1 rounded-full bg-[#4f5ce3] text-white px-2.5 py-0.5 text-[10px] font-bold shadow-md border border-white cursor-pointer'
            : priceFilter.enabled
              ? 'inline-flex items-center gap-1 rounded-full bg-white/80 text-slate-500 px-2 py-0.5 text-[10px] font-medium border border-slate-300/70 cursor-pointer'
              : 'inline-flex items-center gap-1 rounded-full bg-white/95 text-[#1f242b] px-2 py-0.5 text-[10px] font-semibold shadow-sm border border-slate-300/90 hover:border-[#4f5ce3] cursor-pointer';

        el.textContent = `${loc.name.split(' / ')[0]} · ${priceLabel}`;
        el.title = `${loc.name} (${loc.districtName}) — ${loc.corridorNote} [Sample Market Estimate]`;
        el.onclick = (ev) => {
          ev.stopPropagation();
          onSelectLocalityRef.current(loc);
        };
        return new maplibregl.Marker({ element: el, anchor: 'center' })
          .setLngLat(loc.coordinates)
          .addTo(map);
      });
      return;
    }

    markersRef.current = activeCityMarkers.map((city) => {
      const el = document.createElement('button');
      el.type = 'button';
      const isSelected = selectedCityId === city.id;
      const isMatched = doesPriceMatchFilter(city.averagePricePerSqftInr.value, priceFilter);
      const priceLabel = formatGeoMonetaryValue(city.averagePricePerSqftInr.value, displayCurrency);
      el.className = isMatched
        ? 'inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-2.5 py-0.5 text-[10px] font-bold shadow-md border border-emerald-200 cursor-pointer'
        : isSelected
          ? 'inline-flex items-center gap-1 rounded-full bg-[#4f5ce3] text-white px-2.5 py-0.5 text-[10px] font-bold shadow-md border border-white cursor-pointer'
          : priceFilter.enabled
            ? 'inline-flex items-center gap-1 rounded-full bg-white/80 text-slate-500 px-2 py-0.5 text-[10px] font-medium border border-slate-300/70 cursor-pointer'
            : 'inline-flex items-center gap-1 rounded-full bg-white/95 text-[#1f242b] px-2 py-0.5 text-[10px] font-semibold shadow-sm border border-slate-300/90 hover:border-[#4f5ce3] cursor-pointer';
      const shortCityName = city.name.split(' (')[0];
      el.textContent = `${shortCityName} · ${priceLabel}`;
      el.title = `${city.name} (${city.districtName} District, ${city.stateName})`;
      el.onclick = (ev) => {
        ev.stopPropagation();
        onSelectCityRef.current(city);
      };
      const markerAnchor: import('maplibre-gl').PositionAnchor =
        city.id === 'city-blr' || city.id === 'city-mum'
          ? 'right'
          : city.id === 'city-chn' || city.id === 'city-pun'
            ? 'left'
            : city.id === 'city-del'
              ? 'bottom'
              : city.id === 'city-ggn'
                ? 'top'
                : 'center';
      return new maplibregl.Marker({ element: el, anchor: markerAnchor })
        .setLngLat(city.coordinates)
        .addTo(map);
    });
  }, [
    mapReady,
    level,
    selectedCityId,
    selectedLocalityId,
    activeCityMarkers,
    activeLocalities,
    priceFilter,
    displayCurrency,
  ]);

  // Synchronize Satellite vs Clean Vector Basemap, India states, and District choropleth overlays
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !mapReady) return;

    const isSat = basemapMode === 'satellite';
    if (map.getLayer('satellite-imagery')) {
      map.setLayoutProperty('satellite-imagery', 'visibility', isSat ? 'visible' : 'none');
    }
    if (map.getLayer('ocean-bg')) {
      map.setPaintProperty('ocean-bg', 'background-color', isSat ? '#081529' : '#e8eff9');
      map.setPaintProperty('ocean-bg', 'background-opacity', isSat ? 0 : 1);
    }
    if (map.getLayer('countries-fill')) {
      map.setPaintProperty('countries-fill', 'fill-opacity', isSat ? 0.08 : 0.78);
    }

    const statesSource = map.getSource('india-states') as
      | import('maplibre-gl').GeoJSONSource
      | undefined;
    const districtsSource = map.getSource('state-districts') as
      | import('maplibre-gl').GeoJSONSource
      | undefined;
    const localitySource = map.getSource('locality-zones') as
      | import('maplibre-gl').GeoJSONSource
      | undefined;

    if (localitySource) {
      localitySource.setData({
        type: 'FeatureCollection',
        features: activeLocalities.map((loc) => ({
          type: 'Feature',
          properties: {
            id: loc.id,
            name: loc.name,
            matched: doesPriceMatchFilter(loc.avgPerSqftInr, priceFilter),
          },
          geometry: {
            type: 'Point',
            coordinates: loc.coordinates,
          },
        })),
      });
    }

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
      map.setFilter(
        'india-states-fill',
        showDistricts && selectedStateId ? ['!=', ['get', 'id'], selectedStateId] : null
      );
      map.setPaintProperty(
        'india-states-fill',
        'fill-opacity',
        isSat
          ? ['case', ['boolean', ['feature-state', 'hover'], false], 0.45, 0.22]
          : ['case', ['boolean', ['feature-state', 'hover'], false], 0.92, 0.78]
      );
      map.setPaintProperty(
        'india-states-outline',
        'line-color',
        isSat ? '#f8fafc' : '#334155'
      );
    }

    const distVis = showDistricts ? 'visible' : 'none';
    if (map.getLayer('districts-fill')) {
      map.setLayoutProperty('districts-fill', 'visibility', distVis);
      map.setLayoutProperty('districts-outline', 'visibility', distVis);
      map.setLayoutProperty('districts-selected-outline', 'visibility', distVis);
      map.setPaintProperty(
        'districts-fill',
        'fill-opacity',
        isSat
          ? ['interpolate', ['linear'], ['zoom'], 6, 0.2, 13, 0.08, 15, 0.02]
          : ['case', ['boolean', ['feature-state', 'hover'], false], 0.94, 0.82]
      );
      map.setPaintProperty(
        'districts-outline',
        'line-color',
        isSat ? '#f1f5f9' : '#1e293b'
      );
    }

    const labelVis = showLabels ? 'visible' : 'none';
    for (const lid of ['labels-streets', 'labels-places', 'labels-pois']) {
      if (map.getLayer(lid)) {
        map.setLayoutProperty(lid, 'visibility', labelVis);
      }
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
    }

    if (map.getLayer('india-states-fill')) {
      if (priceFilter.enabled && mapLayerMode === 'prices') {
        map.setPaintProperty('india-states-fill', 'fill-color', [
          'case',
          [
            'all',
            ['==', ['get', 'dataAvailable'], true],
            ['>=', ['coalesce', ['get', 'avgPricePerSqft'], -1], priceFilter.minInrPerSqft],
            ['<=', ['coalesce', ['get', 'avgPricePerSqft'], -1], priceFilter.maxInrPerSqft],
          ],
          '#10b981',
          ['==', ['get', 'id'], selectedStateId ?? ''],
          '#4338ca',
          isSat ? '#64748b' : '#e2e8f0',
        ]);
      } else if (mapLayerMode === 'prices') {
        map.setPaintProperty('india-states-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedStateId ?? ''],
          '#4338ca',
          ['!=', ['get', 'dataAvailable'], true],
          isSat ? '#94a3b8' : '#e2e8f0',
          [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'avgPricePerSqft'], 4500],
            4500,
            '#60a5fa',
            7000,
            '#818cf8',
            10000,
            '#4f46e5',
            14000,
            '#312e81',
          ],
        ]);
      } else if (mapLayerMode === 'stamp_duty') {
        map.setPaintProperty('india-states-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedStateId ?? ''],
          '#0f766e',
          ['!=', ['get', 'dataAvailable'], true],
          isSat ? '#94a3b8' : '#e2e8f0',
          [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'stampDutyPercent'], 5],
            4.5,
            '#6ee7b7',
            6.5,
            '#14b8a6',
            8.5,
            '#0f766e',
          ],
        ]);
      } else {
        map.setPaintProperty('india-states-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedStateId ?? ''],
          '#1f242b',
          ['==', ['get', 'dataAvailable'], true],
          '#818cf8',
          '#94a3b8',
        ]);
      }

      map.setFilter('india-states-selected-outline', [
        '==',
        ['get', 'id'],
        selectedStateId ?? '',
      ]);
    }

    if (map.getLayer('districts-fill')) {
      if (priceFilter.enabled && mapLayerMode === 'prices') {
        map.setPaintProperty('districts-fill', 'fill-color', [
          'case',
          [
            'all',
            ['==', ['get', 'dataAvailable'], true],
            ['>=', ['coalesce', ['get', 'avgPricePerSqft'], -1], priceFilter.minInrPerSqft],
            ['<=', ['coalesce', ['get', 'avgPricePerSqft'], -1], priceFilter.maxInrPerSqft],
          ],
          '#10b981',
          ['==', ['get', 'id'], selectedDistrictId ?? ''],
          '#facc15',
          isSat ? '#64748b' : '#eef2ff',
        ]);
      } else if (mapLayerMode === 'prices') {
        map.setPaintProperty('districts-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedDistrictId ?? ''],
          '#facc15',
          ['!=', ['get', 'dataAvailable'], true],
          isSat ? '#cbd5e1' : '#eef2ff',
          [
            'interpolate',
            ['linear'],
            ['coalesce', ['get', 'avgPricePerSqft'], 5000],
            4500,
            '#93c5fd',
            8000,
            '#6366f1',
            12000,
            '#3730a3',
          ],
        ]);
      } else if (mapLayerMode === 'stamp_duty') {
        map.setPaintProperty('districts-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedDistrictId ?? ''],
          '#facc15',
          '#2dd4bf',
        ]);
      } else {
        map.setPaintProperty('districts-fill', 'fill-color', [
          'case',
          ['==', ['get', 'id'], selectedDistrictId ?? ''],
          '#facc15',
          '#818cf8',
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
    basemapMode,
    showLabels,
    level,
    selectedCountryCode,
    selectedStateId,
    selectedDistrictId,
    statesGeoJson,
    districtsGeoJson,
    activeLocalities,
    priceFilter,
    mapLayerMode,
  ]);

  // Smooth camera transitions on Space Orbit -> Country -> State -> District
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !mapLoadedRef.current || !mapReady || cameraNonce === 0) return;

    if (level === 'globe') {
      map.flyTo({
        center: [79.0, 21.5],
        zoom: 1.75,
        pitch: 18,
        bearing: -6,
        duration: 900,
        essential: true,
      });
      return;
    }

    if (selectedLocality) {
      map.flyTo({
        center: selectedLocality.coordinates,
        zoom: 13.8,
        pitch: 44,
        bearing: -15,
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
          maxZoom: 10.5,
          pitch: 28,
          duration: 850,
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
          maxZoom: 7.8,
          pitch: 22,
          duration: 850,
          essential: true,
        }
      );
      return;
    }

    const india = COUNTRY_CATALOG[0];
    map.flyTo({
      center: india.center,
      zoom: 3.75,
      pitch: 14,
      bearing: 0,
      duration: 900,
      essential: true,
    });
  }, [mapReady, level, selectedLocality, selectedStateBbox, selectedDistrictBbox, cameraNonce]);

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

        <div className="flex flex-wrap items-center gap-1.5">
          {viewMode === 'map' && webglSupported && (
            <>
              <button
                type="button"
                onClick={() => onChangeBasemapMode(basemapMode === 'satellite' ? 'clean' : 'satellite')}
                aria-pressed={basemapMode === 'satellite'}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer',
                  basemapMode === 'satellite'
                    ? 'bg-[#0b192c] text-sky-200 border-sky-400/40'
                    : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                )}
              >
                {basemapMode === 'satellite' ? (
                  <>
                    <Satellite className="h-3.5 w-3.5 text-sky-400" />
                    <span>Space 3D</span>
                  </>
                ) : (
                  <>
                    <Layers className="h-3.5 w-3.5" />
                    <span>Clean Map</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = !isAutoRotating;
                  onToggleAutoRotate(next);
                  if (next && mapRef.current && mapRef.current.getZoom() > 4.2) {
                    mapRef.current.flyTo({
                      center: [79.0, 21.5],
                      zoom: 1.75,
                      pitch: 18,
                      bearing: -6,
                      duration: 750,
                    });
                  }
                }}
                aria-pressed={isAutoRotating}
                className={cn(
                  'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold border transition-colors cursor-pointer',
                  isAutoRotating
                    ? 'bg-emerald-950/90 text-emerald-200 border-emerald-400/40'
                    : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border-subtle)]'
                )}
              >
                {isAutoRotating ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                <span>{isAutoRotating ? 'Orbiting' : 'Rotate Earth'}</span>
              </button>
            </>
          )}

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

      {/* Interactive 3D Space Satellite Globe OR Accessible Directory Fallback */}
      {viewMode === 'map' && webglSupported ? (
        <div
          className={cn(
            'relative w-full h-[400px] sm:h-[480px] lg:h-[540px] overflow-hidden',
            basemapMode === 'satellite' ? 'bg-[#030712]' : 'bg-[#e8eff9]'
          )}
          style={
            basemapMode === 'satellite'
              ? {
                  background:
                    'radial-gradient(circle at 84% 16%, rgba(253, 224, 71, 0.22) 0%, rgba(56, 189, 248, 0.14) 18%, #050b16 52%, #02040a 100%)',
                }
              : undefined
          }
        >
          {/* Outer Space Starfield & Solar Halo when Satellite Space View is active */}
          {basemapMode === 'satellite' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
              {STAR_POSITIONS.map((star, idx) => (
                <span
                  key={idx}
                  className="absolute rounded-full bg-white"
                  style={{
                    top: star.top,
                    left: star.left,
                    width: `${star.size}px`,
                    height: `${star.size}px`,
                    opacity: star.opacity,
                  }}
                />
              ))}
              {/* Distant Sun Glow in Upper-Right Orbital Quadrant */}
              <div
                className="absolute -right-8 -top-8 h-36 w-36 rounded-full"
                style={{
                  background:
                    'radial-gradient(circle, rgba(254, 249, 195, 0.95) 0%, rgba(253, 224, 71, 0.45) 28%, rgba(251, 146, 60, 0.12) 55%, transparent 72%)',
                  filter: 'blur(2px)',
                }}
              />
            </div>
          )}

          <div
            ref={containerRef}
            className="relative z-10 w-full h-full"
            aria-label="Interactive 3D Earth satellite globe focused on India, states and districts"
          />

          {(isLoadingCountries || isLoadingStates || isLoadingDistricts) && (
            <div className="pointer-events-none absolute inset-x-4 top-3 z-20 flex justify-center">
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
            <div className="pointer-events-none absolute left-3 top-3 z-20 max-w-[260px] rounded-2xl border border-white/50 bg-white/92 backdrop-blur-md px-3.5 py-2 shadow-sm">
              <p className="text-xs font-bold text-[#1f242b]">{hoveredFeature.title}</p>
              <p className="text-[11px] text-slate-600">{hoveredFeature.subtitle}</p>
            </div>
          )}

          {/* Top-Center Show Labels Toggle + Quick 3D Street View Trigger */}
          <div className="absolute right-3 top-3 z-20 flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => setShowLabels((s) => !s)}
              aria-pressed={showLabels}
              className="inline-flex items-center gap-1.5 rounded-full bg-white/92 backdrop-blur-md px-3 py-1 text-[11px] font-semibold text-[#1f242b] shadow-sm border border-white/60 hover:bg-white cursor-pointer"
            >
              {showLabels ? <Eye className="h-3.5 w-3.5 text-[#4f5ce3]" /> : <EyeOff className="h-3.5 w-3.5 text-slate-400" />}
              <span>{showLabels ? 'Labels On' : 'Labels Off'}</span>
            </button>

            {(level === 'district' || selectedCityId) && (
              <button
                type="button"
                onClick={() => {
                  onToggleAutoRotate(false);
                  const activeCity = selectedCityId
                    ? activeCityMarkers.find((c) => c.id === selectedCityId)
                    : activeCityMarkers[0];
                  const distCenter = districtDirectory.find((d) => d.id === selectedDistrictId)?.center;
                  const target =
                    selectedLocality?.coordinates ??
                    activeCity?.coordinates ??
                    distCenter ??
                    [78.348, 17.415];
                  mapRef.current?.flyTo({
                    center: target,
                    zoom: 16.2,
                    pitch: 58,
                    bearing: -24,
                    duration: 1000,
                    essential: true,
                  });
                }}
                className="inline-flex items-center gap-1 rounded-full bg-[#4f5ce3] text-white px-3 py-1 text-[11px] font-semibold shadow-sm border border-white/30 hover:bg-[#4338ca] cursor-pointer"
              >
                <Building2 className="h-3.5 w-3.5" />
                <span>3D Street View</span>
              </button>
            )}
          </div>

          {inspectedBuilding && (
            <div className="absolute left-3 bottom-12 z-25 max-w-[290px] rounded-2xl border border-white/60 bg-white/95 backdrop-blur-md p-3.5 shadow-lg space-y-1.5 text-xs">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-bold text-[#1f242b]">
                    {inspectedBuilding.name ?? 'Mapped Building Footprint'}
                  </p>
                  <p className="text-[11px] text-slate-600">
                    {inspectedBuilding.heightMeters
                      ? `Height ~${inspectedBuilding.heightMeters}m (~${inspectedBuilding.estimatedFloors} floors)`
                      : 'OpenStreetMap 3D footprint'}
                  </p>
                </div>
                <button
                  type="button"
                  aria-label="Close building info"
                  onClick={() => setInspectedBuilding(null)}
                  className="text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="border-t border-slate-200 pt-1.5 text-[11px] text-slate-700">
                <p>
                  <strong>Unit Price &amp; Safety Record:</strong> Data not available (requires live
                  RERA / project verification feed — never fabricated).
                </p>
              </div>
            </div>
          )}

          {/* Legend & Camera Controls (Zoom + 3D Pitch Tilt + Spin) */}
          <div className="absolute right-3 bottom-3 z-20 flex items-center gap-1.5">
            <div className="flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] bg-white/95 p-1 shadow-xs">
              <button
                type="button"
                aria-label="Tilt camera down (less 3D angle)"
                title="Flatter angle"
                onClick={() => {
                  onToggleAutoRotate(false);
                  const cur = mapRef.current?.getPitch() ?? 0;
                  mapRef.current?.easeTo({ pitch: Math.max(0, cur - 15), duration: 250 });
                }}
                className="px-1.5 py-1 text-[10px] font-bold text-[#1f242b] hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                2D
              </button>
              <button
                type="button"
                aria-label="Tilt camera up (3D skyline angle)"
                title="3D skyline tilt"
                onClick={() => {
                  onToggleAutoRotate(false);
                  const cur = mapRef.current?.getPitch() ?? 0;
                  mapRef.current?.easeTo({ pitch: Math.min(68, cur + 18), duration: 250 });
                }}
                className="px-1.5 py-1 text-[10px] font-bold text-[#4f5ce3] hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                3D Tilt
              </button>
              <button
                type="button"
                aria-label="Rotate camera clockwise"
                title="Rotate angle"
                onClick={() => {
                  onToggleAutoRotate(false);
                  const cur = mapRef.current?.getBearing() ?? 0;
                  mapRef.current?.easeTo({ bearing: cur + 25, duration: 250 });
                }}
                className="flex h-6 w-6 items-center justify-center rounded-lg text-[#1f242b] hover:bg-slate-100 cursor-pointer"
              >
                <RotateCw className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="flex flex-col gap-1">
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => {
                  onToggleAutoRotate(false);
                  mapRef.current?.zoomIn({ duration: 250 });
                }}
                className="flex h-8 w-8 items-center justify-center rounded-xl border border-[var(--border-subtle)] bg-white/95 text-[#1f242b] shadow-xs hover:bg-white cursor-pointer"
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => {
                  onToggleAutoRotate(false);
                  mapRef.current?.zoomOut({ duration: 250 });
                }}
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
                <Compass className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="pointer-events-none absolute left-3 bottom-3 z-20 rounded-xl bg-black/65 backdrop-blur-xs border border-white/15 px-2.5 py-1 text-[10px] font-medium text-slate-100">
            {isAutoRotating
              ? `Earth Orbit Active · Drag to inspect India states & districts${basemapMode === 'satellite' ? ' · Imagery © Esri' : ''}`
              : `Click Indian state, district, or city badge${basemapMode === 'satellite' ? ' · Imagery © Esri' : ''}`}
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
                    : st.stampDutyPercent !== null
                      ? `Official SD ${st.stampDutyPercent}% · Price N/A`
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
