import { Info } from 'lucide-react';
import { Badge, StatusBanner } from '@/shared/ui';
import type { CurrencyCode } from '@/types/property';
import { CountrySelector } from './components/CountrySelector';
import { GeographicBreadcrumbs } from './components/GeographicBreadcrumbs';
import { GeographicInfoPanel } from './components/GeographicInfoPanel';
import { InteractiveGlobe } from './components/InteractiveGlobe';
import { useGeoExplorer } from './hooks/useGeoExplorer';

interface GeoExplorerViewProps {
  currency: CurrencyCode;
}

export function GeoExplorerView({ currency }: GeoExplorerViewProps) {
  const {
    level,
    selectedCountryCode,
    selectedStateId,
    selectedDistrictId,
    selectedCityId,
    selectedCountry,
    selectedState,
    selectedDistrict,
    selectedStateBbox,
    selectedDistrictBbox,
    countryCatalog,
    indiaStateDirectory,
    districtDirectory,
    activeCityMarkers,
    displayCurrency,
    setDisplayCurrency,
    activeInfoTab,
    setActiveInfoTab,
    mapLayerMode,
    setMapLayerMode,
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
    goToGlobe,
    goToCountry,
    goToState,
  } = useGeoExplorer({ initialCurrency: currency });

  const activeCityName = selectedCityId
    ? activeCityMarkers.find((c) => c.id === selectedCityId)?.name.split(' (')[0] ?? null
    : null;

  return (
    <div className="space-y-5">
      {/* Header & Controls Bar */}
      <section className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              — Geographic Property Intelligence
            </p>
            <h2 className="font-editorial text-2xl sm:text-3xl text-[var(--text-primary)] mt-0.5">
              3D Globe &amp; <em className="italic font-medium text-[var(--brand-primary)]">Regional Cost Explorer</em>
            </h2>
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] mt-1">
              Explore countries, Indian state boundaries, lazy-loaded district polygons, city
              markers, stamp duty, and conditional GST rules.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="warning">Phase 2 · District &amp; City Drill-Down</Badge>
            <Badge variant="neutral">Sample Data</Badge>
          </div>
        </div>

        <GeographicBreadcrumbs
          level={level}
          countryName={selectedCountry?.name ?? null}
          stateName={selectedState?.name ?? null}
          districtName={selectedDistrict?.name ?? null}
          cityName={activeCityName}
          onSelectGlobe={goToGlobe}
          onSelectCountry={goToCountry}
          onSelectState={goToState}
        />

        <CountrySelector
          countries={countryCatalog}
          selectedCountryCode={selectedCountryCode}
          onSelectCountry={selectCountry}
          onResetToGlobe={goToGlobe}
          displayCurrency={displayCurrency}
          onChangeCurrency={setDisplayCurrency}
          states={indiaStateDirectory}
          selectedStateId={selectedStateId}
          onSelectState={selectState}
          districts={districtDirectory}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={selectDistrict}
          onResetToState={goToState}
        />
      </section>

      {geoError && (
        <StatusBanner variant="danger">
          <strong>Map Boundary Load Error:</strong> {geoError}
        </StatusBanner>
      )}

      {/* Main Split Workspace: Left 3D Globe / State & District Map + Right Regional Intelligence Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7">
          <InteractiveGlobe
            level={level}
            selectedCountryCode={selectedCountryCode}
            selectedCountryName={selectedCountry?.name ?? null}
            selectedStateId={selectedStateId}
            selectedStateName={selectedState?.name ?? null}
            selectedDistrictId={selectedDistrictId}
            selectedCityId={selectedCityId}
            selectedStateBbox={selectedStateBbox}
            selectedDistrictBbox={selectedDistrictBbox}
            countriesGeoJson={countriesGeoJson}
            statesGeoJson={statesGeoJson}
            districtsGeoJson={districtsGeoJson}
            isLoadingCountries={isLoadingCountries}
            isLoadingStates={isLoadingStates}
            isLoadingDistricts={isLoadingDistricts}
            mapLayerMode={mapLayerMode}
            onChangeMapLayerMode={setMapLayerMode}
            displayCurrency={displayCurrency}
            cameraNonce={cameraNonce}
            onSelectCountry={selectCountry}
            onSelectState={selectState}
            onSelectDistrict={selectDistrict}
            onSelectCity={selectCity}
            onResetGlobe={goToGlobe}
            indiaStateDirectory={indiaStateDirectory}
            districtDirectory={districtDirectory}
            activeCityMarkers={activeCityMarkers}
          />
        </div>

        <div className="xl:col-span-5">
          <GeographicInfoPanel
            level={level}
            selectedCountry={selectedCountry}
            selectedState={selectedState}
            selectedDistrict={selectedDistrict}
            displayCurrency={displayCurrency}
            activeTab={activeInfoTab}
            onChangeTab={setActiveInfoTab}
            indiaStateDirectory={indiaStateDirectory}
            districtDirectory={districtDirectory}
            activeCityMarkers={activeCityMarkers}
            selectedCityId={selectedCityId}
            isLoadingDistricts={isLoadingDistricts}
            onSelectIndia={() => selectCountry('IN')}
            onSelectState={selectState}
            onSelectDistrict={selectDistrict}
            onSelectCity={selectCity}
          />
        </div>
      </div>

      {/* Phase 2 Sample Data Transparency Notice */}
      <div className="glass-tile rounded-2xl px-4 py-3 flex items-start gap-2.5 text-[11px] text-[var(--text-secondary)]">
        <Info className="h-4 w-4 shrink-0 text-[var(--brand-primary)] mt-0.5" />
        <p>
          <strong>Phase 2 Disclosure:</strong> State, district, and city property prices displayed
          here are <strong>SAMPLE DATA</strong> for testing real multi-level geographic drill-down
          and lazy per-state district loading. Verified official datasets and government references
          are scheduled for Phase 3.
        </p>
      </div>
    </div>
  );
}
export default GeoExplorerView;
