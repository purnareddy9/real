import * as React from 'react';
import {
  AlertTriangle,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileSpreadsheet,
  FileText,
  Handshake,
  Plus,
  Scale,
  SlidersHorizontal,
  Table2,
  Upload,
} from 'lucide-react';
import type {
  ComparisonAnalysis,
  ComparisonItem,
  CurrencyCode,
  NumberingSystem,
  PropertyOffer,
} from '@/types/property';
import { getEffectiveBasePrice } from '@/engine/comparisonEngine';
import {
  exportComparisonToExcel,
  exportComparisonToPdf,
} from '@/services/exportService';
import {
  downloadAddedOffersCsv,
  exportAddedOffersToCsv,
} from '@/features/comparison/services/csvExporter';
import type { CsvImportResult } from '@/features/comparison/services/csvParser';
import { formatCurrency } from '@/utils/formatters';
import type { SharedQuotePayload } from '@/services/quoteShareService';
import { AdSlot } from '@/features/ads';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  LoadingFallback,
  Select,
} from '@/shared/ui';
import { ComparisonOverviewStrip } from '@/features/comparison/components/ComparisonOverviewStrip';
import {
  CostStackOverviewCard,
  type CostStackChartRow,
} from '@/features/comparison/components/CostStackOverviewCard';
import { ComparisonPortfolioCards } from '@/features/comparison/components/ComparisonPortfolioCards';
import {
  ComparisonMatrixTable,
  type ComparisonSortKey,
} from '@/features/comparison/components/ComparisonMatrixTable';
import { HeadToHeadCard } from '@/features/comparison/HeadToHeadCard';

const LazyNegotiationAndLoanPanel = React.lazy(() =>
  import('@/features/comparison/NegotiationAndLoanPanel').then((m) => ({
    default: m.NegotiationAndLoanPanel,
  }))
);

const LazyWorkOrderComparisonPanel = React.lazy(() =>
  import('@/features/comparison/WorkOrderComparisonPanel').then((m) => ({
    default: m.WorkOrderComparisonPanel,
  }))
);

const LazyImportCsvModal = React.lazy(() =>
  import('@/features/comparison/ImportCsvModal').then((m) => ({
    default: m.ImportCsvModal,
  }))
);

const LazyCostSheetPrintModal = React.lazy(() =>
  import('@/features/property-offers/CostSheetPrintModal').then((m) => ({
    default: m.CostSheetPrintModal,
  }))
);

const LazyClientQuoteShareModal = React.lazy(() =>
  import('@/features/property-offers/ClientQuoteShareModal').then((m) => ({
    default: m.ClientQuoteShareModal,
  }))
);

export interface ComparisonViewProps {
  allOffers: PropertyOffer[];
  activePropertyIds: string[];
  analysis: ComparisonAnalysis;
  searchQuery: string;
  currency: CurrencyCode;
  numberingSystem: NumberingSystem;
  onTogglePropertyInComparison: (id: string) => void;
  onAddProperty: () => void;
  onEditProperty: (id: string) => void;
  onDuplicateProperty: (id: string) => void;
  onDeleteProperty: (id: string) => void;
  onInspectBreakdown: (id: string) => void;
  onSaveComparisonGroup?: (name: string) => void;
  onImportResult: (result: CsvImportResult, replaceExisting: boolean) => void;
  onPreviewCustomerQuote?: (payload: SharedQuotePayload) => void;
  onOpenAccounts?: () => void;
}

type DeepDiveTab = 'head_to_head' | 'matrix' | 'negotiation' | 'work_order';

