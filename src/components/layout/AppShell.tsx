import * as React from 'react';
import {
  ArrowRight,
  Banknote,
  BarChart3,
  Building2,
  FolderKanban,
  Moon,
  Plus,
  Scale,
  Search,
  Send,
  Settings,
  Sun,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { CurrencyCode, ThemePreference } from '@/types/property';
import { CURRENCY_CONFIG } from '@/utils/formatters';
import { getEffectiveScheme } from '@/utils/theme';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/primitives';

export type SimpleTab =
  | 'compare'
  | 'charts'
  | 'loan'
  | 'accounts'
  | 'tradesplit'
  | 'saved'
  | 'settings';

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
    { id: 'compare', label: 'Compare Offers', icon: Scale, count: propertiesCount },
    { id: 'charts', label: 'Charts & Insights', icon: BarChart3 },
    { id: 'loan', label: 'Home Loan Calculator', icon: Banknote },
    { id: 'accounts', label: 'My Account Balance', icon: Wallet },
    { id: 'tradesplit', label: 'TradeSplit (F&O)', icon: TrendingUp },
    { id: 'saved', label: 'Saved Groups', icon: FolderKanban, count: savedCount },
    { id: 'settings', label: 'Settings', icon: Settings },
  ];

  const activeTabMeta = tabs.find((t) => t.id === activeTab) ?? tabs[0];

  return (
    <div className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)] lg:p-5">
      <div className="mx-auto flex min-h-screen lg:min-h-[calc(100vh-2.5rem)] max-w-[1440px] flex-col lg:flex-row bg-[var(--surface-card)] lg:rounded-[28px] lg:border lg:border-white/80 shadow-bento overflow-x-clip">
        {/* Desktop Sticky Floating Sidebar */}
        <aside className="hidden lg:flex lg:sticky lg:top-5 lg:self-start lg:h-[calc(100vh-2.5rem)] lg:rounded-l-[28px] w-64 shrink-0 flex-col justify-between bg-[var(--surface-elevated)] border-r border-[var(--border-subtle)] p-5 overflow-y-auto">
          <div className="space-y-6">
            <div className="flex items-center gap-2.5 px-1">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#5564e8] via-[#7c6ae6] to-[#f472b6] text-white shadow-sm">
                <Building2 className="h-4.5 w-4.5" aria-hidden="true" />
              </div>
              <div>
                <span className="text-lg font-extrabold tracking-tight text-[var(--brand-navy)]">
                  PropValue<span className="text-[#5564e8]">.</span>
                </span>
              </div>
            </div>

            <nav aria-label="Primary Sidebar" className="space-y-1.5">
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
                      'flex w-full items-center justify-between gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-all cursor-pointer',
                      isActive
                        ? 'bg-[var(--surface-card)] text-[var(--brand-primary)] font-semibold shadow-sm border-r-4 border-[var(--brand-primary)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--surface-card)]/70 hover:text-[var(--text-primary)]'
                    )}
                  >
                    <span className="flex items-center gap-2.5 truncate">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span className="truncate">{tab.label}</span>
                    </span>
                    {typeof tab.count === 'number' && tab.count > 0 && (
                      <span
                        className={cn(
                          'rounded-full px-2 py-0.5 text-[11px] tabular-nums',
                          isActive
                            ? 'bg-indigo-50 text-[#5564e8]'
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

          {/* Sidebar Bottom Promo Card */}
          <div className="rounded-2xl bg-[var(--surface-card)] border border-[var(--border-subtle)] p-4 text-center shadow-bento space-y-2.5">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-indigo-50 text-[#5564e8]">
              <Send className="h-4.5 w-4.5" aria-hidden="true" />
            </div>
            <p className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
              Build &amp; Share Instant Buyer Quotes
            </p>
            <p className="text-[11px] text-[var(--text-muted)]">
              Create transparent WhatsApp cost sheets in seconds.
            </p>
            <button
              type="button"
              onClick={onAddProperty}
              aria-label="Create new property offer"
              className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-[#5564e8] text-white shadow-sm hover:bg-[#4453d6] transition-colors cursor-pointer"
            >
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </aside>

        {/* Main Content Column */}
        <div className="flex-1 flex flex-col min-w-0 bg-[var(--surface-card)] lg:rounded-r-[28px]">
          {/* Clean Top Workspace Header */}
          <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--surface-card)]/95 backdrop-blur-md lg:rounded-tr-[28px]">
            <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-7">
              <div className="flex items-center gap-3">
                <div className="flex lg:hidden h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-tr from-[#5564e8] via-[#7c6ae6] to-[#f472b6] text-white">
                  <Building2 className="h-4.5 w-4.5" aria-hidden="true" />
                </div>
                <div>
                  <h1 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--text-primary)]">
                    {activeTabMeta.label}
                  </h1>
                  <p className="hidden sm:block text-[11px] text-[var(--text-muted)]">
                    PropValue Real Estate Cost Intelligence
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <search className="hidden md:block">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => onSearchChange(e.target.value)}
                      placeholder="Search offers, projects..."
                      aria-label="Filter property offers"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      className="h-10 w-56 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] pl-9 pr-4 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:bg-[var(--surface-card)] focus:border-[var(--brand-primary)]"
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
                  className="h-10 rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] cursor-pointer"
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
                  className="h-10 w-10 rounded-xl border-[var(--border-subtle)] bg-[var(--surface-elevated)]"
                >
                  {effectiveScheme === 'dark' ? (
                    <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  ) : (
                    <Moon className="h-4 w-4 text-slate-600" aria-hidden="true" />
                  )}
                </Button>

                <Button size="sm" onClick={onAddProperty} className="rounded-xl shadow-sm">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  Add Offer
                </Button>
              </div>
            </div>

            {/* Mobile Filter + Nav */}
            <div className="border-t border-[var(--border-subtle)] px-4 py-2 md:hidden">
              <search>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]"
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
                    className="h-9 w-full rounded-full border border-[var(--border-subtle)] bg-[var(--surface-elevated)] pl-8 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)]"
                  />
                </div>
              </search>
            </div>

            <div className="lg:hidden border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/80">
              <nav
                aria-label="Views"
                className="flex items-center gap-1.5 overflow-x-auto px-3 py-1.5"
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
                        'flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer',
                        isActive
                          ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-card)]'
                      )}
                    >
                      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{tab.label}</span>
                      {typeof tab.count === 'number' && tab.count > 0 && (
                        <span
                          className={cn(
                            'rounded-full px-1.5 py-0.5 text-[10px] tabular-nums',
                            isActive ? 'bg-white/20 text-white' : 'bg-[var(--surface-muted)]'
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
          <main className="w-full flex-1 px-4 py-5 sm:px-7 sm:py-6">
            {hasSampleData && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-300/50 bg-[var(--status-warning-bg)] px-4 py-2.5 text-xs">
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
      </div>
    </div>
  );
}
