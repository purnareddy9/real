# PropValue Deployment & SEO Readiness Guide

## 1. Static Build & Hosting Configuration

PropValue compiles into a static single-page application (SPA) inside `dist/` via Vite:

```bash
npm ci
npm run typecheck
npm test
npm run build
```

Deploy the resulting `dist/` directory to any static host, CDN, or object storage bucket:
- **Render (`render.yaml`):** Pre-configured as a `static` web service (`staticPublishPath: ./dist`), applying `X-Frame-Options: SAMEORIGIN` and rewriting `/*` to `/index.html` for clean SPA routing.
- **Vercel / Netlify / Cloudflare Pages:** Set Build Command = `npm run build` and Output Directory = `dist`, with fallback rewrite `/* -> /index.html` (`200`).

### Security & Static Headers
- No backend API secrets, database credentials, or private tokens live in client code.
- CSP and security headers (`X-Frame-Options: SAMEORIGIN`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`) should be enforced at the CDN/reverse-proxy layer.

---

## 2. SEO & Crawler Readiness Assessment (SPA Reality)

PropValue is currently a **client-side React SPA** without Server-Side Rendering (SSR) or build-time static HTML pre-rendering per route. Below is an honest summary of what is in place and its boundaries:

### What Is Implemented
1. **Static Fallback Metadata (`index.html`):**
   - `<title>`, `<meta name="description">`, and Open Graph (`og:type`, `og:title`, `og:description`) tags are present in `index.html` so non-JS preview bots receive baseline title and summary tags.
2. **Dynamic Client-Side Metadata (`src/app/config/seo.ts`):**
   - Updates `document.title`, `<meta name="description">`, `og:title`, and `og:description` dynamically whenever switching tabs (`?tab=loan`, `?tab=accounts`, `?tab=settings`), subviews (`form`, `breakdown`), customer quotes (`?quote=...`), or footer info pages (`?info=privacy-policy`, etc.).
3. **Crawler Directives (`public/robots.txt`):**
   - Standard `User-agent: *\nAllow: /` avoids returning HTML `index.html` rewrites when bots request `/robots.txt`.

### Current Limitations of Client-Side SPA SEO
- **No SSR / Static Pre-rendering:** Social media link-preview scrapers (WhatsApp, LinkedIn, X/Twitter) that do **not** execute JavaScript will only see the static `index.html` baseline tags rather than dynamic `?tab=loan` or `?quote=...` metadata.
- **Query-Param Routing (`?tab=`, `?info=`):** Clean path URLs and static pre-rendered HTML files per guide/legal route (`about`, `home-buying-guide`, `privacy-policy`) require adopting an SSR/SSG framework or Vite SSR pre-rendering script in the future.
- **Canonical URL & `sitemap.xml`:** Intentionally omitted as hardcoded domain strings in source control so placeholder domains never leak into deployments. Once a production custom domain is assigned:
  1. Add `public/sitemap.xml` listing public `/` and `?info=...` / path URLs under your verified origin.
  2. Configure `<link rel="canonical" href="https://your-domain.com/" />` (or per-route canonical injection).

---

## 3. Production Launch Checklist

- Verify `.env` keeps `VITE_ENABLE_ADS=false`, `VITE_ADS_TEST_MODE=false`, and `VITE_ENABLE_ANALYTICS=false` unless explicitly enabled for approved production monetization/analytics.
- Verify `npm run build` completes with zero TypeScript errors and clean chunk outputs.
- Serve HTTPS with compression (Brotli/Gzip) and immutable caching on hashed `dist/assets/*` files (`Cache-Control: public, max-age=31536000, immutable`), while keeping `index.html` `no-cache`.
