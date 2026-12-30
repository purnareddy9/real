import { Building2, Compass, ExternalLink, Layers3, MapPin } from 'lucide-react';
import { Badge, Button, Tabs, type TabOption } from '@/shared/ui';
import type { CurrencyCode } from '@/types/property';
import {
  doesPriceMatchFilter,
  formatGeoMonetaryValue,
  formatGeoRateMetric,
  getMetricProvenanceLabel,
} from '../services/propertyMetricsService';
import type {
  CityMarkerRecord,
  CountrySummaryRecord,
  DistrictDirectoryItem,
  DistrictIntelligenceRecord,
  GeoInfoTab,
  GeoLevel,
  LocalitySampleBenchmark,
  PriceRangeFilter,
  StateIntelligenceRecord,
} from '../types/geographicTypes';
import { DistrictMap } from './DistrictMap';
import { GSTLayer } from './GSTLayer';
import { PropertyPriceLayer } from './PropertyPriceLayer';
import { StampDutyLayer } from './StampDutyLayer';

interface GeographicInfoPanelProps {
  level: GeoLevel;
  selectedCountry: CountrySummaryRecord | null;
  selectedState: StateIntelligenceRecord | null;
  selectedDistrict: DistrictIntelligenceRecord | null;
  displayCurrency: CurrencyCode;
  activeTab: GeoInfoTab;
  onChangeTab: (tab: GeoInfoTab) => void;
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
  selectedCityId: string | null;
  activeLocalities: readonly LocalitySampleBenchmark[];
  selectedLocalityId: string | null;
  priceFilter: PriceRangeFilter;
  isLoadingDistricts: boolean;
  onSelectIndia: () => void;
  onSelectState: (stateId: string) => void;
  onSelectDistrict: (districtId: string) => void;
  onSelectCity: (city: CityMarkerRecord) => void;
  onSelectLocality: (locality: LocalitySampleBenchmark) => void;
}

const INFO_TABS: readonly TabOption<GeoInfoTab>[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'prices', label: 'Property Prices' },
  { id: 'stamp_duty', label: 'Stamp Duty' },
  { id: 'registration', label: 'Registration' },
  { id: 'gst', label: 'GST' },
] as const;

