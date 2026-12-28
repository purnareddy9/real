import { ArrowLeft, Calculator, Scale, Wallet } from 'lucide-react';
import type { SimpleTab } from '@/app/navigation';
import {
  INFO_PAGE_CONTENT,
  type InfoPageId,
} from '@/features/footer/footerData';
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/shared/ui';

interface InfoResourcePageProps {
  pageId: InfoPageId;
  onSelectPage: (id: InfoPageId) => void;
  onNavigateTab: (tab: SimpleTab, scrollToId?: string) => void;
  onBack: () => void;
}

const SIDEBAR_GROUPS: Array<{
  label: string;
  ids: InfoPageId[];
}> = [
  { label: 'About PropValue', ids: ['about', 'mission', 'offerings'] },
  {
    label: 'Resources',
    ids: ['real-estate-guides', 'home-buying-guide', 'financial-planning', 'faqs'],
  },
  {
    label: 'Legal',
    ids: ['privacy-policy', 'terms', 'disclaimer', 'affiliate-disclosure', 'contact'],
  },
];

export function InfoResourcePage({
  pageId,
  onSelectPage,
  onNavigateTab,
  onBack,
}: InfoResourcePageProps) {
  const doc = INFO_PAGE_CONTENT[pageId] ?? INFO_PAGE_CONTENT.about;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="outline" size="sm" onClick={onBack}>
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Back to PropValue
        </Button>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onNavigateTab('home', 'home-estimator')}
          >
            <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
            Cost Estimator
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onNavigateTab('loan')}
          >
            <Scale className="h-3.5 w-3.5" aria-hidden="true" />
            Home Loan
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={() => onNavigateTab('accounts')}
          >
            <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
            Account Balance
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        <aside className="lg:col-span-4 space-y-4">
          <Card>
            <CardContent className="p-4 space-y-4">
              {SIDEBAR_GROUPS.map((group) => (
                <div key={group.label} className="space-y-1.5">
                  <h2 className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--text-muted)]">
                    {group.label}
                  </h2>
                  <div className="space-y-1">
                    {group.ids.map((id) => {
                      const item = INFO_PAGE_CONTENT[id];
                      const active = id === doc.id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => onSelectPage(id)}
                          aria-current={active ? 'page' : undefined}
                          className={`w-full text-left rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1f242b] text-white shadow-xs'
                              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {item.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </aside>

        <article className="lg:col-span-8">
          <Card>
            <CardHeader>
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[var(--brand-primary)]">
                {doc.category}
              </span>
              <CardTitle className="font-editorial text-2xl sm:text-3xl font-medium">
                {doc.title}
              </CardTitle>
              <CardDescription className="text-sm">{doc.subtitle}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              {doc.sections.map((section) => (
                <section key={section.heading} className="space-y-2.5">
                  <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                    {section.heading}
                  </h3>
                  {section.paragraphs.map((p, idx) => (
                    <p
                      key={idx}
                      className="text-xs sm:text-sm leading-relaxed text-[var(--text-secondary)]"
                    >
                      {p}
                    </p>
                  ))}
                  {section.bullets && (
                    <ul className="list-disc pl-5 space-y-1.5 text-xs sm:text-sm text-[var(--text-secondary)]">
                      {section.bullets.map((b, i) => (
                        <li key={i}>{b}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </CardContent>
          </Card>
        </article>
      </div>
    </div>
  );
}
