# PropValue Advertising & Monetization Architecture

## Overview

PropValue prepares optional, provider-independent monetization under `src/features/ads/` while keeping **all real advertisements, affiliate referrals, sponsored content, and test previews disabled (`false`) by default**.

When disabled:
- `<AdSlot slotId="..." />` returns `null` immediately (zero DOM nodes, zero layout shifts).
- No third-party scripts (`adsbygoogle.js`, `gpt.js`, `dmedianet.js`), cookies, or external requests are loaded.
- Calculator math, property rankings, and tax comparisons remain completely independent.

---

## Centralized Controls (`src/features/ads/adsConfig.ts` & `.env.example`)

All controls are resolved from build-time environment variables (`src/app/config/env.ts`) — **never** via an unauthenticated public admin UI and **never** using secret API credentials in frontend code.

| Control | Env Variable | Default | Purpose |
| --- | --- | --- | --- |
| Global Ads On/Off | `VITE_ENABLE_ADS` | `false` | Master switch for all real placements |
| Sample / Test Mode | `VITE_ADS_TEST_MODE` | `false` | Renders clearly labelled `SAMPLE ADVERTISEMENT` blocks locally without loading real ad scripts |
| Affiliate Marketing | `VITE_ENABLE_AFFILIATE_ADS` | `false` | Gates `affiliate` category slots |
| Sponsored Content | `VITE_ENABLE_SPONSORED_ADS` | `false` | Gates `sponsored` category slots |
| Active Provider | `VITE_ADS_PROVIDER` | `none` | `'none' | 'adsense' | 'gam' | 'media_net' | 'direct_sponsor' | 'affiliate' | 'custom'` |
| Public Account IDs | `VITE_ADSENSE_CLIENT_ID`, `VITE_GAM_NETWORK_CODE`, `VITE_MEDIANET_CID` | `""` | Public publisher IDs only |

Individual placements also have per-slot `enabled` flags and `visibility: { desktop, mobile }` rules inside `AD_PLACEMENTS`.

---

## Standard Placement Registry (`AD_PLACEMENTS`)

| Placement ID | Page / Feature | Category | Default Status |
| --- | --- | --- | --- |
| `home_banner` | Homepage | Display (`banner`) | Disabled |
| `home_below_estimator` | Homepage Below Quick Estimator | Display (`in-content`) | Disabled |
| `comparison_inline` | Property Comparison Inline | Affiliate (`home-loan-referral`) | Disabled |
| `comparison_sidebar` | Property Comparison Desktop Sidebar | Display (`rectangle`) | Disabled |
| `loan_below_summary` | Home Loan Calculator Below KPI Summary | Affiliate (`home-loan-referral`) | Disabled |
| `loan_results_footer` | Home Loan Results Footer | Sponsored (`promoted-service`) | Disabled |
| `calculator_results` | Offer Breakdown Footer | Sponsored (`sponsored-listing`) | Disabled |
| `accounts_footer` | Account Balance Footer | Affiliate (`financial-referral`) | Disabled |
| `future_tools_sidebar` | Future Tools Desktop Sidebar | Display (`responsive`) | Disabled |

---

## Adding or Enabling a Provider

Provider adapters implement `AdProviderAdapter` inside `src/features/ads/providers/providerRegistry.ts`.

### Google AdSense — Official Test-Ad Policy & Integration Rules

1. **Never click or test against live production ads.** Generating artificial impressions or clicks on live AdSense units violates Google AdSense Program Policies and risks account suspension.
2. **During Development (`VITE_ADS_TEST_MODE=true`, `VITE_ENABLE_ADS=false`):**
   - `AdSlot` renders PropValue's zero-network `SAMPLE ADVERTISEMENT` placeholder showing slot dimensions (`970x90`, `728x90`, `320x50`) with **zero** AdSense scripts loaded.
3. **Testing Google's Official Test Ad Unit (`data-adtest="on"` / Google Demo Publisher ID):**
   - Consult Google's official AdSense Help documentation (*Test your AdSense implementation* / Google sample publisher `ca-pub-3940256099942544` or `data-adtest="on"` where applicable in your approved account setup).
   - Store **only** the public Publisher ID (`ca-pub-XXXXXXXXXXXXXXXX`) in `VITE_ADSENSE_CLIENT_ID` and keep `VITE_ENABLE_ADS=true` restricted to approved production builds with domain verification (`ads.txt` configured at site root).
4. **Adding Another Provider (`GAM`, `Media.net`, `Custom`):**
   - Register the adapter in `AD_PROVIDER_REGISTRY` with its non-secret public script URL builder in `getScriptUrl(providerConfig)`.
   - `ensureProviderScriptLoaded` lazy-injects the script only when `globalEnabled === true`, `provider.enabled === true`, and `testModeEnabled === false`.

---

## Affiliate & Sponsored Compliance Rules

- Every affiliate placement (`category === 'affiliate'`) renders an explicit **"Partner Referral"** heading alongside `AFFILIATE_DISCLOSURE_TEXT`.
- Every sponsored placement (`category === 'sponsored'`) renders the unmistakable **"SPONSORED CONTENT"** badge.
- Partner placements must remain visually boxed and separate from neutral calculation outputs.
