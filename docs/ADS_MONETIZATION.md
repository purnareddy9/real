# PropValue Advertising & Monetization Guide

## Overview

PropValue prepares optional, provider-independent monetization under `src/features/ads/` with **all real advertisements, affiliate referrals, and sponsored scripts disabled (`VITE_ENABLE_ADS=false`) by default**.

Currently, **`VITE_ADS_TEST_MODE` defaults to `true`** in `src/app/config/env.ts` so reviewers can inspect local **Sample Preview Ads** (static JPG and animated GIF creatives bundled in `src/features/ads/assets/`). **Zero external scripts, tracking pixels, or cookies** are loaded in this mode.

---

## How the Website Knows Which Ad Mode to Run

PropValue resolves ad behavior at **build time** from `VITE_*` environment variables (`src/app/config/env.ts`) combined with the slot registry in `src/features/ads/adsConfig.ts`:

| Mode | Environment Variables | What Renders on the Website | External Scripts? |
| --- | --- | --- | --- |
| **1. Completely Disabled (Clean Production)** | `VITE_ENABLE_ADS=false`<br>`VITE_ADS_TEST_MODE=false` | Every `<AdSlot />` returns `null` (0 DOM nodes, 0 layout shift) | **None** |
| **2. Sample Preview Mode (Current Testing Default)** | `VITE_ENABLE_ADS=false`<br>`VITE_ADS_TEST_MODE=true` | Shows `SAMPLE ADVERTISEMENT` cards using local `.jpg`/`.gif` assets + `Affiliate Disclosure` | **None** (100% local) |
| **3. Live Monetization Mode** | `VITE_ENABLE_ADS=true`<br>`VITE_ADS_TEST_MODE=false`<br>`VITE_ADS_PROVIDER=...` | Enables live placements + injects the chosen provider script via `ensureProviderScriptLoaded` | **Yes** (only active provider) |

---

## Centralized Environment Controls (`.env` / Hosting Platform Dashboard)

All controls are injected via `VITE_*` environment variables — **never** via an unauthenticated public admin UI and **never** using private API keys or secrets.

| Control | Env Variable | Current Default | Purpose |
| --- | --- | --- | --- |
| Global Live Ads | `VITE_ENABLE_ADS` | `false` | Master switch for real third-party or live ads |
| Sample / Test Mode | `VITE_ADS_TEST_MODE` | `true` | Renders `SAMPLE ADVERTISEMENT` previews locally; **set to `false` before going live** |
| Affiliate Marketing | `VITE_ENABLE_AFFILIATE_ADS` | `false` | Enables `affiliate` category slots when live ads are on |
| Sponsored Content | `VITE_ENABLE_SPONSORED_ADS` | `false` | Enables `sponsored` category slots when live ads are on |
| Active Provider | `VITE_ADS_PROVIDER` | `none` | `'none' \| 'adsense' \| 'gam' \| 'media_net' \| 'direct_sponsor' \| 'affiliate' \| 'custom'` |
| Public Account IDs | `VITE_ADSENSE_CLIENT_ID`<br>`VITE_GAM_NETWORK_CODE`<br>`VITE_MEDIANET_CID` | `""` | Public publisher IDs only (embedded in client bundle) |

---

## Standard Placement Registry (`AD_PLACEMENTS`)

All 9 slots are registered in `src/features/ads/adsConfig.ts`:

| Placement ID | Page / Feature | Category | Creative Kind in Sample Mode | `enabled` Flag (Live Mode) |
| --- | --- | --- | --- | --- |
| `home_banner` | Homepage (`HomeView.tsx`) | Display (`banner`) | Animated GIF (`728×90`) | `false` (turn `true` when going live) |
| `home_below_estimator` | Homepage Below Quick Estimator | Display (`in-content`) | Static Banner (`.jpg`) | `false` |
| `comparison_inline` | Property Comparison Inline | Affiliate (`home-loan-referral`) | Static Card (`.jpg`) | `false` |
| `comparison_sidebar` | Property Comparison Desktop Sidebar | Display (`rectangle`) | Animated GIF (`320×100`) | `false` |
| `loan_below_summary` | Home Loan Calculator Below KPI Summary | Affiliate (`home-loan-referral`) | Animated GIF (`320×100`) | `false` |
| `loan_results_footer` | Home Loan Results Footer | Sponsored (`promoted-service`) | Static Banner (`.jpg`) | `false` |
| `calculator_results` | Offer Breakdown Footer | Sponsored (`sponsored-listing`) | Static Card (`.jpg`) | `false` |
| `accounts_footer` | Account Balance Footer | Affiliate (`financial-referral`) | Animated GIF (`320×100`) | `false` |
| `future_tools_sidebar` | Future Tools Desktop Sidebar | Display (`responsive`) | Animated GIF (`320×100`) | `false` |

