import type * as React from 'react';
import { Banknote, Globe2, Home, Settings, Wallet } from 'lucide-react';

export type SimpleTab = 'home' | 'loan' | 'geo' | 'accounts' | 'settings';
export type CompareSubView = 'table' | 'form' | 'breakdown';

export interface FeatureNavRegistration {
  id: SimpleTab;
  shortLabel: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  showPropertiesCount?: boolean;
  lazyLoaded: boolean;
}

export interface NavigationTabItem extends FeatureNavRegistration {
  count?: number;
}

export const FEATURE_NAV_REGISTRY: readonly FeatureNavRegistration[] = [
  {
    id: 'home',
    shortLabel: 'Home & Offers',
    label: 'Home, Estimator & Offer Comparison',
    icon: Home,
    showPropertiesCount: true,
    lazyLoaded: false,
  },
  {
    id: 'loan',
    shortLabel: 'Home Loan',
    label: 'Home Loan Calculator',
    icon: Banknote,
    lazyLoaded: true,
  },
  {
    id: 'geo',
    shortLabel: 'Geo Explorer',
    label: '3D Globe & Geographic Property Explorer',
    icon: Globe2,
    lazyLoaded: true,
  },
  {
    id: 'accounts',
    shortLabel: 'My Account Balance',
    label: 'My Account Balance',
    icon: Wallet,
    lazyLoaded: true,
  },
  {
    id: 'settings',
    shortLabel: 'Settings',
    label: 'Settings',
    icon: Settings,
    lazyLoaded: true,
  },
] as const;

const VALID_TABS = new Set<SimpleTab>(['home', 'loan', 'geo', 'accounts', 'settings']);

export function isValidTab(value: string | null | undefined): value is SimpleTab {
  return Boolean(value && VALID_TABS.has(value as SimpleTab));
}

export function getNavigationTabs(propertiesCount: number): NavigationTabItem[] {
  return FEATURE_NAV_REGISTRY.map((item) => ({
    ...item,
    count: item.showPropertiesCount ? propertiesCount : undefined,
  }));
}

/**
 * Resolves initial route from URL (`?tab=loan` or `#loan`) cleanly while keeping `/` mapped to `home`.
 * Does not treat homepage section anchors like `#home-estimator` or `#home-compare` as tab switches.
 */
export function resolveTabFromLocation(search?: string, hash?: string): SimpleTab {
  if (typeof window === 'undefined' && search === undefined && hash === undefined) {
    return 'home';
  }
  const s = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  const h = hash ?? (typeof window !== 'undefined' ? window.location.hash : '');

  try {
    const params = new URLSearchParams(s);
    const queryTab = params.get('tab');
    if (isValidTab(queryTab)) return queryTab;
  } catch {
    // ignore malformed query strings
  }

  const normalizedHash = h.replace(/^#\/?/, '').trim();
  if (isValidTab(normalizedHash)) {
    return normalizedHash;
  }

  return 'home';
}

export function resolveInfoPageFromLocation(search?: string): string | null {
  if (typeof window === 'undefined' && search === undefined) {
    return null;
  }
  const s = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  try {
    const val = new URLSearchParams(s).get('info');
    return val ? val.trim() : null;
  } catch {
    return null;
  }
}

export function resolveSubViewFromLocation(search?: string): CompareSubView {
  if (typeof window === 'undefined' && search === undefined) {
    return 'table';
  }
  const s = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  try {
    const val = new URLSearchParams(s).get('view');
    if (val === 'form' || val === 'breakdown') return val;
  } catch {
    // ignore malformed query strings
  }
  return 'table';
}

export function resolveOfferIdFromLocation(search?: string): string | null {
  if (typeof window === 'undefined' && search === undefined) {
    return null;
  }
  const s = search ?? (typeof window !== 'undefined' ? window.location.search : '');
  try {
    const val = new URLSearchParams(s).get('offerId');
    return val ? val.trim() : null;
  } catch {
    return null;
  }
}

export interface SyncUrlOptions {
  subView?: CompareSubView;
  offerId?: string | null;
  mode?: 'push' | 'replace';
}

export function syncUrlWithTab(
  tab: SimpleTab,
  infoPage?: string | null,
  options: SyncUrlOptions = {}
): void {
  if (typeof window === 'undefined' || !window.history) return;
  try {
    const { subView = 'table', offerId = null, mode = 'replace' } = options;
    const url = new URL(window.location.href);

    if (infoPage) {
      url.searchParams.set('info', infoPage);
      url.searchParams.delete('tab');
      url.searchParams.delete('view');
      url.searchParams.delete('offerId');
    } else if (tab !== 'home') {
      url.searchParams.delete('info');
      url.searchParams.set('tab', tab);
      url.searchParams.delete('view');
      url.searchParams.delete('offerId');
    } else if (subView === 'form' || subView === 'breakdown') {
      url.searchParams.delete('info');
      url.searchParams.delete('tab');
      url.searchParams.set('view', subView);
      if (offerId) {
        url.searchParams.set('offerId', offerId);
      } else {
        url.searchParams.delete('offerId');
      }
    } else {
      url.searchParams.delete('info');
      url.searchParams.delete('tab');
      url.searchParams.delete('view');
      url.searchParams.delete('offerId');
    }

    const nextState = {
      tab,
      subView: tab === 'home' ? subView : 'table',
      infoPage: infoPage ?? null,
      offerId: tab === 'home' && subView !== 'table' ? offerId ?? null : null,
    };

    const nextUrl = url.toString();
    const currentUrl = window.location.href;
    if (mode === 'push' && nextUrl !== currentUrl && window.history.pushState) {
      window.history.pushState(nextState, '', nextUrl);
    } else if (window.history.replaceState) {
      window.history.replaceState(nextState, '', nextUrl);
    }
  } catch {
    // ignore URL errors in restricted contexts
  }
}
