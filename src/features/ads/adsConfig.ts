import { appEnv } from '@/app/config/env';

export type AdPlacementKind =
  | 'banner'
  | 'in-content'
  | 'sidebar'
  | 'results'
  | 'sponsored';

export type AdProviderKind = 'none' | 'adsense' | 'custom';

export type AdSlotId =
  | 'home_below_estimator'
  | 'home_banner'
  | 'comparison_inline'
  | 'comparison_sidebar'
  | 'loan_below_summary'
  | 'loan_results_footer'
  | 'calculator_results'
  | 'accounts_footer'
  | 'future_tools_sidebar';

export interface AdSlotDefinition {
  readonly id: AdSlotId;
  readonly page: 'home' | 'comparison' | 'loan' | 'calculator' | 'accounts' | 'tools';
  readonly placement: AdPlacementKind;
  readonly enabled: boolean;
  readonly label: string;
  readonly desktopMinHeightPx: number;
  readonly mobileMinHeightPx: number;
  readonly responsiveSizes: readonly string[];
  readonly providerSlotId?: string;
}

export interface AdsGlobalConfig {
  readonly enabled: boolean;
  readonly provider: AdProviderKind;
  readonly adsenseClientId: string;
  readonly slots: Readonly<Record<AdSlotId, AdSlotDefinition>>;
}

export const AD_SLOTS: Readonly<Record<AdSlotId, AdSlotDefinition>> = Object.freeze({
  home_below_estimator: {
    id: 'home_below_estimator',
    page: 'home',
    placement: 'in-content',
    enabled: false,
    label: 'Sponsored Partner Placement',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 60,
    responsiveSizes: ['728x90', '320x50'],
  },
  home_banner: {
    id: 'home_banner',
    page: 'home',
    placement: 'banner',
    enabled: false,
    label: 'Sponsored Banner',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 100,
    responsiveSizes: ['970x90', '728x90', '320x100'],
  },
  comparison_inline: {
    id: 'comparison_inline',
    page: 'comparison',
    placement: 'in-content',
    enabled: false,
    label: 'Featured Lender / Property Partner',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 100,
    responsiveSizes: ['728x90', '320x100'],
  },
  comparison_sidebar: {
    id: 'comparison_sidebar',
    page: 'comparison',
    placement: 'sidebar',
    enabled: false,
    label: 'Sponsored Sidebar',
    desktopMinHeightPx: 250,
    mobileMinHeightPx: 100,
    responsiveSizes: ['300x250', '320x100'],
  },
  loan_below_summary: {
    id: 'loan_below_summary',
    page: 'loan',
    placement: 'in-content',
    enabled: false,
    label: 'Home Loan Partner Rates',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 100,
    responsiveSizes: ['728x90', '320x100'],
  },
  loan_results_footer: {
    id: 'loan_results_footer',
    page: 'loan',
    placement: 'results',
    enabled: false,
    label: 'Sponsored Financial Offer',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 60,
    responsiveSizes: ['728x90', '320x50'],
  },
  calculator_results: {
    id: 'calculator_results',
    page: 'calculator',
    placement: 'results',
    enabled: false,
    label: 'Calculator Results Sponsor',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 100,
    responsiveSizes: ['728x90', '320x100'],
  },
  accounts_footer: {
    id: 'accounts_footer',
    page: 'accounts',
    placement: 'sponsored',
    enabled: false,
    label: 'Banking & FD Partner',
    desktopMinHeightPx: 90,
    mobileMinHeightPx: 60,
    responsiveSizes: ['728x90', '320x50'],
  },
  future_tools_sidebar: {
    id: 'future_tools_sidebar',
    page: 'tools',
    placement: 'sidebar',
    enabled: false,
    label: 'Partner Tool Recommendation',
    desktopMinHeightPx: 250,
    mobileMinHeightPx: 100,
    responsiveSizes: ['300x250', '320x100'],
  },
});

const metaEnv = (import.meta.env ?? {}) as Record<string, string | undefined>;
const rawProvider = (metaEnv.VITE_ADS_PROVIDER ?? '').trim().toLowerCase();
const resolvedProvider: AdProviderKind =
  appEnv.enableAds && (rawProvider === 'adsense' || rawProvider === 'custom')
    ? rawProvider
    : 'none';

/**
 * Centralized advertising configuration.
 * Globally disabled by default; loads no ad scripts, trackers, or cookies.
 */
export const defaultAdsConfig: AdsGlobalConfig = Object.freeze({
  enabled: appEnv.enableAds,
  provider: resolvedProvider,
  adsenseClientId:
    appEnv.enableAds && typeof metaEnv.VITE_ADSENSE_CLIENT_ID === 'string'
      ? metaEnv.VITE_ADSENSE_CLIENT_ID.trim()
      : '',
  slots: AD_SLOTS,
});

export interface AdsConfigOverride {
  enabled?: boolean;
  provider?: AdProviderKind;
  slotEnabled?: boolean;
}

export function getAdSlotDefinition(slotId: AdSlotId): AdSlotDefinition {
  return defaultAdsConfig.slots[slotId];
}

export function isAdSlotEnabled(
  slotId: AdSlotId,
  override?: AdsConfigOverride
): boolean {
  const globalEnabled = override?.enabled ?? defaultAdsConfig.enabled;
  if (!globalEnabled) return false;

  const provider = override?.provider ?? defaultAdsConfig.provider;
  if (provider === 'none') return false;

  const slot = getAdSlotDefinition(slotId);
  if (!slot) return false;

  return override?.slotEnabled ?? slot.enabled;
}
