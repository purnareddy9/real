import { ExternalLink, Info, Megaphone } from 'lucide-react';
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

interface SampleAdPreviewProps {
  placement: AdPlacementDefinition;
  providerId: AdProviderId;
  category: AdCategory;
  affiliateItem?: AffiliateOfferItem;
  sponsoredItem?: SponsoredContentItem;
}

/**
 * Renders an unmistakably labelled SAMPLE ADVERTISEMENT block for development/testing.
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

  if (category === 'affiliate') {
    return (
      <div className="space-y-2 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--status-warning)]">
            <Megaphone className="h-3 w-3" aria-hidden="true" />
            SAMPLE ADVERTISEMENT · AFFILIATE PREVIEW
          </span>
          <span className="text-[10px] font-mono text-[var(--text-muted)]">
            {placement.name} · {provider.displayName} · {placement.responsiveSizes.join(' / ')}
          </span>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#4f5ce3]">
              Partner Referral · {affiliateItem.partnerName}
            </span>
            <p className="text-sm font-bold text-[var(--text-primary)]">{affiliateItem.title}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">{affiliateItem.summary}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#1f242b] px-3 py-1.5 text-xs font-semibold text-white">
            {affiliateItem.ctaLabel}
            <ExternalLink className="h-3 w-3" aria-hidden="true" />
          </span>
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
      <div className="space-y-2 text-left">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/40 bg-indigo-50 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4f5ce3] dark:bg-indigo-950/40">
            <Megaphone className="h-3 w-3" aria-hidden="true" />
            SAMPLE ADVERTISEMENT · {SPONSORED_BADGE_TEXT}
          </span>
          <span className="text-[10px] font-mono text-[var(--text-muted)]">
            {placement.name} · {provider.displayName}
          </span>
        </div>

        <div className="rounded-xl border border-[#4f5ce3]/25 bg-[var(--surface-card)] p-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
              Paid Placement by {sponsoredItem.sponsorName}
            </span>
            <p className="text-sm font-bold text-[var(--text-primary)]">{sponsoredItem.title}</p>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">{sponsoredItem.summary}</p>
          </div>
          {sponsoredItem.ctaLabel && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)]">
              {sponsoredItem.ctaLabel}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5 text-center">
      <div className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-[var(--status-warning-bg)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--status-warning)]">
        <Megaphone className="h-3 w-3" aria-hidden="true" />
        SAMPLE ADVERTISEMENT · TEST MODE ONLY
      </div>
      <p className="text-xs font-semibold text-[var(--text-primary)]">
        {placement.name} ({placement.format}) · Provider: {provider.displayName}
      </p>
      <p className="text-[11px] font-mono text-[var(--text-muted)]">
        Sizes: {placement.responsiveSizes.join(' · ')} | Desktop:{' '}
        {placement.visibility.desktop ? 'Yes' : 'Hidden'} · Mobile:{' '}
        {placement.visibility.mobile ? 'Yes' : 'Hidden'} · Zero external scripts loaded
      </p>
    </div>
  );
}
