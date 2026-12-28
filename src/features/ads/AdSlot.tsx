import type * as React from 'react';
import { cn } from '@/lib/utils';
import {
  getAdSlotDefinition,
  isAdSlotEnabled,
  type AdSlotDefinition,
  type AdSlotId,
  type AdsConfigOverride,
} from '@/features/ads/adsConfig';

export interface AdSlotProps {
  slotId: AdSlotId;
  className?: string;
  configOverride?: AdsConfigOverride;
  renderContent?: (slot: AdSlotDefinition) => React.ReactNode;
}

/**
 * Future advertising placement container.
 * Renders nothing (null) whenever advertising is disabled globally or for the slot,
 * ensuring zero DOM footprint, zero layout shift, and zero external requests.
 */
export function AdSlot({
  slotId,
  className,
  configOverride,
  renderContent,
}: AdSlotProps) {
  if (!isAdSlotEnabled(slotId, configOverride)) {
    return null;
  }

  const slot = getAdSlotDefinition(slotId);

  return (
    <aside
      role="complementary"
      aria-label={slot.label}
      data-ad-slot={slot.id}
      data-ad-placement={slot.placement}
      className={cn(
        'no-print w-full rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)]/70 px-4 py-3 text-center transition-colors',
        slot.placement === 'sidebar'
          ? 'max-w-xs mx-auto lg:mx-0 min-h-[100px] lg:min-h-[250px]'
          : 'min-h-[60px] sm:min-h-[90px]',
        className
      )}
    >
      <span className="block text-[10px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
        {slot.label}
      </span>
      {renderContent ? (
        <div className="mt-1.5">{renderContent(slot)}</div>
      ) : null}
    </aside>
  );
}
