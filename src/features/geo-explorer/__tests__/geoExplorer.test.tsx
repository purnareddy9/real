import { describe, expect, it, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  clearGeographicCacheForTests,
  loadCountriesGeoJson,
  loadCountryStatesGeoJson,
  loadStateDistrictsGeoJson,
} from '../services/geographicDataService';
import {
  doesPriceMatchFilter,
  formatGeoMonetaryValue,
  formatGeoRateMetric,
  getCityMarkersForRegion,
  getCountryCatalog,
  getCountrySummary,
  getDataAuditSummary,
  getDataSourceRegistry,
  getDistrictDirectoryFromGeoJson,
  getDistrictIntelligence,
  getIndiaStateDirectory,
  getLocalitiesForRegion,
  getMetricProvenanceLabel,
  getStateIntelligence,
} from '../services/propertyMetricsService';
import { DataSourceStatusPanel } from '../components/DataSourceStatusPanel';
import { GeoExplorerView } from '../GeoExplorerView';

describe('Geo Explorer Phase 1–3: Verified Tax Schedules, Market Estimates & Source Management', () => {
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

    const uaeStates = await loadCountryStatesGeoJson('AE');
    expect(uaeStates).toBeNull();

    const indiaStates = await loadCountryStatesGeoJson('IN');
    expect(indiaStates).not.toBeNull();
    expect(indiaStates?.features.length).toBe(36);
    const telangana = indiaStates?.features.find((f) => f.properties.id === '36');
    expect(telangana?.properties.name).toBe('Telangana');

    const cachedSecondCall = await loadCountryStatesGeoJson('IN');
    expect(cachedSecondCall).toBe(indiaStates);
  });

  it('lazily loads per-state district polygons only when a state is selected and resolves city markers & market metrics', async () => {
    const invalidCountryDistricts = await loadStateDistrictsGeoJson('AE', '36');
    expect(invalidCountryDistricts).toBeNull();

    const telanganaDistricts = await loadStateDistrictsGeoJson('IN', '36');
    expect(telanganaDistricts).not.toBeNull();
    expect(telanganaDistricts?.features.length).toBe(33);

    const directory = getDistrictDirectoryFromGeoJson(telanganaDistricts);
    expect(directory.some((d) => d.id === '36-536' && d.name === 'Hyderabad')).toBe(true);

    const hyderabad = getDistrictIntelligence({
      countryIso2: 'IN',
      stateId: '36',
      districtId: '36-536',
      districtsGeoJson: telanganaDistricts,
    });
    expect(hyderabad?.dataAvailable).toBe(true);
    expect(hyderabad?.averageResidentialPerSqft?.value).toBe(8900);
    expect(hyderabad?.averageResidentialPerSqft?.dataKind).toBe('market_estimate');
    expect(hyderabad?.averageResidentialPerSqft?.isSampleData).toBe(true);
    expect(hyderabad?.localities.length).toBeGreaterThan(0);

    const adilabad = getDistrictIntelligence({
      countryIso2: 'IN',
      stateId: '36',
      districtId: '36-532',
      districtsGeoJson: telanganaDistricts,
    });
    expect(adilabad?.dataAvailable).toBe(false);
    expect(adilabad?.averageResidentialPerSqft).toBeNull();

    const nationalCities = getCityMarkersForRegion('IN', null, null);
    expect(nationalCities.some((c) => c.name.includes('Mumbai'))).toBe(true);
    const tsCities = getCityMarkersForRegion('IN', '36', null);
    expect(tsCities.length).toBeGreaterThanOrEqual(2);
    expect(tsCities.every((c) => c.stateId === '36')).toBe(true);
  });

  it('distinguishes official verified statutory tax rates from market property price estimates', () => {
    const telangana = getStateIntelligence('IN', '36');
    expect(telangana).not.toBeNull();
    expect(telangana?.stampDuty?.standardRatePercent.dataKind).toBe('official_reference');
    expect(telangana?.stampDuty?.standardRatePercent.isSampleData).toBe(false);
    expect(telangana?.stampDuty?.officialPortalUrl).toBe('https://registration.telangana.gov.in');
    expect(getMetricProvenanceLabel(telangana?.stampDuty?.standardRatePercent).label).toBe('Official Schedule');

    expect(telangana?.propertyPrices?.averageResidentialPerSqft.dataKind).toBe('market_estimate');
    expect(telangana?.propertyPrices?.averageResidentialPerSqft.isSampleData).toBe(true);
    expect(getMetricProvenanceLabel(telangana?.propertyPrices?.averageResidentialPerSqft).label).toBe('Market Estimate');

    // Verify audited Phase 3 statutory updates
    const karnataka = getStateIntelligence('IN', '29');
    expect(karnataka?.registration?.registrationFeePercent.value).toBe(2.0);
    expect(karnataka?.registration?.officialPortalUrl).toBe('https://kaveri.karnataka.gov.in');

    const tamilNadu = getStateIntelligence('IN', '33');
    expect(tamilNadu?.registration?.registrationFeePercent.value).toBe(4.0);
    expect(tamilNadu?.stampDuty?.standardRatePercent.value).toBe(7.0);

    const haryana = getStateIntelligence('IN', '06');
    expect(haryana?.registration?.registrationFeePercent.value).toBe(1.0);
    expect(haryana?.registration?.capOrMinimumRule).toContain('50,000');

    // Official CBIC Notification 03/2019 GST rates
    expect(telangana?.gst?.underConstructionNonAffordable.ratePercent.value).toBe(5);
    expect(telangana?.gst?.underConstructionAffordable.ratePercent.value).toBe(1);
    expect(telangana?.gst?.completedReadyToMove.ratePercent.value).toBe(0);
    expect(telangana?.gst?.underConstructionNonAffordable.ratePercent.dataKind).toBe('official_reference');

    // Verify newly added verified Indian state tax schedules (with null/unavailable uninvented prices)
    const mp = getStateIntelligence('IN', '23');
    expect(mp?.stampDuty?.standardRatePercent.value).toBe(7.5);
    expect(mp?.registration?.registrationFeePercent.value).toBe(3.0);
    expect(mp?.propertyPrices).toBeNull();

    const odisha = getStateIntelligence('IN', '21');
    expect(odisha?.stampDuty?.standardRatePercent.value).toBe(5.0);
    expect(odisha?.stampDuty?.femaleBuyerRatePercent.value).toBe(4.0);
    expect(odisha?.registration?.registrationFeePercent.value).toBe(2.0);

    // Unpopulated state stays explicit "Data not available"
    const sikkim = getStateIntelligence('IN', '11');
    expect(sikkim).not.toBeNull();
    expect(sikkim?.dataAvailable).toBe(false);
    expect(sikkim?.propertyPrices).toBeNull();
    expect(formatGeoRateMetric(sikkim?.stampDuty?.standardRatePercent)).toBe('Data not available');
    expect(getMetricProvenanceLabel(sikkim?.stampDuty?.standardRatePercent).label).toBe('Data not available');

    expect(getCountrySummary('IN')?.name).toBe('India');
    expect(getIndiaStateDirectory().length).toBe(36);
  });

  it('maintains a verified data source registry with portal URLs, dates, and audit counts', () => {
    const summary = getDataAuditSummary();
    expect(summary.totalStates).toBe(36);
    expect(summary.verifiedTaxStates).toBe(25);
    expect(summary.pendingStates).toBe(11);
    expect(summary.marketPriceDistricts).toBe(25);

    const registry = getDataSourceRegistry();
    expect(registry.length).toBeGreaterThanOrEqual(27);
    for (const entry of registry) {
      expect(entry.officialPortalUrl).toMatch(/^https:\/\//);
      expect(entry.effectiveDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(entry.lastVerifiedDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }

    const panelHtml = renderToString(<DataSourceStatusPanel />).replace(/&amp;/g, '&');
    expect(panelHtml).toContain('Verified Data Sources & Update Management');
    expect(panelHtml).toContain('CBIC Notification No. 03/2019');
    expect(panelHtml).toContain('Export Audit JSON');
  });

  it('focuses country catalog cleanly on India and decouples display currency formatting', () => {
    const catalog = getCountryCatalog();
    expect(catalog.map((c) => c.iso2)).toEqual(['IN']);
    expect(catalog[0].phaseSupported).toBe(true);

    const inrFormatted = formatGeoMonetaryValue(7400, 'INR');
    const usdFormatted = formatGeoMonetaryValue(7400, 'USD');
    expect(inrFormatted).toContain('₹');
    expect(usdFormatted).toContain('$');
    expect(usdFormatted).not.toEqual(inrFormatted);
    expect(formatGeoMonetaryValue(null, 'INR')).toBe('Data not available');
  });

  it('renders GeoExplorerView focused directly on India states & districts under SSR', () => {
    const html = renderToString(<GeoExplorerView currency="INR" />)
      .replace(/<!-- -->/g, '')
      .replace(/&amp;/g, '&');
    expect(html).toContain('3D Globe');
    expect(html).toContain('Regional Cost Explorer');
    expect(html).toContain('25 Official State Tax Schedules');
    expect(html).toContain('State / Union Territory (India)');
    expect(html).toContain('Data Sources & Audit (29)');
    expect(html).toContain('Flat Budget Filter');
    expect(html).toContain('Data Provenance');
  });

  it('filters Hyderabad micro-market localities accurately by budget range for green highlighting', () => {
    const hydLocalities = getLocalitiesForRegion('IN', '36', '36-536');
    expect(hydLocalities.length).toBeGreaterThanOrEqual(10);
    expect(hydLocalities.some((l) => l.name.includes('Miyapur') && l.avgPerSqftInr === 5200)).toBe(true);
    expect(hydLocalities.some((l) => l.name.includes('Gachibowli') && l.avgPerSqftInr === 10000)).toBe(true);
    expect(hydLocalities.every((l) => l.isSampleData === true)).toBe(true);

    const budgetFilter = { enabled: true, minInrPerSqft: 4500, maxInrPerSqft: 6500 };
    const matched = hydLocalities.filter((l) => doesPriceMatchFilter(l.avgPerSqftInr, budgetFilter));
    expect(matched.some((l) => l.name.includes('Miyapur'))).toBe(true);
    expect(matched.some((l) => l.name.includes('Kompally'))).toBe(true);
    expect(matched.some((l) => l.name.includes('Gachibowli'))).toBe(false);
    expect(doesPriceMatchFilter(null, budgetFilter)).toBe(false);
  });
});
