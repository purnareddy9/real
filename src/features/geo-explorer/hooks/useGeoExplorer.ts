import { useCallback, useEffect, useMemo, useState } from 'react';
import type { CurrencyCode } from '@/types/property';
import {
  loadCountriesGeoJson,
  loadCountryStatesGeoJson,
} from '../services/geographicDataService';
import {
  getCountryCatalog,
  getCountrySummary,
  getIndiaStateDirectory,
  getStateBboxById,
  getStateIntelligence,
} from '../services/propertyMetricsService';
import type {
  GeoInfoTab,
  GeoJsonFeatureCollection,
  GeoLevel,
  GeoMapLayerMode,
} from '../types/geographicTypes';

interface UseGeoExplorerOptions {
  initialCurrency: CurrencyCode;
}

export function useGeoExplorer({ initialCurrency }: UseGeoExplorerOptions) {
  const [level, setLevel] = useState<GeoLevel>('globe');
  const [selectedCountryCode, setSelectedCountryCode] = useState<string | null>(null);
  const [selectedStateId, setSelectedStateId] = useState<string | null>(null);
  // Display currency is deliberately decoupled from country selection
  const [displayCurrency, setDisplayCurrency] = useState<CurrencyCode>(initialCurrency);
  const [activeInfoTab, setActiveInfoTab] = useState<GeoInfoTab>('overview');
  const [mapLayerMode, setMapLayerMode] = useState<GeoMapLayerMode>('prices');

  const [countriesGeoJson, setCountriesGeoJson] = useState<GeoJsonFeatureCollection | null>(null);
  const [statesGeoJson, setStatesGeoJson] = useState<GeoJsonFeatureCollection | null>(null);
  const [isLoadingCountries, setIsLoadingCountries] = useState<boolean>(true);
  const [isLoadingStates, setIsLoadingStates] = useState<boolean>(false);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [cameraNonce, setCameraNonce] = useState<number>(0);

  // Sync initial app currency only if user hasn't picked a separate currency in explorer yet,
  // or whenever parent currency prop changes explicitly.
  useEffect(() => {
    setDisplayCurrency(initialCurrency);
  }, [initialCurrency]);

  // Load simplified world country boundaries on mount of the lazy explorer view.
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

  // Load country state boundaries ONLY when a supported country (India) is selected.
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

  const selectCountry = useCallback((iso2: string) => {
    const normalized = iso2.toUpperCase();
    setSelectedCountryCode(normalized);
    setSelectedStateId(null);
    setLevel('country');
    setActiveInfoTab('overview');
    setCameraNonce((n) => n + 1);
  }, []);

  const selectState = useCallback((stateId: string) => {
    setSelectedCountryCode('IN');
    setSelectedStateId(stateId);
    setLevel('state');
    setCameraNonce((n) => n + 1);
  }, []);

  const goToGlobe = useCallback(() => {
    setLevel('globe');
    setSelectedCountryCode(null);
    setSelectedStateId(null);
    setActiveInfoTab('overview');
    setCameraNonce((n) => n + 1);
  }, []);

  const goToCountry = useCallback(() => {
    if (!selectedCountryCode) {
      goToGlobe();
      return;
    }
    setLevel('country');
    setSelectedStateId(null);
    setActiveInfoTab('overview');
    setCameraNonce((n) => n + 1);
  }, [goToGlobe, selectedCountryCode]);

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

  return {
    level,
    selectedCountryCode,
    selectedStateId,
    selectedCountry,
    selectedState,
    selectedStateBbox,
    countryCatalog,
    indiaStateDirectory,
    displayCurrency,
    setDisplayCurrency,
    activeInfoTab,
    setActiveInfoTab,
    mapLayerMode,
    setMapLayerMode,
    countriesGeoJson,
    statesGeoJson,
    isLoadingCountries,
    isLoadingStates,
    geoError,
    cameraNonce,
    selectCountry,
    selectState,
    goToGlobe,
    goToCountry,
  };
}
