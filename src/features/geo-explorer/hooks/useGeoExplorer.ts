import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CurrencyCode } from '@/types/property';
import { DEFAULT_GEO_COUNTRY_CODE } from '../data/countries';
import {
  loadCountriesGeoJson,
  loadCountryStatesGeoJson,
  loadStateDistrictsGeoJson,
} from '../services/geographicDataService';
import {
  doesPriceMatchFilter,
  getCityMarkersForRegion,
  getCountryCatalog,
  getCountrySummary,
  getDistrictDirectoryFromGeoJson,
  getDistrictIntelligence,
  getIndiaStateDirectory,
  getLocalitiesForRegion,
  getStateBboxById,
  getStateIntelligence,
} from '../services/propertyMetricsService';
import type {
  CityMarkerRecord,
  GeoInfoTab,
  GeoJsonFeatureCollection,
  GeoLevel,
  GeoMapLayerMode,
  LocalitySampleBenchmark,
  PriceRangeFilter,
} from '../types/geographicTypes';

interface UseGeoExplorerOptions {
  initialCurrency: CurrencyCode;
}

export function useGeoExplorer({ initialCurrency }: UseGeoExplorerOptions) {
  const [level, setLevel] = useState<GeoLevel>('country');
  const [selectedCountryCode, setSelectedCountryCode] = useState<string | null>(
    DEFAULT_GEO_COUNTRY_CODE
  );
  const [selectedStateId, setSelectedStateId] = useState<string | null>(null);
  const [selectedDistrictId, setSelectedDistrictId] = useState<string | null>(null);
  const [selectedCityId, setSelectedCityId] = useState<string | null>(null);
  const [selectedLocalityId, setSelectedLocalityId] = useState<string | null>(null);
  const [priceFilter, setPriceFilter] = useState<PriceRangeFilter>({
    enabled: false,
    minInrPerSqft: 4500,
    maxInrPerSqft: 7500,
  });
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(initialCurrency);
  const [activeInfoTab, setActiveInfoTab] = useState<GeoInfoTab>('overview');
  const [mapLayerMode, setMapLayerMode] = useState<GeoMapLayerMode>('prices');
  const [isAutoRotating, setIsAutoRotating] = useState<boolean>(true);
  const [basemapMode, setBasemapMode] = useState<'satellite' | 'clean'>('satellite');

  const [countriesGeoJson, setCountriesGeoJson] = useState<GeoJsonFeatureCollection | null>(null);
  const [statesGeoJson, setStatesGeoJson] = useState<GeoJsonFeatureCollection | null>(null);
  const [districtsGeoJson, setDistrictsGeoJson] = useState<GeoJsonFeatureCollection | null>(null);
  const [isLoadingCountries, setIsLoadingCountries] = useState<boolean>(true);
  const [isLoadingStates, setIsLoadingStates] = useState<boolean>(false);
  const [isLoadingDistricts, setIsLoadingDistricts] = useState<boolean>(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [cameraNonce, setCameraNonce] = useState<number>(0);

  useEffect(() => {
    setDisplayCurrency(initialCurrency);
  }, [initialCurrency]);

  // 1. Load world countries first
  useEffect(() => {
    let cancelled = false;
    setIsLoadingCountries(true);
    setGeoError(null);
    loadCountriesGeoJson()
      .then((collection) => {
        if (!cancelled) {
          setCountriesGeoJson(collection);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setGeoError(err instanceof Error ? err.message : 'Unable to load world boundaries');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingCountries(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  // 2. Load India state boundaries
  useEffect(() => {
    if (selectedCountryCode !== 'IN') {
      setStatesGeoJson(null);
      setIsLoadingStates(false);
      return;
    }

    let cancelled = false;
    setIsLoadingStates(true);
    loadCountryStatesGeoJson('IN')
      .then((collection) => {
        if (!cancelled) {
          setStatesGeoJson(collection);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setGeoError(err instanceof Error ? err.message : 'Unable to load India state boundaries');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingStates(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCountryCode]);

  // 3. Load district boundaries ONLY after selecting a state
  useEffect(() => {
    if (selectedCountryCode !== 'IN' || !selectedStateId) {
      setDistrictsGeoJson(null);
      setIsLoadingDistricts(false);
      return;
    }

    let cancelled = false;
    setIsLoadingDistricts(true);
    loadStateDistrictsGeoJson('IN', selectedStateId)
      .then((collection) => {
        if (!cancelled) {
          setDistrictsGeoJson(collection);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setGeoError(err instanceof Error ? err.message : 'Unable to load district boundaries');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingDistricts(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [selectedCountryCode, selectedStateId]);

  const selectCountry = useCallback((iso2: string) => {
    const normalized = iso2.toUpperCase();
    setSelectedCountryCode(normalized);
    setSelectedStateId(null);
    setSelectedDistrictId(null);
    setSelectedCityId(null);
    setSelectedLocalityId(null);
    setLevel('country');
    setActiveInfoTab('overview');
    setIsAutoRotating(false);
    setCameraNonce((n) => n + 1);
  }, []);

  const selectState = useCallback((stateId: string) => {
    setSelectedCountryCode('IN');
    setSelectedStateId(stateId);
    setSelectedDistrictId(null);
    setSelectedCityId(null);
    setSelectedLocalityId(null);
    setLevel('state');
    setActiveInfoTab('overview');
    setIsAutoRotating(false);
    setCameraNonce((n) => n + 1);
  }, []);

  const selectDistrict = useCallback((districtId: string) => {
    setSelectedCountryCode('IN');
    setSelectedDistrictId(districtId);
    setSelectedCityId(null);
    setSelectedLocalityId(null);
    setLevel('district');
    setIsAutoRotating(false);
    setCameraNonce((n) => n + 1);
  }, []);

  const selectCity = useCallback((city: CityMarkerRecord) => {
    setSelectedCountryCode('IN');
    setSelectedStateId(city.stateId);
    setSelectedDistrictId(city.districtId);
    setSelectedCityId(city.id);
    setSelectedLocalityId(null);
    setLevel('district');
    setActiveInfoTab('prices');
    setIsAutoRotating(false);
    setCameraNonce((n) => n + 1);
  }, []);

  const selectLocality = useCallback((locality: LocalitySampleBenchmark) => {
    setSelectedCountryCode('IN');
    setSelectedStateId(locality.stateId);
    setSelectedDistrictId(locality.districtId);
    setSelectedCityId(null);
    setSelectedLocalityId(locality.id);
    setLevel('district');
    setActiveInfoTab('prices');
    setIsAutoRotating(false);
    setCameraNonce((n) => n + 1);
  }, []);

  const goToGlobe = useCallback(() => {
    setLevel('globe');
    setSelectedCountryCode('IN');
    setSelectedStateId(null);
    setSelectedDistrictId(null);
    setSelectedCityId(null);
    setSelectedLocalityId(null);
    setActiveInfoTab('overview');
    setIsAutoRotating(true);
    setCameraNonce((n) => n + 1);
  }, []);

  const goToCountry = useCallback(() => {
    setSelectedCountryCode('IN');
    setLevel('country');
    setSelectedStateId(null);
    setSelectedDistrictId(null);
    setSelectedCityId(null);
    setSelectedLocalityId(null);
    setActiveInfoTab('overview');
    setIsAutoRotating(false);
    setCameraNonce((n) => n + 1);
  }, []);

  const goToState = useCallback(() => {
    if (!selectedStateId) {
      goToCountry();
      return;
    }
    setLevel('state');
    setSelectedDistrictId(null);
    setSelectedCityId(null);
    setSelectedLocalityId(null);
    setActiveInfoTab('overview');
    setIsAutoRotating(false);
    setCameraNonce((n) => n + 1);
  }, [goToCountry, selectedStateId]);

  const countryCatalog = useMemo(() => getCountryCatalog(), []);
  const selectedCountry = useMemo(
    () => getCountrySummary(selectedCountryCode),
    [selectedCountryCode]
  );
  const selectedState = useMemo(
    () => getStateIntelligence(selectedCountryCode, selectedStateId),
    [selectedCountryCode, selectedStateId]
  );
  const selectedStateBbox = useMemo(
    () => (selectedStateId ? getStateBboxById(selectedStateId) : null),
    [selectedStateId]
  );
  const indiaStateDirectory = useMemo(() => getIndiaStateDirectory(), []);
  const districtDirectory = useMemo(
    () => getDistrictDirectoryFromGeoJson(districtsGeoJson),
    [districtsGeoJson]
  );
  const selectedDistrict = useMemo(
    () =>
      getDistrictIntelligence({
        countryIso2: selectedCountryCode,
        stateId: selectedStateId,
        districtId: selectedDistrictId,
        districtsGeoJson,
      }),
    [selectedCountryCode, selectedStateId, selectedDistrictId, districtsGeoJson]
  );
  const selectedDistrictBbox = useMemo(
    () => selectedDistrict?.bbox ?? null,
    [selectedDistrict]
  );
  const activeCityMarkers = useMemo(
    () => getCityMarkersForRegion(selectedCountryCode, selectedStateId, selectedDistrictId),
    [selectedCountryCode, selectedStateId, selectedDistrictId]
  );
  const activeLocalities = useMemo(
    () => getLocalitiesForRegion(selectedCountryCode, selectedStateId, selectedDistrictId),
    [selectedCountryCode, selectedStateId, selectedDistrictId]
  );
  const selectedLocality = useMemo(
    () => activeLocalities.find((l) => l.id === selectedLocalityId) ?? null,
    [activeLocalities, selectedLocalityId]
  );
  const matchingCount = useMemo(() => {
    if (!priceFilter.enabled) return 0;
    if (activeLocalities.length > 0) {
      return activeLocalities.filter((l) => doesPriceMatchFilter(l.avgPerSqftInr, priceFilter)).length;
    }
    if (districtDirectory.length > 0) {
      return districtDirectory.filter((d) => doesPriceMatchFilter(d.avgPriceInr, priceFilter)).length;
    }
    return indiaStateDirectory.filter((s) => doesPriceMatchFilter(s.avgPriceInr, priceFilter)).length;
  }, [priceFilter, activeLocalities, districtDirectory, indiaStateDirectory]);

  return {
    level,
    selectedCountryCode,
    selectedStateId,
    selectedDistrictId,
    selectedCityId,
    selectedLocalityId,
    selectedLocality,
    selectedCountry,
    selectedState,
    selectedDistrict,
    selectedStateBbox,
    selectedDistrictBbox,
    countryCatalog,
    indiaStateDirectory,
    districtDirectory,
    activeCityMarkers,
    activeLocalities,
    matchingCount,
    priceFilter,
    setPriceFilter,
    displayCurrency,
    setDisplayCurrency,
    activeInfoTab,
    setActiveInfoTab,
    mapLayerMode,
    setMapLayerMode,
    isAutoRotating,
    setIsAutoRotating,
    basemapMode,
    setBasemapMode,
    countriesGeoJson,
    statesGeoJson,
    districtsGeoJson,
    isLoadingCountries,
    isLoadingStates,
    isLoadingDistricts,
    geoError,
    cameraNonce,
    selectCountry,
    selectState,
    selectDistrict,
    selectCity,
    selectLocality,
    goToGlobe,
    goToCountry,
    goToState,
  };
}
