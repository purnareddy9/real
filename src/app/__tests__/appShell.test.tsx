import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import { appEnv } from '@/app/config/env';
import { resolveSeoMetadata } from '@/app/config/seo';
import { analytics } from '@/app/services/analytics';
import {
  FEATURE_NAV_REGISTRY,
  getNavigationTabs,
  resolveOfferIdFromLocation,
  resolveSubViewFromLocation,
  resolveTabFromLocation,
} from '@/app/navigation';
import { AppProviders } from '@/app/providers/AppProviders';
import { ErrorBoundary } from '@/shared/ui';

describe('Phase E: Application Shell, Config, Navigation & Providers', () => {
  it('provides typed environment config with analytics and ads disabled by default', () => {
    expect(appEnv.appTitle).toBeTruthy();
    expect(appEnv.enableAnalytics).toBe(false);
    expect(appEnv.enableAds).toBe(false);
    expect(analytics.isEnabled()).toBe(false);
    expect(() => analytics.trackPageView('/home', 'Home')).not.toThrow();
    expect(() => analytics.trackEvent({ name: 'test_event' })).not.toThrow();
  });

  it('registers all navigation tabs cleanly and resolves direct route parameters safely', () => {
    expect(FEATURE_NAV_REGISTRY.map((t) => t.id)).toEqual([
      'home',
      'loan',
      'geo',
      'accounts',
      'settings',
    ]);
    const tabs = getNavigationTabs(5);
    expect(tabs[0].count).toBe(5);
    expect(tabs[1].lazyLoaded).toBe(true);
    expect(tabs[2].lazyLoaded).toBe(true);
    expect(tabs[0].lazyLoaded).toBe(false);

    expect(resolveTabFromLocation('', '')).toBe('home');
    expect(resolveTabFromLocation('?tab=loan', '')).toBe('loan');
    expect(resolveTabFromLocation('?tab=geo', '')).toBe('geo');
    expect(resolveTabFromLocation('?tab=accounts', '')).toBe('accounts');
    expect(resolveTabFromLocation('?tab=settings', '')).toBe('settings');
    expect(resolveTabFromLocation('', '#loan')).toBe('loan');
    expect(resolveTabFromLocation('', '#geo')).toBe('geo');
    expect(resolveTabFromLocation('', '#home-estimator')).toBe('home');
    expect(resolveTabFromLocation('?tab=unknown', '')).toBe('home');
    expect(resolveSubViewFromLocation('')).toBe('table');
    expect(resolveSubViewFromLocation('?view=form')).toBe('form');
    expect(resolveSubViewFromLocation('?view=breakdown&offerId=prop_1')).toBe('breakdown');
    expect(resolveOfferIdFromLocation('?view=breakdown&offerId=prop_1')).toBe('prop_1');
  });

  it('resolves contextual SEO metadata for tabs, subviews, and shared quotes', () => {
    const homeMeta = resolveSeoMetadata({
      activeTab: 'home',
      subView: 'table',
      hasCustomerQuote: false,
    });
    const loanMeta = resolveSeoMetadata({
      activeTab: 'loan',
      subView: 'table',
      hasCustomerQuote: false,
    });
    const geoMeta = resolveSeoMetadata({
      activeTab: 'geo',
      subView: 'table',
      hasCustomerQuote: false,
    });
    const formMeta = resolveSeoMetadata({
      activeTab: 'home',
      subView: 'form',
      hasCustomerQuote: false,
    });
    const quoteMeta = resolveSeoMetadata({
      activeTab: 'home',
      subView: 'table',
      hasCustomerQuote: true,
      quoteCustomerName: 'Aarav',
    });

    expect(homeMeta.title).toContain('PropValue');
    expect(loanMeta.title).toContain('Home Loan Calculator');
    expect(geoMeta.title).toContain('Geographic Property Intelligence');
    expect(formMeta.title).toContain('Configure Property Offer');
    expect(quoteMeta.title).toContain('Aarav');
  });

  it('renders AppProviders and ErrorBoundary fallback cleanly', () => {
    const okHtml = renderToString(
      <AppProviders>
        <div>Shell Ready</div>
      </AppProviders>
    );
    expect(okHtml).toContain('Shell Ready');

    const boundaryHtml = renderToString(
      <ErrorBoundary fallbackTitle="Test Feature Error">
        <div>Feature Content</div>
      </ErrorBoundary>
    );
    expect(boundaryHtml).toContain('Feature Content');
  });
});
