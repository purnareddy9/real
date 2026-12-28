# PropValue Performance & Bundle Architecture

## 1. Bundle Progression (Phase E → Phase G Final)

Measured directly via `npm run build` (`tsc --noEmit && vite build` with Rolldown manual vendor chunks):

| Milestone | Entry JS (`dist/assets/index-*.js`) | Gzip | Key Architectural Change |
| --- | ---: | ---: | --- |
| Pre-Phase E (`C3`) | `509.41 kB` | `109.40 kB` | Monolithic app shell loading secondary routes statically |
| **Phase E** | `218.97 kB` | `54.40 kB` | Lazy-loaded `LoanCalculatorView`, `PropertyOfferForm`, `AccountsBalanceView`, `SettingsView`, `StandaloneCalculatorView`, `CustomerQuoteView`, and modals (`-57%` raw entry size vs C3) |
| **Phase F** | `222.17 kB` | `55.32 kB` | Added centralized `adsConfig` + zero-DOM `<AdSlot>` hooks (`+3.20 kB` raw / `+0.92 kB` gzip) |
| **Phase G Initial** | `248.99 kB` | `62.36 kB` | Added `SiteFooter`, 12 Info/Legal articles, multi-provider `ads` registry + `SampleAdPreview`, and Rolldown chunk rebalancing (`formatters` split tightened from `8.44 kB` to `3.08 kB` and `primitives` split out at `5.47 kB`) |
| **Phase G Optimized** | **`242.44 kB`** | **`59.93 kB`** | Split `footerMeta.ts` (lightweight labels/SEO titles) from `footerData.ts` (`INFO_PAGE_CONTENT` moved 100% into lazy `InfoResourcePage-Ck90GoyN.js` chunk `11.37 kB` / `4.43 kB` gzip, cutting `6.55 kB` raw / `2.43 kB` gzip from initial entry) |

---

## 2. Investigation of the Phase E → Phase G Delta (`218.97 kB` → `242.44 kB` / `+23.47 kB`)

Inspecting `dist/assets/` and entry bundle contents identifies four exact contributors:

1. **Always-Visible Website Footer (`SiteFooter` + `FOOTER_COLUMNS`):**
   - `SiteFooter.tsx` and `footerMeta.ts` intentionally render synchronously inside `AppShell` so the bottom footer appears immediately without layout shifts (`CLS = 0`).
   - All long-form reading copy (`INFO_PAGE_CONTENT` across 12 About, Resource, and Legal pages) is **lazy-loaded** exclusively via `InfoResourcePage` (`11.37 kB` chunk) and absent from `index-*.js`.
2. **Multi-Provider Advertising Metadata & Preview Helpers (`src/features/ads/`):**
   - `adsConfig.ts` (`AD_PLACEMENTS`, `SAMPLE_AFFILIATE_OFFER`, `SAMPLE_SPONSORED_ITEM`), `providerRegistry.ts`, and `SampleAdPreview.tsx` are included so `<AdSlot />` evaluates placement/category/provider gates and supports synchronous Vitest SSR sample-mode assertions (`renderToString`).
   - No live third-party SDK scripts (`adsbygoogle.js`, `gpt.js`, `dmedianet.js`) are ever loaded or executed when ads are disabled or in test mode.
3. **Rolldown Shared Chunk Rebalancing:**
   - Between Phase E and Phase G, Rolldown adjusted automatic shared-module splitting: `formatters-*.js` shrank (`8.44 kB` → `3.08 kB`) while UI primitives partially separated (`primitives-*.js` `5.47 kB`), shifting ~5 kB of shared helper code across chunk boundaries alongside existing homepage modules.
4. **Why We Stopped Optimizing Further Here:**
   - Lazy-loading `SiteFooter` or `SampleAdPreview` via `React.Suspense` would either cause footer layout shift on scroll or break synchronous SSR `renderToString` coverage on `<AdSlot>` without meaningfully reducing real first-paint gzip transfer (`+5.53 kB` total gzip over Phase E for full footer + multi-provider ads readiness).

---

## 3. On-Demand Lazy Chunks & Runtime Optimizations

- **Route & Modal Code-Splitting (`React.lazy` + `Suspense`):**
  - `LoanCalculatorView` (`99.26 kB` / `19.66 kB` gzip)
  - `PropertyOfferForm` (`86.32 kB` / `15.55 kB` gzip)
  - `NegotiationAndLoanPanel` (`32.83 kB`), `WorkOrderComparisonPanel` (`30.29 kB`)
  - `CustomerQuoteView` (`11.67 kB`), `InfoResourcePage` (`11.37 kB`), `SettingsView` (`10.04 kB`)
  - `CostSheetPrintModal` (`9.91 kB`), `ImportCsvModal` (`7.72 kB`), `ClientQuoteShareModal` (`7.51 kB`)
  - `LoanChartsPanel` (`6.94 kB`), `StandaloneCalculatorView` (`5.52 kB`), `AccountsBalanceView` (`3.56 kB`)
- **Vendor Chunk Isolation (`vite.config.ts`):** `vendor-pdf` (`629.98 kB`), `vendor-charts` (`487.53 kB`), and `vendor-excel` (`280.25 kB`) are separated from the app entry chunk and load/cache independently.
- **Amortization & Scenario Evaluation Guards:**
  - `computeScenarioComparisons` executes only when `View Scenarios` is open.
  - `AmortizationTables` Monthly Schedule renders 60 rows initially with `Show Next 60 Months` / `Show All` controls.
