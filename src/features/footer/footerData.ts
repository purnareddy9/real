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

export interface InfoPageSection {
  readonly heading: string;
  readonly paragraphs: readonly string[];
  readonly bullets?: readonly string[];
}

export interface InfoPageDocument {
  readonly id: InfoPageId;
  readonly category: 'About PropValue' | 'Resources' | 'Legal';
  readonly title: string;
  readonly subtitle: string;
  readonly sections: readonly InfoPageSection[];
}

export const INFO_PAGE_CONTENT: Readonly<Record<InfoPageId, InfoPageDocument>> = {
  about: {
    id: 'about',
    category: 'About PropValue',
    title: 'About PropValue',
    subtitle: 'Transparent property cost & home loan intelligence built for homebuyers.',
    sections: [
      {
        heading: 'Built to Uncover True Ownership Cost',
        paragraphs: [
          'PropValue helps prospective homebuyers evaluate what a residential property actually costs from booking token to handover. Instead of relying solely on headline per-sq.ft rates, every quote can be broken down into base cost, floor rise, facing charges, amenities, GST, stamp duty, registration, and unfinanced handover deposits.',
          'All calculations run directly in your browser so your saved offers, loan scenarios, and funding account balances remain private on your own device.',
        ],
      },
    ],
  },
  mission: {
    id: 'mission',
    category: 'About PropValue',
    title: 'Our Mission',
    subtitle: 'Clear, verifiable math before signing any allotment letter or agreement.',
    sections: [
      {
        heading: 'Eliminating Cost-Sheet Surprises',
        paragraphs: [
          'Our mission is to give buyers, co-borrowers, and financial planners an apples-to-apples workspace to compare itemized builder quotes against all-inclusive investor deals, evaluate 51/49 work-order tax trade-offs, and test home loan prepayment strategies before committing capital.',
        ],
      },
    ],
  },
  offerings: {
    id: 'offerings',
    category: 'About PropValue',
    title: 'What PropValue Offers',
    subtitle: 'End-to-end calculators and comparison workflows in one workspace.',
    sections: [
      {
        heading: 'Core Platform Capabilities',
        paragraphs: [
          'Every PropValue calculator stays synchronized with your chosen currency, numbering format, and funding readiness profile:',
        ],
        bullets: [
          'Quick Property Cost Estimator for instant all-in per-sq.ft and cash-gap estimates.',
          'Side-by-side Property Comparison across itemized builder sheets and all-inclusive packages.',
          'Work-Order (51/49) vs Full Registration tax, LTV, and upfront cash analyzer.',
          'Home Loan Amortization Planner supporting one-time, monthly, quarterly, half-yearly, and yearly prepayments plus Old vs New Income Tax regime evaluation.',
          'My Account Balance tracker comparing liquid savings and paid tokens against per-property down payments.',
        ],
      },
    ],
  },
  'real-estate-guides': {
    id: 'real-estate-guides',
    category: 'Resources',
    title: 'Real Estate Guides',
    subtitle: 'Understanding builder cost sheets, UDS, PLC, and handover components.',
    sections: [
      {
        heading: 'How Builder Cost Sheets Are Structured',
        paragraphs: [
          'Most developer quotations separate charges into Package A (basic cost, floor rise, facing PLC, amenities, car parking), Government Taxes (GST + stamp duty & registration), and Section C/D handover fees (corpus fund, advance maintenance, legal documentation, and utility meters).',
          'Because banks typically calculate Loan-to-Value (LTV) on eligible construction components rather than stamp duty or utility deposits, your actual upfront cash requirement is often higher than 20% of the headline base price.',
        ],
      },
    ],
  },
  'home-buying-guide': {
    id: 'home-buying-guide',
    category: 'Resources',
    title: 'Home Buying Guide',
    subtitle: 'A practical financial checklist from token payment to registration.',
    sections: [
      {
        heading: 'Step-by-Step Financial Readiness',
        paragraphs: [
          'Use PropValue workflows in sequence to validate every commitment before paying non-refundable advances:',
        ],
        bullets: [
          'Check usable cash in My Account Balance after setting aside an emergency reserve.',
          'Compare effective all-in per-sq.ft cost rather than raw base rate across floors and blocks.',
          'Verify whether stamp duty, GST, and Section C/D handover fees are excluded from your quoted package.',
          'Stress-test your monthly EMI with potential pre-payments and check Old vs New tax regime eligibility under Section 24(b), Section 80C, and HRA.',
        ],
      },
    ],
  },
  'financial-planning': {
    id: 'financial-planning',
    category: 'Resources',
    title: 'Financial Planning Resources',
    subtitle: 'Managing leverage, prepayments, and tax efficiency responsibly.',
    sections: [
      {
        heading: 'Comparing Tenure, Prepayments & Property Appreciation',
        paragraphs: [
          'Even modest recurring prepayments (quarterly bonuses or annual variable pay) applied directly toward loan principal in early years dramatically shorten loan tenure and reduce cumulative interest.',
          'Combine your Loan Amortization schedule with the Property Valuation tracker inside PropValue to compare cumulative interest outflow against realistic long-term property appreciation.',
        ],
      },
    ],
  },
  faqs: {
    id: 'faqs',
    category: 'Resources',
    title: 'Frequently Asked Questions',
    subtitle: 'Answers about PropValue calculations, privacy, and exports.',
    sections: [
      {
        heading: 'Common Questions',
        paragraphs: [
          'Below are answers to frequent questions about using PropValue:',
        ],
        bullets: [
          'Where is my data stored? All offers, loan scenarios, and account balances are stored locally in your browser via localStorage. Use Settings -> Export Backup JSON or CSV to transfer data across devices.',
          'Can I share an offer quote with a client or co-buyer? Yes. Use Send Quote Link inside any offer card or configurator to generate a URL-encoded quotation webpage.',
          'Are tax calculations final tax advice? No. PropValue applies standard Indian income tax slab presets for planning illustrations only. Always consult a qualified Chartered Accountant before filing.',
        ],
      },
    ],
  },
  'privacy-policy': {
    id: 'privacy-policy',
    category: 'Legal',
    title: 'Privacy Policy',
    subtitle: 'Local-first storage with zero background tracking by default.',
    sections: [
      {
        heading: 'Browser-Local Data Handling',
        paragraphs: [
          'PropValue operates as a client-side web application. Property offers, loan scenarios, funding balances, and preferences you enter are saved in your own browser localStorage and are never uploaded to a PropValue server.',
          'By default, third-party advertising networks and behavioral analytics trackers are disabled and no third-party ad scripts or tracking cookies are loaded.',
          'If you generate a shareable Client Quote Link, the quote details are encoded directly into the share URL you choose to distribute.',
        ],
      },
    ],
  },
  terms: {
    id: 'terms',
    category: 'Legal',
    title: 'Terms & Conditions',
    subtitle: 'Permitted use and accuracy responsibilities.',
    sections: [
      {
        heading: 'Use of Planning Tools',
        paragraphs: [
          'PropValue is provided as a self-service calculation and comparison aid. Users are responsible for verifying all developer cost sheets, statutory GST/stamp duty rates, bank sanction letters, and tax filings against official primary documents.',
          'Features are provided on an "as-is" basis without warranty of fitness for a binding legal or financial determination.',
        ],
      },
    ],
  },
  disclaimer: {
    id: 'disclaimer',
    category: 'Legal',
    title: 'Financial & Tax Disclaimer',
    subtitle: 'Illustrative estimates only — not financial, legal, or tax advice.',
    sections: [
      {
        heading: 'Important Notice',
        paragraphs: [
          'All property cost breakdowns, EMI schedules, work-order tax illustrations, property appreciation projections, and Income Tax Old vs New regime comparisons generated by PropValue are illustrative estimates.',
          'Government tax slabs, state stamp duty/registration percentages, RERA rules, and bank LTV policies change periodically. Consult your lender, legal counsel, and Chartered Accountant before signing property or loan agreements.',
        ],
      },
    ],
  },
  'affiliate-disclosure': {
    id: 'affiliate-disclosure',
    category: 'Legal',
    title: 'Affiliate Disclosure',
    subtitle: 'Clear separation between editorial tools and future partner referrals.',
    sections: [
      {
        heading: 'How Future Partner & Affiliate Placements Work',
        paragraphs: [
          'PropValue currently keeps all advertising, sponsored placements, and affiliate links disabled by default.',
          'Whenever affiliate links or sponsored partner offers are enabled in the future, they are always explicitly labelled as "Partner Referral", "Affiliate Disclosure", or "Sponsored Content" and never influence calculator math, offer rankings, or tax outputs.',
        ],
      },
    ],
  },
  contact: {
    id: 'contact',
    category: 'Legal',
    title: 'Contact Us',
    subtitle: 'Workspace support, feedback, and portability options.',
    sections: [
      {
        heading: 'Reaching Out & Reporting Formula Issues',
        paragraphs: [
          'You can inspect every calculation formula directly inside the Offer Breakdown Audit tab or export your workspace JSON/CSV backup from Settings when reporting an edge case to your team or deployment maintainer.',
        ],
      },
    ],
  },
};

export const VALID_INFO_PAGE_IDS = new Set<InfoPageId>(
  Object.keys(INFO_PAGE_CONTENT) as InfoPageId[]
);

export function isValidInfoPageId(value: string | null | undefined): value is InfoPageId {
  return Boolean(value && VALID_INFO_PAGE_IDS.has(value as InfoPageId));
}
