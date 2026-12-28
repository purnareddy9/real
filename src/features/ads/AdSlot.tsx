import * as React from 'react';
import { ExternalLink, Info } from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  defaultAdsConfig,
  resolveAdRenderDecision,
} from '@/features/ads/adsConfig';
import { ensureProviderScriptLoaded } from '@/features/ads/providers/providerRegistry';
import { SampleAdPreview } from '@/features/ads/components/SampleAdPreview';
import {
  AFFILIATE_DISCLOSURE_TEXT,
  SPONSORED_BADGE_TEXT,
  type AdPlacementDefinition,
  type AdsConfigOverride,
  type AdSlotId,
  type AffiliateOfferItem,
  type SponsoredContentItem,
} from '@/features/ads/types';

export interface AdSlotProps {
  slotId: AdSlotId;
  className?: string;
  configOverride?: AdsConfigOverride;
  affiliateItem?: AffiliateOfferItem;
  sponsoredItem?: SponsoredContentItem;
  renderContent?: (slot: AdPlacementDefinition) => React.ReactNode;
}

/**
 * Provider-independent advertisement placement slot.
 * - Returns null when disabled -> zero DOM nodes, zero layout shifts, zero external scripts.
 * - Supports Display, Affiliate (with mandatory disclosure), Sponsored Content, and Sample Test Mode.
 */
export function AdSlot({
  slotId,
  className,
  configOverride,
  affiliateItem,
  sponsoredItem,
  renderContent,
}: AdSlotProps) {
  const decision = resolveAdRenderDecision(slotId, configOverride);

  React.useEffect(() => {
    if (!decision.shouldRender || decision.mode !== 'live' || decision.isTestMode) {
      return;
    }
    const providerCfg = defaultAdsConfig.providers[decision.effectiveProvider];
    if (!providerCfg) return;
    ensureProviderScriptLoaded({
      providerId: decision.effectiveProvider,
      providerConfig: providerCfg,
      isLiveMode: true,
      isTestMode: false,
    });
  }, [decision.shouldRender, decision.mode, decision.isTestMode, decision.effectiveProvider]);

  if (!decision.shouldRender) {
    return null;
  }

  const { placement, mode, effectiveCategory, effectiveProvider } = decision;

  const visibilityClass =
    placement.visibility.desktop && !placement.visibility.mobile
      ? 'hidden lg:block'
      : !placement.visibility.desktop && placement.visibility.mobile
      ? 'block lg:hidden'
      : '';

  const sizeClass =
    placement.format === 'rectangle' || placement.placement === 'sidebar'
      ? 'max-w-xs mx-auto lg:mx-0 min-h-[100px] lg:min-h-[250px]'
      : 'min-h-[60px] sm:min-h-[90px]';

  return (
    <aside
      role="complementary"
      aria-label={placement.label}
      data-ad-slot={placement.id}
      data-ad-placement={placement.placement}
      data-ad-category={effectiveCategory}
      data-ad-provider={effectiveProvider}
      data-ad-mode={mode}
      className={cn(
        'no-print w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/75 px-4 py-3 transition-colors',
        visibilityClass,
        sizeClass,
        className
      )}
    >
      {mode === 'sample' ? (
        <SampleAdPreview
          placement={placement}
          providerId={effectiveProvider}
          category={effectiveCategory}
          affiliateItem={affiliateItem}
          sponsoredItem={sponsoredItem}
        />
      ) : renderContent ? (
        <div>
          <span className="block text-center text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {placement.label}
          </span>
          <div className="mt-1.5">{renderContent(placement)}</div>
        </div>
      ) : effectiveCategory === 'affiliate' && affiliateItem ? (
        <div className="space-y-2 text-left">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#4f5ce3]">
              Partner Recommendation · {affiliateItem.partnerName}
            </span>
            <a
              href={affiliateItem.href}
              target="_blank"
              rel="sponsored noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-full bg-[#1f242b] px-3 py-1 text-xs font-semibold text-white hover:bg-[#333c48]"
            >
              {affiliateItem.ctaLabel}
              <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          </div>
          <p className="text-sm font-bold text-[var(--text-primary)]">{affiliateItem.title}</p>
          <p className="text-xs text-[var(--text-secondary)]">{affiliateItem.summary}</p>
          <p
            role="note"
            className="flex items-start gap-1.5 rounded-lg bg-[var(--surface-card)] px-2.5 py-1.5 text-[11px] text-[var(--text-secondary)]"
          >
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--status-warning)]" aria-hidden="true" />
            <span>{AFFILIATE_DISCLOSURE_TEXT}</span>
          </p>
        </div>
      ) : effectiveCategory === 'sponsored' && sponsoredItem ? (
        <div className="space-y-1.5 text-left">
          <span className="inline-block rounded-full border border-[#4f5ce3]/30 bg-[#4f5ce3]/10 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#4f5ce3]">
            {SPONSORED_BADGE_TEXT} · {sponsoredItem.sponsorName}
          </span>
          <p className="text-sm font-bold text-[var(--text-primary)]">{sponsoredItem.title}</p>
          <p className="text-xs text-[var(--text-secondary)]">{sponsoredItem.summary}</p>
        </div>
      ) : (
        <div className="text-center">
          <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
            {placement.label}
          </span>
        </div>
      )}
    </aside>
  );
}
