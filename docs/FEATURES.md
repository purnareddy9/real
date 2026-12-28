# PropValue Features Reference

All active application features run 100% client-side in React + TypeScript using pure domain engines under `src/engine/` and persist locally in browser `localStorage`.

---

## 1. Home & Quick Property Cost Estimator (`src/features/home/`)

- **Hero & Overview Strip:** Summarizes active offer count, usable cash from `My Account Balance`, and quick jumps to the estimator and comparison matrix.
- **Quick Property Cost Estimator:**
  - 4 interactive tabs: **Property Basics**, **Add-on Charges**, **Taxes & Reg**, and **Loan & Cash**.
  - Supports super built-up area, base rate/sqft, floor rise starting floor rules, facing PLC, amenities/parking (`4L/6L/8L/10L` presets + `±₹50,000` sliders), per-SFT Section C corpus & maintenance, custom handover expenses (`+ Add Expense`), GST & Stamp Duty/Registration rules, and property LTV cash checks.
  - Displays live effective price per sq.ft, grand total all-in cost, composition donut, quick **Print Cost Sheet** preview modal, and one-click **Save to Compare**.
  - Synchronizes INR/USD display via configurable monthly exchange rates without altering underlying calculation precision.

## 2. Property Offers & Cost Breakdown (`src/features/property-offers/`)

- **5-Step Property Offer Configurator (`PropertyOfferForm`):** Supports both **Itemized Builder Cost Sheets** and **All-Inclusive Investor Packages** (with optional implied package base calculators), floor-rise/facing rules, Section A/B/C/D classification, per-property Bank Loan LTV %, UDS land value calculation, custom taxes, and itemized handover expenses.
- **Cost Breakdown & Audit Studio (`StandaloneCalculatorView` & `CostBreakdownPanel`):** Full line-by-line calculation breakdown, **Audit Trail** tab exposing formula intermediate steps, and **Loan & UDS** tab.
- **Exports & Lead Sharing:**
  - Printable/downloadable **PDF Cost Sheet** (`CostSheetPrintModal`).
  - Browser-encoded **Client Quote Link & WhatsApp Quotation** (`ClientQuoteShareModal`, `?quote=<token>`), rendering the standalone **`CustomerQuoteView`** with optional rack-rate discount breakdown and **Save to My Comparison** CTA.

## 3. Property Comparison Workspace (`src/features/comparison/`)

- **KPI & Visual Stack:** Highlights cheapest offer by `/SFT`, cheapest by Total Outlay, spread savings, and stacked **Cost Stack Overview** bar chart (`Recharts`).
- **Property Portfolio Cards & 19-Column Cost Matrix:** Sortable across 18 criteria, pricing-mode filters (`All`, `Itemized`, `All-Inclusive`), search filter, and winner badges.
- **Deep-Dive Comparison Tools:**
  - **Builder vs Investor Side-by-Side (`HeadToHeadCard`)**
  - **Negotiation, Lower Agreement & Loan Room (`NegotiationAndLoanPanel`)** — lazy-loaded
  - **Work Order vs Full Registration (51/49) Analyzer (`WorkOrderComparisonPanel`)** — lazy-loaded
- **Data Exchange:** Re-importable CSV export/copy, multi-format CSV & JSON backup importer (`ImportCsvModal`), plus Excel (`.xlsx`) and PDF summary reports.

## 4. Home Loan Calculator & Tax Planner (`src/features/loan-calculator/`)

- **Scenario Manager & Side-by-Side Comparison (`LoanScenariosCompare`):** Manage multiple loan scenarios (`Create Empty`, `Duplicate`, `Reset`, `Delete`) and compare savings cards & metrics side by side without exposing edit inputs while comparing.
- **Amortization & Prepayments (`PrepaymentManager`, `AmortizationTables`):** Exact reducing-balance monthly/yearly schedules supporting **One-time**, **Monthly**, **Quarterly**, **Half-Yearly**, and **Yearly** prepayments (by Month # or Calendar Date) in either Tenure-Reduction or EMI-Reduction modes. Monthly schedule tables window 60 rows at a time with expand controls.
- **Property Valuation Tracker (`PropertyValuationCard`):** Projects year-end property appreciation against acquisition cost + cumulative interest and computes Break-Even Year and required CAGR.
- **Strategy A / B / C Comparison (`LoanStrategiesCard`)** & **5 Interactive Charts (`LoanChartsPanel`, lazy-loaded)**.
- **Salary-First Income Tax Planner (`LoanTaxPlannerSection`):** Evaluates Old vs New Regime (`FY 2024-25`, `FY 2025-26`, `FY 2026-27`), Section 80C, Section 24(b), Section 26 (Joint 2× co-borrower limits), Under-Construction 1/5th pre-possession interest, Section 10(13A) HRA exemption, 80D, 80CCD(1B), and 80CCD(2) Employer NPS.
- **Exports:** Full scenario workbooks in Excel (`.xlsx`) and landscape PDF (`.pdf`).

## 5. My Account Balance (`src/features/account-balance/`)

- Manage multiple funding accounts (Savings, FD, Mutual Funds, etc.), emergency reserve buffers, and already-paid token/advance amounts.
- Computes per-offer down payment (`100% - LTV%`) + unfinanced registration/handover charges against usable liquid cash and highlights surplus or extra cash needed.

## 6. Website Footer, Informational Pages & Settings

- **Footer (`src/features/footer/`):** 4-column responsive navigation (**About PropValue**, **Tools & Calculators**, **Resources**, **Legal**) plus lazy-loaded informational guides/disclaimers (`?info=...`).
- **Settings:** Currency & numbering system (`INR Indian` / `USD International`), custom FX rate controls, Light/Dark/System appearance selector, calculation preferences, full JSON/CSV backup export/import, and sample data management.
- **Isolated Legacy Modules (`src/features/legacy/`):** `DashboardView`, `SavedComparisonsView`, and `TradeSplitView` preserved cleanly outside active navigation.
