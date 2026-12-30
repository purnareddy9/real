import { Copy, Edit3, LayoutGrid, Printer, Scale, Send, Trash2, Trophy } from 'lucide-react';
import type { ComparisonAnalysis, ComparisonItem, NumberingSystem } from '@/types/property';
import { getEffectiveBasePrice, getOfferDisplayName } from '@/engine/comparisonEngine';
import { formatNumber, formatPercent } from '@/utils/formatters';
import { Badge, Button, Card, CardContent } from '@/shared/ui';

interface ComparisonPortfolioCardsProps {
  analysis: ComparisonAnalysis;
  items: ComparisonItem[];
  numberingSystem: NumberingSystem;
  fmt: (val: number) => string;
  onShareOffer: (offerId: string) => void;
  onPrintOffer: (offerId: string) => void;
  onInspectBreakdown: (offerId: string) => void;
  onCompareWorkOrder?: (offerId: string) => void;
  onEditProperty: (offerId: string) => void;
  onDuplicateProperty: (offerId: string) => void;
  onDeleteProperty: (offerId: string) => void;
}

export function ComparisonPortfolioCards({
  analysis,
  items,
  numberingSystem,
  fmt,
  onShareOffer,
  onPrintOffer,
  onInspectBreakdown,
  onCompareWorkOrder,
  onEditProperty,
  onDuplicateProperty,
  onDeleteProperty,
}: ComparisonPortfolioCardsProps) {
  return (
      <section aria-label="Property Offer Portfolio" className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <LayoutGrid className="h-4 w-4 text-[var(--brand-primary)]" aria-hidden="true" />
            <h2 className="text-sm sm:text-base font-bold text-[var(--brand-navy)]">
              Property Portfolio Cards ({items.length})
            </h2>
          </div>
          <span className="text-xs text-[var(--text-muted)]">
            Visual cost composition &amp; instant client quote generator
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {items.length === 0 ? (
            <Card className="md:col-span-2 xl:col-span-3">
              <CardContent className="px-4 py-10 text-center text-sm text-[var(--text-muted)]">
                No property offers match. Click &ldquo;Configure New Offer&rdquo; to add one.
              </CardContent>
            </Card>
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
                ? 'bg-gradient-to-r from-[#1f242b] to-[#4f5ce3]'
                : isBestValuation
                ? 'bg-gradient-to-r from-[#1f3a5f] to-[#7fd4e8]'
                : isHighest
                ? 'bg-gradient-to-r from-rose-500 to-amber-400'
                : 'bg-gradient-to-r from-slate-400 to-slate-300';

              return (
                <Card
                  key={offer.id}
                  className={`overflow-hidden transition-all hover:-translate-y-0.5 flex flex-col justify-between ${
                    isCheapest
                      ? 'ring-2 ring-[#1f242b]/25 dark:ring-[#4f5ce3]/40'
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
                            <Badge variant="primary">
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
                              ? 'bg-[#1f242b] text-white'
                              : isBestValuation
                              ? 'bg-[#1f3a5f] text-white'
                              : 'bg-[var(--surface-muted)] text-[var(--text-primary)]'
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

                      {/* Price Highlight (Charcoal Dark Summary for Winner, Frosted Tile for others) */}
                      <div
                        className={`rounded-2xl p-4 flex items-baseline justify-between gap-2 transition-colors ${
                          isCheapest
                            ? 'slate-dark-summary text-white'
                            : 'bg-[var(--surface-elevated)]'
                        }`}
                      >
                        <div>
                          <div
                            className={`text-[10px] font-semibold uppercase tracking-wider ${
                              isCheapest ? 'text-slate-300' : 'text-[var(--text-muted)]'
                            }`}
                          >
                            Final Total Cost
                          </div>
                          <button
                            type="button"
                            onClick={() => onInspectBreakdown(offer.id)}
                            className={`font-editorial text-xl font-semibold tabular-nums cursor-pointer ${
                              isCheapest
                                ? 'text-white hover:text-[#7fd4e8]'
                                : 'text-[var(--text-primary)] hover:text-[#4f5ce3]'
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
                              <span className="font-semibold text-[#7fd4e8]">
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
                            className="bg-[#1f3a5f]"
                            title={`Unit & Extras (A): ${fmt(baseAndPkg)}`}
                          />
                          <div
                            style={{ width: `${pctB}%` }}
                            className="bg-[#4f5ce3]"
                            title={`Taxes & Registration (B): ${fmt(taxPart)}`}
                          />
                          <div
                            style={{ width: `${pctCD}%` }}
                            className="bg-[#7fd4e8]"
                            title={`Handover & Addl (C+D): ${fmt(extrasPart)}`}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-secondary)]">
                          <span className="inline-flex items-center gap-1">
                            <span className="h-2 w-2 rounded-full bg-[#1f3a5f]" />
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
                        onClick={() => onShareOffer(offer.id)}
                      >
                        <Send className="h-3.5 w-3.5" aria-hidden="true" />
                        Send Quote
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="min-h-8 px-2.5 text-xs"
                        onClick={() => onPrintOffer(offer.id)}
                      >
                        <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                        Sheet
                      </Button>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {onCompareWorkOrder && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="min-h-8 px-2 text-xs border-[#4f5ce3]/30 text-[#4f5ce3] hover:bg-[#4f5ce3]/10"
                          onClick={() => onCompareWorkOrder(offer.id)}
                          aria-label={`Work Order 51/49 comparison for ${getOfferDisplayName(offer)}`}
                          title="Compare Full Reg vs Work Order Split for this offer"
                        >
                          <Scale className="h-3.5 w-3.5" aria-hidden="true" />
                          Work Order
                        </Button>
                      )}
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
  );
}
