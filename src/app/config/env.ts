export interface AppEnvironment {
  readonly appTitle: string;
  readonly appVersion: string;
  readonly baseUrl: string;
  readonly enableAnalytics: boolean;
  readonly analyticsId: string;
  readonly enableAds: boolean;
  readonly enableAdsTestMode: boolean;
  readonly enableAffiliateAds: boolean;
  readonly enableSponsoredAds: boolean;
  readonly adsProvider: string;
  readonly adsenseClientId: string;
  readonly gamNetworkCode: string;
  readonly medianetCid: string;
  readonly isDev: boolean;
  readonly isProd: boolean;
}

function readBoolEnv(raw: string | undefined, fallback = false): boolean {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

function readStrEnv(raw: string | undefined, fallback = ''): string {
  return typeof raw === 'string' && raw.trim() ? raw.trim() : fallback;
}

const metaEnv = (import.meta.env ?? {}) as Record<string, string | boolean | undefined>;

export const appEnv: AppEnvironment = Object.freeze({
  appTitle: readStrEnv(metaEnv.VITE_APP_TITLE as string | undefined, 'PropValue'),
  appVersion: readStrEnv(metaEnv.VITE_APP_VERSION as string | undefined, '2.0.0'),
  baseUrl: readStrEnv(metaEnv.VITE_APP_BASE_URL as string | undefined, '/'),
  enableAnalytics: readBoolEnv(metaEnv.VITE_ENABLE_ANALYTICS as string | undefined, false),
  analyticsId: readStrEnv(metaEnv.VITE_ANALYTICS_ID as string | undefined, ''),
  enableAds: readBoolEnv(metaEnv.VITE_ENABLE_ADS as string | undefined, false),
  enableAdsTestMode: readBoolEnv(metaEnv.VITE_ADS_TEST_MODE as string | undefined, false),
  enableAffiliateAds: readBoolEnv(metaEnv.VITE_ENABLE_AFFILIATE_ADS as string | undefined, false),
  enableSponsoredAds: readBoolEnv(metaEnv.VITE_ENABLE_SPONSORED_ADS as string | undefined, false),
  adsProvider: readStrEnv(metaEnv.VITE_ADS_PROVIDER as string | undefined, 'none'),
  adsenseClientId: readStrEnv(metaEnv.VITE_ADSENSE_CLIENT_ID as string | undefined, ''),
  gamNetworkCode: readStrEnv(metaEnv.VITE_GAM_NETWORK_CODE as string | undefined, ''),
  medianetCid: readStrEnv(metaEnv.VITE_MEDIANET_CID as string | undefined, ''),
  isDev: Boolean(metaEnv.DEV),
  isProd: Boolean(metaEnv.PROD),
});
