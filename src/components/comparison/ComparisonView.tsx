import * as React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  BarChart3,
  BookmarkPlus,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Handshake,
  LayoutGrid,
  Plus,
  Printer,
  Scale,
  Send,
  SlidersHorizontal,
  Sparkles,
  Table2,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  ComparisonAnalysis,
  ComparisonItem,
  CurrencyCode,
  NumberingSystem,
  PropertyOffer,
} from '@/types/property';
import { getEffectiveBasePrice, getOfferDisplayName } from '@/engine/comparisonEngine';
import {
  exportComparisonToExcel,
  exportComparisonToPdf,
} from '@/services/exportService';
import {
  downloadAddedOffersCsv,
  exportAddedOffersToCsv,
  type CsvImportResult,
} from '@/services/csvImportService';
import { formatCurrency, formatNumber, formatPercent } from '@/utils/formatters';
import { HeadToHeadCard } from '@/components/comparison/HeadToHeadCard';
import { ImportCsvModal } from '@/components/comparison/ImportCsvModal';
import { NegotiationAndLoanPanel } from '@/components/comparison/NegotiationAndLoanPanel';
import { CostSheetPrintModal } from '@/components/property/CostSheetPrintModal';
import { ClientQuoteShareModal } from '@/components/property/ClientQuoteShareModal';
import type { SharedQuotePayload } from '@/services/quoteShareService';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '@/components/ui/primitives';

interface ComparisonViewProps {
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
  onSaveComparisonGroup: (name: string) => void;
  onImportResult: (result: CsvImportResult, replaceExisting: boolean) => void;
  onPreviewCustomerQuote?: (payload: SharedQuotePayload) => void;
}

