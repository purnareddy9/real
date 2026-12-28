import * as React from 'react';
import type { CurrencyCode, NumberingSystem } from '@/types/property';

export const FX_RATE_LAST_UPDATED = 'Dec 2026';

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  {
    symbol: string;
    code: CurrencyCode;
    label: string;
    defaultNumbering: NumberingSystem;
    inrPerUnit: number;
  }
> = {
  INR: {
    symbol: '₹',
    code: 'INR',
    label: 'Indian Rupee (₹)',
    defaultNumbering: 'indian',
    inrPerUnit: 1,
  },
  USD: {
    symbol: '$',
    code: 'USD',
    label: 'US Dollar ($)',
    defaultNumbering: 'international',
    inrPerUnit: 93.2,
  },
  EUR: {
    symbol: '€',
    code: 'EUR',
    label: 'Euro (€)',
    defaultNumbering: 'international',
    inrPerUnit: 99.7,
  },
  GBP: {
    symbol: '£',
    code: 'GBP',
    label: 'British Pound (£)',
    defaultNumbering: 'international',
    inrPerUnit: 119.3,
  },
  AED: {
    symbol: 'AED',
    code: 'AED',
    label: 'UAE Dirham (AED)',
    defaultNumbering: 'international',
    inrPerUnit: 25.25,
  },
  SGD: {
    symbol: 'S$',
    code: 'SGD',
    label: 'Singapore Dollar (S$)',
    defaultNumbering: 'international',
    inrPerUnit: 71.7,
  },
};

const FX_STORAGE_KEY = 'propvalue.fxRates.v1';

const DEFAULT_FX_RATES: Record<CurrencyCode, number> = {
  INR: 1,
  USD: CURRENCY_CONFIG.USD.inrPerUnit,
  EUR: CURRENCY_CONFIG.EUR.inrPerUnit,
  GBP: CURRENCY_CONFIG.GBP.inrPerUnit,
  AED: CURRENCY_CONFIG.AED.inrPerUnit,
  SGD: CURRENCY_CONFIG.SGD.inrPerUnit,
};

const fxListeners = new Set<() => void>();
let cachedRatesSnapshot: Record<CurrencyCode, number> = { ...DEFAULT_FX_RATES };
let fxInitialized = false;

function loadStoredFxRates(): Record<CurrencyCode, number> {
  if (typeof window === 'undefined') return DEFAULT_FX_RATES;
  try {
    const raw = window.localStorage.getItem(FX_STORAGE_KEY);
    if (!raw) return DEFAULT_FX_RATES;
    const parsed = JSON.parse(raw) as Partial<Record<CurrencyCode, unknown>>;
    const next = { ...DEFAULT_FX_RATES };
    (Object.keys(DEFAULT_FX_RATES) as CurrencyCode[]).forEach((code) => {
      if (code === 'INR') return;
      const val = Number(parsed[code]);
      if (Number.isFinite(val) && val > 0) {
        next[code] = val;
      }
    });
    return next;
  } catch {
    return DEFAULT_FX_RATES;
  }
}

export function getActiveFxRates(): Record<CurrencyCode, number> {
  if (!fxInitialized && typeof window !== 'undefined') {
    cachedRatesSnapshot = loadStoredFxRates();
    fxInitialized = true;
  }
  return cachedRatesSnapshot;
}

export function getCurrencyRateInr(currency: CurrencyCode): number {
  if (currency === 'INR') return 1;
  const rate = getActiveFxRates()[currency];
  return Number.isFinite(rate) && rate > 0 ? rate : CURRENCY_CONFIG[currency].inrPerUnit;
}

function notifyFxListeners() {
  for (const fn of fxListeners) fn();
}

export function updateFxRate(currency: CurrencyCode, inrPerUnit: number): void {
  if (currency === 'INR') return;
  const safeRate = Number.isFinite(inrPerUnit) && inrPerUnit > 0 ? inrPerUnit : DEFAULT_FX_RATES[currency];
  const next = { ...getActiveFxRates(), [currency]: Math.round(safeRate * 100) / 100 };
  cachedRatesSnapshot = next;
  fxInitialized = true;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(FX_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }
  notifyFxListeners();
}