---

## Step-by-Step: How to Switch From Test Mode to Live Ads

### Option A — Disable Sample Previews (Launch Ad-Free Production)
In your hosting platform (Render / Vercel / Netlify / Cloudflare) Environment Variables (or local `.env`), set:
```env
VITE_ENABLE_ADS=false
VITE_ADS_TEST_MODE=false
```
Rebuild/redeploy. All sample banners disappear cleanly with zero layout shift.

### Option B — Enable Live Ads (e.g., Google AdSense)
Because Vite bundles `VITE_*` variables at build time, follow these steps **before** triggering a production deploy:

1. **Enable target placements in code (`src/features/ads/adsConfig.ts`):**
   - Inside `AD_PLACEMENTS`, set `enabled: true` on the specific placements you want active (for example, `home_banner`, `home_below_estimator`, `loan_results_footer`).
2. **Pass live unit markup or offers to `<AdSlot />` (`src/features/ads/AdSlot.tsx`):**
   - For **Google AdSense display units**: pass `renderContent` on the `<AdSlot />` placement rendering the `<ins className="adsbygoogle" data-ad-client="..." data-ad-slot="..." />` element and triggering `(window.adsbygoogle = window.adsbygoogle || []).push({})`.
   - For **Affiliate / Sponsored units**: pass `affiliateItem` (`partnerName`, `title`, `summary`, `ctaLabel`, `href`) or `sponsoredItem` props to `<AdSlot />` inside the feature view.
   - *(Note: Notice in `AD_PLACEMENTS` that each slot also declares its default `provider`; update a slot's `provider` to `'adsense'` or `'gam'` or override via `configOverride` if switching multiple display slots to AdSense.)*
3. **Add domain verification (`public/ads.txt`):**
   - Place Google's publisher line in `public/ads.txt` (Vite automatically copies files in `public/` to `dist/ads.txt`, e.g. `https://your-domain.com/ads.txt`).
4. **Indicate live settings in the platform Environment Variables:**
   ```env
   VITE_ENABLE_ADS=true
   VITE_ADS_TEST_MODE=false
   VITE_ADS_PROVIDER=adsense
   VITE_ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXXXXXXXX
   # Optional if using affiliate/sponsored placements:
   VITE_ENABLE_AFFILIATE_ADS=true
   VITE_ENABLE_SPONSORED_ADS=true
   ```
5. **Redeploy with a fresh build** (`npm run build`) so Vite embeds the updated environment flags.
   - `ensureProviderScriptLoaded` inside `src/features/ads/providers/providerRegistry.ts` automatically injects the AdSense/GAM/Media.net script once `globalEnabled === true`, `provider.enabled === true`, and `testModeEnabled === false`.

### Google AdSense — Official Test-Ad Policy & Safety Rules
1. **Never click or generate impressions on live production ads.** Doing so violates Google AdSense Program Policies and risks account suspension.
2. **Keep `VITE_ADS_TEST_MODE=true` for UI layout previews** (renders local `.jpg`/`.gif` assets with **zero** network calls).
3. **When testing official Google AdSense units:** follow Google's AdSense Help guide (*Test your AdSense implementation* / `data-adtest="on"` or Google's sample publisher ID) only during verified staging checks.

---

## Affiliate & Sponsored Compliance Rules

- Every affiliate placement (`category === 'affiliate'`) renders an explicit **"Partner Referral"** / **"Partner Recommendation"** heading alongside `AFFILIATE_DISCLOSURE_TEXT`.
- Every sponsored placement (`category === 'sponsored'`) renders the unmistakable **"SPONSORED CONTENT"** badge.
- Partner placements remain visually boxed and separate from neutral calculation outputs.
