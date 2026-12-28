export {
  AD_PLACEMENTS,
  AD_SLOTS,
  SAMPLE_AFFILIATE_OFFER,
  SAMPLE_SPONSORED_ITEM,
  defaultAdsConfig,
  getAdSlotDefinition,
  isAdSlotEnabled,
  resolveAdRenderDecision,
} from '@/features/ads/adsConfig';
export {
  AD_PROVIDER_REGISTRY,
  ensureProviderScriptLoaded,
  getAdProviderAdapter,
} from '@/features/ads/providers/providerRegistry';
export { AdSlot, type AdSlotProps } from '@/features/ads/AdSlot';
export { SampleAdPreview } from '@/features/ads/components/SampleAdPreview';
export {
  SAMPLE_AD_CREATIVES,
  getSampleCreativeForSlot,
  type SampleAdCreative,
  type SampleCreativeMediaKind,
} from '@/features/ads/sampleCreatives';
export {
  AFFILIATE_DISCLOSURE_TEXT,
  SPONSORED_BADGE_TEXT,
  type AdCategory,
  type AdFormat,
  type AdPlacementDefinition,
  type AdPlacementKind,
  type AdProviderAdapter,
  type AdProviderId,
  type AdProviderKind,
  type AdProviderPublicConfig,
  type AdRenderDecision,
  type AdSlotId,
  type AdVisibilityConfig,
  type AdsConfigOverride,
  type AdsMonetizationConfig,
  type AffiliateAdFormat,
  type AffiliateOfferItem,
  type SponsoredAdFormat,
  type SponsoredContentItem,
} from '@/features/ads/types';
