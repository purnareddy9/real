import type { CountrySummaryRecord } from '../types/geographicTypes';
import type { CurrencyCode } from '@/types/property';

export const AVAILABLE_DISPLAY_CURRENCIES: readonly { code: CurrencyCode; label: string }[] = [
  { code: 'INR', label: 'INR (₹) — Indian Rupee' },
  { code: 'USD', label: 'USD ($) — US Dollar' },
  { code: 'EUR', label: 'EUR (€) — Euro' },
  { code: 'GBP', label: 'GBP (£) — British Pound' },
  { code: 'AED', label: 'AED — UAE Dirham' },
  { code: 'SGD', label: 'SGD (S$) — Singapore Dollar' },
] as const;

export const COUNTRY_CATALOG: readonly CountrySummaryRecord[] = [
  {
    iso2: 'IN',
    isoNumeric: '356',
    name: 'India',
    region: 'South Asia',
    center: [79.0, 22.4],
    zoom: 3.65,
    nativeCurrency: 'INR',
    phaseSupported: true,
    phaseLabel: 'Phase 3 Verified Statutory Taxes + Market Price Benchmarks',
    overviewSummary:
      'Explore verified state stamp duty and registration schedules across 13 high-activity states, official CBIC GST rules, lazy district boundaries across 36 states/UTs, and indicative residential market estimates.',
    totalStatesOrRegions: 36,
    sampleAveragePricePerSqftInr: {
      value: 7450,
      unit: 'INR/sq.ft',
      geographicScope: 'India Urban Benchmark (Indicative Market Composite)',
      source: 'Market Estimate · PropValue Urban Composite (NHB RESIDEX Reference)',
      sourceUrl: 'https://residex.nhbonline.org.in',
      effectiveDate: '2026-04-01',
      lastVerifiedDate: '2026-12-30',
      dataKind: 'market_estimate',
      isSampleData: true,
      notes: 'Indicative composite benchmark; select a state or district and check official portals for government Circle/Guideline values.',
    },
    stampDutySummary: 'Official state schedules verified across 13 states (4.9%–8.0% range)',
    registrationSummary: 'Official state fee rules verified across 13 states (0.5%–4.0%, state caps noted)',
    gstSummary: 'CBIC 03/2019: 1% Affordable / 5% Standard under-construction · 0% OC-Ready & resale',
  },
  {
    iso2: 'AE',
    isoNumeric: '784',
    name: 'United Arab Emirates',
    region: 'Middle East',
    center: [54.3, 24.3],
    zoom: 5.2,
    nativeCurrency: 'AED',
    phaseSupported: false,
    phaseLabel: 'Phase 4 Planned',
    overviewSummary:
      'Emirate-level DLD / ADM transfer fees and residential AED/sq.ft datasets are scheduled for Phase 4.',
    totalStatesOrRegions: 7,
    sampleAveragePricePerSqftInr: null,
    stampDutySummary: 'Data not available (Phase 4 planned)',
    registrationSummary: 'Data not available (Phase 4 planned)',
    gstSummary: 'Data not available (Phase 4 planned)',
  },
  {
    iso2: 'SG',
    isoNumeric: '702',
    name: 'Singapore',
    region: 'Southeast Asia',
    center: [103.82, 1.35],
    zoom: 9.2,
    nativeCurrency: 'SGD',
    phaseSupported: false,
    phaseLabel: 'Phase 4 Planned',
    overviewSummary:
      'District planning areas and Buyer Stamp Duty (BSD / ABSD) schedules are scheduled for Phase 4.',
    totalStatesOrRegions: 5,
    sampleAveragePricePerSqftInr: null,
    stampDutySummary: 'Data not available (Phase 4 planned)',
    registrationSummary: 'Data not available (Phase 4 planned)',
    gstSummary: 'Data not available (Phase 4 planned)',
  },
  {
    iso2: 'GB',
    isoNumeric: '826',
    name: 'United Kingdom',
    region: 'Europe',
    center: [-2.5, 54.0],
    zoom: 4.5,
    nativeCurrency: 'GBP',
    phaseSupported: false,
    phaseLabel: 'Phase 4 Planned',
    overviewSummary:
      'SDLT / LBTT / LTT regional transfer bands and county housing benchmarks are scheduled for Phase 4.',
    totalStatesOrRegions: 4,
    sampleAveragePricePerSqftInr: null,
    stampDutySummary: 'Data not available (Phase 4 planned)',
    registrationSummary: 'Data not available (Phase 4 planned)',
    gstSummary: 'Data not available (Phase 4 planned)',
  },
  {
    iso2: 'US',
    isoNumeric: '840',
    name: 'United States',
    region: 'North America',
    center: [-98.5, 39.5],
    zoom: 3.1,
    nativeCurrency: 'USD',
    phaseSupported: false,
    phaseLabel: 'Phase 4 Planned',
    overviewSummary:
      'State/county property transfer tax and closing-cost modules are scheduled for Phase 4.',
    totalStatesOrRegions: 50,
    sampleAveragePricePerSqftInr: null,
    stampDutySummary: 'Data not available (Phase 4 planned)',
    registrationSummary: 'Data not available (Phase 4 planned)',
    gstSummary: 'Data not available (Phase 4 planned)',
  },
] as const;

export const COUNTRY_BY_ISO2: Record<string, CountrySummaryRecord> = Object.fromEntries(
  COUNTRY_CATALOG.map((country) => [country.iso2, country])
);

export const COUNTRY_BY_ISO_NUMERIC: Record<string, CountrySummaryRecord> = Object.fromEntries(
  COUNTRY_CATALOG.map((country) => [country.isoNumeric, country])
);
