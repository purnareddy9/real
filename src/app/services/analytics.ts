import { appEnv } from '@/app/config/env';

export interface AnalyticsEvent {
  name: string;
  category?: string;
  label?: string;
  value?: number;
  metadata?: Record<string, string | number | boolean>;
}

export interface AnalyticsAdapter {
  isEnabled: () => boolean;
  trackPageView: (routeId: string, title: string) => void;
  trackEvent: (event: AnalyticsEvent) => void;
}

type GtagFn = (command: string, target: string, params?: Record<string, unknown>) => void;

function getWindowGtag(): GtagFn | null {
  if (typeof window === 'undefined') return null;
  const candidate = (window as unknown as { gtag?: GtagFn }).gtag;
  return typeof candidate === 'function' ? candidate : null;
}

/**
 * Centralized optional analytics gateway.
 * Strictly disabled by default unless VITE_ENABLE_ANALYTICS=true and VITE_ANALYTICS_ID is set.
 */
export const analytics: AnalyticsAdapter = {
  isEnabled() {
    return appEnv.enableAnalytics && Boolean(appEnv.analyticsId);
  },
  trackPageView(routeId: string, title: string) {
    if (!analytics.isEnabled()) return;
    const gtag = getWindowGtag();
    gtag?.('event', 'page_view', {
      page_path: routeId,
      page_title: title,
      send_to: appEnv.analyticsId,
    });
  },
  trackEvent(event: AnalyticsEvent) {
    if (!analytics.isEnabled()) return;
    const gtag = getWindowGtag();
    gtag?.('event', event.name, {
      event_category: event.category,
      event_label: event.label,
      value: event.value,
      ...event.metadata,
    });
  },
};
