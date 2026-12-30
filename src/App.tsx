import * as React from 'react';
import { ArrowLeft } from 'lucide-react';
import { AppProviders } from '@/app/providers/AppProviders';
import { useAppState } from '@/app/state/useAppState';
import { AppShell } from '@/components/layout/AppShell';
import { HomeHeroSlot, HomeView } from '@/features/home';
import { ComparisonView } from '@/features/comparison';
import { SiteFooter } from '@/features/footer';
import { Button, ConfirmDialog, ErrorBoundary, LoadingFallback } from '@/shared/ui';

const LazyInfoResourcePage = React.lazy(() =>
  import('@/features/footer/InfoResourcePage').then((m) => ({
    default: m.InfoResourcePage,
  }))
);

const LazyPropertyOfferForm = React.lazy(() =>
  import('@/features/property-offers/PropertyOfferForm').then((m) => ({
    default: m.PropertyOfferForm,
  }))
);

const LazyStandaloneCalculatorView = React.lazy(() =>
  import('@/features/property-offers/StandaloneCalculatorView').then((m) => ({
    default: m.StandaloneCalculatorView,
  }))
);

const LazyCustomerQuoteView = React.lazy(() =>
  import('@/features/property-offers/CustomerQuoteView').then((m) => ({
    default: m.CustomerQuoteView,
  }))
);

const LazyLoanCalculatorView = React.lazy(() =>
  import('@/features/loan-calculator/LoanCalculatorView').then((m) => ({
    default: m.LoanCalculatorView,
  }))
);

const LazyGeoExplorerView = React.lazy(() =>
  import('@/features/geo-explorer/GeoExplorerView').then((m) => ({
    default: m.GeoExplorerView,
  }))
);

const LazyAccountsBalanceView = React.lazy(() =>
  import('@/features/account-balance/AccountsBalanceView').then((m) => ({
    default: m.AccountsBalanceView,
  }))
);

const LazySettingsView = React.lazy(() =>
  import('@/components/settings/SettingsView').then((m) => ({
    default: m.SettingsView,
  }))
);

function FeatureBoundary({
  featureName,
  loadingLabel,
  children,
}: {
  featureName: string;
  loadingLabel: string;
  children: React.ReactNode;
}) {
  return (
    <ErrorBoundary fallbackTitle={`Unable to load ${featureName}`}>
      <React.Suspense fallback={<LoadingFallback label={loadingLabel} />}>
        {children}
      </React.Suspense>
    </ErrorBoundary>
  );
}

function AppContent() {
  const {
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
    setConfirmState,
    confirmDialogConfig,
    themePreference,
    activeCustomerQuote,
    setActiveCustomerQuote,
    savedQuoteKeys,
    activeQuoteKey,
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
  } = useAppState();

  if (activeCustomerQuote) {
    return (
      <FeatureBoundary
        featureName="Customer Quote Preview"
        loadingLabel="Loading quotation webpage..."
      >
        <LazyCustomerQuoteView
          payload={activeCustomerQuote}
          savedAlready={Boolean(savedQuoteKeys[activeQuoteKey])}
          onSaveToMyComparison={() =>
            handleSaveQuotedOffer(activeCustomerQuote.offer, activeQuoteKey)
          }
          onExitPreview={handleExitCustomerQuote}
        />
      </FeatureBoundary>
    );
  }

  const showFullBleedHero = activeTab === 'home' && subView === 'table' && !activeInfoPage;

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
        hero={
          showFullBleedHero ? (
            <HomeHeroSlot
              activeOffersCount={comparisonAnalysis.items.length}
              currency={settings.currency}
              numberingSystem={settings.numberingSystem}
              onNavigateTab={handleSelectTab}
            />
          ) : undefined
        }
        footer={<SiteFooter onNavigateTarget={handleNavigateFooterTarget} />}
      >
        {activeInfoPage ? (
          <FeatureBoundary
            featureName="PropValue Information & Guides"
            loadingLabel="Loading page..."
          >
            <LazyInfoResourcePage
              pageId={activeInfoPage}
              onSelectPage={setActiveInfoPage}
              onNavigateTab={(tab, scrollToId) =>
                handleNavigateFooterTarget({ kind: 'tab', tab, scrollToId })
              }
              onBack={() => setActiveInfoPage(null)}
            />
          </FeatureBoundary>
        ) : (
          <>
            {activeTab === 'home' && subView === 'table' && (
          <HomeView
            hideHero
            analysis={comparisonAnalysis}
            currency={settings.currency}
            numberingSystem={settings.numberingSystem}
            onNavigateTab={handleSelectTab}
            onAddOfferFromEstimate={handleAddOfferFromEstimate}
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
                onDeleteProperty={handleRequestDeleteProperty}
                onInspectBreakdown={handleInspectBreakdown}
                onImportResult={handleImportResult}
                onPreviewCustomerQuote={setActiveCustomerQuote}
                onOpenAccounts={() => handleSelectTab('accounts')}
              />
            }
          />
        )}

        {activeTab === 'home' && subView === 'form' && (
          <FeatureBoundary
            featureName="Property Offer Configurator"
            loadingLabel="Loading property offer configurator..."
          >
            <LazyPropertyOfferForm
              initialOffer={editingProperty}
              allOffers={properties}
              currency={settings.currency}
              numberingSystem={settings.numberingSystem}
              includeOptionalExpensesInTotal={settings.includeOptionalExpensesInTotal}
              onSave={handleSaveProperty}
              onCancel={() => {
                handleSelectTab('home');
              }}
              onPreviewCustomerQuote={setActiveCustomerQuote}
            />
          </FeatureBoundary>
        )}

        {activeTab === 'home' && subView === 'breakdown' && (
          <div className="space-y-4">
            <Button variant="outline" size="sm" onClick={() => setSubView('table')}>
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Back to Home &amp; Comparison
            </Button>
            <FeatureBoundary
              featureName="Cost Calculator & Audit Trail"
              loadingLabel="Loading itemized breakdown..."
            >
              <LazyStandaloneCalculatorView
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
            </FeatureBoundary>
          </div>
        )}

        {activeTab === 'loan' && (
          <FeatureBoundary
            featureName="Home Loan Calculator"
            loadingLabel="Loading Home Loan Calculator & Tax Planner..."
          >
            <LazyLoanCalculatorView
              currency={settings.currency}
              numberingSystem={settings.numberingSystem}
            />
          </FeatureBoundary>
        )}

        {activeTab === 'geo' && (
          <FeatureBoundary
            featureName="3D Geographic Property Explorer"
            loadingLabel="Loading Interactive 3D Globe & Regional Boundaries..."
          >
            <LazyGeoExplorerView currency={settings.currency} />
          </FeatureBoundary>
        )}

        {activeTab === 'accounts' && (
          <FeatureBoundary
            featureName="My Account Balance"
            loadingLabel="Loading My Account Balance..."
          >
            <LazyAccountsBalanceView
              analysis={comparisonAnalysis}
              currency={settings.currency}
              numberingSystem={settings.numberingSystem}
              onUpdateOfferLtv={handleUpdateOfferLtv}
              onOpenComparison={() => {
                handleSelectTab('home');
                window.setTimeout(() => {
                  document
                    .getElementById('home-compare')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 60);
              }}
            />
          </FeatureBoundary>
        )}

        {activeTab === 'settings' && (
          <FeatureBoundary
            featureName="Settings & Backup"
            loadingLabel="Loading Settings & Data Backup..."
          >
            <LazySettingsView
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
          </FeatureBoundary>
        )}
          </>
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

export default function App() {
  return (
    <AppProviders>
      <AppContent />
    </AppProviders>
  );
}
