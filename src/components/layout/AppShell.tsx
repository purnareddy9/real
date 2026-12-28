import * as React from 'react';
import {
  Banknote,
  Building2,
  Home,
  Menu,
  Moon,
  Plus,
  Search,
  Settings,
  Sun,
  Wallet,
  X,
} from 'lucide-react';
import type { CurrencyCode, ThemePreference } from '@/types/property';
import { CURRENCY_CONFIG } from '@/utils/formatters';
import { getEffectiveScheme } from '@/utils/theme';
import { cn } from '@/lib/utils';
import { HighRiseBackdrop } from '@/components/layout/HighRiseBackdrop';
import { Button } from '@/components/ui/primitives';

export type SimpleTab = 'home' | 'loan' | 'accounts' | 'settings';

interface AppShellProps {
  activeTab: SimpleTab;
  onSelectTab: (tab: SimpleTab) => void;
  onAddProperty: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  currency: CurrencyCode;
  onCurrencyChange: (c: CurrencyCode) => void;
  themePreference: ThemePreference;
  onToggleTheme: () => void;
  propertiesCount: number;
  hasSampleData: boolean;
  onClearSampleData: () => void;
  children: React.ReactNode;
}

export function AppShell({
  activeTab,
  onSelectTab,
  onAddProperty,
  searchQuery,
  onSearchChange,
  currency,
  onCurrencyChange,
  themePreference,
  onToggleTheme,
  propertiesCount,
  hasSampleData,
  onClearSampleData,
  children,
}: AppShellProps) {
  const effectiveScheme = getEffectiveScheme(themePreference);

  const [navVisible, setNavVisible] = React.useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);

  const hideTimerRef = React.useRef<number | null>(null);
  const isInteractingRef = React.useRef(false);
  const mobileMenuOpenRef = React.useRef(mobileMenuOpen);
  mobileMenuOpenRef.current = mobileMenuOpen;

  const clearHideTimer = React.useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const scheduleAutoHide = React.useCallback(
    (delayMs: number) => {
      clearHideTimer();
      hideTimerRef.current = window.setTimeout(() => {
        if (mobileMenuOpenRef.current) return;
        const y = window.scrollY || document.documentElement.scrollTop || 0;
        if (y > 120 && !isInteractingRef.current) {
          setNavVisible(false);
        }
      }, delayMs);
    },
    [clearHideTimer]
  );

  React.useEffect(() => {
    let lastY =
      typeof window !== 'undefined'
        ? window.scrollY || document.documentElement.scrollTop || 0
        : 0;
    let accumDelta = 0;

    const handleScroll = () => {
      if (mobileMenuOpenRef.current) return;
      const currentY = window.scrollY || document.documentElement.scrollTop || 0;
      const step = currentY - lastY;
      lastY = currentY;

      if (currentY <= 80) {
        accumDelta = 0;
        clearHideTimer();
        setNavVisible(true);
        return;
      }

      if ((step > 0 && accumDelta < 0) || (step < 0 && accumDelta > 0)) {
        accumDelta = 0;
      }
      accumDelta += step;

      if (currentY > 120 && accumDelta > 16) {
        // After scrolling down past top header clearance, disappear right away
        accumDelta = 0;
        if (!isInteractingRef.current && !mobileMenuOpenRef.current) {
          clearHideTimer();
          setNavVisible(false);
        }
      } else if (accumDelta < -18) {
        // Scrolling back up mid-page reveals navbar for 4s before disappearing again
        accumDelta = 0;
        setNavVisible(true);
        scheduleAutoHide(4000);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      clearHideTimer();
    };
  }, [clearHideTimer, scheduleAutoHide]);

  const handleNavInteractStart = () => {
    isInteractingRef.current = true;
    clearHideTimer();
    setNavVisible(true);
  };

  const handleNavInteractEnd = () => {
    isInteractingRef.current = false;
    if (typeof window !== 'undefined') {
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      if (y > 120) {
        scheduleAutoHide(4000);
      }
    }
  };

  React.useEffect(() => {
    if (!mobileMenuOpen || typeof document === 'undefined') return;
    const lockedScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    const prevBodyOverflow = document.body.style.overflow;
    const prevBodyPosition = document.body.style.position;
    const prevBodyTop = document.body.style.top;
    const prevBodyLeft = document.body.style.left;
    const prevBodyRight = document.body.style.right;
    const prevBodyWidth = document.body.style.width;

    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.position = 'fixed';
    document.body.style.top = `-${lockedScrollY}px`;
    document.body.style.left = '0';
    document.body.style.right = '0';
    document.body.style.width = '100%';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMobileMenuOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.documentElement.style.overflow = prevHtmlOverflow;
      document.body.style.overflow = prevBodyOverflow;
      document.body.style.position = prevBodyPosition;
      document.body.style.top = prevBodyTop;
      document.body.style.left = prevBodyLeft;
      document.body.style.right = prevBodyRight;
      document.body.style.width = prevBodyWidth;
      window.scrollTo(0, lockedScrollY);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [mobileMenuOpen]);

  const tabs: Array<{
    id: SimpleTab;
    shortLabel: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'home', shortLabel: 'Home & Offers', label: 'Home, Estimator & Offer Comparison', icon: Home, count: propertiesCount },
    { id: 'loan', shortLabel: 'Home Loan', label: 'Home Loan Calculator', icon: Banknote },
    { id: 'accounts', shortLabel: 'My Account Balance', label: 'My Account Balance', icon: Wallet },
    { id: 'settings', shortLabel: 'Settings', label: 'Settings', icon: Settings },
  ];

  const handleNavClick = (tabId: SimpleTab) => {
    onSelectTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="relative min-h-screen text-[var(--text-primary)]">
      {/* Static High-Rise Buildings Skyline Backdrop */}
      <HighRiseBackdrop />

      {/* Floating Frosted-Glass Pill Top Navbar */}
      <header
        onMouseEnter={handleNavInteractStart}
        onMouseLeave={handleNavInteractEnd}
        onFocus={handleNavInteractStart}
        onBlur={handleNavInteractEnd}
        className={cn(
          'no-print fixed inset-x-0 top-3 z-[90] mx-auto w-[min(96vw,1340px)] transition-all duration-300 ease-out',
          navVisible || mobileMenuOpen
            ? 'translate-y-0 opacity-100'
            : '-translate-y-[140%] opacity-0 pointer-events-none'
        )}
      >
        <div className="glass-panel rounded-full px-3 py-2 sm:px-5 sm:py-2.5 flex items-center justify-between gap-2">
          {/* Left: Brand */}
          <button
            type="button"
            onClick={() => handleNavClick('home')}
            className="flex items-center gap-2.5 shrink-0 text-left cursor-pointer"
          >
            <div className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-[#1f242b] text-white shadow-xs">
              <Building2 className="h-4 w-4" aria-hidden="true" />
            </div>
            <div className="leading-none">
              <span className="block font-editorial text-base sm:text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                PropValue<span className="text-[var(--brand-primary)]">.</span>
              </span>
              <span className="hidden sm:block text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                Cost Intelligence
              </span>
            </div>
          </button>

          {/* Center: Desktop Primary Navigation Links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden xl:flex items-center gap-0.5 2xl:gap-1"
          >
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavClick(tab.id)}
                  aria-label={tab.label}
                  aria-current={isActive ? 'page' : undefined}
                  title={tab.label}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 2xl:px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all cursor-pointer',
                    isActive
                      ? 'bg-[#1f242b] text-white shadow-xs'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-card)]/70 hover:text-[var(--text-primary)]'
                  )}
                >
                  <span>{tab.shortLabel}</span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.2 text-[10px] tabular-nums',
                        isActive
                          ? 'bg-white/20 text-white'
                          : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Compact Utility Controls + Primary Pill CTA */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-expanded={searchOpen}
              aria-label="Toggle offer search"
              title="Search offers"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)]/80 text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
            >
              <Search className="h-3.5 w-3.5" aria-hidden="true" />
            </button>

            <label htmlFor="header-currency" className="sr-only">
              Currency
            </label>
            <select
              id="header-currency"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="hidden sm:inline-flex shrink-0 h-9 w-auto whitespace-nowrap rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)]/80 px-2.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
              title="Display Currency"
            >
              {Object.values(CURRENCY_CONFIG).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                effectiveScheme === 'dark'
                  ? 'Switch to white/light mode'
                  : 'Switch to dark mode'
              }
              title={
                effectiveScheme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)]/80 cursor-pointer"
            >
              {effectiveScheme === 'dark' ? (
                <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-slate-600" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={onAddProperty}
              className="inline-flex shrink-0 whitespace-nowrap items-center gap-1.5 rounded-full bg-[#3f4955] hover:bg-[#1f242b] px-3.5 sm:px-4 py-2 text-xs font-bold text-white shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Add Offer</span>
            </button>

            {/* Mobile / Tablet Menu Button */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-expanded={mobileMenuOpen}
              aria-label="Toggle navigation menu"
              className="flex xl:hidden h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)]/80 text-[var(--text-primary)] cursor-pointer"
            >
              {mobileMenuOpen ? (
                <X className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Menu className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
        </div>

        {/* Collapsible Search Drawer under Top Pill */}
        {searchOpen && (
          <div className="relative z-[95] mt-2 rounded-2xl border border-[var(--border-strong)] bg-[var(--surface-card)] shadow-2xl px-4 py-2.5 flex items-center gap-3">
            <Search className="h-4 w-4 text-[var(--text-muted)] shrink-0" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter offers by seller, project, facing..."
              aria-label="Filter property offers"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              className="flex-1 bg-transparent text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>
        )}

      </header>

      {/* Full-Viewport Height Mobile / Tablet Navigation Modal */}
      {mobileMenuOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation Menu"
          className="no-print fixed inset-0 z-[100] flex h-[100dvh] w-full flex-col justify-between overflow-y-auto overscroll-contain bg-[var(--surface-card)] px-5 py-5 text-[var(--text-primary)] xl:hidden"
        >
          {/* Top Modal Header */}
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-4">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="flex items-center gap-2.5 text-left cursor-pointer"
            >
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#1f242b] text-white shadow-xs">
                <Building2 className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div className="leading-none">
                <span className="block font-editorial text-lg font-semibold tracking-tight text-[var(--text-primary)]">
                  PropValue<span className="text-[var(--brand-primary)]">.</span>
                </span>
                <span className="block text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--text-muted)]">
                  Navigation
                </span>
              </div>
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onToggleTheme}
                aria-label={
                  effectiveScheme === 'dark'
                    ? 'Switch to white/light mode'
                    : 'Switch to dark mode'
                }
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] cursor-pointer"
              >
                {effectiveScheme === 'dark' ? (
                  <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
                )}
              </button>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close navigation menu"
                className="flex h-10 w-10 items-center justify-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--text-primary)] cursor-pointer"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Primary Navigation Items */}
          <nav aria-label="Mobile Navigation" className="flex-1 py-6 space-y-2.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleNavClick(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-14 w-full items-center justify-between gap-3 rounded-2xl px-4 py-3 text-base font-semibold transition-all cursor-pointer',
                    isActive
                      ? 'bg-[#1f242b] text-white shadow-sm'
                      : 'bg-[var(--surface-elevated)] text-[var(--text-primary)] hover:bg-[var(--surface-muted)]'
                  )}
                >
                  <span className="flex items-center gap-3">
                    <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-2.5 py-0.5 text-xs tabular-nums',
                        isActive ? 'bg-white/20 text-white' : 'bg-[var(--surface-muted)] text-[var(--text-secondary)]'
                      )}
                    >
                      {tab.count}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Bottom Utility & CTA Footer */}
          <div className="space-y-3 border-t border-[var(--border-subtle)] pt-4 pb-[env(safe-area-inset-bottom)]">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-[var(--surface-elevated)] px-4 py-3">
              <span className="text-sm font-medium text-[var(--text-secondary)]">
                Display Currency
              </span>
              <select
                value={currency}
                onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
                aria-label="Mobile currency selector"
                className="h-9 inline-flex items-center rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3 py-0 text-xs font-semibold leading-normal text-[var(--text-primary)]"
              >
                {Object.values(CURRENCY_CONFIG).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.code} ({c.symbol})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onAddProperty();
              }}
              className="flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#3f4955] hover:bg-[#1f242b] px-5 py-3 text-sm font-bold text-white shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Property Offer</span>
            </button>
          </div>
        </div>
      )}

      {/* Main Full-Width Content Container with Clean Top Clearance Below Floating Navbar */}
      <main className="relative z-10 mx-auto w-full max-w-[1380px] px-4 pt-20 pb-8 sm:px-7 sm:pt-24">
        {hasSampleData && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/60 bg-amber-50/75 dark:bg-amber-950/55 backdrop-blur-md px-4 py-2.5 text-xs">
            <span className="text-[var(--text-primary)]">
              <strong className="text-[var(--status-warning)]">Sample Data Loaded:</strong>{' '}
              3 demo offers (Builder Fresh Sale with East-facing &amp; floor-rise vs. Investor ₹1.12 Cr All-Inclusive) are shown. Edit them or delete sample data to start fresh.
            </span>
            <Button variant="outline" size="sm" onClick={onClearSampleData}>
              Delete Sample Data
            </Button>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
