import type { AdProviderAdapter, AdProviderId, AdProviderPublicConfig } from '@/features/ads/types';

/**
 * Common provider adapters supporting independent multi-provider expansion.
 * No live provider SDK script is bundled or fetched unless live monetization is
 * explicitly activated and test mode is turned off.
 */
export const AD_PROVIDER_REGISTRY: Readonly<Record<AdProviderId, AdProviderAdapter>> =
  Object.freeze({
    none: {
      id: 'none',
      displayName: 'Disabled (None)',
      supportedCategories: [],
      supportsTestMode: true,
    },
    adsense: {
      id: 'adsense',
      displayName: 'Google AdSense',
      supportedCategories: ['display'],
      supportsTestMode: true,
      getScriptUrl: (cfg: AdProviderPublicConfig) =>
        cfg.publicAccountId
          ? `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(cfg.publicAccountId)}`
          : null,
    },
    gam: {
      id: 'gam',
      displayName: 'Google Ad Manager',
      supportedCategories: ['display', 'sponsored'],
      supportsTestMode: true,
      getScriptUrl: () => 'https://securepubads.g.doubleclick.net/tag/js/gpt.js',
    },
    media_net: {
      id: 'media_net',
      displayName: 'Media.net',
      supportedCategories: ['display'],
      supportsTestMode: true,
      getScriptUrl: (cfg: AdProviderPublicConfig) =>
        cfg.publicAccountId
          ? `https://contextual.media.net/dmedianet.js?cid=${encodeURIComponent(cfg.publicAccountId)}`
          : null,
    },
    direct_sponsor: {
      id: 'direct_sponsor',
      displayName: 'Direct Sponsored Placement',
      supportedCategories: ['display', 'sponsored'],
      supportsTestMode: true,
    },
    affiliate: {
      id: 'affiliate',
      displayName: 'Affiliate Partner Network',
      supportedCategories: ['affiliate'],
      supportsTestMode: true,
    },
    custom: {
      id: 'custom',
      displayName: 'Custom Ad Adapter',
      supportedCategories: ['display', 'affiliate', 'sponsored'],
      supportsTestMode: true,
    },
  });

const loadedProviderScripts = new Set<string>();

export function getAdProviderAdapter(providerId: AdProviderId): AdProviderAdapter {
  return AD_PROVIDER_REGISTRY[providerId] ?? AD_PROVIDER_REGISTRY.none;
}

/**
 * Lazy-loads a third-party provider script ONLY when live mode is active,
 * global ads & provider are enabled, test mode is OFF, and document exists.
 * Never triggers during sample/test mode or SSR.
 */
export function ensureProviderScriptLoaded(params: {
  providerId: AdProviderId;
  providerConfig: AdProviderPublicConfig;
  isLiveMode: boolean;
  isTestMode: boolean;
}): boolean {
  if (!params.isLiveMode || params.isTestMode || !params.providerConfig.enabled) {
    return false;
  }
  if (typeof document === 'undefined') return false;

  const adapter = getAdProviderAdapter(params.providerId);
  const scriptUrl = adapter.getScriptUrl?.(params.providerConfig);
  if (!scriptUrl) return false;
  if (loadedProviderScripts.has(scriptUrl)) return true;

  const existing = document.querySelector(`script[src="${scriptUrl}"]`);
  if (existing) {
    loadedProviderScripts.add(scriptUrl);
    return true;
  }

  const script = document.createElement('script');
  script.src = scriptUrl;
  script.async = true;
  script.crossOrigin = 'anonymous';
  script.dataset.adProvider = params.providerId;
  document.head.appendChild(script);
  loadedProviderScripts.add(scriptUrl);
  return true;
}
