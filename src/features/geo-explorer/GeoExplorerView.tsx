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
  } = useGeoExplorer({ initialCurrency: currency });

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
              Explore residential price benchmarks, state stamp duty, registration fees, and
              conditional GST across interactive boundaries.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="warning">Phase 1 · Sample Data</Badge>
            <Badge variant="neutral">Client-Side Lazy Module</Badge>
          </div>
        </div>

        <GeographicBreadcrumbs
          level={level}
          countryName={selectedCountry?.name ?? null}
          stateName={selectedState?.name ?? null}
          onSelectGlobe={goToGlobe}
          onSelectCountry={goToCountry}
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
        />
      </section>

      {geoError && (
        <StatusBanner variant="danger">
          <strong>Map Boundary Load Error:</strong> {geoError}
        </StatusBanner>
      )}

      {/* Main Split Workspace: Left 3D Globe / Map + Right Regional Intelligence Panel */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7">
          <InteractiveGlobe
            level={level}
            selectedCountryCode={selectedCountryCode}
            selectedStateId={selectedStateId}
            selectedStateBbox={selectedStateBbox}
            countriesGeoJson={countriesGeoJson}
            statesGeoJson={statesGeoJson}
            isLoadingCountries={isLoadingCountries}
            isLoadingStates={isLoadingStates}
            mapLayerMode={mapLayerMode}
            onChangeMapLayerMode={setMapLayerMode}
            displayCurrency={displayCurrency}
            cameraNonce={cameraNonce}
            onSelectCountry={selectCountry}
            onSelectState={selectState}
            onResetGlobe={goToGlobe}
            indiaStateDirectory={indiaStateDirectory}
          />
        </div>

        <div className="xl:col-span-5">
          <GeographicInfoPanel
            level={level}
            selectedCountry={selectedCountry}
            selectedState={selectedState}
            displayCurrency={displayCurrency}
            activeTab={activeInfoTab}
            onChangeTab={setActiveInfoTab}
            indiaStateDirectory={indiaStateDirectory}
            onSelectIndia={() => selectCountry('IN')}
            onSelectState={selectState}
          />
        </div>
      </div>

      {/* Phase 1 Sample Data Transparency Notice */}
      <div className="glass-tile rounded-2xl px-4 py-3 flex items-start gap-2.5 text-[11px] text-[var(--text-secondary)]">
        <Info className="h-4 w-4 shrink-0 text-[var(--brand-primary)] mt-0.5" />
        <p>
          <strong>Phase 1 Disclosure:</strong> Financial figures shown in Geographic Explorer are{' '}
          <strong>SAMPLE DATA</strong> for architectural validation of state drill-down, tax rule
          layers, and display-currency separation. Always verify official state IGRS stamp duty
          tables, RERA filings, and GST notifications before property execution.
        </p>
      </div>
    </div>
  );
}
export default GeoExplorerView;