type SortKey =
  | 'builder'
  | 'size'
  | 'floor'
  | 'basicPerSft'
  | 'basicPrice'
  | 'floorRise'
  | 'facingCharges'
  | 'amenities'
  | 'parking'
  | 'gst'
  | 'registration'
  | 'otherExpenses'
  | 'total'
  | 'allInPerSft'
  | 'perSftDiff'
  | 'uds'
  | 'landValue'
  | 'diff';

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
}: ComparisonViewProps) {
  const [sortKey, setSortKey] = React.useState<SortKey>('total');
  const [sortDir, setSortDir] = React.useState<'ascending' | 'descending'>('ascending');
  const [modeFilter, setModeFilter] = React.useState<'all' | 'itemized' | 'all_inclusive'>('all');
  const [saveName, setSaveName] = React.useState('');
  const [showSaveBar, setShowSaveBar] = React.useState(false);
  const [showImportModal, setShowImportModal] = React.useState(false);
  const [printingOfferId, setPrintingOfferId] = React.useState<string | null>(null);
  const [sharingOfferId, setSharingOfferId] = React.useState<string | null>(null);
  const [deepDiveTab, setDeepDiveTab] = React.useState<'head_to_head' | 'matrix' | 'negotiation'>(
    'head_to_head'
  );
  const [copiedCsv, setCopiedCsv] = React.useState(false);

  const printingItem = React.useMemo(
    () => analysis.items.find((item) => item.offer.id === printingOfferId) ?? null,
    [analysis.items, printingOfferId]
  );
  const sharingOffer = React.useMemo(
    () => allOffers.find((o) => o.id === sharingOfferId) ?? null,
    [allOffers, sharingOfferId]
  );
  const [sortAnnouncement, setSortAnnouncement] = React.useState('');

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
  const tableCaptionId = React.useId();

  const handleSort = (key: SortKey, label: string) => {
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
    onSaveComparisonGroup(trimmed);
    setSaveName('');
    setShowSaveBar(false);
  };

  const renderSortHeader = (
    key: SortKey,
    label: string,
    alignRight = false,
    stickyLeft = false
  ) => {
    const isSorted = sortKey === key;
    return (
      <th
        scope="col"
        aria-sort={isSorted ? sortDir : undefined}
        className={`p-0 whitespace-nowrap bg-[var(--surface-elevated)] border-b border-[var(--border-subtle)] ${
          stickyLeft ? 'md:sticky md:left-0 md:z-20 md:border-r md:border-[var(--border-subtle)]' : ''
        }`}
      >
        <button
          type="button"
          onClick={() => handleSort(key, label)}
          aria-description="Sortable"
          className={`flex w-full items-center gap-1 px-3 py-2.5 text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer ${
            alignRight ? 'justify-end' : 'justify-start'
          }`}
        >
          <span>{label}</span>
          {isSorted ? (
            sortDir === 'ascending' ? (
              <ArrowUp className="h-3 w-3 text-[var(--brand-primary)]" aria-hidden="true" />
            ) : (
              <ArrowDown className="h-3 w-3 text-[var(--brand-primary)]" aria-hidden="true" />
            )
          ) : (
            <ArrowUpDown className="h-3 w-3 opacity-40" aria-hidden="true" />
          )}
        </button>
      </th>
    );
  };

  const chartRows = React.useMemo(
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
      {/* Executive Hero Website Banner */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0b1f3b] via-[#123361] to-[#1d4ed8] text-white p-5 sm:p-7 shadow-lg">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-400/15 blur-3xl"
        />
        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-6 space-y-3">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-blue-100 border border-white/15">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Real Estate Cost Intelligence &amp; Client Quote Engine
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">
              Compare Offers. Reveal True Cost. Send Live Client Quotes.
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90 max-w-xl">
              Side-by-side comparison of Builder itemized cost sheets vs Investor all-inclusive deals, complete with implied base rate back-calculation and WhatsApp client quotation links.
            </p>
            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <Button
                type="button"
                onClick={onAddProperty}
                className="bg-white text-[#0f294a] hover:bg-blue-50 font-semibold shadow-sm"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                Configure New Offer
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowImportModal(true)}
                className="bg-white/10 border-white/25 text-white hover:bg-white/20 hover:text-white"
              >
                <Upload className="h-4 w-4" aria-hidden="true" />
                Import CSV
              </Button>
            </div>
          </div>

          {/* Right: Dual Executive Winner Cards inside Hero */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Winner 1: Cheaper by Valuation (/SFT) */}
            <div className="rounded-xl bg-white/12 backdrop-blur-md border border-white/20 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-sky-200">
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  Cheaper by Valuation
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSortKey('allInPerSft');
                    setSortDir('ascending');
                    setSortAnnouncement('Sorted by All-In / SFT, ascending');
                  }}
                  className="rounded-md bg-white/15 hover:bg-white/25 px-2 py-0.5 text-[10px] font-semibold text-white cursor-pointer"
                >
                  Sort /SFT
                </button>
              </div>
              {analysis.cheapestPerSftOption ? (
                <>
                  <div className="text-2xl font-extrabold tabular-nums">
                    {fmt(analysis.cheapestPerSftOption.breakdown.allInclusivePricePerSft)}
                    <span className="text-xs font-medium text-blue-100">/SFT</span>
                  </div>
                  <div className="text-xs font-semibold text-white truncate">
                    {getOfferDisplayName(analysis.cheapestPerSftOption.offer)}
                  </div>
                  <div className="text-[11px] text-sky-100/90">
                    {analysis.valuationSpreadPerSft > 0
                      ? `Saves ${fmt(analysis.valuationSpreadPerSft)}/SFT (${formatPercent(
                          analysis.valuationSavingsPercent
                        )}) vs highest`
                      : `${formatNumber(
                          analysis.cheapestPerSftOption.offer.basicInfo.flatSizeSft,
                          numberingSystem
                        )} SFT all-in rate`}
                  </div>
                </>
              ) : (
                <p className="text-xs text-blue-100">Add size &amp; price to rank /SFT.</p>
              )}
            </div>

            {/* Winner 2: Cheaper by Total Amount */}
            <div className="rounded-xl bg-emerald-500/20 backdrop-blur-md border border-emerald-300/35 p-4 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-emerald-200">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Cheaper by Total Amount
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSortKey('total');
                    setSortDir('ascending');
                    setSortAnnouncement('Sorted by Final Cost, ascending');
                  }}
                  className="rounded-md bg-emerald-400/25 hover:bg-emerald-400/40 px-2 py-0.5 text-[10px] font-semibold text-white cursor-pointer"
                >
                  Sort Total
                </button>
              </div>
              {analysis.cheapestOption ? (
                <>
                  <div className="text-2xl font-extrabold tabular-nums">
                    {fmt(analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost)}
                  </div>
                  <div className="text-xs font-semibold text-white truncate">
                    {getOfferDisplayName(analysis.cheapestOption.offer)}
                  </div>
                  <div className="text-[11px] text-emerald-100">
                    {analysis.potentialSavings > 0
                      ? `Saves ${fmt(analysis.potentialSavings)} (${formatPercent(
                          analysis.potentialSavingsPercent
                        )}) vs highest`
                      : 'Lowest total cash outlay'}
                  </div>
                </>
              ) : (
                <p className="text-xs text-emerald-100">Add 2+ offers to compare outlay.</p>
              )}
            </div>
          </div>
        </div>
      </section>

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
          <Button
            variant="secondary"
            size="sm"
            disabled={analysis.items.length < 2}
            onClick={() => setShowSaveBar((v) => !v)}
          >
            <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Save
          </Button>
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

      {/* Portfolio Cards Grid (Desktop + Mobile) */}
      <section aria-label="Property Offer Portfolio" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-sm sm:text-base font-bold text-[var(--brand-navy)]">
              Property Portfolio Cards ({filteredAndSortedItems.length})
            </h2>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            Visual cost composition &amp; instant client quote generator
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredAndSortedItems.length === 0 ? (
            <Card className="md:col-span-2 xl:col-span-3">
              <CardContent className="px-4 py-10 text-center text-sm text-[var(--text-muted)]">
                No property offers match. Click &ldquo;Configure New Offer&rdquo; to add one.
              </CardContent>
            </Card>
          ) : (
            filteredAndSortedItems.map((item) => {
              const { offer, breakdown } = item;
              const baseInfo = getEffectiveBasePrice(item);
              const isCheapest =
                analysis.canRecommendBestValue &&
                analysis.cheapestOption?.offer.id === offer.id;
              const isBestValuation =
                analysis.canRecommendBestValue &&
                analysis.cheapestPerSftOption?.offer.id === offer.id;
              const isHighest =
                analysis.canRecommendBestValue &&
                analysis.mostExpensiveOption?.offer.id === offer.id &&
                analysis.potentialSavings > 0;

              const total = Math.max(1, breakdown.totalEstimatedPurchaseCost);
              const baseAndPkg =
                offer.pricingMode === 'all_inclusive'
                  ? breakdown.quotedPackagePrice
                  : breakdown.basicPrice +
                    breakdown.floorRise.amount +
                    breakdown.facingCharges.amount +
                    breakdown.amenities.totalAdded +
                    breakdown.parking.totalAdded;
              const taxPart = breakdown.gst.amount + breakdown.registration.totalAdded;
              const extrasPart = breakdown.otherExpenses.totalAdded;
              const pctA = Math.min(100, Math.round((baseAndPkg / total) * 100));
              const pctB = Math.min(100 - pctA, Math.round((taxPart / total) * 100));
              const pctCD = Math.max(0, 100 - pctA - pctB);

              const topBarClass = isCheapest
                ? 'bg-gradient-to-r from-emerald-600 to-teal-500'
                : isBestValuation
                ? 'bg-gradient-to-r from-[#1d4ed8] to-sky-500'
                : isHighest
                ? 'bg-gradient-to-r from-rose-600 to-orange-500'
                : 'bg-gradient-to-r from-[#0f294a] to-slate-600';

              return (
                <Card
                  key={offer.id}
                  className="overflow-hidden transition-shadow hover:shadow-md flex flex-col justify-between"
                >
                  <div>
                    <div className={`h-1.5 w-full ${topBarClass}`} />
                    <CardContent className="p-4 sm:p-5 space-y-4">
                      {/* Title & Badges */}
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                            <Building2 className="h-3.5 w-3.5 text-[var(--brand-primary)]" aria-hidden="true" />
                            <span className="truncate">
                              {offer.basicInfo.projectName || offer.basicInfo.location || 'Residential Offer'}
                            </span>
                          </div>
                          <h3 className="mt-0.5 text-base font-bold text-[var(--text-primary)] truncate">
                            {offer.label ? `${offer.label} – ` : ''}
                            {offer.basicInfo.builderOrSellerName || 'Unnamed Seller'}
                          </h3>
                        </div>
                        <div className="flex flex-wrap justify-end gap-1 shrink-0">
                          {isCheapest && (
                            <Badge variant="success">
                              <Trophy className="h-3 w-3" aria-hidden="true" />
                              Lowest
                            </Badge>
                          )}
                          {isBestValuation && (
                            <Badge variant="primary">
                              <Scale className="h-3 w-3" aria-hidden="true" />
                              Best /SFT
                            </Badge>
                          )}
                          <Badge variant={offer.pricingMode === 'all_inclusive' ? 'primary' : 'neutral'}>
                            {offer.pricingMode === 'all_inclusive' ? 'Package' : 'Itemized'}
                          </Badge>
                        </div>
                      </div>

                      {/* Unit Pill Specs */}
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        {offer.basicInfo.configuration && (
                          <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 font-medium">
                            {offer.basicInfo.configuration}
                          </span>
                        )}
                        {offer.basicInfo.flatSizeSft > 0 && (
                          <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 font-medium tabular-nums">
                            {formatNumber(offer.basicInfo.flatSizeSft, numberingSystem)} SFT
                          </span>
                        )}
                        <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 font-medium">
                          Floor {offer.basicInfo.floorNumber}/{offer.basicInfo.totalFloors}
                        </span>
                        {offer.basicInfo.facing && (
                          <span className="rounded-md bg-[var(--surface-elevated)] border border-[var(--border-subtle)] px-2 py-0.5 font-medium">
                            {offer.basicInfo.facing}
                          </span>
                        )}
                      </div>

                      {/* Hero Total Cost & Rate */}
                      <div className="rounded-xl bg-[var(--surface-elevated)] border border-[var(--border-subtle)] p-3.5 flex items-baseline justify-between gap-2">
                        <div>
                          <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                            Final Total Cost
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectBreakdown(offer.id)}
                            className="text-xl font-extrabold text-[var(--brand-navy)] hover:text-[var(--brand-primary)] tabular-nums cursor-pointer"
                          >
                            {fmt(breakdown.totalEstimatedPurchaseCost)}
                          </button>
                        </div>
                        <div className="text-right">
                          <div className="text-xs font-bold text-[var(--text-primary)] tabular-nums">
                            {offer.basicInfo.flatSizeSft > 0
                              ? `${fmt(breakdown.allInclusivePricePerSft)}/SFT`
                              : '—'}
                          </div>
                          <div className="text-[11px] tabular-nums">
                            {item.differenceFromCheapest === 0 ? (
                              <span className="font-semibold text-[var(--status-success)]">
                                Best Total Offer
                              </span>
                            ) : (
                              <span className="font-medium text-[var(--status-danger)]">
                                +{fmt(item.differenceFromCheapest)} ({formatPercent(item.percentAboveCheapest)})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Visual Cost Composition Bar */}
                      <div className="space-y-1.5">
                        <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                          <div
                            style={{ width: `${pctA}%` }}
                            className="bg-[#1d4ed8]"
                            title={`Unit & Extras (A): ${fmt(baseAndPkg)}`}
                          />
                          <div
                            style={{ width: `${pctB}%` }}
                            className="bg-[#0ea5e9]"
                            title={`Taxes & Registration (B): ${fmt(taxPart)}`}
                          />
                          <div
                            style={{ width: `${pctCD}%` }}
                            className="bg-[#f59e0b]"
                            title={`Handover & Addl (C+D): ${fmt(extrasPart)}`}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-[#1d4ed8]" />
                            Base/Pkg: <strong className="tabular-nums">{fmt(baseInfo.basePerSft)}/SFT</strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-[#0ea5e9]" />
                            Tax: <strong className="tabular-nums">{fmt(taxPart)}</strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-[#f59e0b]" />
                            Addl: <strong className="tabular-nums">{fmt(extrasPart)}</strong>
                          </span>
                        </div>
                      </div>
                    </CardContent>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="border-t border-[var(--border-subtle)] bg-[var(--surface-elevated)]/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        size="sm"
                        className="min-h-8 px-2.5 text-xs"
                        onClick={() => setSharingOfferId(offer.id)}
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Send Quote
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-8 px-2.5 text-xs"
                        onClick={() => setPrintingOfferId(offer.id)}
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        Sheet
                      </Button>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-8 px-2 text-xs"
                        onClick={() => onInspectBreakdown(offer.id)}
                      >
                        Breakdown
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-8 px-2 text-xs"
                        onClick={() => onEditProperty(offer.id)}
                        aria-label={`Edit ${getOfferDisplayName(offer)}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-8 px-2 text-xs"
                        onClick={() => onDuplicateProperty(offer.id)}
                        aria-label={`Duplicate ${getOfferDisplayName(offer)}`}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-8 px-2 text-xs text-[var(--status-danger)]"
                        onClick={() => onDeleteProperty(offer.id)}
                        aria-label={`Delete ${getOfferDisplayName(offer)}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })
          )}
        </div>
      </section>

      {/* Graphical Cost Stack Chart directly on Homepage */}
      {chartRows.length > 0 && (
        <Card className="overflow-hidden">
          <CardHeader className="pb-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BarChart3 className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
                <CardTitle className="text-sm sm:text-base">
                  Visual Cost Stack Comparison
                </CardTitle>
              </div>
              <CardDescription className="text-xs">
                Unit &amp; Amenities (A) vs Taxes &amp; Registration (B) vs Handover &amp; Additional (C+D)
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartRows} margin={{ top: 8, right: 16, left: 8, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    tickFormatter={(v: number) =>
                      v >= 10000000
                        ? `${(v / 10000000).toFixed(1)}Cr`
                        : v >= 100000
                        ? `${(v / 100000).toFixed(0)}L`
                        : `${v}`
                    }
                  />
                  <Tooltip
                    formatter={(val: unknown) => fmt(Number(val ?? 0))}
                    contentStyle={{
                      borderRadius: '10px',
                      borderColor: 'var(--border-subtle)',
                      fontSize: '12px',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="Unit & Extras (A)" stackId="cost" fill="#1d4ed8" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Taxes & Reg (B)" stackId="cost" fill="#0ea5e9" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="Handover / Addl (C+D)" stackId="cost" fill="#f59e0b" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Segmented Deep-Dive Workspace Tabs (keeps Spreadsheet & Tax Forms tidy) */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-2 shadow-xs flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Deep Dive Tools">
        <button
          type="button"
          role="tab"
          aria-selected={deepDiveTab === 'head_to_head'}
          onClick={() => setDeepDiveTab('head_to_head')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            deepDiveTab === 'head_to_head'
              ? 'bg-[var(--brand-primary)] text-white shadow-xs'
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
          onClick={() => setDeepDiveTab('matrix')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            deepDiveTab === 'matrix'
              ? 'bg-[var(--brand-primary)] text-white shadow-xs'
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
          onClick={() => setDeepDiveTab('negotiation')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            deepDiveTab === 'negotiation'
              ? 'bg-[var(--brand-primary)] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
          Negotiation, Lower Agreement &amp; Loan Room
        </button>
      </div>

      {/* Main Comparison Table (Tab 2) */}
      <div className={deepDiveTab === 'matrix' ? 'block' : 'hidden'}>
      <Card className="overflow-hidden">
        <div
          tabIndex={0}
          role="region"
          aria-labelledby={tableCaptionId}
          className="overflow-x-auto max-w-full"
        >
          <table className="w-full min-w-[1520px] border-separate border-spacing-0 text-left text-sm">
            <caption
              id={tableCaptionId}
              className="px-4 py-2.5 text-left text-xs text-[var(--text-secondary)] border-b border-[var(--border-subtle)] bg-[var(--surface-card)]"
            >
              Side-by-side comparison ({filteredAndSortedItems.length} offer(s)). Click any total cost to view full formula breakdown, or click Edit to modify rates.
            </caption>
            <thead>
              <tr>
                {renderSortHeader('builder', 'Offer / Seller', false, true)}
                {renderSortHeader('size', 'SFT', true)}
                {renderSortHeader('floor', 'Floor / Facing')}
                {renderSortHeader('basicPerSft', 'Net Base / SFT', true)}
                {renderSortHeader('basicPrice', 'Quoted Base / Pkg', true)}
                {renderSortHeader('floorRise', 'Floor Rise', true)}
                {renderSortHeader('facingCharges', 'Facing Charge', true)}
                {renderSortHeader('amenities', 'Amenities', true)}
                {renderSortHeader('parking', 'Parking', true)}
                {renderSortHeader('gst', 'GST', true)}
                {renderSortHeader('registration', 'Reg & Stamp', true)}
                {renderSortHeader('otherExpenses', 'Additional Charges', true)}
                {renderSortHeader('total', 'Final Cost', true)}
                {renderSortHeader('allInPerSft', 'All-In / SFT', true)}
                {renderSortHeader('perSftDiff', 'vs Best /SFT', true)}
                {renderSortHeader('uds', 'UDS', true)}
                {renderSortHeader('landValue', 'Est. Land Value', true)}
                {renderSortHeader('diff', 'vs Lowest Total', true)}
                <th
                  scope="col"
                  className="px-3 py-2.5 text-right text-xs font-semibold uppercase tracking-wider text-[var(--text-secondary)] bg-[var(--surface-elevated)] border-b border-[var(--border-subtle)]"
                >
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)]">
              {filteredAndSortedItems.length === 0 ? (
                <tr>
                  <td colSpan={19} className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
                    No property offers match. Click &ldquo;Add Offer&rdquo; to add one.
                  </td>
                </tr>
              ) : (
                filteredAndSortedItems.map((item) => {
                  const { offer, breakdown } = item;
                  const baseInfo = getEffectiveBasePrice(item);
                  const isCheapest =
                    analysis.canRecommendBestValue &&
                    analysis.cheapestOption?.offer.id === offer.id;
                  const isBestValuation =
                    analysis.canRecommendBestValue &&
                    analysis.cheapestPerSftOption?.offer.id === offer.id;
                  const isHighest =
                    analysis.canRecommendBestValue &&
                    analysis.mostExpensiveOption?.offer.id === offer.id &&
                    analysis.potentialSavings > 0;

                  return (
                    <tr
                      key={offer.id}
                      className={
                        isCheapest
                          ? 'bg-[var(--status-success-bg)]/50'
                          : isBestValuation
                          ? 'bg-blue-50/45'
                          : isHighest
                          ? 'bg-[var(--status-danger-bg)]/25'
                          : 'hover:bg-[var(--surface-elevated)]'
                      }
                    >
                      <th
                        scope="row"
                        className="md:sticky md:left-0 md:z-10 bg-[var(--surface-card)] px-3 py-2.5 font-semibold text-[var(--text-primary)] md:border-r md:border-[var(--border-subtle)] min-w-36 md:min-w-44"
                      >
                        <div className="truncate">
                          {offer.label ? `${offer.label} – ` : ''}
                          {offer.basicInfo.builderOrSellerName || 'Unnamed'}
                        </div>
                        <div className="text-[11px] font-normal text-[var(--text-muted)] truncate">
                          {offer.basicInfo.projectName || offer.basicInfo.location || '—'}
                        </div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          <Badge variant={offer.pricingMode === 'all_inclusive' ? 'primary' : 'neutral'}>
                            {offer.pricingMode === 'all_inclusive' ? 'All-Inclusive' : 'Itemized'}
                          </Badge>
                          {isBestValuation && (
                            <Badge variant="primary">
                              <Scale className="h-3 w-3" aria-hidden="true" />
                              Best /SFT
                            </Badge>
                          )}
                          {isCheapest && (
                            <Badge variant="success">
                              <Trophy className="h-3 w-3" aria-hidden="true" />
                              Lowest Total
                            </Badge>
                          )}
                        </div>
                      </th>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {offer.basicInfo.flatSizeSft > 0
                          ? formatNumber(offer.basicInfo.flatSizeSft, numberingSystem)
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap text-xs">
                        <div>
                          Fl {offer.basicInfo.floorNumber}/{offer.basicInfo.totalFloors}
                        </div>
                        <div className="text-[var(--text-muted)]">
                          {offer.basicInfo.facing || '—'}
                        </div>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        <span className="font-medium">{fmt(baseInfo.basePerSft)}</span>
                        {baseInfo.isImplied && (
                          <span className="block text-[10px] text-[var(--status-success)] font-medium">
                            Implied Base
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap font-medium">
                        {fmt(
                          offer.pricingMode === 'all_inclusive'
                            ? breakdown.quotedPackagePrice
                            : breakdown.basicPrice
                        )}
                        {baseInfo.isImplied && (
                          <span className="block text-[10px] text-[var(--text-muted)] font-normal">
                            Net {fmt(baseInfo.baseAmount)}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.floorRise.includedInPackage ? (
                          <Badge variant="success">Included</Badge>
                        ) : (
                          fmt(breakdown.floorRise.amount)
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.facingCharges.includedInPackage ? (
                          <Badge variant="success">Included</Badge>
                        ) : (
                          fmt(breakdown.facingCharges.amount)
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.amenities.totalAdded === 0 &&
                        breakdown.amenities.includedItems.length > 0 ? (
                          <Badge variant="success">Included</Badge>
                        ) : (
                          fmt(breakdown.amenities.totalAdded)
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.parking.totalAdded === 0 &&
                        breakdown.parking.includedItems.length > 0 ? (
                          <Badge variant="success">Included</Badge>
                        ) : (
                          fmt(breakdown.parking.totalAdded)
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.gst.includedInPackage ? (
                          <Badge variant="success">Included</Badge>
                        ) : (
                          fmt(breakdown.gst.amount)
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.registration.includedInPackage ? (
                          <Badge variant="success">Included</Badge>
                        ) : (
                          fmt(breakdown.registration.totalAdded)
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap font-medium text-[var(--status-warning)]">
                        {fmt(breakdown.otherExpenses.totalAdded)}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap font-bold">
                        <button
                          type="button"
                          onClick={() => onInspectBreakdown(offer.id)}
                          className="underline decoration-dotted underline-offset-4 hover:text-[var(--brand-primary)] cursor-pointer"
                        >
                          {fmt(breakdown.totalEstimatedPurchaseCost)}
                        </button>
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {offer.basicInfo.flatSizeSft > 0
                          ? fmt(breakdown.allInclusivePricePerSft)
                          : '—'}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.hasCriticalMissingData || offer.basicInfo.flatSizeSft <= 0 ? (
                          <span className="text-xs text-[var(--status-warning)]">N/A</span>
                        ) : item.perSftDiffFromBest === 0 ? (
                          <Badge variant="primary">Best /SFT</Badge>
                        ) : (
                          <div>
                            <span className="text-xs font-semibold text-blue-700">
                              +{fmt(item.perSftDiffFromBest)}/SFT ({formatPercent(item.perSftPercentAboveBest)})
                            </span>
                            {item.sizeNormalizedCostDiff > 0 && (
                              <span className="block text-[10px] text-[var(--text-muted)]">
                                +{fmt(item.sizeNormalizedCostDiff)} at {offer.basicInfo.flatSizeSft} SFT
                              </span>
                            )}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.uds.hasUdsData ? (
                          <div>
                            <span className="font-medium">{breakdown.uds.udsSqYds} Sq.Yds</span>
                            <span className="block text-[10px] text-[var(--text-muted)]">
                              {breakdown.uds.udsSft} SFT
                            </span>
                          </div>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.uds.landValue > 0 ? (
                          <div>
                            <span className="font-semibold text-[var(--status-success)]">
                              {fmt(breakdown.uds.landValue)}
                            </span>
                            <span className="block text-[10px] text-[var(--text-muted)]">
                              {breakdown.uds.landSharePercentOfTotal}% · Net{' '}
                              {fmt(breakdown.uds.effectiveStructureCost)}
                            </span>
                          </div>
                        ) : breakdown.uds.hasUdsData && breakdown.uds.totalCostPerUdsSqYd > 0 ? (
                          <span className="text-[11px] text-[var(--text-muted)]">
                            {fmt(breakdown.uds.totalCostPerUdsSqYd)}/Sq.Yd
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right tabular-nums whitespace-nowrap">
                        {breakdown.hasCriticalMissingData ? (
                          <span className="text-xs text-[var(--status-warning)]">N/A</span>
                        ) : item.differenceFromCheapest === 0 ? (
                          <Badge variant="success">Cheapest</Badge>
                        ) : (
                          <span className="text-xs font-semibold text-[var(--status-danger)]">
                            +{fmt(item.differenceFromCheapest)} ({formatPercent(item.percentAboveCheapest)})
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-[var(--brand-primary)]"
                            onClick={() => setSharingOfferId(offer.id)}
                            aria-label={`Send quote link for ${getOfferDisplayName(offer)}`}
                            title="Send Quote Link / Capture Lead"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-[var(--brand-primary)]"
                            onClick={() => setPrintingOfferId(offer.id)}
                            aria-label={`Print cost sheet for ${getOfferDisplayName(offer)}`}
                            title="Print / Download Cost Sheet"
                          >
                            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onEditProperty(offer.id)}
                            aria-label={`Edit ${getOfferDisplayName(offer)}`}
                            title="Edit offer"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => onDuplicateProperty(offer.id)}
                            aria-label={`Duplicate ${getOfferDisplayName(offer)}`}
                            title="Duplicate offer"
                          >
                            <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-[var(--status-danger)]"
                            onClick={() => onDeleteProperty(offer.id)}
                            aria-label={`Delete ${getOfferDisplayName(offer)}`}
                            title="Delete offer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
      </div>

      {/* Head-to-Head Builder vs Investor Breakdown (Tab 1) */}
      <div className={deepDiveTab === 'head_to_head' ? 'block' : 'hidden'}>
        <HeadToHeadCard
          items={analysis.items}
          currency={currency}
          numberingSystem={numberingSystem}
        />
      </div>

      {/* Negotiation Target Simulator & Loan Planner (Tab 3) */}
      <div className={deepDiveTab === 'negotiation' ? 'block' : 'hidden'}>
        <NegotiationAndLoanPanel
          items={analysis.items}
          currency={currency}
          numberingSystem={numberingSystem}
        />
      </div>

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

      <ImportCsvModal
        open={showImportModal}
        currency={currency}
        numberingSystem={numberingSystem}
        onClose={() => setShowImportModal(false)}
        onImportResult={onImportResult}
      />

      <CostSheetPrintModal
        open={Boolean(printingItem)}
        offer={printingItem?.offer ?? null}
        breakdown={printingItem?.breakdown ?? null}
        currency={currency}
        numberingSystem={numberingSystem}
        onClose={() => setPrintingOfferId(null)}
      />

      <ClientQuoteShareModal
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
    </div>
  );
}
