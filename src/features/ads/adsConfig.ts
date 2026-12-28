import { appEnv } from '@/app/config/env';
import type {
  AdPlacementDefinition,
  AdProviderId,
  AdProviderPublicConfig,
  AdRenderDecision,
  AdsConfigOverride,
  AdSlotId,
  AdsMonetizationConfig,
  AffiliateOfferItem,
  SponsoredContentItem,
} from '@/features/ads/types';

export const AD_PLACEMENTS: Readonly<Record<AdSlotId, AdPlacementDefinition>> = Object.freeze({
  home_banner: {
    id: 'home_banner',
    name: 'Homepage Banner',
    page: 'home',
    position: 'Above editorial why-propvalue section',
    visibility: { desktop: true, mobile: true },
    category: 'display',
    format: 'banner',
    placement: 'banner',
    provider: 'adsense',
    enabled: false,
    label: 'Sponsored Banner',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 100,
    responsiveSizes: ['970x90', '728x90', '320x100'],
  },
  home_below_estimator: {
    id: 'home_below_estimator',
    name: 'Homepage Below Estimator',
    page: 'home',
    position: 'Below Quick Property Cost Estimator',
    visibility: { desktop: true, mobile: true },
    category: 'display',
    format: 'in-content',
    placement: 'in-content',
    provider: 'adsense',
    enabled: false,
    label: 'Sponsored Partner Placement',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 60,
    responsiveSizes: ['728x90', '320x50'],
  },
  comparison_inline: {
    id: 'comparison_inline',
    name: 'Property Comparison Inline',
    page: 'comparison',
    position: 'Below comparison workspace',
    visibility: { desktop: true, mobile: true },
    category: 'affiliate',
    format: 'home-loan-referral',
    placement: 'in-content',
    provider: 'affiliate',
    enabled: false,
    label: 'Featured Home Loan Partners',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 100,
    responsiveSizes: ['728x90', '320x100'],
  },
  comparison_sidebar: {
    id: 'comparison_sidebar',
    name: 'Property Comparison Sidebar',
    page: 'comparison',
    position: 'Right sidebar (desktop only)',
    visibility: { desktop: true, mobile: false },
    category: 'display',
    format: 'rectangle',
    placement: 'sidebar',
    provider: 'gam',
    enabled: false,
    label: 'Sponsored Sidebar',
    desktopMinHeightPx: 250,
    mobileMinHeightPx: 100,
    responsiveSizes: ['300x250'],
  },
  loan_below_summary: {
    id: 'loan_below_summary',
    name: 'Home Loan Calculator Below Summary',
    page: 'loan',
    position: 'Below KPI summary dashboard',
    visibility: { desktop: true, mobile: true },
    category: 'affiliate',
    format: 'home-loan-referral',
    placement: 'in-content',
    provider: 'affiliate',
    enabled: false,
    label: 'Compare Home Loan Partner Rates',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 100,
    responsiveSizes: ['728x90', '320x100'],
  },
  loan_results_footer: {
    id: 'loan_results_footer',
    name: 'Home Loan Results Footer',
    page: 'loan',
    position: 'Below amortization schedule',
    visibility: { desktop: true, mobile: true },
    category: 'sponsored',
    format: 'promoted-service',
    placement: 'results',
    provider: 'direct_sponsor',
    enabled: false,
    label: 'Sponsored Financial Service',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 60,
    responsiveSizes: ['728x90', '320x50'],
  },
  calculator_results: {
    id: 'calculator_results',
    name: 'Calculator Results Footer',
    page: 'calculator',
    position: 'Below standalone breakdown card',
    visibility: { desktop: true, mobile: true },
    category: 'sponsored',
    format: 'sponsored-listing',
    placement: 'results',
    provider: 'direct_sponsor',
    enabled: false,
    label: 'Calculator Results Sponsor',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 100,
    responsiveSizes: ['728x90', '320x100'],
  },
  accounts_footer: {
    id: 'accounts_footer',
    name: 'Account Balance Footer',
    page: 'accounts',
    position: 'Below upfront cash readiness cards',
    visibility: { desktop: true, mobile: true },
    category: 'affiliate',
    format: 'financial-referral',
    placement: 'sponsored',
    provider: 'affiliate',
    enabled: false,
    label: 'Banking & FD Partner Referrals',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 60,
    responsiveSizes: ['728x90', '320x50'],
  },
  future_tools_sidebar: {
    id: 'future_tools_sidebar',
    name: 'Future Tools Sidebar',
    page: 'tools',
    position: 'Auxiliary tool sidebar',
    visibility: { desktop: true, mobile: false },
    category: 'display',
    format: 'responsive',
    placement: 'sidebar',
    provider: 'media_net',
    enabled: false,
    label: 'Partner Tool Recommendation',
    desktopMinHeightPx: 250,
    mobileMinHeightPx: 100,
    responsiveSizes: ['300x250', '320x100'],
  },
});

