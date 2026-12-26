import * as React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
  BookmarkPlus,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  FileSpreadsheet,
  FileText,
  Plus,
  Printer,
  Scale,
  Send,
  Trash2,
  Trophy,
  Upload,
} from 'lucide-react';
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

  return (
    <div className="space-y-5">
      {/* Dual Winner Cards: 1. By Valuation (/SFT) vs 2. By Total Amount */}
      {analysis.comparedCount > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {/* Card 1: Cheaper in Terms of Valuations (/SFT & Size-Normalized) */}
          <Card className="border-blue-500/35 bg-blue-50/45 dark:bg-blue-950/20">
            <CardContent className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--brand-primary)]">
                  <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                  Cheaper by Valuation (Rate / SFT)
                </span>
                <div className="flex items-center gap-1.5">
                  <Badge variant="primary">Unit Value</Badge>
                  <button
                    type="button"
                    onClick={() => {
                      setSortKey('allInPerSft');
                      setSortDir('ascending');
                      setSortAnnouncement('Sorted by All-In / SFT, ascending');
                    }}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      sortKey === 'allInPerSft' || sortKey === 'perSftDiff'
                        ? 'border-[var(--brand-primary)] bg-[var(--brand-primary)] text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Rank by /SFT
                  </button>
                </div>
              </div>

              {analysis.cheapestPerSftOption ? (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xl font-bold tabular-nums text-[var(--brand-primary)]">
                      {fmt(analysis.cheapestPerSftOption.breakdown.allInclusivePricePerSft)}
                      <span className="text-xs font-semibold">/SFT</span>
                    </p>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {analysis.cheapestPerSftOption.offer.basicInfo.flatSizeSft > 0
                        ? `${formatNumber(
                            analysis.cheapestPerSftOption.offer.basicInfo.flatSizeSft,
                            numberingSystem
                          )} SFT · Total ${fmt(
                            analysis.cheapestPerSftOption.breakdown.totalEstimatedPurchaseCost
                          )}`
                        : ''}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {getOfferDisplayName(analysis.cheapestPerSftOption.offer)}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                    {analysis.valuationSpreadPerSft > 0 && (
                      <span className="font-medium text-[var(--brand-primary)]">
                        Saves {fmt(analysis.valuationSpreadPerSft)}/SFT (
                        {formatPercent(analysis.valuationSavingsPercent)}) vs highest rate
                      </span>
                    )}
                    {analysis.cheapestBasePerSftOption && (
                      <span>
                        Lowest Base Rate: {fmt(analysis.cheapestBasePerSftOption.basePerSft)}/SFT (
                        {analysis.cheapestBasePerSftOption.offer.label ||
                          analysis.cheapestBasePerSftOption.offer.basicInfo.builderOrSellerName}
                        )
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">
                  Enter flat area (SFT) &amp; price to rank valuation per SFT.
                </p>
              )}
            </CardContent>
          </Card>

          {/* Card 2: Cheaper in Terms of Total Amount (Out-of-Pocket Cost) */}
          <Card className="border-emerald-500/35 bg-[var(--status-success-bg)]/50">
            <CardContent className="p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--status-success)]">
                  <Award className="h-3.5 w-3.5" aria-hidden="true" />
                  Cheaper by Total Amount (Budget)
                </span>
                <div className="flex items-center gap-1.5">
                  <Badge variant="success">Lowest Outlay</Badge>
                  <button
                    type="button"
                    onClick={() => {
                      setSortKey('total');
                      setSortDir('ascending');
                      setSortAnnouncement('Sorted by Final Cost, ascending');
                    }}
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-medium cursor-pointer ${
                      sortKey === 'total' || sortKey === 'diff'
                        ? 'border-emerald-600 bg-emerald-600 text-white'
                        : 'border-[var(--border-subtle)] bg-[var(--surface-card)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Rank by Total
                  </button>
                </div>
              </div>

              {analysis.cheapestOption ? (
                <>
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <p className="text-xl font-bold tabular-nums text-[var(--status-success)]">
                      {fmt(analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost)}
                    </p>
                    <span className="text-xs text-[var(--text-secondary)]">
                      {analysis.cheapestOption.offer.basicInfo.flatSizeSft > 0
                        ? `${formatNumber(
                            analysis.cheapestOption.offer.basicInfo.flatSizeSft,
                            numberingSystem
                          )} SFT · ${fmt(
                            analysis.cheapestOption.breakdown.allInclusivePricePerSft
                          )}/SFT`
                        : ''}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-[var(--text-primary)] truncate">
                    {getOfferDisplayName(analysis.cheapestOption.offer)}
                  </p>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                    {analysis.potentialSavings > 0 ? (
                      <span className="font-medium text-[var(--status-success)]">
                        Saves {fmt(analysis.potentialSavings)} (
                        {formatPercent(analysis.potentialSavingsPercent)}) vs highest total
                      </span>
                    ) : (
                      <span>Compare 2+ offers to see savings</span>
                    )}
                    {analysis.averageAllInclusivePerSft > 0 && (
                      <span>Avg Rate: {fmt(analysis.averageAllInclusivePerSft)}/SFT</span>
                    )}
                  </div>
                </>
              ) : (
                <p className="text-sm text-[var(--text-muted)]">
                  Complete required price &amp; size fields to identify lowest total cost.
                </p>
              )}
            </CardContent>
          </Card>
        </div>
      )}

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

      {/* Mobile Offer Cards */}
      <div className="md:hidden space-y-3">
        {filteredAndSortedItems.length === 0 ? (
          <Card>
            <CardContent className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
              No property offers match. Tap &ldquo;Add Offer&rdquo; to add one.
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

            return (
              <Card
                key={offer.id}
                className={
                  isCheapest
                    ? 'border-emerald-300 bg-[var(--status-success-bg)]/40'
                    : isBestValuation
                    ? 'border-blue-300 bg-blue-50/40'
                    : isHighest
                    ? 'border-rose-200 bg-[var(--status-danger-bg)]/20'
                    : ''
                }
              >
                <CardContent className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--text-primary)] truncate">
                        {offer.label ? `${offer.label} – ` : ''}
                        {offer.basicInfo.builderOrSellerName || 'Unnamed'}
                      </div>
                      <div className="text-xs text-[var(--text-muted)] truncate">
                        {offer.basicInfo.projectName || offer.basicInfo.location || '—'}
                      </div>
                    </div>
                    <div className="flex flex-wrap justify-end gap-1 shrink-0">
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
                  </div>

                  <div className="grid grid-cols-2 gap-x-3 gap-y-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--surface-card)] p-3 text-xs">
                    <div>
                      <span className="block text-[var(--text-muted)]">Final Cost</span>
                      <button
                        type="button"
                        onClick={() => onInspectBreakdown(offer.id)}
                        className="font-bold text-sm text-[var(--text-primary)] underline decoration-dotted underline-offset-4 hover:text-[var(--brand-primary)] tabular-nums"
                      >
                        {fmt(breakdown.totalEstimatedPurchaseCost)}
                      </button>
                    </div>
                    <div>
                      <span className="block text-[var(--text-muted)]">All-In / SFT</span>
                      <span className="font-semibold text-sm text-[var(--text-primary)] tabular-nums">
                        {offer.basicInfo.flatSizeSft > 0
                          ? fmt(breakdown.allInclusivePricePerSft)
                          : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[var(--text-muted)]">vs Best /SFT (Valuation)</span>
                      {breakdown.hasCriticalMissingData || offer.basicInfo.flatSizeSft <= 0 ? (
                        <span className="text-[var(--status-warning)]">N/A</span>
                      ) : item.perSftDiffFromBest === 0 ? (
                        <span className="font-semibold text-[var(--brand-primary)]">Best Rate /SFT</span>
                      ) : (
                        <span className="font-semibold text-blue-700 tabular-nums">
                          +{fmt(item.perSftDiffFromBest)}/SFT ({formatPercent(item.perSftPercentAboveBest)})
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="block text-[var(--text-muted)]">vs Lowest Total</span>
                      {breakdown.hasCriticalMissingData ? (
                        <span className="text-[var(--status-warning)]">N/A</span>
                      ) : item.differenceFromCheapest === 0 ? (
                        <span className="font-semibold text-[var(--status-success)]">Lowest Total</span>
                      ) : (
                        <span className="font-semibold text-[var(--status-danger)] tabular-nums">
                          +{fmt(item.differenceFromCheapest)} ({formatPercent(item.percentAboveCheapest)})
                        </span>
                      )}
                    </div>
                    <div>
                      <span className="block text-[var(--text-muted)]">Net Base / SFT</span>
                      <span className="font-medium text-[var(--text-primary)] tabular-nums">
                        {fmt(baseInfo.basePerSft)}
                        {baseInfo.isImplied ? ' (Implied)' : ''}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[var(--text-muted)]">Size &amp; Floor</span>
                      <span className="text-[var(--text-primary)]">
                        {offer.basicInfo.flatSizeSft > 0
                          ? `${formatNumber(offer.basicInfo.flatSizeSft, numberingSystem)} SFT`
                          : '—'}{' '}
                        · Fl {offer.basicInfo.floorNumber}/{offer.basicInfo.totalFloors}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[var(--text-muted)]">Additional Charges</span>
                      <span className="font-medium text-[var(--status-warning)] tabular-nums">
                        {fmt(breakdown.otherExpenses.totalAdded)}
                      </span>
                    </div>
                    {breakdown.uds.hasUdsData && (
                      <>
                        <div>
                          <span className="block text-[var(--text-muted)]">UDS Share</span>
                          <span className="font-medium text-[var(--text-primary)] tabular-nums">
                            {breakdown.uds.udsSqYds} Sq.Yds ({breakdown.uds.udsSft} SFT)
                          </span>
                        </div>
                        <div>
                          <span className="block text-[var(--text-muted)]">Est. Land Value</span>
                          <span className="font-semibold text-[var(--status-success)] tabular-nums">
                            {breakdown.uds.landValue > 0
                              ? `${fmt(breakdown.uds.landValue)} (${breakdown.uds.landSharePercentOfTotal}%)`
                              : 'Enter land rate'}
                          </span>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-9"
                        onClick={() => onInspectBreakdown(offer.id)}
                      >
                        Breakdown
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-9"
                        onClick={() => setPrintingOfferId(offer.id)}
                        aria-label={`Print cost sheet for ${getOfferDisplayName(offer)}`}
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        Print Sheet
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-9 text-[var(--brand-primary)]"
                        onClick={() => setSharingOfferId(offer.id)}
                        aria-label={`Send client quote for ${getOfferDisplayName(offer)}`}
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Send Quote
                      </Button>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-9"
                        onClick={() => onEditProperty(offer.id)}
                        aria-label={`Edit ${getOfferDisplayName(offer)}`}
                      >
                        <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-9 px-2.5"
                        onClick={() => onDuplicateProperty(offer.id)}
                        aria-label={`Duplicate ${getOfferDisplayName(offer)}`}
                      >
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="min-h-9 px-2.5 text-[var(--status-danger)]"
                        onClick={() => onDeleteProperty(offer.id)}
                        aria-label={`Delete ${getOfferDisplayName(offer)}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })
        )}
      </div>

      {/* Main Comparison Table */}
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

      {/* Head-to-Head Builder vs Investor Breakdown */}
      <HeadToHeadCard
        items={analysis.items}
        currency={currency}
        numberingSystem={numberingSystem}
      />

      {/* Negotiation Target Simulator & Loan Planner */}
      <NegotiationAndLoanPanel
        items={analysis.items}
        currency={currency}
        numberingSystem={numberingSystem}
      />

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