export function GeographicInfoPanel({
  level,
  selectedCountry,
  selectedState,
  selectedDistrict,
  displayCurrency,
  activeTab,
  onChangeTab,
  indiaStateDirectory,
  districtDirectory,
  activeCityMarkers,
  selectedCityId,
  activeLocalities,
  selectedLocalityId,
  priceFilter,
  isLoadingDistricts,
  onSelectIndia,
  onSelectState,
  onSelectDistrict,
  onSelectCity,
  onSelectLocality,
}: GeographicInfoPanelProps) {
  // Level 1: Globe Overview
  if (level === 'globe' || !selectedCountry) {
    return (
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              India Property Intelligence
            </p>
            <h3 className="font-editorial text-2xl text-[var(--text-primary)] mt-0.5">
              India States &amp; Districts Explorer
            </h3>
          </div>
          <Badge variant="primary">3D Globe View</Badge>
        </div>

        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
          Focus on <strong>India</strong> to browse all <strong>36 States &amp; Union Territories</strong>{' '}
          and <strong>726 district boundaries</strong>, city hubs, verified official stamp duty &amp;
          registration portals, and conditional CBIC GST schedules.
        </p>

        <div className="glass-tile rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                India — States &amp; Districts Active
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                36 States/UTs · 726 Districts · 25 Official State Tax Portals Linked
              </p>
            </div>
            <Badge variant="success">Active</Badge>
          </div>
          <Button
            type="button"
            variant="default"
            className="w-full"
            onClick={onSelectIndia}
          >
            <Compass className="h-4 w-4" />
            <span>Focus on India States &amp; Districts</span>
          </Button>
        </div>
      </div>
    );
  }

  // Level 2: Country View (no state selected)
  if (!selectedState) {
    const populatedIndiaStates = indiaStateDirectory.filter((s) => s.dataAvailable);
    return (
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              {selectedCountry.region} · Country View
            </p>
            <h3 className="font-editorial text-2xl sm:text-3xl text-[var(--text-primary)] mt-0.5">
              {selectedCountry.name}
            </h3>
          </div>
          <Badge variant={selectedCountry.phaseSupported ? 'success' : 'neutral'}>
            {selectedCountry.phaseSupported ? 'Official Taxes + Market Benchmarks' : 'Data not available'}
          </Badge>
        </div>

        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
          {selectedCountry.overviewSummary}
        </p>

        <div className="grid grid-cols-2 gap-2.5">
          <div className="glass-tile rounded-xl p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Benchmark Rate / sq.ft
            </span>
            <p className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-1">
              {selectedCountry.sampleAveragePricePerSqftInr
                ? formatGeoMonetaryValue(
                    selectedCountry.sampleAveragePricePerSqftInr.value,
                    displayCurrency
                  )
                : 'Data not available'}
            </p>
          </div>
          <div className="glass-tile rounded-xl p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Regions / States
            </span>
            <p className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-1">
              {selectedCountry.totalStatesOrRegions}
            </p>
          </div>
          <div className="glass-tile rounded-xl p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Stamp Duty
            </span>
            <p className="text-xs font-medium text-[var(--text-primary)] mt-1">
              {selectedCountry.stampDutySummary}
            </p>
          </div>
          <div className="glass-tile rounded-xl p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              GST Treatment
            </span>
            <p className="text-xs font-medium text-[var(--text-primary)] mt-1">
              {selectedCountry.gstSummary}
            </p>
          </div>
        </div>

        {selectedCountry.iso2 === 'IN' ? (
          <div className="space-y-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Verified Tax States &amp; UTs ({populatedIndiaStates.length})
                </h4>
                <span className="text-[11px] text-[var(--text-muted)]">Click state or city pin</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {populatedIndiaStates.map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => onSelectState(st.id)}
                    className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/90 px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] transition-colors cursor-pointer"
                  >
                    {st.name}
                  </button>
                ))}
              </div>
            </div>

            {activeCityMarkers.length > 0 && (
              <div className="space-y-2 border-t border-[var(--border-subtle)] pt-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                  Major Metro Hubs (Direct District Drill-Down)
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {activeCityMarkers.map((city) => (
                    <button
                      key={city.id}
                      type="button"
                      onClick={() => onSelectCity(city)}
                      className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)] hover:border-[var(--brand-primary)] cursor-pointer"
                    >
                      {city.name.split(' (')[0]} ·{' '}
                      <span className="font-mono-num text-[var(--brand-primary)]">
                        {formatGeoMonetaryValue(city.averagePricePerSqftInr.value, displayCurrency)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="glass-tile rounded-2xl p-4 border border-dashed border-[var(--border-strong)] text-xs text-[var(--text-secondary)]">
            Boundary highlighted on the 3D globe. Detailed regional pricing, transfer duty, and GST
            rules for {selectedCountry.name} are marked as <strong>Data not available</strong>{' '}
            until Phase 4.
          </div>
        )}
      </div>
    );
  }

  // Level 4: District Deep-Dive View (inherits State Stamp Duty, Registration & GST context cleanly)
  if (level === 'district' && selectedDistrict) {
    const activeCity = selectedCityId
      ? selectedDistrict.cities.find((c) => c.id === selectedCityId)
      : selectedDistrict.cities[0];

    return (
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              India · {selectedDistrict.stateName} · District Drill-Down
            </p>
            <h3 className="font-editorial text-2xl sm:text-3xl text-[var(--text-primary)] mt-0.5">
              {selectedDistrict.name}
            </h3>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {selectedState.stampDuty && (
              <Badge variant="success">Official State Tax Rules</Badge>
            )}
            <Badge variant={selectedDistrict.dataAvailable ? 'warning' : 'neutral'}>
              {selectedDistrict.dataAvailable ? 'Market Estimate · District' : 'Price: Data not available'}
            </Badge>
          </div>
        </div>

        <Tabs
          tabs={INFO_TABS}
          activeTab={activeTab}
          onChange={onChangeTab}
          ariaLabel="District information layers"
          variant="pills"
        />

        {activeTab === 'overview' && (
          <div className="space-y-3">
            <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {selectedDistrict.overviewSummary}
            </p>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="glass-tile rounded-xl p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  District Avg / sq.ft
                </span>
                <p className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-0.5">
                  {selectedDistrict.averageResidentialPerSqft
                    ? `${formatGeoMonetaryValue(
                        selectedDistrict.averageResidentialPerSqft.value,
                        displayCurrency
                      )}/sqft`
                    : 'Data not available'}
                </p>
              </div>
              <div className="glass-tile rounded-xl p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Price Range / sq.ft
                </span>
                <p className="font-mono-num text-xs font-semibold text-[var(--text-primary)] mt-1">
                  {selectedDistrict.minPerSqft !== null && selectedDistrict.maxPerSqft !== null
                    ? `${formatGeoMonetaryValue(
                        selectedDistrict.minPerSqft,
                        displayCurrency
                      )} – ${formatGeoMonetaryValue(selectedDistrict.maxPerSqft, displayCurrency)}`
                    : 'Data not available'}
                </p>
              </div>
              <div className="glass-tile rounded-xl p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Stamp Duty ({selectedState.name})
                </span>
                <p className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-0.5">
                  {selectedState.stampDuty
                    ? formatGeoRateMetric(selectedState.stampDuty.standardRatePercent)
                    : 'Data not available'}
                </p>
              </div>
              <div className="glass-tile rounded-xl p-3">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Registration Fee
                </span>
                <p className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-0.5">
                  {selectedState.registration
                    ? formatGeoRateMetric(selectedState.registration.registrationFeePercent)
                    : 'Data not available'}
                </p>
              </div>
            </div>

            {selectedDistrict.localities.length > 0 ? (
              <div className="glass-tile rounded-2xl p-3.5 space-y-2">
                <span className="block text-xs font-semibold text-[var(--text-primary)]">
                  Micro-Markets &amp; Localities ({selectedDistrict.name})
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {selectedDistrict.localities.map((loc) => (
                    <span
                      key={loc}
                      className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                    >
                      <MapPin className="h-3 w-3 text-[var(--brand-primary)]" />
                      {loc}
                    </span>
                  ))}
                </div>
              </div>
            ) : (
              <div className="glass-tile rounded-2xl p-3.5 text-xs text-[var(--text-secondary)]">
                {selectedDistrict.localitiesNote}
              </div>
            )}

            <p className="text-[11px] text-[var(--text-muted)]">
              {selectedDistrict.taxRuleInheritanceNote}
            </p>
          </div>
        )}

        {activeTab === 'prices' && (
          <div className="space-y-3">
            {selectedDistrict.averageResidentialPerSqft ? (
              <div className="glass-tile rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    District Market Estimate ({selectedDistrict.name})
                  </span>
                  <Badge variant={getMetricProvenanceLabel(selectedDistrict.averageResidentialPerSqft).variant}>
                    {getMetricProvenanceLabel(selectedDistrict.averageResidentialPerSqft).label}
                  </Badge>
                </div>
                <p className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                  {formatGeoMonetaryValue(
                    selectedDistrict.averageResidentialPerSqft.value,
                    displayCurrency
                  )}
                  <span className="text-xs font-normal text-[var(--text-muted)]"> / sq.ft</span>
                </p>
                <p className="text-[11px] text-[var(--text-secondary)]">
                  Source: {selectedDistrict.averageResidentialPerSqft.source} · Effective{' '}
                  {selectedDistrict.averageResidentialPerSqft.effectiveDate} · Verified{' '}
                  {selectedDistrict.averageResidentialPerSqft.lastVerifiedDate}
                </p>
                {activeCity && (
                  <div className="border-t border-[var(--border-subtle)] pt-2 mt-2 text-xs">
                    <p className="font-semibold text-[var(--text-primary)]">
                      City Hub: {activeCity.name}
                    </p>
                    <p className="text-[var(--text-secondary)]">{activeCity.corridorNote}</p>
                    <p className="text-[11px] text-[var(--text-muted)] mt-1">
                      Use <strong>3D Street View</strong> on the map to zoom to angled 3D building
                      extrusions &amp; street labels. Building-specific unit prices and structural/RERA
                      safety scores are marked <strong>Data not available</strong> (never invented).
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="glass-tile rounded-2xl p-4 space-y-2 border border-dashed border-[var(--border-strong)]">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    District Price ({selectedDistrict.name})
                  </span>
                  <Badge variant="neutral">Data not available</Badge>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  District-specific sample pricing for {selectedDistrict.name} is Data not available
                  in Phase 2. See state-level reference benchmarks below or check Phase 3 updates.
                </p>
              </div>
            )}

            <PropertyPriceLayer
              regionName={`${selectedState.name} (State Reference)`}
              dataset={selectedState.propertyPrices}
              displayCurrency={displayCurrency}
            />

            {activeLocalities.length > 0 && (
              <div className="glass-tile rounded-2xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[var(--text-primary)]">
                    Micro-Market Areas ({selectedState.name})
                  </span>
                  <Badge variant="warning">Sample Market Estimate</Badge>
                </div>
                <p className="text-[11px] text-[var(--text-muted)]">
                  Illustrative area estimates (live 99acres/portal feed unavailable via free public API).
                  Click any area to fly to its location on the map.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-[260px] overflow-y-auto pr-1">
                  {activeLocalities.map((loc) => {
                    const matched = doesPriceMatchFilter(loc.avgPerSqftInr, priceFilter);
                    const selected = selectedLocalityId === loc.id;
                    return (
                      <button
                        key={loc.id}
                        type="button"
                        onClick={() => onSelectLocality(loc)}
                        className={`text-left rounded-xl px-3 py-2 border transition-colors cursor-pointer ${
                          matched
                            ? 'bg-emerald-600/12 border-emerald-500/60'
                            : selected
                              ? 'bg-[var(--brand-primary)]/12 border-[var(--brand-primary)]'
                              : 'bg-[var(--surface-card)]/90 border-[var(--border-subtle)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1.5">
                          <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                            {loc.name}
                          </span>
                          <span
                            className={`font-mono-num text-[11px] font-bold shrink-0 ${
                              matched ? 'text-emerald-700 dark:text-emerald-300' : 'text-[var(--brand-primary)]'
                            }`}
                          >
                            {formatGeoMonetaryValue(loc.avgPerSqftInr, displayCurrency)}
                          </span>
                        </div>
                        <p className="text-[10px] text-[var(--text-muted)] truncate mt-0.5">
                          {formatGeoMonetaryValue(loc.minPerSqftInr, displayCurrency)} –{' '}
                          {formatGeoMonetaryValue(loc.maxPerSqftInr, displayCurrency)} · {loc.districtName}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === 'stamp_duty' && (
          <div className="space-y-2">
            <p className="text-[11px] text-[var(--text-muted)]">
              Showing {selectedState.name} state-level Stamp Duty schedule applicable to{' '}
              {selectedDistrict.name} District.
            </p>
            <StampDutyLayer regionName={selectedState.name} dataset={selectedState.stampDuty} />
          </div>
        )}

        {activeTab === 'registration' && (
          <div className="space-y-2">
            <p className="text-[11px] text-[var(--text-muted)]">
              Showing {selectedState.name} state-level Registration Fee schedule applicable to{' '}
              {selectedDistrict.name} District.
            </p>
            {selectedState.registration ? (
              <div className="glass-tile rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Property Registration Fee
                  </span>
                  <Badge variant="success">Official Schedule</Badge>
                </div>
                <p className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                  {formatGeoRateMetric(selectedState.registration.registrationFeePercent)}
                </p>
                <p className="text-xs font-medium text-[var(--text-primary)]">
                  {selectedState.registration.capOrMinimumRule}
                </p>
                <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                  {selectedState.registration.applicableConditions.map((cond) => (
                    <li key={cond}>{cond}</li>
                  ))}
                </ul>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-secondary)]">
                  <span>
                    {selectedState.registration.governmentReferenceName} · Effective{' '}
                    {selectedState.registration.registrationFeePercent.effectiveDate} · Verified{' '}
                    {selectedState.registration.registrationFeePercent.lastVerifiedDate}
                  </span>
                  <a
                    href={selectedState.registration.officialPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    <span>Official State Portal</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>
            ) : (
              <div className="glass-tile rounded-2xl p-4 text-xs text-[var(--text-secondary)]">
                Data not available
              </div>
            )}
          </div>
        )}

        {activeTab === 'gst' && (
          <GSTLayer regionName={selectedDistrict.name} dataset={selectedState.gst} />
        )}
      </div>
    );
  }

  // Level 3: State Deep-Dive (including interactive District & City drill-down list)
  return (
    <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
            India · {selectedState.regionType} · Capital: {selectedState.capital}
          </p>
          <h3 className="font-editorial text-2xl sm:text-3xl text-[var(--text-primary)] mt-0.5">
            {selectedState.name}
          </h3>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {selectedState.dataAvailable ? (
            <>
              <Badge variant="success">Official Taxes</Badge>
              <Badge variant="warning">Market Benchmark</Badge>
            </>
          ) : (
            <Badge variant="neutral">Taxes &amp; Prices: Data not available</Badge>
          )}
        </div>
      </div>

      <Tabs
        tabs={INFO_TABS}
        activeTab={activeTab}
        onChange={onChangeTab}
        ariaLabel="Geographic region information layers"
        variant="pills"
      />

      {activeTab === 'overview' && (
        <div className="space-y-3">
          <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
            {selectedState.overviewSummary}
          </p>

          <div className="grid grid-cols-2 gap-2.5">
            <div className="glass-tile rounded-xl p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Average Property Price
              </span>
              <p className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-0.5">
                {selectedState.propertyPrices
                  ? `${formatGeoMonetaryValue(
                      selectedState.propertyPrices.averageResidentialPerSqft.value,
                      displayCurrency
                    )}/sqft`
                  : 'Data not available'}
              </p>
            </div>

            <div className="glass-tile rounded-xl p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Stamp Duty
              </span>
              <p className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-0.5">
                {selectedState.stampDuty
                  ? formatGeoRateMetric(selectedState.stampDuty.standardRatePercent)
                  : 'Data not available'}
              </p>
            </div>

            <div className="glass-tile rounded-xl p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Registration Fee
              </span>
              <p className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-0.5">
                {selectedState.registration
                  ? formatGeoRateMetric(selectedState.registration.registrationFeePercent)
                  : 'Data not available'}
              </p>
            </div>

            <div className="glass-tile rounded-xl p-3">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Supported Districts
              </span>
              <p className="font-mono-num text-base font-bold text-[var(--text-primary)] mt-0.5">
                {districtDirectory.length > 0
                  ? districtDirectory.length
                  : selectedState.supportedDistrictsCount}
              </p>
            </div>
          </div>

          <div className="glass-tile rounded-2xl p-3.5 space-y-3">
            <DistrictMap
              stateName={selectedState.name}
              districts={districtDirectory}
              selectedDistrictId={null}
              onSelectDistrict={onSelectDistrict}
              cities={activeCityMarkers}
              selectedCityId={selectedCityId}
              onSelectCity={onSelectCity}
              displayCurrency={displayCurrency}
              isLoadingDistricts={isLoadingDistricts}
            />
          </div>

          {activeLocalities.length > 0 && (
            <div className="glass-tile rounded-2xl p-3.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Hyderabad Metro Micro-Markets ({activeLocalities.length})
                </span>
                <Badge variant="warning">Sample Estimate</Badge>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {activeLocalities.map((loc) => {
                  const matched = doesPriceMatchFilter(loc.avgPerSqftInr, priceFilter);
                  return (
                    <button
                      key={loc.id}
                      type="button"
                      onClick={() => onSelectLocality(loc)}
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold border transition-colors cursor-pointer ${
                        matched
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-xs'
                          : 'bg-[var(--surface-card)] border-[var(--border-subtle)] text-[var(--text-primary)] hover:border-[var(--brand-primary)]'
                      }`}
                    >
                      {loc.name} ·{' '}
                      <span className="font-mono-num">
                        {formatGeoMonetaryValue(loc.avgPerSqftInr, displayCurrency)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="glass-tile rounded-2xl p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
              <Building2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              <span>Major Residential Cities</span>
            </div>
            {selectedState.majorCities.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {selectedState.majorCities.map((city) => (
                  <span
                    key={city}
                    className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-card)] border border-[var(--border-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]"
                  >
                    <MapPin className="h-3 w-3 text-[var(--brand-primary)]" />
                    {city}
                  </span>
                ))}
              </div>
            ) : (
              <p className="text-xs text-[var(--text-secondary)]">Data not available</p>
            )}
          </div>

          <div className="glass-tile rounded-2xl p-3.5 space-y-1.5 text-xs text-[var(--text-secondary)]">
            <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
              <Layers3 className="h-3.5 w-3.5 text-[var(--brand-primary)]" />
              <span>GST Summary (Conditional)</span>
            </div>
            <p>
              <strong>Under-Construction:</strong> 5% (non-affordable) / 1% (affordable).{' '}
              <strong>Completed / OC-Ready &amp; Resale:</strong> 0% GST. Switch to the GST tab
              for eligibility conditions.
            </p>
          </div>
        </div>
      )}

      {activeTab === 'prices' && (
        <PropertyPriceLayer
          regionName={selectedState.name}
          dataset={selectedState.propertyPrices}
          displayCurrency={displayCurrency}
        />
      )}

      {activeTab === 'stamp_duty' && (
        <StampDutyLayer regionName={selectedState.name} dataset={selectedState.stampDuty} />
      )}

      {activeTab === 'registration' && (
        <div className="space-y-3">
          {selectedState.registration ? (
            <div className="glass-tile rounded-2xl p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Property Registration Fee
                </span>
                <Badge variant="success">Official Schedule</Badge>
              </div>
              <p className="font-mono-num text-2xl font-bold text-[var(--text-primary)]">
                {formatGeoRateMetric(selectedState.registration.registrationFeePercent)}
              </p>
              <p className="text-xs font-medium text-[var(--text-primary)]">
                {selectedState.registration.capOrMinimumRule}
              </p>
              <ul className="list-disc pl-4 space-y-1 text-xs text-[var(--text-secondary)]">
                {selectedState.registration.applicableConditions.map((cond) => (
                  <li key={cond}>{cond}</li>
                ))}
              </ul>
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 border-t border-[var(--border-subtle)] pt-2 text-[11px] text-[var(--text-secondary)]">
                <div>
                  <dt className="inline font-semibold text-[var(--text-primary)]">Authority: </dt>
                  <dd className="inline">{selectedState.registration.governmentReferenceName}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-[var(--text-primary)]">Effective / Verified: </dt>
                  <dd className="inline font-mono-num">
                    {selectedState.registration.registrationFeePercent.effectiveDate} /{' '}
                    {selectedState.registration.registrationFeePercent.lastVerifiedDate}
                  </dd>
                </div>
                <div className="sm:col-span-2">
                  <a
                    href={selectedState.registration.officialPortalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-[var(--brand-primary)] hover:underline"
                  >
                    <span>Open Official Registration Portal</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </dl>
            </div>
          ) : (
            <div className="glass-tile rounded-2xl p-4 space-y-2 border border-dashed border-[var(--border-strong)]">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Registration Schedule ({selectedState.name})
                </span>
                <Badge variant="neutral">Data not available</Badge>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Registration fee data is Data not available in Phase 1/2 sample dataset for{' '}
                {selectedState.name}.
              </p>
            </div>
          )}
        </div>
      )}

      {activeTab === 'gst' && (
        <GSTLayer regionName={selectedState.name} dataset={selectedState.gst} />
      )}
    </div>
  );
}
