import type { SimpleTab } from '@/app/navigation';

export type InfoPageId =
  | 'about'
  | 'mission'
  | 'offerings'
  | 'real-estate-guides'
  | 'home-buying-guide'
  | 'financial-planning'
  | 'faqs'
  | 'privacy-policy'
  | 'terms'
  | 'disclaimer'
  | 'affiliate-disclosure'
  | 'contact';

export type FooterLinkTarget =
  | { kind: 'info'; pageId: InfoPageId }
  | { kind: 'tab'; tab: SimpleTab; scrollToId?: string };

export interface FooterLinkItem {
  readonly label: string;
  readonly target: FooterLinkTarget;
}

export interface FooterColumn {
  readonly heading: string;
  readonly links: readonly FooterLinkItem[];
}

export const FOOTER_COLUMNS: readonly FooterColumn[] = [
  {
    heading: 'About PropValue',
    links: [
      { label: 'About Us', target: { kind: 'info', pageId: 'about' } },
      { label: 'Our Mission', target: { kind: 'info', pageId: 'mission' } },
      { label: 'What PropValue Offers', target: { kind: 'info', pageId: 'offerings' } },
    ],
  },
  {
    heading: 'Tools & Calculators',
    links: [
      {
        label: 'Property Cost Calculator',
        target: { kind: 'tab', tab: 'home', scrollToId: 'home-estimator' },
      },
      {
        label: 'Property Comparison',
        target: { kind: 'tab', tab: 'home', scrollToId: 'home-compare' },
      },
      {
        label: 'Home Loan Calculator',
        target: { kind: 'tab', tab: 'loan' },
      },
      {
        label: 'Tax Planner',
        target: { kind: 'tab', tab: 'loan', scrollToId: 'loan-tax-planner' },
      },
      {
        label: 'Account Balance',
        target: { kind: 'tab', tab: 'accounts' },
      },
      {
        label: '3D Geographic Explorer',
        target: { kind: 'tab', tab: 'geo' },
      },
    ],
  },
  {
    heading: 'Resources',
    links: [
      {
        label: 'Real Estate Guides',
        target: { kind: 'info', pageId: 'real-estate-guides' },
      },
      {
        label: 'Home Buying Guide',
        target: { kind: 'info', pageId: 'home-buying-guide' },
      },
      {
        label: 'Financial Planning Resources',
        target: { kind: 'info', pageId: 'financial-planning' },
      },
      { label: 'FAQs', target: { kind: 'info', pageId: 'faqs' } },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy Policy', target: { kind: 'info', pageId: 'privacy-policy' } },
      { label: 'Terms & Conditions', target: { kind: 'info', pageId: 'terms' } },
      { label: 'Disclaimer', target: { kind: 'info', pageId: 'disclaimer' } },
      {
        label: 'Affiliate Disclosure',
        target: { kind: 'info', pageId: 'affiliate-disclosure' },
      },
      { label: 'Contact Us', target: { kind: 'info', pageId: 'contact' } },
    ],
  },
] as const;

export interface InfoPageSeoSummary {
  readonly title: string;
  readonly description: string;
}

export const INFO_PAGE_SEO: Readonly<Record<InfoPageId, InfoPageSeoSummary>> = {
  about: {
    title: 'About PropValue',
    description: 'Transparent property cost & home loan intelligence built for homebuyers.',
  },
  mission: {
    title: 'Our Mission',
    description: 'Clear, verifiable math before signing any allotment letter or agreement.',
  },
  offerings: {
    title: 'What PropValue Offers',
    description: 'End-to-end calculators and comparison workflows in one workspace.',
  },
  'real-estate-guides': {
    title: 'Real Estate Guides',
    description: 'Understanding builder cost sheets, UDS, PLC, and handover components.',
  },
  'home-buying-guide': {
    title: 'Home Buying Guide',
    description: 'A practical financial checklist from token payment to registration.',
  },
  'financial-planning': {
    title: 'Financial Planning Resources',
    description: 'Managing leverage, prepayments, and tax efficiency responsibly.',
  },
  faqs: {
    title: 'Frequently Asked Questions',
    description: 'Answers about PropValue calculations, privacy, and exports.',
  },
  'privacy-policy': {
    title: 'Privacy Policy',
    description: 'Local-first storage with zero background tracking by default.',
  },
  terms: {
    title: 'Terms & Conditions',
    description: 'Permitted use and accuracy responsibilities.',
  },
  disclaimer: {
    title: 'Financial & Tax Disclaimer',
    description: 'Illustrative estimates only — not financial, legal, or tax advice.',
  },
  'affiliate-disclosure': {
    title: 'Affiliate Disclosure',
    description: 'Clear separation between editorial tools and future partner referrals.',
  },
  contact: {
    title: 'Contact Us',
    description: 'Workspace support, feedback, and portability options.',
  },
};

export const VALID_INFO_PAGE_IDS = new Set<InfoPageId>(
  Object.keys(INFO_PAGE_SEO) as InfoPageId[]
);

export function isValidInfoPageId(value: string | null | undefined): value is InfoPageId {
  return Boolean(value && VALID_INFO_PAGE_IDS.has(value as InfoPageId));
}
