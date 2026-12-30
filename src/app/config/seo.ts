import type { CompareSubView, SimpleTab } from '@/app/navigation';
import { INFO_PAGE_SEO, type InfoPageId } from '@/features/footer/footerMeta';

export interface SeoMetadata {
  title: string;
  description: string;
}

export const DEFAULT_SEO_METADATA: SeoMetadata = {
  title: 'PropValue — Real Estate Price Comparison & Cost Calculator',
  description:
    'Transparent Indian real estate estimator comparing true all-in flat costs, GST, stamp duty, registration, home loan schedules, and upfront cash readiness.',
};

export const TAB_SEO_METADATA: Record<SimpleTab, SeoMetadata> = {
  home: DEFAULT_SEO_METADATA,
  loan: {
    title: 'Home Loan Calculator & Tax Planner — PropValue',
    description:
      'Calculate EMI schedules, prepayment savings, Strategy A/B/C comparisons, property valuation break-even, and Old vs New tax regime deductions.',
  },
  geo: {
    title: '3D Globe & Geographic Property Intelligence — PropValue',
    description:
      'Explore interactive 3D global boundaries and Indian state property price benchmarks, stamp duty, registration charges, and conditional GST rules.',
  },
  accounts: {
    title: 'My Account Balance & Upfront Cash Check — PropValue',
    description:
      'Track liquid balances, emergency buffer, paid tokens, and exact bank cash readiness across your shortlisted property offers.',
  },
  settings: {
    title: 'Settings & Data Backup — PropValue',
    description:
      'Configure currency, numbering system, appearance, calculation preferences, CSV/JSON imports, and local backup exports.',
  },
};

export function resolveSeoMetadata(params: {
  activeTab: SimpleTab;
  subView: CompareSubView;
  hasCustomerQuote: boolean;
  quoteCustomerName?: string;
  infoPage?: InfoPageId | null;
}): SeoMetadata {
  if (params.hasCustomerQuote) {
    const suffix = params.quoteCustomerName?.trim()
      ? ` for ${params.quoteCustomerName.trim()}`
      : '';
    return {
      title: `Property Cost Quotation${suffix} — PropValue`,
      description: 'Interactive itemized property cost quotation and upfront cash breakdown.',
    };
  }

  if (params.infoPage && INFO_PAGE_SEO[params.infoPage]) {
    const meta = INFO_PAGE_SEO[params.infoPage];
    return {
      title: `${meta.title} — PropValue`,
      description: meta.description,
    };
  }

  if (params.activeTab === 'home') {
    if (params.subView === 'form') {
      return {
        title: 'Configure Property Offer — PropValue',
        description:
          'Configure itemized or all-inclusive property rates, floor rise, facing PLC, amenities, taxes, and handover expenses.',
      };
    }
    if (params.subView === 'breakdown') {
      return {
        title: 'Cost Calculator & Audit Trail — PropValue',
        description:
          'Inspect line-by-line formulas, GST/registration bases, and upfront cash breakdown for a property offer.',
      };
    }
  }

  return TAB_SEO_METADATA[params.activeTab] ?? DEFAULT_SEO_METADATA;
}

function upsertMeta(attrName: 'name' | 'property', key: string, content: string): void {
  let tag = document.querySelector(`meta[${attrName}="${key}"]`);
  if (!tag) {
    tag = document.createElement('meta');
    tag.setAttribute(attrName, key);
    document.head.appendChild(tag);
  }
  if (tag.getAttribute('content') !== content) {
    tag.setAttribute('content', content);
  }
}

export function applySeoMetadata(metadata: SeoMetadata): void {
  if (typeof document === 'undefined') return;
  if (document.title !== metadata.title) {
    document.title = metadata.title;
  }
  upsertMeta('name', 'description', metadata.description);
  upsertMeta('property', 'og:title', metadata.title);
  upsertMeta('property', 'og:description', metadata.description);
}
