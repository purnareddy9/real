import * as React from 'react';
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
import { decodeSharedQuote, type SharedQuotePayload } from '@/services/quoteShareService';
import {
  resolveInfoPageFromLocation,
  resolveOfferIdFromLocation,
  resolveSubViewFromLocation,
  resolveTabFromLocation,
  syncUrlWithTab,
  type CompareSubView,
  type SimpleTab,
} from '@/app/navigation';
import {
  isValidInfoPageId,
  type FooterLinkTarget,
  type InfoPageId,
} from '@/features/footer';
import { applySeoMetadata, resolveSeoMetadata } from '@/app/config/seo';
import { analytics } from '@/app/services/analytics';

export type ConfirmState =
  | { kind: 'none' }
  | { kind: 'delete-property'; id: string; name: string }
  | { kind: 'delete-comparison'; id: string; name: string }
  | { kind: 'delete-sample' }
  | { kind: 'clear-all' };

export function useAppState() {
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

  const [activeTab, setActiveTab] = React.useState<SimpleTab>(() => resolveTabFromLocation());
  const [activeInfoPage, setActiveInfoPage] = React.useState<InfoPageId | null>(() => {
    const raw = resolveInfoPageFromLocation();
    return isValidInfoPageId(raw) ? raw : null;
  });
  const [subView, setSubView] = React.useState<CompareSubView>(() => resolveSubViewFromLocation());
  const [searchQuery, setSearchQuery] = React.useState('');
  const [editingPropertyId, setEditingPropertyId] = React.useState<string | null>(() => {
    const view = resolveSubViewFromLocation();
    return view === 'form' ? resolveOfferIdFromLocation() : null;
  });
  const [calculatorOfferId, setCalculatorOfferId] = React.useState<string | null>(() => {
    const view = resolveSubViewFromLocation();
    if (view === 'breakdown') {
      return resolveOfferIdFromLocation() ?? initial.properties[0]?.id ?? null;
    }
    return initial.properties[0]?.id ?? null;
  });
  const hasMountedRouteRef = React.useRef(false);
  const isRestoringPopStateRef = React.useRef(false);
  const [confirmState, setConfirmState] = React.useState<ConfirmState>({ kind: 'none' });
  const [themePreference, setThemePreference] = React.useState<ThemePreference>(() =>
    getStoredThemePreference()
  );
  const [activeCustomerQuote, setActiveCustomerQuote] = React.useState<SharedQuotePayload | null>(
    () => {
      if (typeof window === 'undefined') return null;
      const token = new URLSearchParams(window.location.search).get('quote');
      return token ? decodeSharedQuote(token) : null;
    }
  );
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
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      isRestoringPopStateRef.current = true;
      const nextTab = resolveTabFromLocation();
      const rawInfo = resolveInfoPageFromLocation();
      const nextInfo = isValidInfoPageId(rawInfo) ? rawInfo : null;
      const nextSubView = nextInfo || nextTab !== 'home' ? 'table' : resolveSubViewFromLocation();
      const nextOfferId = resolveOfferIdFromLocation();

      setActiveTab(nextTab);
      setActiveInfoPage(nextInfo);
      setSubView(nextSubView);
      setEditingPropertyId(nextSubView === 'form' ? nextOfferId : null);
      if (nextSubView === 'breakdown' && nextOfferId) {
        setCalculatorOfferId(nextOfferId);
      }
      const token = new URLSearchParams(window.location.search).get('quote');
      setActiveCustomerQuote(token ? decodeSharedQuote(token) : null);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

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

  React.useEffect(() => {
    const activeOfferId =
      subView === 'form'
        ? editingPropertyId
        : subView === 'breakdown'
        ? calculatorOfferId
        : null;

    if (!activeCustomerQuote) {
      const mode =
        !hasMountedRouteRef.current || isRestoringPopStateRef.current ? 'replace' : 'push';
      hasMountedRouteRef.current = true;
      isRestoringPopStateRef.current = false;
      syncUrlWithTab(activeTab, activeInfoPage, {
        subView,
        offerId: activeOfferId,
        mode,
      });
    } else {
      hasMountedRouteRef.current = true;
      isRestoringPopStateRef.current = false;
    }

    const seoMeta = resolveSeoMetadata({
      activeTab,
      subView,
      hasCustomerQuote: Boolean(activeCustomerQuote),
      quoteCustomerName: activeCustomerQuote?.customerName,
      infoPage: activeInfoPage,
    });
    applySeoMetadata(seoMeta);
    const routePath = activeCustomerQuote
      ? '/quote'
      : activeInfoPage
      ? `/info/${activeInfoPage}`
      : activeTab === 'home' && subView !== 'table'
      ? `/home/${subView}`
      : `/${activeTab}`;
    analytics.trackPageView(routePath, seoMeta.title);
  }, [activeTab, subView, editingPropertyId, calculatorOfferId, activeCustomerQuote, activeInfoPage]);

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

  const handleToggleTheme = React.useCallback(() => {
    setThemePreference((prev) => toggleThemeTwoState(prev));
  }, []);

  const handleChangeThemePreference = React.useCallback((pref: ThemePreference) => {
    applyThemePreference(pref);
    setThemePreference(pref);
  }, []);

  const handleCurrencyChange = React.useCallback((currency: CurrencyCode) => {
    setSettings((prev) => ({
      ...prev,
      currency,
      numberingSystem: CURRENCY_CONFIG[currency].defaultNumbering,
    }));
  }, []);

  const handleSelectTab = React.useCallback((tab: SimpleTab) => {
    setActiveInfoPage(null);
    setActiveTab(tab);
    if (tab === 'home') {
      setSubView('table');
    }
  }, []);

  const handleNavigateFooterTarget = React.useCallback((target: FooterLinkTarget) => {
    if (target.kind === 'info') {
      setActiveInfoPage(target.pageId);
      if (typeof window !== 'undefined') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
      return;
    }

    setActiveInfoPage(null);
    setActiveTab(target.tab);
    if (target.tab === 'home') {
      setSubView('table');
    }

    if (typeof window !== 'undefined') {
      if (target.scrollToId) {
        window.setTimeout(() => {
          document
            .getElementById(target.scrollToId!)
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 120);
      } else {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    }
  }, []);

  const handleStartAddProperty = React.useCallback(() => {
    setActiveInfoPage(null);
    setEditingPropertyId(null);
    setActiveTab('home');
    setSubView('form');
  }, []);

  const handleStartEditProperty = React.useCallback((id: string) => {
    setActiveInfoPage(null);
    setEditingPropertyId(id);
    setActiveTab('home');
    setSubView('form');
  }, []);

  const handleSaveProperty = React.useCallback((saved: PropertyOffer) => {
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
  }, []);

  const handleAddOfferFromEstimate = React.useCallback((offer: PropertyOffer) => {
    setProperties((prev) => [offer, ...prev]);
    setActivePropertyIds((prev) =>
      prev.includes(offer.id) ? prev : [offer.id, ...prev].slice(0, 10)
    );
  }, []);

  const handleSaveQuotedOffer = React.useCallback(
    (quotedOffer: PropertyOffer, quoteKey: string) => {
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
    },
    []
  );

  const handleExitCustomerQuote = React.useCallback(() => {
    setActiveCustomerQuote(null);
    if (typeof window !== 'undefined') {
      const url = new URL(window.location.href);
      if (url.searchParams.has('quote')) {
        url.searchParams.delete('quote');
        window.history.replaceState({}, '', url.toString());
      }
    }
  }, []);

  const handleDuplicateProperty = React.useCallback(
    (id: string) => {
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
    },
    [properties]
  );

  const handleTogglePropertyInComparison = React.useCallback((id: string) => {
    setActivePropertyIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 10) return prev;
      return [...prev, id];
    });
  }, []);

  const handleInspectBreakdown = React.useCallback((id: string) => {
    setActiveInfoPage(null);
    setCalculatorOfferId(id);
    setActiveTab('home');
    setSubView('breakdown');
  }, []);

  const handleRequestDeleteProperty = React.useCallback(
    (id: string) => {
      const target = properties.find((p) => p.id === id);
      if (!target) return;
      setConfirmState({
        kind: 'delete-property',
        id,
        name: getOfferDisplayName(target),
      });
    },
    [properties]
  );

  const handleUpdateOfferLtv = React.useCallback((offerId: string, ltvPercent: number) => {
    setProperties((prev) =>
      prev.map((p) =>
        p.id === offerId
          ? { ...p, loanLtvPercent: ltvPercent, updatedAt: new Date().toISOString() }
          : p
      )
    );
  }, []);

  const handleImportResult = React.useCallback(
    (result: CsvImportResult, replaceExisting: boolean) => {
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
    },
    []
  );

  const handleRestoreSampleData = React.useCallback(() => {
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
  }, []);

  const handleConfirmAction = React.useCallback(() => {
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
        const sampleIds = new Set(properties.filter((p) => p.isSample).map((p) => p.id));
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
  }, [confirmState, properties, calculatorOfferId]);

  const confirmDialogConfig = React.useMemo(() => {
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
  }, [confirmState]);

  const activeQuoteKey = activeCustomerQuote
    ? `${activeCustomerQuote.createdAt}_${activeCustomerQuote.offer.id}`
    : '';

  return {
    properties,
    comparisons,
    settings,
    setSettings,
    activePropertyIds,
    activeTab,
    activeInfoPage,
    setActiveInfoPage,
    subView,
    setSubView,
    searchQuery,
    setSearchQuery,
    editingProperty,
    calculatorOfferId,
    setCalculatorOfferId,
    confirmState,
    setConfirmState,
    confirmDialogConfig,
    themePreference,
    activeCustomerQuote,
    setActiveCustomerQuote,
    savedQuoteKeys,
    activeQuoteKey,
    activeOffers,
    comparisonAnalysis,
    hasSampleData,
    handleToggleTheme,
    handleChangeThemePreference,
    handleCurrencyChange,
    handleSelectTab,
    handleNavigateFooterTarget,
    handleStartAddProperty,
    handleStartEditProperty,
    handleSaveProperty,
    handleAddOfferFromEstimate,
    handleSaveQuotedOffer,
    handleExitCustomerQuote,
    handleDuplicateProperty,
    handleTogglePropertyInComparison,
    handleInspectBreakdown,
    handleRequestDeleteProperty,
    handleUpdateOfferLtv,
    handleImportResult,
    handleRestoreSampleData,
    handleConfirmAction,
  };
}
