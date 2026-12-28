export { appEnv, type AppEnvironment } from '@/app/config/env';
export {
  DEFAULT_SEO_METADATA,
  TAB_SEO_METADATA,
  resolveSeoMetadata,
  applySeoMetadata,
  type SeoMetadata,
} from '@/app/config/seo';
export { analytics, type AnalyticsEvent, type AnalyticsAdapter } from '@/app/services/analytics';
export {
  FEATURE_NAV_REGISTRY,
  getNavigationTabs,
  isValidTab,
  resolveInfoPageFromLocation,
  resolveTabFromLocation,
  syncUrlWithTab,
  type SimpleTab,
  type CompareSubView,
  type FeatureNavRegistration,
  type NavigationTabItem,
} from '@/app/navigation';
export { useAppState, type ConfirmState } from '@/app/state/useAppState';
export { AppProviders, useAppConfig } from '@/app/providers/AppProviders';
