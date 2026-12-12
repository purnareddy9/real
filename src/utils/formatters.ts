import type { CurrencyCode, NumberingSystem } from '@/types/property';

export const CURRENCY_CONFIG: Record<
  CurrencyCode,
  { symbol: string; code: CurrencyCode; label: string; defaultNumbering: NumberingSystem }
> = {
  INR: { symbol: '₹', code: 'INR', label: 'Indian Rupee (₹)', defaultNumbering: 'indian' },
  USD: { symbol: '$', code: 'USD', label: 'US Dollar ($)', defaultNumbering: 'international' },
  EUR: { symbol: '€', code: 'EUR', label: 'Euro (€)', defaultNumbering: 'international' },
  GBP: { symbol: '£', code: 'GBP', label: 'British Pound (£)', defaultNumbering: 'international' },
  AED: { symbol: 'AED', code: 'AED', label: 'UAE Dirham (AED)', defaultNumbering: 'international' },
  SGD: { symbol: 'S$', code: 'SGD', label: 'Singapore Dollar (S$)', defaultNumbering: 'international' },
};

export function formatCurrency(
  amount: number,
  currency: CurrencyCode = 'INR',
  numberingSystem: NumberingSystem = 'indian',
  options?: { maximumFractionDigits?: number; compact?: boolean }
): string {
  const safeAmount = Number.isFinite(amount) ? amount : 0;
  const locale = numberingSystem === 'indian' ? 'en-IN' : 'en-US';

  if (options?.compact && currency === 'INR' && numberingSystem === 'indian') {
    const abs = Math.abs(safeAmount);
    const sign = safeAmount < 0 ? '-' : '';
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
    }).format(safeAmount);
  }

  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    maximumFractionDigits: options?.maximumFractionDigits ?? 0,
    minimumFractionDigits: 0,
  }).format(safeAmount);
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