export function ComparisonView({
  allOffers,
  activePropertyIds,
  analysis,
  searchQuery,
  currency,
  numberingSystem,
  onTogglePropertyInComparison,
  onAddProperty,
  onEditProperty,
  onDuplicateProperty,
  onDeleteProperty,
  onInspectBreakdown,
  onSaveComparisonGroup,
  onImportResult,
  onPreviewCustomerQuote,
  onOpenAccounts,
}: ComparisonViewProps) {
  const [sortKey, setSortKey] = React.useState<ComparisonSortKey>('total');
  const [sortDir, setSortDir] = React.useState<'ascending' | 'descending'>('ascending');
  const [modeFilter, setModeFilter] = React.useState<'all' | 'itemized' | 'all_inclusive'>('all');
  const [saveName, setSaveName] = React.useState('');
  const [showSaveBar, setShowSaveBar] = React.useState(false);
  const [showImportModal, setShowImportModal] = React.useState(false);
  const [printingOfferId, setPrintingOfferId] = React.useState<string | null>(null);
  const [sharingOfferId, setSharingOfferId] = React.useState<string | null>(null);
  const [studioOfferId, setStudioOfferId] = React.useState<string>('');
  const [deepDiveTab, setDeepDiveTab] = React.useState<DeepDiveTab>('head_to_head');
  const [workOrderTarget, setWorkOrderTarget] = React.useState<{
    offerId: string;
    seq: number;
  } | null>(null);
  const [visitedTabs, setVisitedTabs] = React.useState<{
    negotiation: boolean;
    work_order: boolean;
  }>({ negotiation: false, work_order: false });
  const [copiedCsv, setCopiedCsv] = React.useState(false);
  const [sortAnnouncement, setSortAnnouncement] = React.useState('');

  const handleSelectDeepDiveTab = (tab: DeepDiveTab) => {
    setDeepDiveTab(tab);
    if (tab === 'negotiation' && !visitedTabs.negotiation) {
      setVisitedTabs((prev) => ({ ...prev, negotiation: true }));
    } else if (tab === 'work_order' && !visitedTabs.work_order) {
      setVisitedTabs((prev) => ({ ...prev, work_order: true }));
    }
  };

  const handleOpenWorkOrderForOffer = (offerId: string) => {
    setWorkOrderTarget({ offerId, seq: Date.now() });
    setVisitedTabs((prev) => ({ ...prev, work_order: true }));
    setDeepDiveTab('work_order');
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        document
          .getElementById('work-order-comparison-panel')
          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 90);
    }
  };

  const selectedStudioOffer = React.useMemo(
    () => allOffers.find((o) => o.id === studioOfferId) ?? allOffers[0] ?? null,
    [allOffers, studioOfferId]
  );

  const printingItem = React.useMemo(
    () => analysis.items.find((item) => item.offer.id === printingOfferId) ?? null,
    [analysis.items, printingOfferId]
  );

  const sharingOffer = React.useMemo(
    () => allOffers.find((o) => o.id === sharingOfferId) ?? null,
    [allOffers, sharingOfferId]
  );

  const handleCopyAddedData = async () => {
    if (allOffers.length === 0) return;
    const csv = exportAddedOffersToCsv(allOffers);
    try {
      await navigator.clipboard.writeText(csv);
      setCopiedCsv(true);
      setTimeout(() => setCopiedCsv(false), 2500);
    } catch {
      downloadAddedOffersCsv(allOffers);
    }
  };

  const fmt = (val: number) => formatCurrency(val, currency, numberingSystem);

  const handleSort = (key: ComparisonSortKey, label: string) => {
    const nextDir =
      sortKey === key && sortDir === 'ascending' ? 'descending' : 'ascending';
    setSortKey(key);
    setSortDir(nextDir);
    setSortAnnouncement(`Sorted by ${label}, ${nextDir}`);
  };

  const collator = React.useMemo(
    () => new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' }),
    []
  );

  const filteredAndSortedItems = React.useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = analysis.items.filter(({ offer }) => {
      if (modeFilter !== 'all' && offer.pricingMode !== modeFilter) return false;
      if (q) {
        const hay = [
          offer.label,
          offer.basicInfo.builderOrSellerName,
          offer.basicInfo.projectName,
          offer.basicInfo.location,
          offer.basicInfo.unitNumber,
          offer.basicInfo.facing,
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const factor = sortDir === 'ascending' ? 1 : -1;
    const getVal = (item: ComparisonItem): string | number => {
      const { offer, breakdown } = item;
      const baseInfo = getEffectiveBasePrice(item);
      switch (sortKey) {
        case 'builder':
          return offer.basicInfo.builderOrSellerName;
        case 'size':
          return offer.basicInfo.flatSizeSft;
        case 'floor':
          return offer.basicInfo.floorNumber;
        case 'basicPerSft':
          return baseInfo.basePerSft;
        case 'basicPrice':
          return offer.pricingMode === 'all_inclusive'
            ? breakdown.quotedPackagePrice
            : breakdown.basicPrice;
        case 'floorRise':
          return breakdown.floorRise.amount;
        case 'facingCharges':
          return breakdown.facingCharges.amount;
        case 'amenities':
          return breakdown.amenities.totalAdded;
        case 'parking':
          return breakdown.parking.totalAdded;
        case 'gst':
          return breakdown.gst.amount;
        case 'registration':
          return breakdown.registration.totalAdded;
        case 'otherExpenses':
          return breakdown.otherExpenses.totalAdded;
        case 'total':
          return breakdown.totalEstimatedPurchaseCost;
        case 'allInPerSft':
          return breakdown.allInclusivePricePerSft;
        case 'perSftDiff':
          return item.perSftDiffFromBest;
        case 'uds':
          return breakdown.uds.udsSqYds;
        case 'landValue':
          return breakdown.uds.landValue;
        case 'diff':
          return item.differenceFromCheapest;
      }
    };

    return [...filtered].sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      if (typeof va === 'number' && typeof vb === 'number') {
        return factor * (va - vb);
      }
      return factor * collator.compare(String(va), String(vb));
    });
  }, [analysis.items, modeFilter, searchQuery, sortKey, sortDir, collator]);

  const handleSaveGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = saveName.trim();
    if (!trimmed) return;
    onSaveComparisonGroup?.(trimmed);
    setSaveName('');
    setShowSaveBar(false);
  };

  const chartRows = React.useMemo<CostStackChartRow[]>(
    () =>
      filteredAndSortedItems.map((item) => {
        const bd = item.breakdown;
        const propBase =
          item.offer.pricingMode === 'all_inclusive'
            ? bd.quotedPackagePrice
            : bd.basicPrice +
              bd.floorRise.amount +
              bd.facingCharges.amount +
              bd.amenities.totalAdded +
              bd.parking.totalAdded;
        const taxes = bd.gst.amount + bd.registration.totalAdded;
        const extras = bd.otherExpenses.totalAdded;
        return {
          name:
            item.offer.label ||
            item.offer.basicInfo.builderOrSellerName ||
            'Offer',
          'Unit & Extras (A)': Math.round(propBase),
          'Taxes & Reg (B)': Math.round(taxes),
          'Handover / Addl (C+D)': Math.round(extras),
        };
      }),
    [filteredAndSortedItems]
  );

  return (
    <div className="space-y-6">
      {/* Row 1: Bento Activity KPI Strip */}
      <ComparisonOverviewStrip
        analysis={analysis}
        totalSavedOffersCount={allOffers.length}
        fmt={fmt}
        onSortValuation={() => {
          setSortKey('allInPerSft');
          setSortDir('ascending');
          setSortAnnouncement('Sorted by All-In / SFT, ascending');
        }}
        onSortTotal={() => {
          setSortKey('total');
          setSortDir('ascending');
          setSortAnnouncement('Sorted by Final Cost, ascending');
        }}
        onOpenImportModal={() => setShowImportModal(true)}
        onAddProperty={onAddProperty}
      />

      {/* Row 2: Asymmetric Cost Overview Chart + Client Quote Studio Widget */}
      <CostStackOverviewCard
        analysis={analysis}
        comparedCount={filteredAndSortedItems.length}
        chartRows={chartRows}
        allOffers={allOffers}
        selectedStudioOffer={selectedStudioOffer}
        onSelectStudioOfferId={setStudioOfferId}
        onShareOffer={setSharingOfferId}
        fmt={fmt}
      />

      {/* Bigger-Flat / Split-Winner Alert or Incomplete Warning */}
      {analysis.incompleteProperties.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-[var(--status-warning-bg)] p-3.5 text-xs sm:text-sm">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[var(--status-warning)]" aria-hidden="true" />
            <div>
              <strong className="text-[var(--status-warning)]">Incomplete Data:</strong>{' '}
              {analysis.incompleteProperties.map((p) => p.label).join(', ')} missing flat size or base/package price.
            </div>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={() => onEditProperty(analysis.incompleteProperties[0].id)}
          >
            Complete Offer
          </Button>
        </div>
      ) : (
        analysis.canRecommendBestValue &&
        (analysis.valuationInsights?.length ?? 0) > 0 && (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-elevated)] p-3.5 space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)]">
              Valuation (/SFT) vs Total Cost Breakdown
            </div>
            <div className="space-y-1 text-xs text-[var(--text-primary)]">
              {(analysis.valuationInsights ?? []).map((insight, i) => (
                <div key={i} className="flex items-start gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--brand-primary)]" aria-hidden="true" />
                  <span>{insight}</span>
                </div>
              ))}
            </div>
          </div>
        )
      )}

      {/* Toolbar: Offer Selector + Filters + Export */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select
            aria-label="Filter by pricing mode"
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value as typeof modeFilter)}
            className="w-auto min-h-9 py-1 text-xs"
          >
            <option value="all">All Modes</option>
            <option value="itemized">Itemized (Builder)</option>
            <option value="all_inclusive">All-Inclusive (Investor)</option>
          </Select>

          {allOffers.map((offer) => {
            const selected = activePropertyIds.includes(offer.id);
            const disabled = !selected && activePropertyIds.length >= 10;
            return (
              <button
                key={offer.id}
                type="button"
                disabled={disabled}
                onClick={() => onTogglePropertyInComparison(offer.id)}
                aria-pressed={selected}
                className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium cursor-pointer disabled:opacity-45 ${
                  selected
                    ? 'border-[var(--brand-primary)] bg-blue-50 text-blue-900 dark:bg-blue-950/50 dark:text-blue-200'
                    : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)]'
                }`}
              >
                {offer.label || offer.basicInfo.builderOrSellerName || 'Offer'}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            variant="outline"
            size="sm"
            disabled={analysis.items.length === 0}
            onClick={() =>
              exportComparisonToPdf(analysis, {
                title: 'Property Comparison Report',
                currency,
                numberingSystem,
              })
            }
          >
            <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={analysis.items.length === 0}
            onClick={() =>
              exportComparisonToExcel(analysis, {
                title: 'Property Comparison Report',
                currency,
                numberingSystem,
              })
            }
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={allOffers.length === 0}
            title="Export all added offers to CSV (re-importable in any tab)"
            onClick={() => downloadAddedOffersCsv(allOffers)}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={allOffers.length === 0}
            title="Copy all added offers as CSV to paste into a new tab"
            onClick={handleCopyAddedData}
          >
            {copiedCsv ? (
              <Check className="h-3.5 w-3.5 text-[var(--status-success)]" aria-hidden="true" />
            ) : (
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            {copiedCsv ? 'Copied!' : 'Copy Data'}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowImportModal(true)}
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Import CSV
          </Button>
          {onSaveComparisonGroup && (
            <Button
              variant="secondary"
              size="sm"
              disabled={analysis.items.length < 2}
              onClick={() => setShowSaveBar((v) => !v)}
            >
              <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
              Save
            </Button>
          )}
          <Button size="sm" onClick={onAddProperty}>
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add Offer
          </Button>
        </div>
      </div>

      {showSaveBar && (
        <Card className="border-[var(--brand-primary)]/40">
          <CardContent className="p-3.5">
            <form onSubmit={handleSaveGroupSubmit} className="flex flex-wrap items-center gap-2.5">
              <Input
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                placeholder="Comparison group name (e.g. Builder vs Investor)"
                aria-label="Comparison group name"
                className="max-w-sm min-h-9"
                required
              />
              <Button type="submit" size="sm">
                Save Group ({activePropertyIds.length})
              </Button>
              <Button type="button" variant="ghost" size="sm" onClick={() => setShowSaveBar(false)}>
                Cancel
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      <div role="status" className="visually-hidden">
        {sortAnnouncement}
      </div>

      {/* Portfolio Cards Grid */}
      <ComparisonPortfolioCards
        analysis={analysis}
        items={filteredAndSortedItems}
        numberingSystem={numberingSystem}
        fmt={fmt}
        onShareOffer={setSharingOfferId}
        onPrintOffer={setPrintingOfferId}
        onInspectBreakdown={onInspectBreakdown}
        onCompareWorkOrder={handleOpenWorkOrderForOffer}
        onEditProperty={onEditProperty}
        onDuplicateProperty={onDuplicateProperty}
        onDeleteProperty={onDeleteProperty}
      />

      {/* Segmented Deep-Dive Workspace Tabs */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2 shadow-xs flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Deep Dive Tools">
        <button
          type="button"
          role="tab"
          aria-selected={deepDiveTab === 'head_to_head'}
          onClick={() => handleSelectDeepDiveTab('head_to_head')}
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            deepDiveTab === 'head_to_head'
              ? 'bg-[#1f242b] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Handshake className="h-4 w-4" aria-hidden="true" />
          Builder vs Investor Side-by-Side
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={deepDiveTab === 'matrix'}
          onClick={() => handleSelectDeepDiveTab('matrix')}
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            deepDiveTab === 'matrix'
              ? 'bg-[#1f242b] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Table2 className="h-4 w-4" aria-hidden="true" />
          Full 19-Column Cost Matrix
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={deepDiveTab === 'negotiation'}
          onClick={() => handleSelectDeepDiveTab('negotiation')}
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            deepDiveTab === 'negotiation'
              ? 'bg-[#1f242b] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Negotiation, Lower Agreement &amp; Loan Room
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={deepDiveTab === 'work_order'}
          onClick={() => handleSelectDeepDiveTab('work_order')}
          className={`inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            deepDiveTab === 'work_order'
              ? 'bg-[#1f242b] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Scale className="h-4 w-4" aria-hidden="true" />
          Work Order vs Full Reg (51/49)
        </button>
      </div>

      {/* Main Comparison Table (Tab 2) */}
      <ComparisonMatrixTable
        visible={deepDiveTab === 'matrix'}
        analysis={analysis}
        items={filteredAndSortedItems}
        numberingSystem={numberingSystem}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={handleSort}
        fmt={fmt}
        onShareOffer={setSharingOfferId}
        onInspectBreakdown={onInspectBreakdown}
        onEditProperty={onEditProperty}
        onDuplicateProperty={onDuplicateProperty}
        onPrintOffer={setPrintingOfferId}
        onDeleteProperty={onDeleteProperty}
      />

      {/* Head-to-Head Builder vs Investor Breakdown (Tab 1) */}
      <div className={deepDiveTab === 'head_to_head' ? 'block' : 'hidden'}>
        <HeadToHeadCard
          items={analysis.items}
          currency={currency}
          numberingSystem={numberingSystem}
        />
      </div>

      {/* Negotiation Target Simulator & Loan Planner (Tab 3 - Lazy Loaded on first click) */}
      {visitedTabs.negotiation && (
        <div className={deepDiveTab === 'negotiation' ? 'block' : 'hidden'}>
          <React.Suspense fallback={<LoadingFallback label="Loading Negotiation & Loan Room..." />}>
            <LazyNegotiationAndLoanPanel
              items={analysis.items}
              currency={currency}
              numberingSystem={numberingSystem}
              onOpenAccounts={onOpenAccounts}
            />
          </React.Suspense>
        </div>
      )}

      {/* Work Order vs Full Reg (51/49) (Tab 4 - Lazy Loaded on first click) */}
      {visitedTabs.work_order && (
        <div
          id="work-order-comparison-panel"
          className={deepDiveTab === 'work_order' ? 'block scroll-mt-20' : 'hidden'}
        >
          <React.Suspense fallback={<LoadingFallback label="Loading Work Order Comparison..." />}>
            <LazyWorkOrderComparisonPanel
              items={analysis.items}
              currency={currency}
              numberingSystem={numberingSystem}
              requestedOfferId={workOrderTarget?.offerId}
              requestedSeq={workOrderTarget?.seq}
              onOpenAccounts={onOpenAccounts}
            />
          </React.Suspense>
        </div>
      )}

      {/* General Insights */}
      {(analysis.insights?.length ?? 0) > 0 && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm">Overall Savings Notes</CardTitle>
            <CardDescription className="text-xs">
              Calculated from final estimated purchase costs across selected offers
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2 pt-0">
            {analysis.insights.map((insight, idx) => (
              <p
                key={idx}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-elevated)] px-3 py-2 text-xs sm:text-sm"
              >
                {insight}
              </p>
            ))}
          </CardContent>
        </Card>
      )}

      <AdSlot slotId="comparison_inline" />

      {showImportModal && (
        <React.Suspense fallback={null}>
          <LazyImportCsvModal
            open={showImportModal}
            currency={currency}
            numberingSystem={numberingSystem}
            onClose={() => setShowImportModal(false)}
            onImportResult={onImportResult}
          />
        </React.Suspense>
      )}

      {printingItem && (
        <React.Suspense fallback={null}>
          <LazyCostSheetPrintModal
            open={Boolean(printingItem)}
            offer={printingItem.offer}
            breakdown={printingItem.breakdown}
            currency={currency}
            numberingSystem={numberingSystem}
            onClose={() => setPrintingOfferId(null)}
          />
        </React.Suspense>
      )}

      {sharingOffer && (
        <React.Suspense fallback={null}>
          <LazyClientQuoteShareModal
            open={Boolean(sharingOffer)}
            offer={sharingOffer}
            currency={currency}
            numberingSystem={numberingSystem}
            onPreviewCustomerQuote={(payload) => {
              setSharingOfferId(null);
              onPreviewCustomerQuote?.(payload);
            }}
            onClose={() => setSharingOfferId(null)}
          />
        </React.Suspense>
      )}
    </div>
  );
}
