# PropValue — Real Estate Price Comparison & Cost Intelligence

PropValue is a local-first React + TypeScript real estate cost analyzer, builder vs investor quote comparator, home loan prepayment planner, and Indian income tax optimizer.

## Key Capabilities

- **Quick Property Cost Estimator:** Instant all-in per-sq.ft rate calculation factoring base cost, floor rise, facing PLC, amenities, GST, stamp duty, registration, handover expenses, and liquid cash gaps.
- **Property Offer Comparison:** Multi-offer comparison cards, 19-column sortable cost matrix, stacked cost charts, 51/49 work-order vs full-registration analyzer, negotiation simulator, CSV/JSON import/export, PDF/Excel reports, and WhatsApp/URL client quote links.
- **Home Loan Calculator & Tax Planner:** Reducing-balance monthly/yearly amortization schedules, one-time & recurring prepayments (monthly/quarterly/half-yearly/yearly), Strategy A/B/C comparisons, property valuation break-even projections, and Old vs New Indian income tax regime comparison (including HRA 10(13A), 80C, 24(b), 80D, and NPS).
- **My Account Balance:** Track funding accounts, emergency reserves, paid tokens, and property-specific LTV down-payment readiness.

## Tech Stack

- **UI:** React 19, TypeScript (strict), Tailwind CSS v4, Lucide Icons
- **Charts & Exports:** Recharts, jsPDF + jspdf-autotable, SheetJS (`xlsx`)
- **Forms & Validation:** React Hook Form + Zod
- **Build & Test:** Vite 8 + Vitest 5

## Commands

```bash
npm install
npm run dev        # Start local dev server (http://localhost:5173)
npm test           # Run Vitest unit & parity test suite
npm run typecheck  # Strict TypeScript check
npm run build      # Typecheck + production bundle build
```

## Documentation

- [Architecture & Integration Guide](docs/ARCHITECTURE.md)
- [Features Reference](docs/FEATURES.md)
- [Performance & Bundle Report](docs/PERFORMANCE.md)
- [Deployment & SEO Readiness](docs/DEPLOYMENT.md)
- [Environment Variables Reference](docs/ENVIRONMENT.md)
- [Advertising & Monetization Architecture](docs/ADS_MONETIZATION.md)
