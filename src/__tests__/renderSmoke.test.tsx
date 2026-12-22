import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import App from '@/App';
import { createSampleOffers } from '@/data/defaults';
import { compareProperties } from '@/engine/comparisonEngine';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { LoanCalculatorView } from '@/components/loan/LoanCalculatorView';
import { TradeSplitView } from '@/components/tradesplit/TradeSplitView';

describe('UI render smoke tests', () => {
  it('renders App root without throwing', () => {
    const html = renderToString(<App />);
    expect(html.length).toBeGreaterThan(100);
    expect(html).toContain('Cheaper by Valuation');
    expect(html).toContain('Cheaper by Total Amount');
    expect(html).toContain('Home Loan Calculator');
  });

  it('renders DashboardView without throwing', () => {
    const analysis = compareProperties(createSampleOffers());
    const html = renderToString(
      <DashboardView
        analysis={analysis}
        currency="INR"
        numberingSystem="indian"
        onAddProperty={() => {}}
        onOpenComparison={() => {}}
        onEditProperty={() => {}}
      />
    );
    expect(html).toContain('Cheaper by Valuation');
    expect(html).toContain('Cheaper by Total Amount');
  });

  it('renders LoanCalculatorView without throwing', () => {
    const html = renderToString(
      <LoanCalculatorView currency="INR" numberingSystem="indian" />
    );
    expect(html).toContain('Home Loan Calculator');
    expect(html).toContain('Loan Strategy Comparison');
    expect(html).toContain('Year-wise Summary');
  });

  it('renders TradeSplitView without throwing', () => {
    const html = renderToString(
      <TradeSplitView currency="INR" numberingSystem="indian" />
    );
    expect(html).toContain('TradeSplit');
    expect(html).toContain('Gross Trading Profit');
    expect(html).toContain('Distributable Profit');
  });
});