export function resetFxRates(): void {
  cachedRatesSnapshot = { ...DEFAULT_FX_RATES };
  fxInitialized = true;
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(FX_STORAGE_KEY);
    } catch {
      // Ignore
    }
  }
  notifyFxListeners();
}

function subscribeFxRates(listener: () => void): () => void {
  fxListeners.add(listener);
  return () => {
    fxListeners.delete(listener);
  };
}

export function useFxRates(): Record<CurrencyCode, number> {
  return React.useSyncExternalStore(
    subscribeFxRates,
    getActiveFxRates,
    () => DEFAULT_FX_RATES
  );
}

export function getCurrencySymbol(currency: CurrencyCode = 'INR'): string {
  return CURRENCY_CONFIG[currency]?.symbol ?? '₹';
}

/**
 * Converts an internal INR amount into the selected display currency
 * using the active INR-per-unit exchange rate.
 */
export function convertFromInr(
  amountInInr: number,
  currency: CurrencyCode = 'INR'
): number {
  const safe = Number.isFinite(amountInInr) ? amountInInr : 0;
  if (currency === 'INR') return safe;
  const rate = getCurrencyRateInr(currency);
  return safe / rate;
}

/**
 * Converts an amount entered in the active display currency back to INR.
 */
export function convertToInr(
  amountInDisplayCurrency: number,
  currency: CurrencyCode = 'INR'
): number {
  const safe = Number.isFinite(amountInDisplayCurrency) ? amountInDisplayCurrency : 0;
  if (currency === 'INR') return safe;
  const rate = getCurrencyRateInr(currency);
  return safe * rate;
}

/**
 * Converts an internal INR amount to a cleanly rounded editable number
 * for display-currency input controls (whole units when >= 1000, 2 decimals otherwise).
 */
export function toEditableCurrencyValue(
  amountInInr: number,
  currency: CurrencyCode = 'INR'
): number {
  const raw = convertFromInr(amountInInr, currency);
  if (currency === 'INR') return Math.round(raw * 100) / 100;
  const abs = Math.abs(raw);
  if (abs >= 1000) return Math.round(raw);
  return Math.round(raw * 100) / 100;
}

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'INR',
  numberingSystem: NumberingSystem = 'indian',
  options?: { maximumFractionDigits?: number; compact?: boolean }
): string {
  const safeInr = Number.isFinite(amount) ? amount : 0;
  const displayAmount = convertFromInr(safeInr, currency);
  const locale = currency === 'INR' && numberingSystem === 'indian' ? 'en-IN' : numberingSystem === 'indian' ? 'en-IN' : 'en-US';

  if (options?.compact && currency === 'INR' && numberingSystem === 'indian') {
    const abs = Math.abs(displayAmount);
    const sign = displayAmount < 0 ? '-' : '';
    if (abs >= 1e7) {
      return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
    }
    if (abs >= 1e5) {
      return `${sign}₹${(abs / 1e5).toFixed(2)} L`;
    }
  } else if (options?.compact) {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency,
      notation: 'compact',
      maximumFractionDigits: 2,
    }).format(displayAmount);
  }

  const absDisplay = Math.abs(displayAmount);
  const defaultDecimals =
    currency !== 'INR' && absDisplay > 0 && absDisplay < 1000 ? 2 : 0;

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: options?.maximumFractionDigits ?? defaultDecimals,
    minimumFractionDigits: 0,
  }).format(displayAmount);
}

export function formatNumber(
  value: number,
  numberingSystem: NumberingSystem = 'indian',
  maximumFractionDigits = 2
): string {
  const safe = Number.isFinite(value) ? value : 0;
  const locale = numberingSystem === 'indian' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    maximumFractionDigits,
  }).format(safe);
}

export function formatPercent(value: number, decimals = 1): string {
  const safe = Number.isFinite(value) ? value : 0;
  return `${safe.toFixed(decimals)}%`;
}

export function roundCurrency(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.round(value * 100) / 100;
}