/** Backward compatibility alias for Phase F callers */
export const AD_SLOTS = AD_PLACEMENTS;

const VALID_PROVIDERS = new Set<AdProviderId>([
  'none',
  'adsense',
  'gam',
  'media_net',
  'direct_sponsor',
  'affiliate',
  'custom',
]);

const envProvider: AdProviderId = VALID_PROVIDERS.has(appEnv.adsProvider as AdProviderId)
  ? (appEnv.adsProvider as AdProviderId)
  : 'none';

const INITIAL_PROVIDERS: Readonly<Record<AdProviderId, AdProviderPublicConfig>> = Object.freeze({
  none: { id: 'none', name: 'None (Disabled)', enabled: false, supportsTestMode: true },
  adsense: {
    id: 'adsense',
    name: 'Google AdSense',
    enabled: appEnv.enableAds && envProvider === 'adsense',
    supportsTestMode: true,
    publicAccountId: appEnv.adsenseClientId,
  },
  gam: {
    id: 'gam',
    name: 'Google Ad Manager',
    enabled: appEnv.enableAds && envProvider === 'gam',
    supportsTestMode: true,
    publicAccountId: appEnv.gamNetworkCode,
  },
  media_net: {
    id: 'media_net',
    name: 'Media.net',
    enabled: appEnv.enableAds && envProvider === 'media_net',
    supportsTestMode: true,
    publicAccountId: appEnv.medianetCid,
  },
  direct_sponsor: {
    id: 'direct_sponsor',
    name: 'Direct Sponsored',
    enabled: appEnv.enableAds && appEnv.enableSponsoredAds,
    supportsTestMode: true,
  },
  affiliate: {
    id: 'affiliate',
    name: 'Affiliate Partners',
    enabled: appEnv.enableAds && appEnv.enableAffiliateAds,
    supportsTestMode: true,
  },
  custom: {
    id: 'custom',
    name: 'Custom Provider',
    enabled: appEnv.enableAds && envProvider === 'custom',
    supportsTestMode: true,
  },
});

/**
 * Centralized advertising & monetization configuration.
 * All real advertisements, providers, placements, affiliates, sponsored items,
 * and test previews remain disabled by default.
 */
export const defaultAdsConfig: AdsMonetizationConfig = Object.freeze({
  globalEnabled: appEnv.enableAds,
  enabled: appEnv.enableAds,
  testModeEnabled: appEnv.enableAdsTestMode,
  categories: {
    display: appEnv.enableAds,
    affiliate: appEnv.enableAds && appEnv.enableAffiliateAds,
    sponsored: appEnv.enableAds && appEnv.enableSponsoredAds,
  },
  defaultProvider: appEnv.enableAds ? envProvider : 'none',
  provider: appEnv.enableAds ? envProvider : 'none',
  adsenseClientId: appEnv.enableAds ? appEnv.adsenseClientId : '',
  providers: INITIAL_PROVIDERS,
  slots: AD_PLACEMENTS,
});

export const SAMPLE_AFFILIATE_OFFER: AffiliateOfferItem = {
  id: 'sample-affiliate-home-loan',
  title: 'Illustrative Home Loan Rate Check (Sample Referral)',
  partnerName: 'Partner Bank Network (Sample)',
  summary:
    'Sample affiliate referral block demonstrating clear partner attribution and disclosure.',
  ctaLabel: 'View Partner Offer (Sample)',
  href: '#sample-affiliate-offer',
  categoryLabel: 'Home Loan Referral',
};

