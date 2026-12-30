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

export const DEFAULT_GEO_COUNTRY_CODE = 'IN';

export const COUNTRY_CATALOG: readonly CountrySummaryRecord[] = [
  {
    iso2: 'IN',
    isoNumeric: '356',
    name: 'India',
    region: 'States & Districts Explorer',
    center: [79.0, 22.4],
    zoom: 3.75,
    nativeCurrency: 'INR',
    phaseSupported: true,
    phaseLabel: 'India Focus — 36 States/UTs & 726 Districts',
    overviewSummary:
      'Explore all 36 Indian States & Union Territories and 726 districts on an interactive 3D globe: verified stamp duty & registration portals, CBIC GST schedules, and market benchmark estimates.',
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
      notes: 'Indicative urban composite; select any Indian state or district for official stamp duty portals & local figures.',
    },
    stampDutySummary: 'Official state schedules verified across 25 States & UTs',
    registrationSummary: 'Official state registration fees & caps verified across 25 States & UTs',
    gstSummary: 'CBIC 03/2019: 1% Affordable / 5% Standard under-construction · 0% OC-Ready & resale',
  },
] as const;

export const COUNTRY_BY_ISO2: Record<string, CountrySummaryRecord> = Object.fromEntries(
  COUNTRY_CATALOG.map((country) => [country.iso2, country])
);

export const COUNTRY_BY_ISO_NUMERIC: Record<string, CountrySummaryRecord> = Object.fromEntries(
  COUNTRY_CATALOG.map((country) => [country.isoNumeric, country])
);
