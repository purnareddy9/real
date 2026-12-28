import * as React from 'react';
import { ArrowLeft } from 'lucide-react';
import type {
  AppSettings,
  CurrencyCode,
  PropertyOffer,
  SavedComparisonGroup,
  ThemePreference,
} from '@/types/property';
import {
  createId,
  createSampleOffers,
  createSampleSavedComparison,
} from '@/data/defaults';
import { compareProperties, getOfferDisplayName } from '@/engine/comparisonEngine';
import { dataRepository } from '@/services/storageService';
import type { CsvImportResult } from '@/services/csvImportService';
import { CURRENCY_CONFIG, useFxRates } from '@/utils/formatters';
import {
  applyThemePreference,
  getStoredThemePreference,
  toggleThemeTwoState,
} from '@/utils/theme';
import { AppShell, type SimpleTab } from '@/components/layout/AppShell';
import { ComparisonView } from '@/components/comparison/ComparisonView';
import { PropertyOfferForm } from '@/components/property/PropertyOfferForm';
import { StandaloneCalculatorView } from '@/components/calculator/StandaloneCalculatorView';
import { SettingsView } from '@/components/settings/SettingsView';
import { LoanCalculatorView } from '@/components/loan/LoanCalculatorView';
import { AccountsBalanceView } from '@/components/comparison/AccountsBalanceView';
import { HomeView } from '@/components/home/HomeView';
import { CustomerQuoteView } from '@/components/property/CustomerQuoteView';
import { decodeSharedQuote, type SharedQuotePayload } from '@/services/quoteShareService';
import { ConfirmDialog } from '@/components/ui/ConfirmDialog';
import { Button } from '@/components/ui/primitives';

type ConfirmState =
  | { kind: 'none' }
  | { kind: 'delete-property'; id: string; name: string }
  | { kind: 'delete-comparison'; id: string; name: string }
  | { kind: 'delete-sample' }
  | { kind: 'clear-all' };

type CompareSubView = 'table' | 'form' | 'breakdown';

