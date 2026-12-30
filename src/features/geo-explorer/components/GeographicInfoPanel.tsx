import { Building2, Compass, Layers3, MapPin } from 'lucide-react';
import { Badge, Button, Tabs, type TabOption } from '@/shared/ui';
import type { CurrencyCode } from '@/types/property';
import {
  formatGeoMonetaryValue,
  formatGeoRateMetric,
} from '../services/propertyMetricsService';
import type {
  CountrySummaryRecord,
  GeoInfoTab,
  GeoLevel,
  StateIntelligenceRecord,
} from '../types/geographicTypes';
import { GSTLayer } from './GSTLayer';
import { PropertyPriceLayer } from './PropertyPriceLayer';
import { StampDutyLayer } from './StampDutyLayer';

interface GeographicInfoPanelProps {
  level: GeoLevel;
  selectedCountry: CountrySummaryRecord | null;
  selectedState: StateIntelligenceRecord | null;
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
  onSelectIndia: () => void;
  onSelectState: (stateId: string) => void;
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
  displayCurrency,
  activeTab,
  onChangeTab,
  indiaStateDirectory,
  onSelectIndia,
  onSelectState,
}: GeographicInfoPanelProps) {
  // Level 1: Globe Overview (no country selected)
  if (level === 'globe' || !selectedCountry) {
    return (
      <div className="glass-panel rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
              Phase 1 Intelligence Panel
            </p>
            <h3 className="font-editorial text-2xl text-[var(--text-primary)] mt-0.5">
              Select a Country to Explore
            </h3>
          </div>
          <Badge variant="primary">3D Globe Active</Badge>
        </div>

        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
          Rotate or zoom the 3D globe and click <strong>India</strong> to inspect state
          boundaries, sample residential price benchmarks, stamp duty, registration rules, and
          under-construction vs ready-to-move GST treatments.
        </p>

        <div className="glass-tile rounded-2xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[var(--text-primary)]">
                India — State Intelligence Active
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                36 States &amp; Union Territories mapped · Phase 1 Sample Dataset
              </p>
            </div>
            <Badge variant="success">Supported</Badge>
          </div>
          <Button
            type="button"
            variant="default"
            className="w-full"
            onClick={onSelectIndia}
          >
            <Compass className="h-4 w-4" />
            <span>Explore India Map &amp; State Rules</span>
          </Button>
        </div>

        <div className="glass-tile rounded-2xl p-4 space-y-2 text-xs text-[var(--text-secondary)]">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-[var(--text-primary)]">Phase Rollout</span>
            <Badge variant="neutral">Phase 1</Badge>
          </div>
          <p>
            District boundaries &amp; city pins launch in <strong>Phase 2</strong>; verified
            state-by-state government stamp/registration feeds follow in <strong>Phase 3</strong>;
            UAE, Singapore, UK, and US datasets arrive in <strong>Phase 4</strong>.
          </p>
        </div>
      </div>
    );
  }

  // Country Selected without State Selected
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
          <Badge variant={selectedCountry.phaseSupported ? 'warning' : 'neutral'}>
            {selectedCountry.phaseSupported ? 'SAMPLE DATA' : 'Data not available'}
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
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                Quick Jump — Sample States ({populatedIndiaStates.length})
              </h4>
              <span className="text-[11px] text-[var(--text-muted)]">Click map or chip</span>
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

  // State Selected Deep-Dive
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
        <Badge variant={selectedState.dataAvailable ? 'warning' : 'neutral'}>
          {selectedState.dataAvailable ? 'SAMPLE DATA · Phase 1' : 'Data not available'}
        </Badge>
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
                {selectedState.supportedDistrictsCount}
              </p>
            </div>
          </div>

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
                <Badge variant="warning">SAMPLE DATA</Badge>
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
                  <dt className="inline font-semibold text-[var(--text-primary)]">Source: </dt>
                  <dd className="inline">{selectedState.registration.governmentReferenceName}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold text-[var(--text-primary)]">Verified: </dt>
                  <dd className="inline font-mono-num">
                    {selectedState.registration.registrationFeePercent.lastVerifiedDate}
                  </dd>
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
                Registration fee data is Data not available in Phase 1 sample dataset for{' '}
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
