import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import App from '@/App';
import { createSampleOffers } from '@/data/defaults';
import { compareProperties } from '@/engine/comparisonEngine';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { LoanCalculatorView } from '@/components/loan/LoanCalculatorView';
import { TradeSplitView } from '@/components/tradesplit/TradeSplitView';
import { PropertyOfferForm } from '@/components/property/PropertyOfferForm';
import { CustomerQuoteView } from '@/components/property/CustomerQuoteView';
import type { SharedQuotePayload } from '@/services/quoteShareService';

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

  it('renders PropertyOfferForm wizard and CustomerQuoteView without throwing', () => {
    const sampleOffer = createSampleOffers()[0];
    const formHtml = renderToString(
      <PropertyOfferForm
        initialOffer={sampleOffer}
        allOffers={[sampleOffer]}
        currency="INR"
        numberingSystem="indian"
        includeOptionalExpensesInTotal={true}
        onSave={() => {}}
        onCancel={() => {}}
      />
    );
    expect(formHtml).toContain('Unit &amp; Price');
    expect(formHtml).toContain('Send Quote Link');

    const quotePayload: SharedQuotePayload = {
      v: 1,
      offer: sampleOffer,
      customerName: 'Aarav',
      customerMobile: '9876543210',
      builderTagline: 'Sample Property Quotation',
      validUntil: '2026-12-31',
      originalRackRatePerSft: sampleOffer.basicPrice.pricePerSft,
      discountApplied: 250000,
      currency: 'INR',
      numberingSystem: 'indian',
      createdAt: '2026-12-26T10:00:00.000Z',
    };
    const quoteHtml = renderToString(
      <CustomerQuoteView
        payload={quotePayload}
        savedAlready={false}
        onSaveToMyComparison={() => {}}
        onExitPreview={() => {}}
      />
    );
    expect(quoteHtml).toContain('Aarav');
    expect(quoteHtml).toContain('Save to My Comparison');
  });
});
