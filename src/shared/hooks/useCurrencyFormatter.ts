import * as React from 'react';
import type { CurrencyCode, NumberingSystem } from '@/types/property';
import {
  convertToInr,
  formatCurrency,
  formatNumber,
  formatPercent,
  getCurrencyRateInr,
  getCurrencySymbol,
  roundCurrency,
  toEditableCurrencyValue,
} from '@/utils/formatters';

export interface CurrencyFormatterHelpers {
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  symbol: string;
  rateInr: number;
  fmt: (amountInInr: number, maximumFractionDigits?: number) => string;
  fmtCompact: (amountInInr: number, maxDecimals?: number) => string;
  fmtNumber: (value: number, maximumFractionDigits?: number) => string;
  fmtPercent: (value: number, decimals?: number) => string;
  toInputDisplay: (amountInInr: number) => number;
  fromInputDisplay: (displayValue: number) => number;
}

/**
 * Shared formatter hook providing INR<->active-currency display helpers,
 * Indian L/Cr compact formatting, and editable input conversions.
 */
export function useCurrencyFormatter(
  currency: CurrencyCode,
  numberingSystem: NumberingSystem
): CurrencyFormatterHelpers {
  return React.useMemo(() => {
    const symbol = getCurrencySymbol(currency);
    const rateInr = getCurrencyRateInr(currency);

    const fmt = (amountInInr: number, maximumFractionDigits?: number) =>
      formatCurrency(amountInInr, currency, numberingSystem, {
        maximumFractionDigits,
      });

    const fmtCompact = (amountInInr: number, maxDecimals = 2) => {
      if (currency === 'INR' && numberingSystem === 'indian') {
        const abs = Math.abs(amountInInr);
        const sign = amountInInr < 0 ? '-' : '';
        if (abs >= 1e7) {
          return `${sign}₹${Number((abs / 1e7).toFixed(maxDecimals))} Cr`;
        }
        if (abs >= 1e5) {
          return `${sign}₹${Number((abs / 1e5).toFixed(maxDecimals))}L`;
        }
        if (abs >= 1e3) {
          return `${sign}₹${Number((abs / 1e3).toFixed(1))}k`;
        }
        return fmt(amountInInr);
      }
      return formatCurrency(amountInInr, currency, numberingSystem, {
        compact: true,
      });
    };

    const fmtNumber = (value: number, maximumFractionDigits = 2) =>
      formatNumber(value, numberingSystem, maximumFractionDigits);

    const toInputDisplay = (amountInInr: number) =>
      toEditableCurrencyValue(amountInInr, currency);

    const fromInputDisplay = (displayValue: number) =>
      roundCurrency(convertToInr(Math.max(0, displayValue), currency));

    return {
      currency,
      numberingSystem,
      symbol,
      rateInr,
      fmt,
      fmtCompact,
      fmtNumber,
      fmtPercent: formatPercent,
      toInputDisplay,
      fromInputDisplay,
    };
  }, [currency, numberingSystem]);
}
