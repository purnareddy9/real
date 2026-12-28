import type { AdSlotId } from './types';
import bannerAnimatedGif from './assets/sample-banner-animated.gif';
import pulseAnimatedGif from './assets/sample-pulse-animated.gif';
import homeLoanBannerJpg from './assets/sample-home-loan-banner.jpg';
import propertyLegalCardJpg from './assets/sample-property-legal-card.jpg';

export type SampleCreativeMediaKind = 'animated-gif' | 'static-image';

export interface SampleAdCreative {
  id: string;
  src: string;
  alt: string;
  mediaKind: SampleCreativeMediaKind;
  formatLabel: string;
  dimensionsLabel: string;
  headline: string;
  caption: string;
}

export const SAMPLE_AD_CREATIVES: Record<AdSlotId, SampleAdCreative> = {
  home_banner: {
    id: 'creative-home-banner-gif',
    src: bannerAnimatedGif,
    alt: 'Sample animated 728x90 banner preview for home loan rate comparison',
    mediaKind: 'animated-gif',
    formatLabel: 'Animated GIF',
    dimensionsLabel: '728×90 Leaderboard',
    headline: 'Compare Bank Home Loan Rates in 60s',
    caption: 'Sample animated leaderboard creative stored locally for layout & animation testing.',
  },
  home_below_estimator: {
    id: 'creative-home-below-estimator-jpg',
    src: homeLoanBannerJpg,
    alt: 'Sample static 16:9 home loan and down-payment planning illustration',
    mediaKind: 'static-image',
    formatLabel: 'Static Banner',
    dimensionsLabel: '16:9 Responsive',
    headline: 'Check Pre-Approved LTV & Margin Cash Buffer',
    caption: 'Sample affiliate partner visual illustrating down-payment readiness checks.',
  },
  comparison_inline: {
    id: 'creative-comparison-inline-jpg',
    src: propertyLegalCardJpg,
    alt: 'Sample static 4:3 RERA and legal title verification card illustration',
    mediaKind: 'static-image',
    formatLabel: 'Static Card',
    dimensionsLabel: '4:3 Sponsored',
    headline: 'Independent RERA, Title & Carpet-Area Audit',
    caption: 'Sample sponsored placement preview comparing builder & resale unit diligence.',
  },
  comparison_sidebar: {
    id: 'creative-comparison-sidebar-gif',
    src: pulseAnimatedGif,
    alt: 'Sample animated 320x100 GIF preview comparing EMI rates',
    mediaKind: 'animated-gif',
    formatLabel: 'Animated GIF',
    dimensionsLabel: '320×100 Sidebar',
    headline: 'Instant Prepayment vs Tenure Reduction Meter',
    caption: 'Compact looping GIF creative sized for sidebar and mobile preview testing.',
  },
  loan_below_summary: {
    id: 'creative-loan-below-summary-gif',
    src: pulseAnimatedGif,
    alt: 'Sample animated 320x100 GIF preview highlighting fixed vs floating EMI savings',
    mediaKind: 'animated-gif',
    formatLabel: 'Animated GIF',
    dimensionsLabel: '320×100 Motion Card',
    headline: 'Zero-Fee Home Loan Balance Transfer Check',
    caption: 'Animated GIF creative testing motion contrast next to amortization tables.',
  },
  loan_results_footer: {
    id: 'creative-loan-results-footer-jpg',
    src: homeLoanBannerJpg,
    alt: 'Sample static 16:9 home loan tax and interest offset banner',
    mediaKind: 'static-image',
    formatLabel: 'Static Display',
    dimensionsLabel: 'Responsive 728×90',
    headline: 'Section 24(b) & 80C Loan Tax Planning Partner',
    caption: 'Responsive footer banner slot rendered strictly in non-tracking test mode.',
  },
  calculator_results: {
    id: 'creative-calculator-results-jpg',
    src: propertyLegalCardJpg,
    alt: 'Sample static 4:3 property registration and stamp duty check banner',
    mediaKind: 'static-image',
    formatLabel: 'Static Display',
    dimensionsLabel: '336×280 / Responsive',
    headline: 'Verified Registration & Stamp-Duty Legal Review',
    caption: 'Static image creative for single-property breakdown results footer testing.',
  },
  accounts_footer: {
    id: 'creative-accounts-footer-gif',
    src: pulseAnimatedGif,
    alt: 'Sample animated 320x100 GIF creative for home down-payment sweep accounts',
    mediaKind: 'animated-gif',
    formatLabel: 'Animated GIF',
    dimensionsLabel: '320×100 Animated Card',
    headline: 'High-Yield Sweep Account for Down-Payment Cash',
    caption: 'Animated partner card preview anchored cleanly below upfront cash cards.',
  },
  future_tools_sidebar: {
    id: 'creative-future-tools-sidebar-gif',
    src: pulseAnimatedGif,
    alt: 'Sample animated 320x100 GIF creative for future tools sidebar',
    mediaKind: 'animated-gif',
    formatLabel: 'Animated GIF',
    dimensionsLabel: '300×250 / 320×100',
    headline: 'Upcoming Interior & Work-Order Escrow Partner',
    caption: 'Placeholder sidebar motion banner for future calculators and reports.',
  },
};

export function getSampleCreativeForSlot(slotId: AdSlotId): SampleAdCreative {
  return SAMPLE_AD_CREATIVES[slotId];
}
