import * as React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Award,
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
  Table2,
  Trash2,
  Trophy,
  Upload,
  Wallet,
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
import { WorkOrderComparisonPanel } from '@/components/comparison/WorkOrderComparisonPanel';
import { AccountsBalanceView } from '@/components/comparison/AccountsBalanceView';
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
  const [studioOfferId, setStudioOfferId] = React.useState<string>('');
  const [deepDiveTab, setDeepDiveTab] = React.useState<
    'head_to_head' | 'matrix' | 'negotiation' | 'work_order' | 'accounts'
  >('head_to_head');
  const [copiedCsv, setCopiedCsv] = React.useState(false);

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
      {/* Row 1: Bento Activity KPI Strip (Trade-X inspired clean white card with pastel badges & slim progress bars) */}
      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-[var(--text-primary)]">
              Comparison Overview
            </h2>
            <p className="text-xs text-[var(--text-muted)]">
              Compare unit valuation (/SFT), total cash outlay, and savings across your active property offers.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setShowImportModal(true)}>
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import CSV
            </Button>
            <Button type="button" size="sm" onClick={onAddProperty}>
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Configure New Offer
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {/* Metric 1: Cheaper by Valuation */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-50 text-[#5564e8]">
                <Scale className="h-4 w-4" aria-hidden="true" />
              </span>
              <button
                type="button"
                onClick={() => {
                  setSortKey('allInPerSft');
                  setSortDir('ascending');
                  setSortAnnouncement('Sorted by All-In / SFT, ascending');
                }}
                className="text-[11px] font-semibold text-[#5564e8] hover:underline cursor-pointer"
              >
                Sort /SFT
              </button>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Cheaper by Valuation
              </div>
              <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {analysis.cheapestPerSftOption
                  ? `${fmt(analysis.cheapestPerSftOption.breakdown.allInclusivePricePerSft)}/SFT`
                  : '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {analysis.cheapestPerSftOption
                  ? getOfferDisplayName(analysis.cheapestPerSftOption.offer)
                  : 'Add size & rate'}
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full w-3/4 rounded-full bg-[#5564e8]" />
            </div>
          </div>

          {/* Metric 2: Cheaper by Total Amount */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
              <button
                type="button"
                onClick={() => {
                  setSortKey('total');
                  setSortDir('ascending');
                  setSortAnnouncement('Sorted by Final Cost, ascending');
                }}
                className="text-[11px] font-semibold text-emerald-600 hover:underline cursor-pointer"
              >
                Sort Total
              </button>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Cheaper by Total Amount
              </div>
              <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {analysis.cheapestOption
                  ? fmt(analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost)
                  : '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {analysis.cheapestOption
                  ? getOfferDisplayName(analysis.cheapestOption.offer)
                  : 'Lowest cash outlay'}
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full w-4/5 rounded-full bg-emerald-500" />
            </div>
          </div>

          {/* Metric 3: Potential Savings */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-rose-50 text-rose-500">
                <Trophy className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-semibold text-rose-500 tabular-nums">
                {analysis.potentialSavingsPercent > 0
                  ? `${formatPercent(analysis.potentialSavingsPercent)} spread`
                  : 'Savings'}
              </span>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Max Potential Savings
              </div>
              <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {analysis.potentialSavings > 0 ? fmt(analysis.potentialSavings) : '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                {analysis.valuationSpreadPerSft > 0
                  ? `${fmt(analysis.valuationSpreadPerSft)}/SFT rate spread`
                  : 'Compare 2+ offers'}
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full w-1/2 rounded-full bg-rose-400" />
            </div>
          </div>

          {/* Metric 4: Portfolio Snapshot */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-amber-50 text-amber-500">
                <Building2 className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="text-[11px] font-semibold text-amber-600 tabular-nums">
                {analysis.comparedCount} Active
              </span>
            </div>
            <div>
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Avg All-In Rate
              </div>
              <div className="mt-0.5 text-lg font-bold text-[var(--text-primary)] tabular-nums">
                {analysis.averageAllInclusivePerSft > 0
                  ? `${fmt(analysis.averageAllInclusivePerSft)}/SFT`
                  : '—'}
              </div>
              <div className="text-[11px] text-[var(--text-muted)] truncate">
                Across {allOffers.length} saved offer(s)
              </div>
            </div>
            <div className="h-1.5 w-full rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full w-2/3 rounded-full bg-amber-400" />
            </div>
          </div>
        </div>
      </Card>

      {/* Row 2: Asymmetric Cost Overview Chart + Client Quote Studio Widget */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Clean Metric Callouts + Rounded Pill Stacked Bar Chart */}
        <Card className="lg:col-span-8 p-5 sm:p-6 flex flex-col justify-between">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)]">
                Cost Stack Overview
              </h3>
              <p className="text-xs text-[var(--text-muted)]">
                Unit &amp; Extras (A) vs Taxes (B) vs Handover Fees (C+D)
              </p>
            </div>
            <Badge variant="primary" className="bg-indigo-50 text-[#5564e8] border-indigo-200/70">
              {filteredAndSortedItems.length} Compared
            </Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-center">
            <div className="md:col-span-4 space-y-5">
              <div className="border-l-[3px] border-[#5564e8] pl-3.5 space-y-0.5">
                <div className="text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
                  {analysis.cheapestOption
                    ? fmt(analysis.cheapestOption.breakdown.totalEstimatedPurchaseCost)
                    : '—'}
                </div>
                <div className="text-xs text-[var(--text-muted)]">Lowest Final Outlay</div>
              </div>
              <div className="border-l-[3px] border-[#f59e0b] pl-3.5 space-y-0.5">
                <div className="text-xl font-extrabold text-[var(--text-primary)] tabular-nums">
                  {analysis.cheapestBasePerSftOption
                    ? `${fmt(analysis.cheapestBasePerSftOption.basePerSft)}/SFT`
                    : '—'}
                </div>
                <div className="text-xs text-[var(--text-muted)]">Lowest Net Base Rate</div>
              </div>
            </div>

            <div className="md:col-span-8 h-52 w-full">
              {chartRows.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={chartRows} barSize={22} margin={{ top: 6, right: 8, left: 0, bottom: 4 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                    <XAxis
                      dataKey="name"
                      interval={0}
                      tick={{ fontSize: 10, fill: '#64748b' }}
                      tickFormatter={(v: string) => (v.length > 14 ? `${v.slice(0, 12)}…` : v)}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      axisLine={false}
                      tickLine={false}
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
                        borderRadius: '14px',
                        borderColor: 'var(--border-subtle)',
                        boxShadow: '0 10px 25px -8px rgba(24,39,75,0.12)',
                        fontSize: '12px',
                      }}
                    />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                    <Bar dataKey="Unit & Extras (A)" stackId="cost" fill="#5564e8" stroke="#ffffff" strokeWidth={1.5} radius={[0, 0, 4, 4]} />
                    <Bar dataKey="Taxes & Reg (B)" stackId="cost" fill="#f59e0b" stroke="#ffffff" strokeWidth={1.5} radius={[0, 0, 0, 0]} />
                    <Bar dataKey="Handover / Addl (C+D)" stackId="cost" fill="#10b981" stroke="#ffffff" strokeWidth={1.5} radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div className="flex h-full items-center justify-center text-xs text-[var(--text-muted)]">
                  Add offers to view visual cost distribution.
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Right: Periwinkle-Indigo Feature Widget (Trade-X Support Center inspired Client Quote Studio) */}
        <div className="lg:col-span-4 rounded-2xl bg-gradient-to-br from-[#5d6de8] to-[#4653d1] text-white p-5 sm:p-6 shadow-bento flex flex-col justify-between gap-4">
          <div className="space-y-2">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-white/15">
              <Send className="h-4.5 w-4.5 text-white" aria-hidden="true" />
            </span>
            <h3 className="text-base font-bold">Client Quote Studio</h3>
            <p className="text-xs text-indigo-100 leading-relaxed">
              Capture buyer name &amp; mobile, apply custom /SFT discounts, and send an interactive WhatsApp quotation webpage.
            </p>
          </div>

          <div className="space-y-2.5">
            {allOffers.length > 0 && (
              <select
                aria-label="Select offer for client quote"
                value={selectedStudioOffer?.id ?? ''}
                onChange={(e) => setStudioOfferId(e.target.value)}
                className="h-10 w-full rounded-xl bg-white/15 border border-white/25 px-3 text-xs font-medium text-white placeholder:text-indigo-200 cursor-pointer"
              >
                {allOffers.map((o) => (
                  <option key={o.id} value={o.id} className="text-slate-900">
                    {getOfferDisplayName(o)}
                  </option>
                ))}
              </select>
            )}
            <Button
              type="button"
              disabled={!selectedStudioOffer}
              onClick={() => selectedStudioOffer && setSharingOfferId(selectedStudioOffer.id)}
              className="w-full rounded-xl bg-white text-[#4653d1] hover:bg-indigo-50 font-semibold shadow-sm"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send Live Quote Link
            </Button>
          </div>
        </div>
      </div>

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
                ? 'bg-gradient-to-r from-emerald-500 to-teal-400'
                : isBestValuation
                ? 'bg-gradient-to-r from-[#5564e8] to-sky-400'
                : isHighest
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-indigo-400 to-slate-300';

              return (
                <Card
                  key={offer.id}
                  className={`overflow-hidden transition-all hover:-translate-y-0.5 flex flex-col justify-between ${
                    isCheapest
                      ? 'ring-2 ring-[#5564e8]/30'
                      : ''
                  }`}
                >
                  <div>
                    <div className={`h-1.5 w-full ${topBarClass}`} />
                    <CardContent className="p-5 space-y-4">
                      {/* Badges row above title so long builder names never squish */}
                      {(isCheapest || isBestValuation) && (
                        <div className="flex flex-wrap items-center gap-1.5">
                          {isCheapest && (
                            <Badge variant="success">
                              <Trophy className="h-3 w-3" aria-hidden="true" />
                              Lowest Total
                            </Badge>
                          )}
                          {isBestValuation && (
                            <Badge variant="primary" className="bg-indigo-50 text-[#5564e8] border-indigo-200/70">
                              <Scale className="h-3 w-3" aria-hidden="true" />
                              Best /SFT
                            </Badge>
                          )}
                        </div>
                      )}

                      {/* Title */}
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                            isCheapest
                              ? 'bg-[#5564e8] text-white'
                              : isBestValuation
                              ? 'bg-sky-100 text-sky-700'
                              : 'bg-indigo-50 text-[#5564e8]'
                          }`}
                        >
                          {(offer.basicInfo.builderOrSellerName || 'O')
                            .slice(0, 2)
                            .toUpperCase()}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-medium text-[var(--text-muted)] truncate">
                            {offer.basicInfo.projectName || offer.basicInfo.location || 'Residential Offer'}
                          </div>
                          <h3 className="text-sm sm:text-base font-bold text-[var(--text-primary)] truncate">
                            {offer.label ? `${offer.label} – ` : ''}
                            {offer.basicInfo.builderOrSellerName || 'Unnamed Seller'}
                          </h3>
                        </div>
                      </div>

                      {/* Unit Pill Specs */}
                      <div className="flex flex-wrap gap-1.5 text-[11px]">
                        <span className="rounded-lg bg-[var(--surface-elevated)] px-2.5 py-1 font-medium text-[var(--text-secondary)]">
                          {offer.pricingMode === 'all_inclusive' ? 'All-Inclusive' : 'Itemized'}
                        </span>
                        {offer.basicInfo.configuration && (
                          <span className="rounded-lg bg-[var(--surface-elevated)] px-2.5 py-1 font-medium">
                            {offer.basicInfo.configuration}
                          </span>
                        )}
                        {offer.basicInfo.flatSizeSft > 0 && (
                          <span className="rounded-lg bg-[var(--surface-elevated)] px-2.5 py-1 font-medium tabular-nums">
                            {formatNumber(offer.basicInfo.flatSizeSft, numberingSystem)} SFT
                          </span>
                        )}
                        {offer.basicInfo.facing && (
                          <span className="rounded-lg bg-[var(--surface-elevated)] px-2.5 py-1 font-medium">
                            {offer.basicInfo.facing} · Fl {offer.basicInfo.floorNumber}
                          </span>
                        )}
                      </div>

                      {/* Clean Price Highlight (Periwinkle Pill for Winner, Soft Elevated Card for others — Trade-X Appointments inspired) */}
                      <div
                        className={`rounded-2xl p-4 flex items-baseline justify-between gap-2 transition-colors ${
                          isCheapest
                            ? 'bg-gradient-to-r from-[#5564e8] to-[#6574f0] text-white shadow-sm'
                            : 'bg-[var(--surface-elevated)]'
                        }`}
                      >
                        <div>
                          <div
                            className={`text-[10px] font-semibold uppercase tracking-wider ${
                              isCheapest ? 'text-indigo-100' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            Final Total Cost
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectBreakdown(offer.id)}
                            className={`text-xl font-extrabold tabular-nums cursor-pointer ${
                              isCheapest
                                ? 'text-white hover:text-indigo-100'
                                : 'text-[var(--text-primary)] hover:text-[#5564e8]'
                            }`}
                          >
                            {fmt(breakdown.totalEstimatedPurchaseCost)}
                          </button>
                        </div>
                        <div className="text-right">
                          <div
                            className={`text-xs font-bold tabular-nums ${
                              isCheapest ? 'text-white' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {offer.basicInfo.flatSizeSft > 0
                              ? `${fmt(breakdown.allInclusivePricePerSft)}/SFT`
                              : '—'}
                          </div>
                          <div className="text-[11px] tabular-nums">
                            {item.differenceFromCheapest === 0 ? (
                              <span className="font-semibold text-indigo-100">
                                Best Total Offer
                              </span>
                            ) : (
                              <span className="font-medium text-rose-500">
                                +{fmt(item.differenceFromCheapest)} ({formatPercent(item.percentAboveCheapest)})
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Visual Cost Composition Bar */}
                      <div className="space-y-2">
                        <div className="flex h-2 w-full overflow-hidden rounded-full bg-[var(--surface-muted)]">
                          <div
                            style={{ width: `${pctA}%` }}
                            className="bg-[#5564e8]"
                            title={`Unit & Extras (A): ${fmt(baseAndPkg)}`}
                          />
                          <div
                            style={{ width: `${pctB}%` }}
                            className="bg-sky-400"
                            title={`Taxes & Registration (B): ${fmt(taxPart)}`}
                          />
                          <div
                            style={{ width: `${pctCD}%` }}
                            className="bg-amber-400"
                            title={`Handover & Addl (C+D): ${fmt(extrasPart)}`}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-[#5564e8]" />
                            Base: <strong className="tabular-nums">{fmt(baseInfo.basePerSft)}/SFT</strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-sky-400" />
                            Tax: <strong className="tabular-nums">{fmt(taxPart)}</strong>
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-amber-400" />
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
        <button
          type="button"
          role="tab"
          aria-selected={deepDiveTab === 'work_order'}
          onClick={() => setDeepDiveTab('work_order')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            deepDiveTab === 'work_order'
              ? 'bg-[var(--brand-primary)] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Scale className="h-4 w-4" aria-hidden="true" />
          Work Order vs Full Reg (51/49)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={deepDiveTab === 'accounts'}
          onClick={() => setDeepDiveTab('accounts')}
          className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
            deepDiveTab === 'accounts'
              ? 'bg-[var(--brand-primary)] text-white shadow-xs'
              : 'text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)] hover:text-[var(--text-primary)]'
          }`}
        >
          <Wallet className="h-4 w-4" aria-hidden="true" />
          Account Balances &amp; Token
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

      <div className={deepDiveTab === 'work_order' ? 'block' : 'hidden'}>
        <WorkOrderComparisonPanel
          items={analysis.items}
          currency={currency}
          numberingSystem={numberingSystem}
        />
      </div>

      <div className={deepDiveTab === 'accounts' ? 'block' : 'hidden'}>
        <AccountsBalanceView
          analysis={analysis}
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
