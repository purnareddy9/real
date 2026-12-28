import { describe, expect, it, beforeEach } from 'vitest';
import { renderToString } from 'react-dom/server';
import { useCurrencyFormatter } from '@/shared/hooks/useCurrencyFormatter';
import { resetFxRates, updateFxRate } from '@/utils/formatters';

function Probe({ currency }: { currency: 'INR' | 'USD' }) {
  const { fmt, fmtCompact, toInputDisplay, fromInputDisplay, symbol } = useCurrencyFormatter(
    currency,
    currency === 'INR' ? 'indian' : 'international'
  );
  return (
    <div
      data-symbol={symbol}
      data-fmt={fmt(9000000)}
      data-compact={fmtCompact(11286125, 2)}
      data-display={toInputDisplay(6800)}
      data-inr={fromInputDisplay(100)}
    />
  );
}

describe('useCurrencyFormatter', () => {
  beforeEach(() => {
    resetFxRates();
  });

  it('formats INR and compact L/Cr amounts cleanly', () => {
    const html = renderToString(<Probe currency="INR" />);
    expect(html).toContain('data-symbol="₹"');
    expect(html).toContain('data-fmt="₹90,00,000"');
    expect(html).toContain('data-compact="₹1.13 Cr"');
    expect(html).toContain('data-display="6800"');
    expect(html).toContain('data-inr="100"');
  });

  it('converts display and input values cleanly for USD rates', () => {
    updateFxRate('USD', 100);
    const html = renderToString(<Probe currency="USD" />);
    expect(html).toContain('data-symbol="$"');
    expect(html).toContain('data-fmt="$90,000"');
    expect(html).toContain('data-display="68"');
    expect(html).toContain('data-inr="10000"');
  });
});