export default function App() {
  const initial = React.useMemo(() => dataRepository.loadInitialState(), []);
  const fxRates = useFxRates();

  const [properties, setProperties] = React.useState<PropertyOffer[]>(initial.properties);
  const [comparisons, setComparisons] = React.useState<SavedComparisonGroup[]>(
    initial.comparisons
  );
  const [settings, setSettings] = React.useState<AppSettings>(initial.settings);
  const [activePropertyIds, setActivePropertyIds] = React.useState<string[]>(
    initial.activePropertyIds
  );

  const [activeTab, setActiveTab] = React.useState<SimpleTab>('home');
  const [subView, setSubView] = React.useState<CompareSubView>('table');
  const [searchQuery, setSearchQuery] = React.useState('');
  const [editingPropertyId, setEditingPropertyId] = React.useState<string | null>(null);
  const [calculatorOfferId, setCalculatorOfferId] = React.useState<string | null>(
    initial.properties[0]?.id ?? null
  );
  const [confirmState, setConfirmState] = React.useState<ConfirmState>({ kind: 'none' });
  const [themePreference, setThemePreference] = React.useState<ThemePreference>(() =>
    getStoredThemePreference()
  );
  const [activeCustomerQuote, setActiveCustomerQuote] = React.useState<SharedQuotePayload | null>(() => {
    if (typeof window === 'undefined') return null;
    const token = new URLSearchParams(window.location.search).get('quote');
    return token ? decodeSharedQuote(token) : null;
  });
  const [savedQuoteKeys, setSavedQuoteKeys] = React.useState<Record<string, boolean>>({});

  React.useEffect(() => {
    applyThemePreference(themePreference);

    const handleStorage = (e: StorageEvent) => {
      if (e.key === 'color-scheme') {
        const next = getStoredThemePreference();
        setThemePreference(next);
        applyThemePreference(next);
      }
    };

    const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
    const handleMediaChange = () => {
      applyThemePreference(getStoredThemePreference());
    };

    window.addEventListener('storage', handleStorage);
    mq?.addEventListener('change', handleMediaChange);
    return () => {
      window.removeEventListener('storage', handleStorage);
      mq?.removeEventListener('change', handleMediaChange);
    };
  }, [themePreference]);

  React.useEffect(() => {
    dataRepository.saveProperties(properties);
  }, [properties]);

  React.useEffect(() => {
    dataRepository.saveComparisons(comparisons);
  }, [comparisons]);

  React.useEffect(() => {
    dataRepository.saveSettings(settings);
  }, [settings]);

  React.useEffect(() => {
    dataRepository.saveActivePropertyIds(activePropertyIds);
  }, [activePropertyIds]);

  const activeOffers = React.useMemo(
    () => properties.filter((p) => activePropertyIds.includes(p.id)).slice(0, 10),
    [properties, activePropertyIds]
  );

  const comparisonAnalysis = React.useMemo(
    () =>
      compareProperties(activeOffers, {
        currency: settings.currency,
        numberingSystem: settings.numberingSystem,
        includeOptionalExpensesInTotal: settings.includeOptionalExpensesInTotal,
      }),
    [activeOffers, settings, fxRates]
  );

  const hasSampleData = React.useMemo(
    () => properties.some((p) => p.isSample),
    [properties]
  );

  const editingProperty = React.useMemo(
    () => properties.find((p) => p.id === editingPropertyId) ?? null,
    [properties, editingPropertyId]
  );

  const handleToggleTheme = () => {
    const next = toggleThemeTwoState(themePreference);
    setThemePreference(next);
  };

  const handleChangeThemePreference = (pref: ThemePreference) => {
    applyThemePreference(pref);
    setThemePreference(pref);
  };

  const handleCurrencyChange = (currency: CurrencyCode) => {
    setSettings((prev) => ({
      ...prev,
      currency,
      numberingSystem: CURRENCY_CONFIG[currency].defaultNumbering,
    }));
  };

  const handleSelectTab = (tab: SimpleTab) => {
    setActiveTab(tab);
    if (tab === 'home') {
      setSubView('table');
    }
  };

  const handleStartAddProperty = () => {
    setEditingPropertyId(null);
    setActiveTab('home');
    setSubView('form');
  };

  const handleStartEditProperty = (id: string) => {
    setEditingPropertyId(id);
    setActiveTab('home');
    setSubView('form');
  };

  const handleSaveProperty = (saved: PropertyOffer) => {
    setProperties((prev) => {
      const exists = prev.some((p) => p.id === saved.id);
      if (exists) {
        return prev.map((p) => (p.id === saved.id ? saved : p));
      }
      return [...prev, saved];
    });
    setActivePropertyIds((prev) => {
      if (prev.includes(saved.id) || prev.length >= 10) return prev;
      return [...prev, saved.id];
    });
    setCalculatorOfferId(saved.id);
    setEditingPropertyId(null);
    setActiveTab('home');
    setSubView('table');
    window.setTimeout(() => {
      document.getElementById('home-compare')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const handleSaveQuotedOffer = (quotedOffer: PropertyOffer, quoteKey: string) => {
    const now = new Date().toISOString();
    const newId = createId('prop');
    const saved: PropertyOffer = {
      ...structuredClone(quotedOffer),
      id: newId,
      isSample: false,
      additionalExpenses: (quotedOffer.additionalExpenses ?? []).map((exp) => ({
        ...exp,
        id: createId('exp'),
      })),
      createdAt: now,
      updatedAt: now,
    };
    setProperties((prev) => [...prev, saved]);
    setActivePropertyIds((prev) => (prev.length < 10 ? [...prev, newId] : prev));
    setCalculatorOfferId(newId);
    setSavedQuoteKeys((prev) => ({ ...prev, [quoteKey]: true }));
  };

  const handleExitCustomerQuote = () => {
    setActiveCustomerQuote(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('quote')) {
        url.searchParams.delete('quote');
        window.history.replaceState({}, '', url.toString());
      }
    }
  };

  const handleDuplicateProperty = (id: string) => {
    const source = properties.find((p) => p.id === id);
    if (!source) return;
    const now = new Date().toISOString();
    const copyId = createId('prop');
    const duplicate: PropertyOffer = {
      ...structuredClone(source),
      id: copyId,
      isSample: false,
      label: source.label ? `${source.label} (Copy)` : 'Copy',
      additionalExpenses: source.additionalExpenses.map((e) => ({
        ...e,
        id: createId('exp'),
      })),
      createdAt: now,
      updatedAt: now,
    };
    setProperties((prev) => [...prev, duplicate]);
    setActivePropertyIds((prev) => (prev.length < 10 ? [...prev, copyId] : prev));
  };

  const handleTogglePropertyInComparison = (id: string) => {
    setActivePropertyIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 10) return prev;
      return [...prev, id];
    });
  };

  const handleInspectBreakdown = (id: string) => {
    setCalculatorOfferId(id);
    setActiveTab('home');
    setSubView('breakdown');
  };

  const handleImportResult = (result: CsvImportResult, replaceExisting: boolean) => {
    const imported = result.offers;
    if (imported.length === 0) return;

    if (replaceExisting) {
      setProperties(imported);
      const nextActive =
        result.activePropertyIds && result.activePropertyIds.length > 0
          ? result.activePropertyIds.slice(0, 10)
          : imported.slice(0, 10).map((o) => o.id);
      setActivePropertyIds(nextActive);
      if (result.comparisons) {
        setComparisons(result.comparisons);
      }
      if (result.settings) {
        setSettings((prev) => ({ ...prev, ...result.settings }));
      }
    } else {
      setProperties((prev) => [...prev, ...imported]);
      setActivePropertyIds((prev) => {
        const next = [...prev];
        for (const offer of imported) {
          if (next.length >= 10) break;
          if (!next.includes(offer.id)) next.push(offer.id);
        }
        return next;
      });
      if (result.comparisons && result.comparisons.length > 0) {
        setComparisons((prev) => [...result.comparisons!, ...prev]);
      }
    }
    setCalculatorOfferId(imported[0].id);
  };

  const handleRestoreSampleData = () => {
    const sampleOffers = createSampleOffers();
    const sampleGroup = createSampleSavedComparison();
    setProperties((prev) => {
      const nonSample = prev.filter((p) => !p.isSample);
      return [...sampleOffers, ...nonSample];
    });
    setComparisons((prev) => {
      const nonSample = prev.filter((c) => c.id !== sampleGroup.id);
      return [sampleGroup, ...nonSample];
    });
    setActivePropertyIds(sampleOffers.map((s) => s.id));
    setCalculatorOfferId(sampleOffers[0].id);
    setActiveTab('home');
    setSubView('table');
  };

  const handleConfirmAction = () => {
    switch (confirmState.kind) {
      case 'delete-property': {
        const id = confirmState.id;
        setProperties((prev) => prev.filter((p) => p.id !== id));
        setActivePropertyIds((prev) => prev.filter((x) => x !== id));
        setComparisons((prev) =>
          prev.map((c) => ({
            ...c,
            propertyIds: c.propertyIds.filter((pid) => pid !== id),
          }))
        );
        if (calculatorOfferId === id) {
          setCalculatorOfferId(null);
        }
        break;
      }
      case 'delete-comparison': {
        const id = confirmState.id;
        setComparisons((prev) => prev.filter((c) => c.id !== id));
        break;
      }
      case 'delete-sample': {
        const sampleIds = new Set(
          properties.filter((p) => p.isSample).map((p) => p.id)
        );
        setProperties((prev) => prev.filter((p) => !p.isSample));
        setActivePropertyIds((prev) => prev.filter((id) => !sampleIds.has(id)));
        setComparisons((prev) =>
          prev
            .filter((c) => c.id !== 'sample-comparison-1')
            .map((c) => ({
              ...c,
              propertyIds: c.propertyIds.filter((pid) => !sampleIds.has(pid)),
            }))
        );
        break;
      }
      case 'clear-all': {
        dataRepository.clearAllData();
        setProperties([]);
        setComparisons([]);
        setActivePropertyIds([]);
        setCalculatorOfferId(null);
        break;
      }
    }
    setConfirmState({ kind: 'none' });
  };

  const confirmDialogConfig = (() => {
    switch (confirmState.kind) {
      case 'delete-property':
        return {
          open: true,
          title: 'Delete Property Offer?',
          description: `Are you sure you want to delete "${confirmState.name}"? This cannot be undone.`,
          confirmLabel: 'Delete Offer',
        };
      case 'delete-comparison':
        return {
          open: true,
          title: 'Delete Saved Comparison?',
          description: `Remove saved comparison "${confirmState.name}"? Individual property offers will remain available.`,
          confirmLabel: 'Delete Comparison',
        };
      case 'delete-sample':
        return {
          open: true,
          title: 'Delete All Sample Data?',
          description:
            'This will remove all fictional sample offers and the demo comparison group so you can start from scratch.',
          confirmLabel: 'Delete Sample Data',
        };
      case 'clear-all':
        return {
          open: true,
          title: 'Reset All Application Data?',
          description:
            'This will permanently remove all property offers and saved comparison groups from local storage.',
          confirmLabel: 'Reset Everything',
        };
      default:
        return {
          open: false,
          title: '',
          description: '',
          confirmLabel: 'Confirm',
        };
    }
  })();

  const activeQuoteKey = activeCustomerQuote
    ? `${activeCustomerQuote.createdAt}_${activeCustomerQuote.offer.id}`
    : '';

  if (activeCustomerQuote) {
    return (
      <CustomerQuoteView
        payload={activeCustomerQuote}
        savedAlready={Boolean(savedQuoteKeys[activeQuoteKey])}
        onSaveToMyComparison={() => handleSaveQuotedOffer(activeCustomerQuote.offer, activeQuoteKey)}
        onExitPreview={handleExitCustomerQuote}
      />
    );
  }

  return (
    <>
      <AppShell
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onAddProperty={handleStartAddProperty}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        currency={settings.currency}
        onCurrencyChange={handleCurrencyChange}
        themePreference={themePreference}
        onToggleTheme={handleToggleTheme}
        propertiesCount={properties.length}
        hasSampleData={hasSampleData}
        onClearSampleData={() => setConfirmState({ kind: 'delete-sample' })}
      >
        {activeTab === 'home' && subView === 'table' && (
          <HomeView
            analysis={comparisonAnalysis}
            currency={settings.currency}
            numberingSystem={settings.numberingSystem}
            onNavigateTab={handleSelectTab}
            onAddOfferFromEstimate={(offer) => {
              setProperties((prev) => [offer, ...prev]);
              setActivePropertyIds((prev) =>
                prev.includes(offer.id) ? prev : [offer.id, ...prev].slice(0, 10)
              );
            }}
            onOpenNewOffer={handleStartAddProperty}
            comparisonNode={
              <ComparisonView
                allOffers={properties}
                activePropertyIds={activePropertyIds}
                analysis={comparisonAnalysis}
                searchQuery={searchQuery}
                currency={settings.currency}
                numberingSystem={settings.numberingSystem}
                onTogglePropertyInComparison={handleTogglePropertyInComparison}
                onAddProperty={handleStartAddProperty}
                onEditProperty={handleStartEditProperty}
                onDuplicateProperty={handleDuplicateProperty}
                onDeleteProperty={(id) => {
                  const target = properties.find((p) => p.id === id);
                  if (!target) return;
                  setConfirmState({
                    kind: 'delete-property',
                    id,
                    name: getOfferDisplayName(target),
                  });
                }}
                onInspectBreakdown={handleInspectBreakdown}
                onImportResult={handleImportResult}
                onPreviewCustomerQuote={setActiveCustomerQuote}
                onOpenAccounts={() => handleSelectTab('accounts')}
              />
            }
          />
        )}

        {activeTab === 'home' && subView === 'form' && (
          <PropertyOfferForm
            initialOffer={editingProperty}
            allOffers={properties}
            currency={settings.currency}
            numberingSystem={settings.numberingSystem}
            includeOptionalExpensesInTotal={settings.includeOptionalExpensesInTotal}
            onSave={handleSaveProperty}
            onCancel={() => {
              setEditingPropertyId(null);
              setSubView('table');
            }}
            onPreviewCustomerQuote={setActiveCustomerQuote}
          />
        )}

        {activeTab === 'home' && subView === 'breakdown' && (
          <div className="space-y-4">
            <Button variant="outline" size="sm" onClick={() => setSubView('table')}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Home &amp; Comparison
            </Button>
            <StandaloneCalculatorView
              offers={properties}
              selectedOfferId={calculatorOfferId}
              currency={settings.currency}
              numberingSystem={settings.numberingSystem}
              includeOptionalExpensesInTotal={settings.includeOptionalExpensesInTotal}
              onSelectOffer={setCalculatorOfferId}
              onEditOffer={handleStartEditProperty}
              onDuplicateOffer={handleDuplicateProperty}
              onAddOffer={handleStartAddProperty}
              onPreviewCustomerQuote={setActiveCustomerQuote}
            />
          </div>
        )}

        {activeTab === 'loan' && (
          <LoanCalculatorView
            currency={settings.currency}
            numberingSystem={settings.numberingSystem}
          />
        )}

        {activeTab === 'accounts' && (
          <AccountsBalanceView
            analysis={comparisonAnalysis}
            currency={settings.currency}
            numberingSystem={settings.numberingSystem}
            onUpdateOfferLtv={(offerId, ltvPercent) =>
              setProperties((prev) =>
                prev.map((p) =>
                  p.id === offerId
                    ? { ...p, loanLtvPercent: ltvPercent, updatedAt: new Date().toISOString() }
                    : p
                )
              )
            }
            onOpenComparison={() => {
              handleSelectTab('home');
              window.setTimeout(() => {
                document
                  .getElementById('home-compare')
                  ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
              }, 60);
            }}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            settings={settings}
            themePreference={themePreference}
            hasSampleData={hasSampleData}
            allOffers={properties}
            comparisons={comparisons}
            activePropertyIds={activePropertyIds}
            onUpdateSettings={setSettings}
            onChangeThemePreference={handleChangeThemePreference}
            onImportResult={handleImportResult}
            onDeleteSampleData={() => setConfirmState({ kind: 'delete-sample' })}
            onRestoreSampleData={handleRestoreSampleData}
            onClearAllData={() => setConfirmState({ kind: 'clear-all' })}
          />
        )}
      </AppShell>

      <ConfirmDialog
        open={confirmDialogConfig.open}
        title={confirmDialogConfig.title}
        description={confirmDialogConfig.description}
        confirmLabel={confirmDialogConfig.confirmLabel}
        destructive
        onConfirm={handleConfirmAction}
        onCancel={() => setConfirmState({ kind: 'none' })}
      />
    </>
  );
}
