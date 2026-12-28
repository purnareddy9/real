import { describe, expect, it, beforeEach } from 'vitest';
import {
  CURRENCY_CONFIG,
  convertFromInr,
  convertToInr,
  formatCurrency,
  getCurrencyRateInr,
  getCurrencySymbol,
  resetFxRates,
  toEditableCurrencyValue,
  updateFxRate,
} from '@/utils/formatters';

describe('formatters & currency conversion', () => {
  beforeEach(() => {
    resetFxRates();
  });

  it('keeps INR values unchanged with Indian numbering formatting', () => {
    expect(convertFromInr(1000, 'INR')).toBe(1000);
    expect(convertToInr(6800, 'INR')).toBe(6800);
    expect(getCurrencySymbol('INR')).toBe('₹');
    expect(formatCurrency(1000, 'INR', 'indian')).toBe('₹1,000');
    expect(formatCurrency(11200000, 'INR', 'indian')).toBe('₹1,12,00,000');
  });

  it('converts INR amounts to USD using the monthly reference exchange rate instead of relabeling', () => {
    const usdRate = CURRENCY_CONFIG.USD.inrPerUnit;
    expect(usdRate).toBeCloseTo(93.2, 2);

    const converted = convertFromInr(1000, 'USD');
    expect(converted).toBeCloseTo(1000 / 93.2, 4);

    // ₹1,000 must convert to ~$10.73, NOT "$1,000"
    expect(formatCurrency(1000, 'USD', 'international')).toBe('$10.73');

    // Larger flat values format in converted whole USD
    expect(formatCurrency(9320000, 'USD', 'international')).toBe('$100,000');
    expect(getCurrencySymbol('USD')).toBe('$');
  });

  it('converts editable input fields cleanly between INR and USD', () => {
    expect(toEditableCurrencyValue(6800, 'USD')).toBe(72.96);
    expect(toEditableCurrencyValue(600000, 'USD')).toBe(6438);
    expect(convertToInr(100, 'USD')).toBeCloseTo(9320, 2);
  });

  it('allows updating and resetting monthly FX rates', () => {
    updateFxRate('USD', 100);
    expect(getCurrencyRateInr('USD')).toBe(100);
    expect(formatCurrency(1000, 'USD', 'international')).toBe('$10');
    expect(toEditableCurrencyValue(6800, 'USD')).toBe(68);
    expect(toEditableCurrencyValue(600000, 'USD')).toBe(6000);

    resetFxRates();
    expect(getCurrencyRateInr('USD')).toBe(93.2);
    expect(formatCurrency(1000, 'USD', 'international')).toBe('$10.73');
  });
});
