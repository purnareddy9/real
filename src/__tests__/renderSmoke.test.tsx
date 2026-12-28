import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import App from '@/App';
import { createSampleOffers, createSampleSavedComparison, DEFAULT_APP_SETTINGS } from '@/data/defaults';
import { compareProperties } from '@/engine/comparisonEngine';
import { ComparisonView } from '@/components/comparison/ComparisonView';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { LoanCalculatorView } from '@/components/loan/LoanCalculatorView';
import { TradeSplitView } from '@/components/tradesplit/TradeSplitView';
import { PropertyOfferForm } from '@/components/property/PropertyOfferForm';
import { StandaloneCalculatorView } from '@/components/calculator/StandaloneCalculatorView';
import { SavedComparisonsView } from '@/components/saved/SavedComparisonsView';
import { SettingsView } from '@/components/settings/SettingsView';
import { CustomerQuoteView } from '@/components/property/CustomerQuoteView';
import type { SharedQuotePayload } from '@/services/quoteShareService';

describe('UI render smoke tests', () => {
  it('renders App root without throwing', () => {
    const html = renderToString(<App />);
    expect(html.length).toBeGreaterThan(100);
    expect(html).toContain('Your dream house costs');
    expect(html).toContain('Cost Estimator');
    expect(html).toContain('Cheaper by Valuation');
    expect(html).toContain('Cheaper by Total Amount');
    expect(html).toContain('Home Loan Calculator');
    expect(html).toContain('My Account Balance');
    expect(html).not.toContain('TradeSplit (F&amp;O)');
    expect(html).not.toContain('Charts &amp; Insights');
    expect(html).not.toContain('Saved Groups');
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
    expect(html).toContain('View Scenarios');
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

  it('renders ComparisonView, StandaloneCalculatorView, SavedComparisonsView, and SettingsView without throwing', () => {
    const offers = createSampleOffers();
    const analysis = compareProperties(offers);
    const savedGroup = createSampleSavedComparison();

    const compareHtml = renderToString(
      <ComparisonView
        allOffers={offers}
        activePropertyIds={offers.map((o) => o.id)}
        analysis={analysis}
        searchQuery=""
        currency="INR"
        numberingSystem="indian"
        onTogglePropertyInComparison={() => {}}
        onAddProperty={() => {}}
        onEditProperty={() => {}}
        onDuplicateProperty={() => {}}
        onDeleteProperty={() => {}}
        onInspectBreakdown={() => {}}
        onSaveComparisonGroup={() => {}}
        onImportResult={() => {}}
      />
    );
    expect(compareHtml).toContain('Comparison Overview');
    expect(compareHtml).toContain('Client Quote Studio');
    expect(compareHtml).toContain('Send Quote');
    expect(compareHtml).toContain('Work Order vs Full Reg (51/49)');
    expect(compareHtml).not.toContain('Account Balances &amp; Token');
    expect(compareHtml).not.toContain('My Account Balances, Investments');

    const calcHtml = renderToString(
      <StandaloneCalculatorView
        offers={offers}
        selectedOfferId={offers[0].id}
        currency="INR"
        numberingSystem="indian"
        includeOptionalExpensesInTotal={true}
        onSelectOffer={() => {}}
        onEditOffer={() => {}}
        onDuplicateOffer={() => {}}
        onAddOffer={() => {}}
      />
    );
    expect(calcHtml).toContain('Cost Calculator');
    expect(calcHtml).toContain('Audit (');

    const savedHtml = renderToString(
      <SavedComparisonsView
        comparisons={[savedGroup]}
        allOffers={offers}
        currency="INR"
        numberingSystem="indian"
        includeOptionalExpensesInTotal={true}
        onCreateComparison={() => {}}
        onUpdateComparison={() => {}}
        onDuplicateComparison={() => {}}
        onDeleteComparison={() => {}}
        onLoadComparison={() => {}}
      />
    );
    expect(savedHtml).toContain(savedGroup.name);

    const settingsHtml = renderToString(
      <SettingsView
        settings={DEFAULT_APP_SETTINGS}
        themePreference="light"
        hasSampleData={true}
        allOffers={offers}
        comparisons={[savedGroup]}
        activePropertyIds={offers.map((o) => o.id)}
        onUpdateSettings={() => {}}
        onChangeThemePreference={() => {}}
        onImportResult={() => {}}
        onDeleteSampleData={() => {}}
        onRestoreSampleData={() => {}}
        onClearAllData={() => {}}
      />
    );
    expect(settingsHtml).toContain('Appearance');
  });
});
