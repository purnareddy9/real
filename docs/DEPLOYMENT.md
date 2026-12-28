# PropValue Deployment, Hosting & Ads Enablement Playbook

## 1. Local Verification Before Deploying

PropValue compiles into a static single-page application (SPA) inside `dist/` via Vite:

```bash
npm ci
npm run typecheck
npm test
npm run build
```

You can also inspect the production build locally before pushing:

```bash
npm run preview
```

---

## 2. How to Deploy PropValue on Hosting Platforms

Choose any static hosting provider below and connect your GitHub repository (`purnareddy9/real`, branch `main`).

### Option 1: Render (Pre-configured via `render.yaml`)
The repository already includes [`render.yaml`](../render.yaml):
- `runtime: static`
- `buildCommand: npm ci && npm run build`
- `staticPublishPath: ./dist`
- `headers`: `X-Frame-Options: SAMEORIGIN`
- `routes`: rewrites `/*` -> `/index.html`

**Steps on Render:**
1. Go to **Render Dashboard -> New + -> Blueprint** (or **Static Site**).
2. Connect GitHub repository `purnareddy9/real` (`main` branch).
3. Add **Environment Variables** in the Render **Environment** tab (see Section 3 below for ad-free vs. test vs. live ad flags).
4. Trigger **Deploy** — Render runs `npm ci && npm run build` and publishes `./dist`.
5. Under **Custom Domains**, attach your domain (Render provisions HTTPS automatically).

### Option 2: Vercel
1. Go to **Vercel Dashboard -> Add New -> Project** and import `purnareddy9/real`.
2. **Framework Preset:** `Vite`
3. **Build Command:** `npm run build`
4. **Output Directory:** `dist`
5. **Environment Variables:** add the `VITE_*` variables before clicking **Deploy**.
6. *(SPA Routing)* If sharing direct URLs with paths other than `/`, ensure rewrites point `/(.*)` to `/index.html`. (PropValue's current tabs use query parameters `?tab=...` and `?info=...`, which work out of the box on `/`.)

### Option 3: Netlify
1. **New site from Git** -> select `purnareddy9/real` (`main`).
2. **Build command:** `npm run build`
3. **Publish directory:** `dist`
4. Add a `public/_redirects` rule (`/* /index.html 200`) if you later add clean path routes, and add your `VITE_*` variables in **Site configuration -> Environment variables**.

### Option 4: Cloudflare Pages
1. **Workers & Pages -> Create application -> Pages -> Connect to Git** (`purnareddy9/real`).
2. **Build command:** `npm run build`
3. **Build output directory:** `dist`
4. Add `VITE_*` variables under **Settings -> Environment variables** (Production and Preview separately).

---

## 3. How to Indicate Website Mode & Enable Ads on the Platform

> **Important:** Vite embeds `VITE_*` environment variables at **build time**. Whenever you change any `VITE_*` setting in Render/Vercel/Netlify/Cloudflare, **trigger a new build/redeploy** so the updated flags take effect in `dist/`.

### Scenario A — Standard Ad-Free Website (Recommended Until Ad Approval)
Set these in your hosting dashboard's **Environment Variables** and deploy:
```env
VITE_ENABLE_ADS=false
VITE_ADS_TEST_MODE=false
VITE_ENABLE_AFFILIATE_ADS=false
VITE_ENABLE_SPONSORED_ADS=false
```
- Sample ad cards are hidden everywhere (`<AdSlot />` renders `null`).
- No external ad scripts or tracking requests load.

### Scenario B — Staging / Reviewer Mode With Sample Ads Visible
To display the built-in `SAMPLE ADVERTISEMENT` banner & animated GIF cards (`src/features/ads/assets/`):
```env
VITE_ENABLE_ADS=false
VITE_ADS_TEST_MODE=true
```
- Note: `src/app/config/env.ts` currently defaults `VITE_ADS_TEST_MODE` to `true` for testing convenience, so omit or keep it `true` for preview builds and explicitly set `VITE_ADS_TEST_MODE=false` for clean production.

### Scenario C — Live Production Ads (AdSense / GAM / Media.net / Affiliates)
1. **Verify domain ownership & `ads.txt`:** Add your publisher record to `public/ads.txt` (it will be served at `/ads.txt`).
2. **Enable the specific placements in `src/features/ads/adsConfig.ts`:** Set `enabled: true` on the chosen entries in `AD_PLACEMENTS` (e.g. `home_banner`, `home_below_estimator`), and ensure each slot's `renderContent` / `affiliateItem` / `sponsoredItem` carries the live creative.
3. **Set hosting platform Environment Variables:**
   ```env
   VITE_ENABLE_ADS=true
   VITE_ADS_TEST_MODE=false
   VITE_ADS_PROVIDER=adsense
   VITE_ADSENSE_CLIENT_ID=ca-pub-XXXXXXXXXXXXXXXX
   VITE_ENABLE_AFFILIATE_ADS=true
   VITE_ENABLE_SPONSORED_ADS=true
   ```
4. **Redeploy** the site so the new build picks up `VITE_ENABLE_ADS=true` and `VITE_ADS_TEST_MODE=false`.
5. **Confirm after deploy** via browser DevTools -> Network tab: verify `adsbygoogle.js` loads only if enabled, `ads.txt` returns `200`, and no `SAMPLE ADVERTISEMENT` badges appear.

See [ADS_MONETIZATION.md](./ADS_MONETIZATION.md) and [ENVIRONMENT.md](./ENVIRONMENT.md) for the complete reference.

---

## 4. Security & Static Headers

- No backend API secrets, database credentials, or private tokens live in client code.
- Enforce CSP and security headers (`X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`) at the CDN/reverse-proxy layer (already declared for Render in `render.yaml`).
- Serve HTTPS with Brotli/Gzip compression and long-lived immutable caching on hashed `dist/assets/*` files (`Cache-Control: public, max-age=31536000, immutable`), while keeping `index.html` `no-cache`.

---

## 5. SEO & Crawler Readiness Assessment (SPA Reality)

PropValue is currently a **client-side React SPA** without Server-Side Rendering (SSR) or build-time static HTML pre-rendering per route:
1. **Static Fallback Metadata (`index.html`):** `<title>`, `<meta name="description">`, and Open Graph (`og:type`, `og:title`, `og:description`) tags provide baseline metadata.
2. **Dynamic Client-Side Metadata (`src/app/config/seo.ts`):** Updates `document.title` and meta tags dynamically when switching tabs (`?tab=loan`, `?tab=accounts`, `?tab=settings`), subviews, quotes (`?quote=...`), or info/legal pages (`?info=privacy-policy`).
3. **Crawler Directives (`public/robots.txt`):** Allows standard indexing on `/`.
4. **Custom Domain Next Steps:** Once your custom domain is live, add `public/sitemap.xml` and `<link rel="canonical" href="https://your-domain.com/" />` matching your verified origin.
