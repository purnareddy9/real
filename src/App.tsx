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
import { CURRENCY_CONFIG } from '@/utils/formatters';
import {
  applyThemePreference,
  getStoredThemePreference,
  toggleThemeTwoState,
} from '@/utils/theme';
import { AppShell, type SimpleTab } from '@/components/layout/AppShell';
import { DashboardView } from '@/components/dashboard/DashboardView';
import { ComparisonView } from '@/components/comparison/ComparisonView';
import { PropertyOfferForm } from '@/components/property/PropertyOfferForm';
import { StandaloneCalculatorView } from '@/components/calculator/StandaloneCalculatorView';
import { SavedComparisonsView } from '@/components/saved/SavedComparisonsView';
import { SettingsView } from '@/components/settings/SettingsView';
import { LoanCalculatorView } from '@/components/loan/LoanCalculatorView';
import { AccountsBalanceView } from '@/components/comparison/AccountsBalanceView';
import { TradeSplitView } from '@/components/tradesplit/TradeSplitView';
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

  const [properties, setProperties] = React.useState<PropertyOffer[]>(initial.properties);
  const [comparisons, setComparisons] = React.useState<SavedComparisonGroup[]>(
    initial.comparisons
  );
  const [settings, setSettings] = React.useState<AppSettings>(initial.settings);
  const [activePropertyIds, setActivePropertyIds] = React.useState<string[]>(
    initial.activePropertyIds
  );

  const [activeTab, setActiveTab] = React.useState<SimpleTab>('compare');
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
    [activeOffers, settings]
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
    if (tab === 'compare') {
      setSubView('table');
    }
  };

  const handleStartAddProperty = () => {
    setEditingPropertyId(null);
    setActiveTab('compare');
    setSubView('form');
  };

  const handleStartEditProperty = (id: string) => {
    setEditingPropertyId(id);
    setActiveTab('compare');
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
    setActiveTab('compare');
    setSubView('table');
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
    setActiveTab('compare');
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

  const handleCreateComparisonGroup = (
    groupData: Omit<SavedComparisonGroup, 'id' | 'createdAt' | 'updatedAt'>
  ) => {
    const now = new Date().toISOString();
    const newGroup: SavedComparisonGroup = {
      ...groupData,
      id: createId('cmp'),
      createdAt: now,
      updatedAt: now,
    };
    setComparisons((prev) => [newGroup, ...prev]);
  };

  const handleSaveActiveComparisonGroup = (name: string) => {
    handleCreateComparisonGroup({
      name,
      description: `Saved comparison of ${activeOffers.length} property offer(s).`,
      propertyIds: activeOffers.map((o) => o.id),
    });
    setActiveTab('saved');
  };

  const handleDuplicateComparisonGroup = (id: string) => {
    const src = comparisons.find((c) => c.id === id);
    if (!src) return;
    const now = new Date().toISOString();
    setComparisons((prev) => [
      {
        ...src,
        id: createId('cmp'),
        name: `${src.name} (Copy)`,
        createdAt: now,
        updatedAt: now,
      },
      ...prev,
    ]);
  };

  const handleLoadComparisonGroup = (group: SavedComparisonGroup) => {
    const validIds = group.propertyIds.filter((pid) =>
      properties.some((p) => p.id === pid)
    );
    setActivePropertyIds(validIds.slice(0, 10));
    setActiveTab('compare');
    setSubView('table');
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
    setActiveTab('compare');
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
        savedCount={comparisons.length}
        hasSampleData={hasSampleData}
        onClearSampleData={() => setConfirmState({ kind: 'delete-sample' })}
      >
        {activeTab === 'compare' && subView === 'table' && (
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
            onSaveComparisonGroup={handleSaveActiveComparisonGroup}
            onImportResult={handleImportResult}
            onPreviewCustomerQuote={setActiveCustomerQuote}
            onOpenAccounts={() => handleSelectTab('accounts')}
          />
        )}

        {activeTab === 'compare' && subView === 'form' && (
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

        {activeTab === 'compare' && subView === 'breakdown' && (
          <div className="space-y-4">
            <Button variant="outline" size="sm" onClick={() => setSubView('table')}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Comparison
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

        {activeTab === 'charts' && (
          <DashboardView
            analysis={comparisonAnalysis}
            currency={settings.currency}
            numberingSystem={settings.numberingSystem}
            onAddProperty={handleStartAddProperty}
            onOpenComparison={() => handleSelectTab('compare')}
            onEditProperty={handleStartEditProperty}
          />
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
            onOpenComparison={() => handleSelectTab('compare')}
          />
        )}

        {activeTab === 'tradesplit' && (
          <TradeSplitView
            currency={settings.currency}
            numberingSystem={settings.numberingSystem}
          />
        )}

        {activeTab === 'saved' && (
          <SavedComparisonsView
            comparisons={comparisons}
            allOffers={properties}
            currency={settings.currency}
            numberingSystem={settings.numberingSystem}
            includeOptionalExpensesInTotal={settings.includeOptionalExpensesInTotal}
            onCreateComparison={handleCreateComparisonGroup}
            onUpdateComparison={(updated) =>
              setComparisons((prev) =>
                prev.map((c) => (c.id === updated.id ? updated : c))
              )
            }
            onDuplicateComparison={handleDuplicateComparisonGroup}
            onDeleteComparison={(id) => {
              const target = comparisons.find((c) => c.id === id);
              if (!target) return;
              setConfirmState({
                kind: 'delete-comparison',
                id,
                name: target.name,
              });
            }}
            onLoadComparison={handleLoadComparisonGroup}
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
