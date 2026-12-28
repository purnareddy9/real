# PropValue Environment Variables Reference

All runtime flags are strongly typed in [`src/vite-env.d.ts`](../src/vite-env.d.ts) and parsed safely with immutable defaults in [`src/app/config/env.ts`](../src/app/config/env.ts). See [`.env.example`](../.env.example) for a copyable template.

> **Security Rule:** Every `VITE_*` variable is embedded into the static client-side JavaScript bundle at build time and is **publicly readable** by anyone viewing the website. **Never store private API keys, OAuth secrets, database URLs, or internal tokens in `VITE_*` variables.**

---

## Application Identity

| Variable | Type | Default | Description |
| --- | --- | --- | --- |
| `VITE_APP_TITLE` | `string` | `"PropValue"` | Brand title shown in footer copyright |
| `VITE_APP_VERSION` | `string` | `"2.0.0"` | Display version in footer metadata |
| `VITE_APP_BASE_URL` | `string` | `"/"` | Public base path reference |

---

## Optional Analytics (Disabled by Default)

| Variable | Type | Default | Description |
| --- | --- | --- | --- |
| `VITE_ENABLE_ANALYTICS` | `boolean` (`"true"` / `"false"`) | `false` | Global toggle for analytics tracking in `src/app/services/analytics.ts` |
| `VITE_ANALYTICS_ID` | `string` | `""` | Public measurement ID (e.g. GA4 `G-XXXX`); ignored when `VITE_ENABLE_ANALYTICS` is `false` |

---

## Advertising & Monetization Flags (Live Ads Disabled by Default)

| Variable | Type | Default | Description |
| --- | --- | --- | --- |
| `VITE_ENABLE_ADS` | `boolean` | `false` | Master switch enabling live ad placements |
| `VITE_ADS_TEST_MODE` | `boolean` | `true` | Renders clearly labelled `SAMPLE ADVERTISEMENT` cards (local JPG/GIF assets) without external scripts. **Set to `false` for clean ad-free or live production builds.** |
| `VITE_ENABLE_AFFILIATE_ADS` | `boolean` | `false` | Enables `affiliate` category slots when ads are active |
| `VITE_ENABLE_SPONSORED_ADS` | `boolean` | `false` | Enables `sponsored` category slots when ads are active |
| `VITE_ADS_PROVIDER` | `"none" \| "adsense" \| "gam" \| "media_net" \| "direct_sponsor" \| "affiliate" \| "custom"` | `"none"` | Active provider adapter identifier |

---

## Public Advertising Provider Identifiers (Non-Secret)

| Variable | Type | Default | Description |
| --- | --- | --- | --- |
| `VITE_ADSENSE_CLIENT_ID` | `string` | `""` | Public Google AdSense Publisher ID (`ca-pub-...`) |
| `VITE_GAM_NETWORK_CODE` | `string` | `""` | Public Google Ad Manager Network Code |
| `VITE_MEDIANET_CID` | `string` | `""` | Public Media.net Customer ID |
