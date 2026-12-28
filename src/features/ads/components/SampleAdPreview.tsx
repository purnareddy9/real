import { ExternalLink, Info, Megaphone, Sparkles } from 'lucide-react';
import { getAdProviderAdapter } from '@/features/ads/providers/providerRegistry';
import {
  AFFILIATE_DISCLOSURE_TEXT,
  SPONSORED_BADGE_TEXT,
  type AdCategory,
  type AdPlacementDefinition,
  type AdProviderId,
  type AffiliateOfferItem,
  type SponsoredContentItem,
} from '@/features/ads/types';
import {
  SAMPLE_AFFILIATE_OFFER,
  SAMPLE_SPONSORED_ITEM,
} from '@/features/ads/adsConfig';
import { getSampleCreativeForSlot } from '@/features/ads/sampleCreatives';

interface SampleAdPreviewProps {
  placement: AdPlacementDefinition;
  providerId: AdProviderId;
  category: AdCategory;
  affiliateItem?: AffiliateOfferItem;
  sponsoredItem?: SponsoredContentItem;
}

/**
 * Renders an unmistakably labelled SAMPLE ADVERTISEMENT block for development/testing,
 * backed by local static JPG and animated GIF creatives bundled in src/features/ads/assets/.
 * Never loads third-party scripts or tracks real clicks/impressions.
 */
export function SampleAdPreview({
  placement,
  providerId,
  category,
  affiliateItem = SAMPLE_AFFILIATE_OFFER,
  sponsoredItem = SAMPLE_SPONSORED_ITEM,
}: SampleAdPreviewProps) {
  const provider = getAdProviderAdapter(providerId);
  const creative = getSampleCreativeForSlot(placement.id);
  const isGif = creative.mediaKind === 'animated-gif';

  if (category === 'affiliate') {
    return (
      <div className="space-y-2.5 text-left" data-sample-creative-id={creative.id}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--status-warning)]">
              <Megaphone className="h-3 w-3" aria-hidden="true" />
              SAMPLE ADVERTISEMENT · AFFILIATE PREVIEW
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
              {isGif ? <Sparkles className="h-2.5 w-2.5 text-[#4f5ce3]" aria-hidden="true" /> : null}
              {creative.formatLabel} · {creative.dimensionsLabel}
            </span>
          </div>
          <span className="text-[10px] font-mono text-[var(--text-muted)]">
            {placement.name} · {provider.displayName} · {placement.responsiveSizes.join(' / ')}
          </span>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/85 p-3 grid grid-cols-1 md:grid-cols-[minmax(0,260px)_1fr] items-center gap-3.5">
          <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-slate-100/80 flex items-center justify-center">
            <img
              src={creative.src}
              alt={creative.alt}
              loading="lazy"
              className={
                isGif
                  ? 'w-full h-auto max-h-24 object-contain'
                  : 'w-full h-32 object-cover'
              }
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#4f5ce3]">
                Partner Referral · {affiliateItem.partnerName}
              </span>
              <p className="text-sm font-bold text-[var(--text-primary)]">{affiliateItem.title}</p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">{affiliateItem.summary}</p>
            </div>
            <a
              href={affiliateItem.href}
              onClick={(e) => e.preventDefault()}
              className="inline-flex items-center justify-center gap-1 rounded-full bg-[#1f242b] px-3.5 py-1.5 text-xs font-semibold text-white shrink-0 self-start sm:self-center hover:bg-[#333c48] transition-colors"
            >
              {affiliateItem.ctaLabel}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
        </div>

        <p
          role="note"
          className="flex items-start gap-1.5 rounded-lg bg-[var(--surface-elevated)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]"
        >
          <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--status-warning)]" aria-hidden="true" />
          <span>{AFFILIATE_DISCLOSURE_TEXT}</span>
        </p>
      </div>
    );
  }

  if (category === 'sponsored') {
    return (
      <div className="space-y-2.5 text-left" data-sample-creative-id={creative.id}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4f5ce3] dark:bg-indigo-950/40">
              <Megaphone className="h-3 w-3" aria-hidden="true" />
              SAMPLE ADVERTISEMENT · {SPONSORED_BADGE_TEXT}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
              {creative.formatLabel} · {creative.dimensionsLabel}
            </span>
          </div>
          <span className="text-[10px] font-mono text-[var(--text-muted)]">
            {placement.name} · {provider.displayName}
          </span>
        </div>

        <div className="rounded-xl border border-[#4f5ce3]/25 bg-[var(--surface-card)]/85 p-3 grid grid-cols-1 md:grid-cols-[minmax(0,240px)_1fr] items-center gap-3.5">
          <div className="overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-slate-100/80 flex items-center justify-center">
            <img
              src={creative.src}
              alt={creative.alt}
              loading="lazy"
              className={
                isGif
                  ? 'w-full h-auto max-h-24 object-contain'
                  : 'w-full h-32 object-cover'
              }
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Paid Placement by {sponsoredItem.sponsorName}
              </span>
              <p className="text-sm font-bold text-[var(--text-primary)]">{sponsoredItem.title}</p>
              <p className="text-xs text-[var(--text-secondary)] mt-0.5">{sponsoredItem.summary}</p>
            </div>
            {sponsoredItem.ctaLabel && (
              <a
                href={sponsoredItem.href ?? '#sample-sponsored-content'}
                onClick={(e) => e.preventDefault()}
                className="inline-flex items-center justify-center gap-1 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-3.5 py-1.5 text-xs font-semibold text-[var(--text-primary)] shrink-0 self-start sm:self-center hover:border-[#4f5ce3] transition-colors"
              >
                {sponsoredItem.ctaLabel}
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2.5 text-left" data-sample-creative-id={creative.id}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--status-warning)]">
            <Megaphone className="h-3 w-3" aria-hidden="true" />
            SAMPLE ADVERTISEMENT · TEST MODE ONLY
          </span>
          <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2 py-0.5 text-[10px] font-semibold text-[var(--text-secondary)]">
            {isGif ? <Sparkles className="h-2.5 w-2.5 text-[#4f5ce3]" aria-hidden="true" /> : null}
            {creative.formatLabel} · {creative.dimensionsLabel}
          </span>
        </div>
        <span className="text-[10px] font-mono text-[var(--text-muted)]">
          {placement.name} ({placement.format}) · {provider.displayName}
        </span>
      </div>

      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)]/85 p-2.5 flex flex-col items-center gap-2">
        <img
          src={creative.src}
          alt={creative.alt}
          loading="lazy"
          className={
            isGif
              ? 'w-full max-w-[728px] h-auto rounded-lg border border-[var(--border-subtle)] shadow-xs'
              : 'w-full max-w-[520px] max-h-40 object-cover rounded-lg border border-[var(--border-subtle)] shadow-xs'
          }
        />
        <div className="w-full flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] px-1">
          <span className="font-semibold text-[var(--text-primary)]">{creative.headline}</span>
          <span className="font-mono">
            Sizes: {placement.responsiveSizes.join(' · ')} | Desktop:{' '}
            {placement.visibility.desktop ? 'Yes' : 'Hidden'} · Mobile:{' '}
            {placement.visibility.mobile ? 'Yes' : 'Hidden'} · Zero external scripts loaded
          </span>
        </div>
      </div>
    </div>
  );
}
