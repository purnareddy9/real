export type AdProviderId =
  | 'none'
  | 'adsense'
  | 'gam'
  | 'media_net'
  | 'direct_sponsor'
  | 'affiliate'
  | 'custom';

export type AdCategory = 'display' | 'affiliate' | 'sponsored';

export type DisplayAdFormat = 'banner' | 'rectangle' | 'responsive' | 'in-content';

export type AffiliateAdFormat =
  | 'product-recommendation'
  | 'financial-referral'
  | 'home-loan-referral'
  | 'service-referral'
  | 'sponsored-external-link';

export type SponsoredAdFormat =
  | 'sponsored-listing'
  | 'sponsored-article'
  | 'promoted-service';

export type AdFormat = DisplayAdFormat | AffiliateAdFormat | SponsoredAdFormat;

/** Compatibility alias from Phase F */
export type AdPlacementKind = AdCategory | DisplayAdFormat | 'sidebar' | 'results';
/** Compatibility alias from Phase F */
export type AdProviderKind = AdProviderId;

export type AdSlotId =
  | 'home_banner'
  | 'home_below_estimator'
  | 'comparison_inline'
  | 'comparison_sidebar'
  | 'loan_below_summary'
  | 'loan_results_footer'
  | 'calculator_results'
  | 'accounts_footer'
  | 'future_tools_sidebar';

export interface AdVisibilityConfig {
  readonly desktop: boolean;
  readonly mobile: boolean;
}

export interface AdPlacementDefinition {
  readonly id: AdSlotId;
  readonly name: string;
  readonly page: 'home' | 'comparison' | 'loan' | 'calculator' | 'accounts' | 'tools';
  readonly position: string;
  readonly visibility: AdVisibilityConfig;
  readonly category: AdCategory;
  readonly format: AdFormat;
  /** Compatibility alias for Phase F placement label */
  readonly placement: AdPlacementKind;
  readonly provider: AdProviderId;
  readonly enabled: boolean;
  readonly label: string;
  readonly desktopMinHeightPx: number;
  readonly mobileMinHeightPx: number;
  readonly responsiveSizes: readonly string[];
  readonly providerSlotId?: string;
}

export interface AdProviderPublicConfig {
  readonly id: AdProviderId;
  readonly name: string;
  readonly enabled: boolean;
  readonly supportsTestMode: boolean;
  /** Non-secret public publisher/network identifier (e.g. ca-pub-XXXX) */
  readonly publicAccountId?: string;
}

export interface AffiliateOfferItem {
  readonly id: string;
  readonly title: string;
  readonly partnerName: string;
  readonly summary: string;
  readonly ctaLabel: string;
  readonly href: string;
  readonly categoryLabel: string;
}

export interface SponsoredContentItem {
  readonly id: string;
  readonly kind: SponsoredAdFormat;
  readonly title: string;
  readonly sponsorName: string;
  readonly summary: string;
  readonly ctaLabel?: string;
  readonly href?: string;
}

export interface AdsMonetizationConfig {
  readonly globalEnabled: boolean;
  /** Backward-compatibility alias for globalEnabled */
  readonly enabled: boolean;
  readonly testModeEnabled: boolean;
  readonly categories: {
    readonly display: boolean;
    readonly affiliate: boolean;
    readonly sponsored: boolean;
  };
  readonly defaultProvider: AdProviderId;
  /** Backward-compatibility alias for defaultProvider */
  readonly provider: AdProviderId;
  readonly adsenseClientId: string;
  readonly providers: Readonly<Record<AdProviderId, AdProviderPublicConfig>>;
  readonly slots: Readonly<Record<AdSlotId, AdPlacementDefinition>>;
}

export interface AdsConfigOverride {
  globalEnabled?: boolean;
  /** Compatibility alias for globalEnabled */
  enabled?: boolean;
  testModeEnabled?: boolean;
  provider?: AdProviderId;
  providerEnabled?: boolean;
  slotEnabled?: boolean;
  categoryEnabled?: boolean;
  category?: AdCategory;
  categories?: Partial<AdsMonetizationConfig['categories']>;
}

export interface AdRenderDecision {
  readonly shouldRender: boolean;
  readonly mode: 'disabled' | 'sample' | 'live';
  readonly reason: string;
  readonly placement: AdPlacementDefinition;
  readonly effectiveProvider: AdProviderId;
  readonly effectiveCategory: AdCategory;
  readonly isTestMode: boolean;
}

export interface AdProviderAdapter {
  readonly id: AdProviderId;
  readonly displayName: string;
  readonly supportedCategories: readonly AdCategory[];
  readonly supportsTestMode: boolean;
  readonly getScriptUrl?: (config: AdProviderPublicConfig) => string | null;
}

export const AFFILIATE_DISCLOSURE_TEXT =
  'Affiliate Disclosure: PropValue may earn a commission if you apply or purchase through partner referral links, at no extra cost to you. Calculator outputs and rankings remain independent.';

export const SPONSORED_BADGE_TEXT = 'SPONSORED CONTENT';
