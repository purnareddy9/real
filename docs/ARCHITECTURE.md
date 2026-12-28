# PropValue Architecture & Developer Guide

## 1. Modular Folder Structure

```text
src/
├── app/                     # Application shell state, routing, config, SEO, providers
│   ├── config/
│   │   ├── env.ts           # Typed Vite environment flags & defaults
│   │   └── seo.ts           # Dynamic per-route title & meta description management
│   ├── providers/
│   │   └── AppProviders.tsx # Centralized context & root ErrorBoundary
│   ├── services/
│   │   └── analytics.ts     # Optional analytics gateway (disabled by default)
│   ├── state/
│   │   └── useAppState.ts   # Persistent domain state & handlers
│   └── navigation.ts        # Feature tab registry & URL query/hash resolution
├── components/
│   ├── layout/              # Floating pill header, mobile drawer, high-rise backdrop
│   └── {calculator,comparison,dashboard,home,loan,property,saved,settings,tradesplit}/
│                            # Backward-compatible re-export shims preserving legacy import paths
├── data/                    # Defaults & sample property templates
├── engine/                  # Pure TypeScript financial, loan, tax & comparison engines
├── features/
│   ├── account-balance/     # Funding accounts, emergency buffer, paid token & per-offer LTV check
│   ├── ads/                 # Provider-independent ad/affiliate/sponsored registry & AdSlot (off by default)
│   ├── comparison/          # Overview KPIs, Cost Stack chart, Cards, 19-col Matrix, CSV Parser/Exporter
│   ├── footer/              # 4-column editorial SiteFooter & lazy InfoResourcePage
│   ├── home/                # Hero, Quick Property Cost Estimator, Editorial sections
│   ├── legacy/              # Isolated non-nav views (DashboardView, SavedComparisonsView, TradeSplitView)
│   ├── loan-calculator/     # Modular Home Loan Calculator, Tax Planner, Lazy Charts, Windowed Schedules
│   └── property-offers/     # Multi-step Offer Form, Cost Breakdown Studio, Print/Quote Modals
├── services/                # Storage repositories (localStorage), PDF/Excel/CSV export, Quote Share
├── shared/
│   ├── hooks/               # Reusable currency & number formatter hooks
│   ├── styles/tokens.css    # Centralized CSS variables & design tokens
│   └── ui/                  # Shared Tabs, RangeField, KpiTile, EmptyState, StatusBanner, ErrorBoundary
├── types/                   # Domain TypeScript types (property, loan, tradeSplit)
└── validation/              # Zod form schemas
```

## 2. Dependency Boundaries

- `engine/*` and `services/*` are pure domain/persistence layers with zero React dependencies.
- `shared/ui` and `shared/hooks` depend only on `types/*` and `utils/*` — never on feature modules.
- `features/*` are independent vertical slices that consume `engine/*`, `services/*`, and `shared/*` without importing internal components of sibling features directly.
- `app/*` orchestrates navigation, SEO metadata, top-level state (`useAppState`), lazy loading (`React.lazy` + `Suspense`), and `<ErrorBoundary>` isolation across all features.
- `features/legacy/*` retains `DashboardView`, `SavedComparisonsView`, and `TradeSplitView` (plus their unit smoke tests) outside active primary navigation.

## 3. Data Persistence & Compatibility Keys

All user data persists client-side in `localStorage` under unchanged versioned keys:
- `propvalue.properties.v1`
- `propvalue.comparisons.v1`
- `propvalue.settings.v1`
- `propvalue.activeComparisonIds.v1`
- `propvalue.fundingAccounts.v1`
- `propvalue.loanScenarios.v1`
- `propvalue.activeLoanScenarioId.v1`
- `propvalue.fxRates.v1`
- `color-scheme`

## 4. How to Add a New Feature Module

1. Create `src/features/<feature-name>/` with:
   - domain adapter/helpers calling pure `src/engine/*` functions,
   - presentation components using `@/shared/ui` and design tokens in `tokens.css`,
   - `<feature>.test.tsx` unit & SSR smoke tests,
   - `index.ts` exporting only the public surface (keep lazy subpanels out of synchronous barrels so Rollup/Vite splits chunks cleanly).
2. If exposing the feature as a top-level tab:
   - Register the route ID and metadata in `src/app/navigation.ts` (`FEATURE_NAV_REGISTRY`, `VALID_TABS`) and `src/app/config/seo.ts`.
   - Lazy-load the feature component in `src/App.tsx` wrapped with `<FeatureBoundary featureName="..." loadingLabel="...">`.
3. Optionally place an `<AdSlot slotId="..." />` inside the feature UI (inactive by default until enabled globally).

## 5. How to Integrate a New Shared Component

1. Build generic UI building blocks inside `src/shared/ui/<ComponentName>.tsx` referencing CSS tokens (`--surface-card`, `--brand-primary`, `--border-subtle`, `--text-primary`).
2. Re-export it from `src/shared/ui/index.ts`.
3. Add an SSR render test in `src/shared/ui/__tests__/sharedUi.test.tsx`.