export const SAMPLE_SPONSORED_ITEM: SponsoredContentItem = {
  id: 'sample-sponsored-service',
  kind: 'promoted-service',
  title: 'Independent Legal Title & RERA Audit Checklist (Sample Sponsored)',
  sponsorName: 'Property Legal Partners (Sample)',
  summary:
    'Sample sponsored placement visually separated from PropValue calculator outputs.',
  ctaLabel: 'Learn More (Sample)',
  href: '#sample-sponsored-content',
};

export function getAdSlotDefinition(slotId: AdSlotId): AdPlacementDefinition {
  return defaultAdsConfig.slots[slotId];
}

export function resolveAdRenderDecision(
  slotId: AdSlotId,
  override?: AdsConfigOverride
): AdRenderDecision {
  const placement = getAdSlotDefinition(slotId);
  const globalEnabled =
    override?.globalEnabled ?? override?.enabled ?? defaultAdsConfig.globalEnabled;
  const isTestMode = override?.testModeEnabled ?? defaultAdsConfig.testModeEnabled;
  const effectiveCategory = override?.category ?? placement?.category ?? 'display';
  const effectiveProvider = override?.provider ?? placement?.provider ?? defaultAdsConfig.defaultProvider;

  if (!placement) {
    return {
      shouldRender: false,
      mode: 'disabled',
      reason: 'unknown_slot',
      placement: AD_PLACEMENTS.home_banner,
      effectiveProvider,
      effectiveCategory,
      isTestMode,
    };
  }

  // Test mode can preview placements independently, provided placement/category/provider checks pass
  if (!globalEnabled && !isTestMode) {
    return {
      shouldRender: false,
      mode: 'disabled',
      reason: 'global_ads_disabled',
      placement,
      effectiveProvider,
      effectiveCategory,
      isTestMode,
    };
  }

  const slotEnabled = override?.slotEnabled ?? (placement.enabled || isTestMode);
  if (!slotEnabled) {
    return {
      shouldRender: false,
      mode: 'disabled',
      reason: 'placement_disabled',
      placement,
      effectiveProvider,
      effectiveCategory,
      isTestMode,
    };
  }

  const defaultCategoryFlag =
    override?.categories?.[effectiveCategory] ??
    defaultAdsConfig.categories[effectiveCategory];
  const categoryExplicitlyOff = override?.categories?.[effectiveCategory] === false;
  const categoryEnabled =
    override?.categoryEnabled ??
    (defaultCategoryFlag || (isTestMode && !categoryExplicitlyOff));

  if (!categoryEnabled) {
    return {
      shouldRender: false,
      mode: 'disabled',
      reason: `category_${effectiveCategory}_disabled`,
      placement,
      effectiveProvider,
      effectiveCategory,
      isTestMode,
    };
  }

  if (effectiveProvider === 'none') {
    return {
      shouldRender: false,
      mode: 'disabled',
      reason: 'provider_none',
      placement,
      effectiveProvider,
      effectiveCategory,
      isTestMode,
    };
  }

  const registryProviderCfg = defaultAdsConfig.providers[effectiveProvider];
  const providerEnabled =
    override?.providerEnabled ??
    (registryProviderCfg?.enabled || (isTestMode && override?.providerEnabled !== false));

  if (!providerEnabled) {
    return {
      shouldRender: false,
      mode: 'disabled',
      reason: `provider_${effectiveProvider}_disabled`,
      placement,
      effectiveProvider,
      effectiveCategory,
      isTestMode,
    };
  }

  if (isTestMode) {
    return {
      shouldRender: true,
      mode: 'sample',
      reason: 'test_mode_active',
      placement,
      effectiveProvider,
      effectiveCategory,
      isTestMode: true,
    };
  }

  return {
    shouldRender: true,
    mode: 'live',
    reason: 'live_enabled',
    placement,
    effectiveProvider,
    effectiveCategory,
    isTestMode: false,
  };
}

export function isAdSlotEnabled(slotId: AdSlotId, override?: AdsConfigOverride): boolean {
  return resolveAdRenderDecision(slotId, override).shouldRender;
}
