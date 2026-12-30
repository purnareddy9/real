import { describe, expect, it, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  clearGeographicCacheForTests,
  loadCountriesGeoJson,
  loadCountryStatesGeoJson,
} from '../services/geographicDataService';
import {
  formatGeoMonetaryValue,
  formatGeoRateMetric,
  getCountryCatalog,
  getCountrySummary,
  getIndiaStateDirectory,
  getStateIntelligence,
} from '../services/propertyMetricsService';
import { GeoExplorerView } from '../GeoExplorerView';

describe('Geo Explorer Phase 1: 3D Globe, India Drill-Down & Tax Intelligence', () => {
  beforeEach(() => {
    clearGeographicCacheForTests();
  });

  it('lazily loads simplified world countries first and loads India state boundaries only on India selection', async () => {
    const countries = await loadCountriesGeoJson();
    expect(countries.features.length).toBeGreaterThan(150);
    const indiaFeature = countries.features.find((f) => f.properties.iso2 === 'IN');
    expect(indiaFeature).toBeDefined();
    expect(indiaFeature?.properties.name).toBe('India');
    expect(indiaFeature?.properties.dataAvailable).toBe(true);

    // Unsupported country returns null state boundaries in Phase 1
    const uaeStates = await loadCountryStatesGeoJson('AE');
    expect(uaeStates).toBeNull();

    // Selecting India lazily loads all 36 states & union territories and caches result
    const indiaStates = await loadCountryStatesGeoJson('IN');
    expect(indiaStates).not.toBeNull();
    expect(indiaStates?.features.length).toBe(36);
    const telangana = indiaStates?.features.find((f) => f.properties.id === '36');
    expect(telangana?.properties.name).toBe('Telangana');

    const cachedSecondCall = await loadCountryStatesGeoJson('IN');
    expect(cachedSecondCall).toBe(indiaStates);
  });

  it('decouples country catalog metadata from display currency formatting', () => {
    const catalog = getCountryCatalog();
    expect(catalog.some((c) => c.iso2 === 'IN' && c.phaseSupported)).toBe(true);
    expect(catalog.some((c) => c.iso2 === 'US' && !c.phaseSupported)).toBe(true);

    const inrFormatted = formatGeoMonetaryValue(7400, 'INR');
    const usdFormatted = formatGeoMonetaryValue(7400, 'USD');
    expect(inrFormatted).toContain('₹');
    expect(usdFormatted).toContain('$');
    expect(usdFormatted).not.toEqual(inrFormatted);
    expect(formatGeoMonetaryValue(null, 'INR')).toBe('Data not available');
  });

  it('provides sourced SAMPLE DATA for populated states and explicit "Data not available" for unpopulated states', () => {
    const telangana = getStateIntelligence('IN', '36');
    expect(telangana).not.toBeNull();
    expect(telangana?.name).toBe('Telangana');
    expect(telangana?.supportedDistrictsCount).toBe(33);
    expect(telangana?.majorCities).toContain('Hyderabad');
    expect(telangana?.propertyPrices?.averageResidentialPerSqft.isSampleData).toBe(true);
    expect(telangana?.propertyPrices?.averageResidentialPerSqft.source).toContain('SAMPLE DATA');
    expect(telangana?.propertyPrices?.averageResidentialPerSqft.effectiveDate).toBeTruthy();
    expect(telangana?.propertyPrices?.averageResidentialPerSqft.lastVerifiedDate).toBeTruthy();
    expect(telangana?.propertyPrices?.districtPricesAvailable).toBe(false);
    expect(telangana?.stampDuty?.standardRatePercent.value).toBe(5.5);
    expect(telangana?.gst?.underConstructionNonAffordable.ratePercent.value).toBe(5);
    expect(telangana?.gst?.underConstructionAffordable.ratePercent.value).toBe(1);
    expect(telangana?.gst?.completedReadyToMove.ratePercent.value).toBe(0);

    // State without Phase 1 sample metrics cleanly reports "Data not available"
    const sikkim = getStateIntelligence('IN', '11');
    expect(sikkim).not.toBeNull();
    expect(sikkim?.dataAvailable).toBe(false);
    expect(sikkim?.propertyPrices).toBeNull();
    expect(sikkim?.stampDuty).toBeNull();
    expect(sikkim?.registration).toBeNull();
    expect(formatGeoRateMetric(sikkim?.stampDuty?.standardRatePercent)).toBe('Data not available');

    expect(getCountrySummary('IN')?.name).toBe('India');
    expect(getIndiaStateDirectory().length).toBe(36);
  });

  it('renders GeoExplorerView cleanly under SSR / non-WebGL environments with accessible directory fallback', () => {
    const html = renderToString(<GeoExplorerView currency="INR" />).replace(/&amp;/g, '&');
    expect(html).toContain('3D Globe');
    expect(html).toContain('Regional Cost Explorer');
    expect(html).toContain('Accessible Geographic Explorer');
    expect(html).toContain('Country / Boundaries');
    expect(html).toContain('Display Currency (Independent)');
    expect(html).toContain('Phase 1 Disclosure');
    expect(html).toContain('SAMPLE DATA');
  });
});
