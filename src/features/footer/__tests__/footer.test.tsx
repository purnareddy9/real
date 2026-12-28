import { describe, expect, it } from 'vitest';
import { renderToString } from 'react-dom/server';
import {
  FOOTER_COLUMNS,
  SiteFooter,
  isValidInfoPageId,
  type InfoPageId,
} from '@/features/footer';
import { INFO_PAGE_CONTENT } from '@/features/footer/footerData';
import { InfoResourcePage } from '@/features/footer/InfoResourcePage';

describe('Phase G: Site Footer & Informational Pages', () => {
  it('renders all 4 required footer sections with valid navigation targets and copyright', () => {
    const html = renderToString(<SiteFooter onNavigateTarget={() => {}} />).replace(/&amp;/g, '&');

    expect(FOOTER_COLUMNS.map((c) => c.heading)).toEqual([
      'About PropValue',
      'Tools & Calculators',
      'Resources',
      'Legal',
    ]);

    for (const col of FOOTER_COLUMNS) {
      expect(html).toContain(col.heading);
      for (const link of col.links) {
        expect(html).toContain(link.label);
        if (link.target.kind === 'info') {
          expect(isValidInfoPageId(link.target.pageId)).toBe(true);
        }
      }
    }

    expect(html).toContain('Privacy Policy');
    expect(html).toContain('Terms & Conditions');
    expect(html).toContain('Affiliate Disclosure');
    expect(html).toContain('Disclaimer');
    expect(html).toContain('PropValue');
  });

  it('renders every InfoResourcePage document cleanly without missing sections', () => {
    const ids = Object.keys(INFO_PAGE_CONTENT) as InfoPageId[];
    for (const id of ids) {
      const html = renderToString(
        <InfoResourcePage
          pageId={id}
          onSelectPage={() => {}}
          onNavigateTab={() => {}}
          onBack={() => {}}
        />
      ).replace(/&amp;/g, '&');
      expect(html).toContain(INFO_PAGE_CONTENT[id].title);
      expect(html).toContain('Back to PropValue');
    }
  });
});
