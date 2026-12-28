import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  AD_SLOTS,
  AdSlot,
  defaultAdsConfig,
  isAdSlotEnabled,
  type AdSlotId,
} from '@/features/ads';

describe('Phase F: Future Advertising Integration Architecture', () => {
  it('keeps advertising globally disabled with provider "none" by default', () => {
    expect(defaultAdsConfig.enabled).toBe(false);
    expect(defaultAdsConfig.provider).toBe('none');
    expect(defaultAdsConfig.adsenseClientId).toBe('');

    const slotIds = Object.keys(AD_SLOTS) as AdSlotId[];
    expect(slotIds).toContain('home_below_estimator');
    expect(slotIds).toContain('comparison_inline');
    expect(slotIds).toContain('loan_below_summary');
    expect(slotIds).toContain('future_tools_sidebar');

    for (const id of slotIds) {
      expect(isAdSlotEnabled(id)).toBe(false);
    }
  });

  it('renders nothing (empty markup) for every standard ad slot when disabled', () => {
    const slotIds = Object.keys(AD_SLOTS) as AdSlotId[];
    for (const id of slotIds) {
      const html = renderToString(<AdSlot slotId={id} />);
      expect(html).toBe('');
    }
  });

  it('remains disabled if global flag is on but provider is "none"', () => {
    expect(
      isAdSlotEnabled('home_banner', {
        enabled: true,
        provider: 'none',
        slotEnabled: true,
      })
    ).toBe(false);

    const html = renderToString(
      <AdSlot
        slotId="home_banner"
        configOverride={{ enabled: true, provider: 'none', slotEnabled: true }}
      />
    );
    expect(html).toBe('');
  });

  it('renders responsive accessible container without scripts when explicitly enabled in override', () => {
    const html = renderToString(
      <AdSlot
        slotId="loan_below_summary"
        configOverride={{ enabled: true, provider: 'custom', slotEnabled: true }}
        renderContent={(slot) => <span>{`Future ${slot.placement} content`}</span>}
      />
    );

    expect(html).toContain('data-ad-slot="loan_below_summary"');
    expect(html).toContain('data-ad-placement="in-content"');
    expect(html).toContain('Future in-content content');
    expect(html).not.toContain('<script');
  });
});
