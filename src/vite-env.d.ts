/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_TITLE?: string;
  readonly VITE_APP_VERSION?: string;
  readonly VITE_ENABLE_ANALYTICS?: string;
  readonly VITE_ANALYTICS_ID?: string;
  readonly VITE_ENABLE_ADS?: string;
  readonly VITE_ADS_PROVIDER?: string;
  readonly VITE_ADSENSE_CLIENT_ID?: string;
  readonly VITE_APP_BASE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
