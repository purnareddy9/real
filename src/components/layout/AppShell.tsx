import * as React from 'react';
import {
  Banknote,
  BarChart3,
  Building2,
  FolderKanban,
  Moon,
  Plus,
  Scale,
  Search,
  Settings,
  Sun,
  TrendingUp,
} from 'lucide-react';
import type { CurrencyCode, ThemePreference } from '@/types/property';
import { CURRENCY_CONFIG } from '@/utils/formatters';
import { getEffectiveScheme } from '@/utils/theme';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/primitives';

export type SimpleTab = 'compare' | 'charts' | 'loan' | 'tradesplit' | 'saved' | 'settings';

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
  savedCount: number;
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
  savedCount,
  hasSampleData,
  onClearSampleData,
  children,
}: AppShellProps) {
  const effectiveScheme = getEffectiveScheme(themePreference);

  const tabs: Array<{
    id: SimpleTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }> = [
    { id: 'compare', label: 'Calculator & Comparison', icon: Scale, count: propertiesCount },
    { id: 'charts', label: 'Charts & Insights', icon: BarChart3 },
    { id: 'loan', label: 'Home Loan Calculator', icon: Banknote },
    { id: 'tradesplit', label: 'TradeSplit (F&O)', icon: TrendingUp },
    { id: 'saved', label: 'Saved Groups', icon: FolderKanban, count: savedCount },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[var(--surface-canvas)] text-[var(--text-primary)]">
      {/* Executive Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/95 backdrop-blur-md shadow-xs">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0f294a] to-[#1d4ed8] text-white shadow-sm">
              <Building2 className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight text-[var(--brand-navy)]">
                  PropValue
                </span>
                <span className="hidden sm:inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-[#1d4ed8] border border-blue-200/70">
                  Quote &amp; Compare
                </span>
              </div>
              <span className="hidden sm:block text-[11px] text-[var(--text-muted)]">
                Residential Property Cost Intelligence &amp; Client Quotations
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <search className="hidden md:block">
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Filter offers..."
                  aria-label="Filter property offers"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  className="h-9 w-48 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] pl-8 pr-2.5 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                />
              </div>
            </search>

            <label htmlFor="header-currency" className="sr-only">
              Currency
            </label>
            <select
              id="header-currency"
              value={currency}
              onChange={(e) => onCurrencyChange(e.target.value as CurrencyCode)}
              className="h-9 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 text-xs font-medium text-[var(--text-primary)] cursor-pointer"
              title="Display Currency"
            >
              {Object.values(CURRENCY_CONFIG).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol})
                </option>
              ))}
            </select>

            <Button
              variant="outline"
              size="icon"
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
              className="h-9 w-9"
            >
              {effectiveScheme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
              )}
            </Button>

            <Button size="sm" onClick={onAddProperty}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              Add Offer
            </Button>
          </div>
        </div>

        {/* Mobile Filter Bar */}
        <div className="border-t border-[var(--border-subtle)] px-4 py-2 md:hidden">
          <search>
            <div className="relative">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Filter offers by seller, project, facing..."
                aria-label="Filter property offers"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                className="h-9 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] pl-8 pr-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
              />
            </div>
          </search>
        </div>

        {/* Modern Segmented Navigation Bar */}
        <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/80">
          <nav
            aria-label="Views"
            className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-3 py-1.5 sm:px-6"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onSelectTab(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'flex min-h-9 items-center gap-2 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs sm:text-sm font-medium transition-all cursor-pointer',
                    isActive
                      ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--surface-card)] hover:text-[var(--text-primary)]'
                  )}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {typeof tab.count === 'number' && tab.count > 0 && (
                    <span
                      className={cn(
                        'rounded-full px-1.5 py-0.5 text-[11px] tabular-nums',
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
        </div>
      </header>

      {/* Main Workspace */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-5 sm:px-6">
        {hasSampleData && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300/60 bg-[var(--status-warning-bg)] px-3.5 py-2 text-xs">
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
