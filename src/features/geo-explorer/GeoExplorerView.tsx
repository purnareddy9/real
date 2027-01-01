import { useState } from 'react';
import { Database, Info } from 'lucide-react';
import { Badge, StatusBanner } from '@/shared/ui';
import type { CurrencyCode } from '@/types/property';
import { CountrySelector } from './components/CountrySelector';
import { DataSourceStatusPanel } from './components/DataSourceStatusPanel';
import { GeographicBreadcrumbs } from './components/GeographicBreadcrumbs';
import { GeographicInfoPanel } from './components/GeographicInfoPanel';
import { InteractiveGlobe } from './components/InteractiveGlobe';
import { PriceRangeFilterBar } from './components/PriceRangeFilterBar';
import { useGeoExplorer } from './hooks/useGeoExplorer';
import { getDataAuditSummary } from './services/propertyMetricsService';

interface GeoExplorerViewProps {
  currency: CurrencyCode;
}

export function GeoExplorerView({ currency }: GeoExplorerViewProps) {
  const [showDataSources, setShowDataSources] = useState(false);
  const auditSummary = getDataAuditSummary();

  const {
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
  } = useGeoExplorer({ initialCurrency: currency });

  const activeLocalityName = selectedLocality?.name ?? null;
  const activeCityName =
    activeLocalityName ??
    (selectedCityId
      ? activeCityMarkers.find((c) => c.id === selectedCityId)?.name.split(' (')[0] ?? null
      : null);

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
              Explore all 36 Indian States &amp; UTs and 726 districts on an interactive 3D globe
              — official stamp duty &amp; registration schedules, CBIC GST rules, and market
              benchmarks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">
              {auditSummary.verifiedTaxStates} Official State Tax Schedules
            </Badge>
            <button
              type="button"
              onClick={() => setShowDataSources((v) => !v)}
              aria-expanded={showDataSources}
              className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-1 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] cursor-pointer"
            >
              <Database className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              <span>
                {showDataSources
                  ? 'Hide Data Sources'
                  : `Data Sources & Audit (${auditSummary.totalRegistrySources})`}
              </span>
            </button>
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
          onResetToCountry={goToCountry}
          districts={districtDirectory}
          selectedDistrictId={selectedDistrictId}
          onSelectDistrict={selectDistrict}
          onResetToState={goToState}
        />

        <PriceRangeFilterBar
          filter={priceFilter}
          onChange={setPriceFilter}
          displayCurrency={displayCurrency}
          matchingCount={matchingCount}
          totalTrackedLocalities={activeLocalities.length}
        />
      </section>

      {showDataSources && <DataSourceStatusPanel />}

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
            selectedLocalityId={selectedLocalityId}
            selectedLocality={selectedLocality}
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
            priceFilter={priceFilter}
            isAutoRotating={isAutoRotating}
            onToggleAutoRotate={setIsAutoRotating}
            basemapMode={basemapMode}
            onChangeBasemapMode={setBasemapMode}
            displayCurrency={displayCurrency}
            cameraNonce={cameraNonce}
            onSelectCountry={selectCountry}
            onSelectState={selectState}
            onSelectDistrict={selectDistrict}
            onSelectCity={selectCity}
            onSelectLocality={selectLocality}
            onResetGlobe={goToGlobe}
            indiaStateDirectory={indiaStateDirectory}
            districtDirectory={districtDirectory}
            activeCityMarkers={activeCityMarkers}
            activeLocalities={activeLocalities}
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
            activeLocalities={activeLocalities}
            selectedLocalityId={selectedLocalityId}
            priceFilter={priceFilter}
            isLoadingDistricts={isLoadingDistricts}
            onSelectIndia={() => selectCountry('IN')}
            onSelectState={selectState}
            onSelectDistrict={selectDistrict}
            onSelectCity={selectCity}
            onSelectLocality={selectLocality}
          />
        </div>
      </div>

      {/* Phase 3 Data Provenance & Governance Notice */}
      <div className="glass-tile rounded-2xl px-4 py-3 flex items-start gap-2.5 text-[11px] text-[var(--text-secondary)]">
        <Info className="h-4 w-4 shrink-0 text-[var(--brand-primary)] mt-0.5" />
        <p>
          <strong>Data Provenance (Verified vs Market Benchmarks):</strong> Statutory Stamp Duty,
          Registration Fees, and CBIC GST schedules across{' '}
          <strong>{auditSummary.verifiedTaxStates} states</strong> reflect verified state/central
          portals (audited <strong>{auditSummary.lastAuditDate}</strong>). Property price/sq.ft
          figures are <strong>Market Estimates</strong> reconciled periodically and are distinct
          from exact survey-number Government Guideline / Circle Rates.
        </p>
      </div>
    </div>
  );
}
export default GeoExplorerView;
