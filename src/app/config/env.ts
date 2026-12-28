export interface AppEnvironment {
  readonly appTitle: string;
  readonly appVersion: string;
  readonly baseUrl: string;
  readonly enableAnalytics: boolean;
  readonly analyticsId: string;
  readonly enableAds: boolean;
  readonly isDev: boolean;
  readonly isProd: boolean;
}

function readBoolEnv(raw: string | undefined, fallback = false): boolean {
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  return normalized === 'true' || normalized === '1' || normalized === 'yes';
}

const metaEnv = (import.meta.env ?? {}) as Record<string, string | boolean | undefined>;

export const appEnv: AppEnvironment = Object.freeze({
  appTitle:
    typeof metaEnv.VITE_APP_TITLE === 'string' && metaEnv.VITE_APP_TITLE.trim()
      ? metaEnv.VITE_APP_TITLE.trim()
      : 'PropValue',
  appVersion:
    typeof metaEnv.VITE_APP_VERSION === 'string' && metaEnv.VITE_APP_VERSION.trim()
      ? metaEnv.VITE_APP_VERSION.trim()
      : '2.0.0',
  baseUrl:
    typeof metaEnv.VITE_APP_BASE_URL === 'string' && metaEnv.VITE_APP_BASE_URL.trim()
      ? metaEnv.VITE_APP_BASE_URL.trim()
      : '/',
  enableAnalytics: readBoolEnv(
    typeof metaEnv.VITE_ENABLE_ANALYTICS === 'string' ? metaEnv.VITE_ENABLE_ANALYTICS : undefined,
    false
  ),
  analyticsId:
    typeof metaEnv.VITE_ANALYTICS_ID === 'string' ? metaEnv.VITE_ANALYTICS_ID.trim() : '',
  enableAds: readBoolEnv(
    typeof metaEnv.VITE_ENABLE_ADS === 'string' ? metaEnv.VITE_ENABLE_ADS : undefined,
    false
  ),
  isDev: Boolean(metaEnv.DEV),
  isProd: Boolean(metaEnv.PROD),
});
