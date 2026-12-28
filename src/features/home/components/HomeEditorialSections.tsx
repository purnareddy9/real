import {
  ArrowRight,
  Banknote,
  Building2,
  Calculator,
  FileSpreadsheet,
  Scale,
  Send,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import type { SimpleTab } from '@/components/layout/AppShell';
import type { CurrencyFormatterHelpers } from '@/shared/hooks/useCurrencyFormatter';
import { BENCHMARK_HOOK_GAP } from '@/features/home/quickEstimatorAdapter';

export function BenchmarkGapSection({
  formatter,
}: {
  formatter: CurrencyFormatterHelpers;
}) {
  const { fmt, fmtCompact, fmtPercent } = formatter;

  const gapCards = [
    {
      delta: `+${fmtCompact(BENCHMARK_HOOK_GAP.floorRiseAndFacing)}`,
      title: 'Floor rise & facing PLC',
      detail: `Above ground floors add ${fmt(BENCHMARK_HOOK_GAP.floorRiseRate)}/sft per floor plus ${fmt(BENCHMARK_HOOK_GAP.facingRate)}/sft facing premium.`,
    },
    {
      delta: `+${fmtCompact(BENCHMARK_HOOK_GAP.gstAmount)}`,
      title: `${fmtPercent(BENCHMARK_HOOK_GAP.gstPercent, 1)} GST on purchase`,
      detail: 'Under-construction residential properties attract GST on basic, floor rise, facing & amenities.',
    },
    {
      delta: `+${fmtCompact(BENCHMARK_HOOK_GAP.regAmount)}`,
      title: `${fmtPercent(BENCHMARK_HOOK_GAP.regPercent, 1)} Stamp duty & registration`,
      detail: 'Non-loanable government charges paid out of pocket at registration time.',
    },
    {
      delta: `+${fmtCompact(BENCHMARK_HOOK_GAP.amenities)}`,
      title: 'Amenities, club & car parking',
      detail: 'Clubhouse membership and covered car parking slots excluded from advertised per-sft base rates.',
    },
    {
      delta: `+${fmtCompact(BENCHMARK_HOOK_GAP.corpusAndMaintenance)}`,
      title: `Corpus (${fmt(BENCHMARK_HOOK_GAP.corpusRate)}/sft) & ${BENCHMARK_HOOK_GAP.maintenanceMonths}m maint.`,
      detail: 'Calculated automatically on Super Built-up Area as Section C handover reserve.',
    },
    {
      delta: `+${fmtCompact(BENCHMARK_HOOK_GAP.docWaterMeter)}`,
      title: 'Documentation, water & meter',
      detail: 'Legal documentation, water connection & electricity meter deposits payable before handover.',
    },
  ];

  return (
    <section className="glass-panel rounded-3xl px-5 py-8 sm:px-8 sm:py-10 space-y-6">
      <div className="mx-auto max-w-3xl text-center space-y-3">
        <h2 className="section-editorial-title text-[var(--text-primary)]">
          A{' '}
          <span className="line-through text-[var(--text-muted)]">
            {fmtCompact(BENCHMARK_HOOK_GAP.basePrice, 1)}
          </span>{' '}
          quoted flat costs{' '}
          <em className="italic font-medium text-[var(--brand-primary)]">
            {fmtCompact(BENCHMARK_HOOK_GAP.grandTotal, 2)}
          </em>{' '}
          in real life.
        </h2>
        <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-[var(--border-strong)] bg-[var(--surface-card)] px-4 py-1.5 text-xs font-semibold text-[var(--text-secondary)]">
          <span>Base Cost {fmtCompact(BENCHMARK_HOOK_GAP.basePrice, 1)}</span>
          <span aria-hidden="true">→</span>
          <strong className="font-mono-num text-[var(--text-primary)]">
            {fmtCompact(BENCHMARK_HOOK_GAP.grandTotal, 2)}
          </strong>
          <span className="rounded-full bg-[var(--status-danger-bg)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--status-danger)]">
            +{fmtCompact(BENCHMARK_HOOK_GAP.hiddenDelta, 2)} additional handover costs
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {gapCards.map((card) => (
          <div
            key={card.title}
            className="glass-tile rounded-2xl p-5 space-y-1.5 transition-transform hover:-translate-y-1"
          >
            <span className="font-mono-num inline-block text-sm font-bold text-[var(--status-danger)]">
              {card.delta}
            </span>
            <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
              {card.title}
            </h3>
            <p className="text-pretty-copy text-xs text-[var(--text-secondary)] leading-relaxed">
              {card.detail}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function WhyPropValueGrid({
  onScrollToCompare,
  onNavigateTab,
  onOpenNewOffer,
}: {
  onScrollToCompare: () => void;
  onNavigateTab: (tab: SimpleTab) => void;
  onOpenNewOffer: () => void;
}) {
  const uniqueFeatures = [
    {
      icon: Scale,
      title: 'Builder vs Investor Tax Audit',
      badge: 'Only on PropValue',
      desc: 'Spots when an investor quotes "All-Inclusive / Zero GST" while paying taxes on a lower circle agreement—showing your exact negotiation margin.',
      cta: 'Audit Offers',
      action: onScrollToCompare,
    },
    {
      icon: Building2,
      title: '51/49 Work Order vs Full Reg',
      badge: 'Stops Tax Traps',
      desc: 'Models 51% registered value + 49% contractor work order with 18% contractor GST & 75% LTV caps vs standard 100% builder registration.',
      cta: 'Compare 51/49',
      action: onScrollToCompare,
    },
    {
      icon: Wallet,
      title: 'My Account Balance & Token Sync',
      badge: 'Live Cash Check',
      desc: 'Track savings, FDs, investments, emergency reserve & paid token once—every flat shows exact Manageable vs Extra Cash Needed.',
      cta: 'Open Balances',
      tab: 'accounts' as SimpleTab,
    },
    {
      icon: Banknote,
      title: 'Home Loan & Prepayment Engine',
      badge: 'Old vs New Tax',
      desc: 'Simulate one-time, quarterly, half-yearly & yearly prepayments plus Section 24(b), 80C & HRA tax savings side by side.',
      cta: 'Plan Home Loan',
      tab: 'loan' as SimpleTab,
    },
    {
      icon: FileSpreadsheet,
      title: 'Section A/B/C/D Cost Sheet PDF',
      badge: 'Handover Clarity',
      desc: 'Exports clean print-ready cost sheets separating Basic Cost (A), Govt Taxes (B), Corpus/Maint (C) & Utility Deposits (D).',
      cta: 'View Cost Sheets',
      action: onScrollToCompare,
    },
    {
      icon: Send,
      title: 'WhatsApp Client Quote Studio',
      badge: 'For Builders & Brokers',
      desc: 'Create branded mobile quotation links in seconds with negotiated discounts applied live—zero manual PDF re-editing.',
      cta: 'Build Quote',
      action: onOpenNewOffer,
    },
  ];

  return (
    <section className="space-y-5">
      <div className="text-center space-y-1.5">
        <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[var(--text-muted)]">
          Why People Use PropValue
        </p>
        <h2 className="section-editorial-title text-[var(--text-primary)]">
          Built for Indian property deals — not generic EMI math
        </h2>
        <p className="text-pretty-copy mx-auto max-w-2xl text-xs sm:text-sm text-[var(--text-secondary)]">
          Every trap Indian flat buyers face — investor circle-rate games, 51/49 contractor GST,
          non-loanable handover charges, and prepayment savings — solved in one place.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {uniqueFeatures.map((feat) => {
          const Icon = feat.icon;
          return (
            <div
              key={feat.title}
              className="glass-panel rounded-2xl p-5 flex flex-col justify-between gap-4 transition-transform hover:-translate-y-1"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#1f242b] text-white shadow-xs">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <span className="rounded-full border border-[var(--border-subtle)] bg-[var(--surface-card)] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[var(--brand-primary)]">
                    {feat.badge}
                  </span>
                </div>
                <h3 className="font-editorial text-lg font-medium text-[var(--text-primary)]">
                  {feat.title}
                </h3>
                <p className="text-pretty-copy text-xs text-[var(--text-secondary)] leading-relaxed">
                  {feat.desc}
                </p>
              </div>

              <button
                type="button"
                onClick={() => (feat.action ? feat.action() : feat.tab && onNavigateTab(feat.tab))}
                className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--brand-primary)] hover:underline cursor-pointer self-start"
              >
                {feat.cta}
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

export function PlatformStatsStrip() {
  return (
    <section aria-label="Platform highlights" className="glass-panel rounded-3xl p-5 sm:p-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-center">
        {[
          { num: '10-Step', label: 'Transparent Cost Sheet Audit (Sec A–D)' },
          { num: '51 / 49', label: 'Work Order vs Full Reg + 75% LTV Rules' },
          { num: 'Live', label: 'Bank Accounts, Token Paid & Cash Gap Sync' },
          { num: '100%', label: 'Private & Browser-Saved · Export Excel / PDF' },
        ].map((stat) => (
          <div key={stat.num} className="space-y-1">
            <p className="font-editorial text-2xl sm:text-3xl font-semibold text-[var(--text-primary)]">
              {stat.num}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">{stat.label}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ClosingCtaBanner({
  onScrollToCompare,
  onNavigateTab,
}: {
  onScrollToCompare: () => void;
  onNavigateTab: (tab: SimpleTab) => void;
}) {
  return (
    <section className="slate-hero-surface rounded-3xl px-6 py-8 sm:px-10 sm:py-10 flex flex-col md:flex-row items-center justify-between gap-6">
      <div className="space-y-2 text-center md:text-left">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#7fd4e8]">
          <ShieldCheck className="h-4 w-4" aria-hidden="true" />
          Before You Pay Token Advance
        </span>
        <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-white">
          Compare multiple offers &amp; check your cash readiness now.
        </h2>
        <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
          Every saved offer updates alongside your Home Loan schedule, My Account Balance, and
          printable Section A–D cost sheets.
        </p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-3 shrink-0">
        <button
          type="button"
          onClick={onScrollToCompare}
          className="inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-bold text-[#1f242b] hover:bg-slate-100 cursor-pointer"
        >
          Compare Offers
          <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => onNavigateTab('loan')}
          className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/20 cursor-pointer"
        >
          <Calculator className="h-4 w-4 text-[#7fd4e8]" aria-hidden="true" />
          Home Loan Calculator
        </button>
      </div>
    </section>
  );
}
