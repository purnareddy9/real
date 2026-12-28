import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  AD_PLACEMENTS,
  AD_PROVIDER_REGISTRY,
  AFFILIATE_DISCLOSURE_TEXT,
  AdSlot,
  SAMPLE_AD_CREATIVES,
  SPONSORED_BADGE_TEXT,
  defaultAdsConfig,
  ensureProviderScriptLoaded,
  isAdSlotEnabled,
  resolveAdRenderDecision,
  type AdSlotId,
} from '@/features/ads';

describe('Phase F & G: Multi-Provider Advertising & Monetization Architecture', () => {
  it('keeps live global ads, providers, categories, and scripts disabled while rendering sample preview ads in test mode', () => {
    expect(defaultAdsConfig.globalEnabled).toBe(false);
    expect(defaultAdsConfig.enabled).toBe(false);
    expect(defaultAdsConfig.testModeEnabled).toBe(true);
    expect(defaultAdsConfig.defaultProvider).toBe('none');
    expect(defaultAdsConfig.categories).toEqual({
      display: false,
      affiliate: false,
      sponsored: false,
    });
    expect(defaultAdsConfig.adsenseClientId).toBe('');

    const slotIds = Object.keys(AD_PLACEMENTS) as AdSlotId[];
    expect(slotIds).toEqual(
      expect.arrayContaining([
        'home_banner',
        'home_below_estimator',
        'comparison_inline',
        'comparison_sidebar',
        'loan_below_summary',
        'loan_results_footer',
        'calculator_results',
        'accounts_footer',
        'future_tools_sidebar',
      ])
    );

    const renderedMediaSources = new Set<string>();
    for (const id of slotIds) {
      // Sample test mode active by default: renders safe local preview creative with zero scripts
      expect(isAdSlotEnabled(id)).toBe(true);
      const html = renderToString(<AdSlot slotId={id} />);
      expect(html).toContain('data-ad-mode="sample"');
      expect(html).toContain('SAMPLE ADVERTISEMENT');
      expect(html).toContain('<img');
      expect(html).not.toContain('<script');
      renderedMediaSources.add(SAMPLE_AD_CREATIVES[id].mediaKind);

      // Explicitly turning off testModeEnabled with globalEnabled=false renders nothing
      expect(isAdSlotEnabled(id, { globalEnabled: false, testModeEnabled: false })).toBe(false);
      expect(
        renderToString(
          <AdSlot slotId={id} configOverride={{ globalEnabled: false, testModeEnabled: false }} />
        )
      ).toBe('');
    }

    expect(renderedMediaSources).toEqual(new Set(['animated-gif', 'static-image']));
  });

  it('registers independent multi-provider adapters including AdSense, GAM, Media.net, Direct Sponsor & Affiliate', () => {
    expect(Object.keys(AD_PROVIDER_REGISTRY)).toEqual(
      expect.arrayContaining([
        'none',
        'adsense',
        'gam',
        'media_net',
        'direct_sponsor',
        'affiliate',
        'custom',
      ])
    );
    expect(
      AD_PROVIDER_REGISTRY.adsense.getScriptUrl?.({
        id: 'adsense',
        name: 'Google AdSense',
        enabled: true,
        supportsTestMode: true,
        publicAccountId: 'ca-pub-0000000000000000',
      })
    ).toContain('pagead2.googlesyndication.com');
  });

  it('blocks rendering when individual placement or provider is disabled', () => {
    const placementDisabled = resolveAdRenderDecision('home_banner', {
      globalEnabled: true,
      slotEnabled: false,
      providerEnabled: true,
      categoryEnabled: true,
    });
    expect(placementDisabled.shouldRender).toBe(false);
    expect(placementDisabled.reason).toBe('placement_disabled');

    const providerDisabled = resolveAdRenderDecision('home_banner', {
      globalEnabled: true,
      slotEnabled: true,
      providerEnabled: false,
      categoryEnabled: true,
    });
    expect(providerDisabled.shouldRender).toBe(false);
    expect(providerDisabled.reason).toContain('provider_');

    expect(
      renderToString(
        <AdSlot
          slotId="home_banner"
          configOverride={{
            globalEnabled: true,
            slotEnabled: false,
            providerEnabled: true,
            categoryEnabled: true,
          }}
        />
      )
    ).toBe('');
  });

  it('blocks rendering when affiliate marketing or sponsored content category is disabled', () => {
    const affDisabled = resolveAdRenderDecision('comparison_inline', {
      globalEnabled: true,
      slotEnabled: true,
      providerEnabled: true,
      categories: { affiliate: false },
    });
    expect(affDisabled.shouldRender).toBe(false);
    expect(affDisabled.reason).toBe('category_affiliate_disabled');

    const sponsorDisabled = resolveAdRenderDecision('loan_results_footer', {
      globalEnabled: true,
      slotEnabled: true,
      providerEnabled: true,
      categories: { sponsored: false },
    });
    expect(sponsorDisabled.shouldRender).toBe(false);
    expect(sponsorDisabled.reason).toBe('category_sponsored_disabled');
  });

  it('renders SAMPLE ADVERTISEMENT previews with desktop/mobile responsiveness and disclosures in test mode without scripts', () => {
    // 1. Sample mode disabled -> renders nothing
    expect(
      renderToString(
        <AdSlot
          slotId="home_banner"
          configOverride={{ globalEnabled: false, testModeEnabled: false, slotEnabled: true }}
        />
      )
    ).toBe('');

    // 2. Display Sample mode enabled
    const displayHtml = renderToString(
      <AdSlot
        slotId="home_banner"
        configOverride={{
          testModeEnabled: true,
          slotEnabled: true,
          providerEnabled: true,
          categoryEnabled: true,
        }}
      />
    );
    expect(displayHtml).toContain('SAMPLE ADVERTISEMENT');
    expect(displayHtml).toContain('data-ad-mode="sample"');
    expect(displayHtml).toContain('970x90');
    expect(displayHtml).not.toContain('<script');

    // 3. Affiliate sample preview includes mandatory Affiliate Disclosure
    const affiliateHtml = renderToString(
      <AdSlot
        slotId="loan_below_summary"
        configOverride={{
          testModeEnabled: true,
          slotEnabled: true,
          providerEnabled: true,
          categoryEnabled: true,
        }}
      />
    );
    expect(affiliateHtml).toContain('SAMPLE ADVERTISEMENT');
    expect(affiliateHtml).toContain(AFFILIATE_DISCLOSURE_TEXT);
    expect(affiliateHtml).toContain('Partner Referral');

    // 4. Sponsored sample preview has distinct Sponsored Content label
    const sponsoredHtml = renderToString(
      <AdSlot
        slotId="loan_results_footer"
        configOverride={{
          testModeEnabled: true,
          slotEnabled: true,
          providerEnabled: true,
          categoryEnabled: true,
        }}
      />
    );
    expect(sponsoredHtml).toContain(SPONSORED_BADGE_TEXT);

    // 5. Desktop-only sidebar uses responsive hidden lg:block
    const sidebarHtml = renderToString(
      <AdSlot
        slotId="future_tools_sidebar"
        configOverride={{
          testModeEnabled: true,
          slotEnabled: true,
          providerEnabled: true,
          categoryEnabled: true,
        }}
      />
    );
    expect(sidebarHtml).toContain('hidden lg:block');

    // 6. Never loads real ad scripts in test mode or when disabled
    expect(
      ensureProviderScriptLoaded({
        providerId: 'adsense',
        providerConfig: {
          id: 'adsense',
          name: 'Google AdSense',
          enabled: true,
          supportsTestMode: true,
          publicAccountId: 'ca-pub-0000000000000000',
        },
        isLiveMode: true,
        isTestMode: true,
      })
    ).toBe(false);
  });
});
