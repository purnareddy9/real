import * as React from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown, Copy, Edit3, Printer, Scale, Send, Trash2, Trophy } from 'lucide-react';
import type { ComparisonAnalysis, ComparisonItem, NumberingSystem } from '@/types/property';
import { getEffectiveBasePrice, getOfferDisplayName } from '@/engine/comparisonEngine';
import { formatNumber, formatPercent } from '@/utils/formatters';
import { Badge, Button, Card } from '@/shared/ui';

export type ComparisonSortKey =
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

interface ComparisonMatrixTableProps {
  visible: boolean;
  analysis: ComparisonAnalysis;
  items: ComparisonItem[];
  numberingSystem: NumberingSystem;
  sortKey: ComparisonSortKey;
  sortDir: 'ascending' | 'descending';
  onSort: (key: ComparisonSortKey, label: string) => void;
  fmt: (val: number) => string;
  onShareOffer: (offerId: string) => void;
  onInspectBreakdown: (offerId: string) => void;
  onEditProperty: (offerId: string) => void;
  onDuplicateProperty: (offerId: string) => void;
  onPrintOffer: (offerId: string) => void;
  onDeleteProperty: (offerId: string) => void;
}

export function ComparisonMatrixTable({
  visible,
  analysis,
  items,
  numberingSystem,
  sortKey,
  sortDir,
  onSort,
  fmt,
  onShareOffer,
  onInspectBreakdown,
  onEditProperty,
  onDuplicateProperty,
  onPrintOffer,
  onDeleteProperty,
}: ComparisonMatrixTableProps) {
  const tableCaptionId = React.useId();

  const renderSortHeader = (
    key: ComparisonSortKey,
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
          onClick={() => onSort(key, label)}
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
      <div className={visible ? 'block' : 'hidden'}>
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
              Side-by-side comparison ({items.length} offer(s)). Click any total cost to view full formula breakdown, or click Edit to modify rates.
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
              {items.length === 0 ? (
                <tr>
                  <td colSpan={19} className="px-4 py-8 text-center text-sm text-[var(--text-muted)]">
                    No property offers match. Click &ldquo;Add Offer&rdquo; to add one.
                  </td>
                </tr>
              ) : (
                items.map((item) => {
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
                            onClick={() => onShareOffer(offer.id)}
                            aria-label={`Send quote link for ${getOfferDisplayName(offer)}`}
                            title="Send Quote Link / Capture Lead"
                          >
                            <Send className="h-3.5 w-3.5" aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-[var(--brand-primary)]"
                            onClick={() => onPrintOffer(offer.id)}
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
  );
}
